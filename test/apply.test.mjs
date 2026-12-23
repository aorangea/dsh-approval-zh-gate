import test from 'node:test';
import assert from 'node:assert/strict';
import { apply } from '../index.js';

function harness() {
  const handlers = new Map();
  const contexts = [];
  const ctx = {
    systemPrompt: { context: (c) => { contexts.push(c); return () => {}; } },
    effect: (fn) => fn(),
    on: (name, fn, opts) => { handlers.set(name, { fn, opts }); return () => {}; },
  };
  apply(ctx);
  return { handlers, contexts };
}

test('apply registers system prompt context and both listeners', () => {
  const { handlers, contexts } = harness();
  assert.equal(contexts.length, 1);
  assert.equal(contexts[0].name, 'approval-zh:rule');
  assert.equal(contexts[0].order, 300);
  assert.match(contexts[0].text, /授权询问语言/);
  assert.ok(handlers.has('tools/pre-execute'));
  assert.ok(handlers.has('approval/request'));
  assert.deepEqual(handlers.get('tools/pre-execute').opts, { global: true, prepend: true });
  assert.deepEqual(handlers.get('approval/request').opts, { global: true, prepend: true });
});

test('tools/pre-execute denies non-Chinese or missing justification', async () => {
  const { handlers } = harness();
  const run = handlers.get('tools/pre-execute').fn;
  const next = () => Promise.resolve({ kind: 'allow' });

  const denied = await run({
    name: 'pwsh',
    arguments: { command: 'echo hi', sandbox_permissions: 'workspace-write', justification: 'Need to write files' },
  }, next);
  assert.equal(denied.kind, 'deny');
  assert.match(denied.reason, /justification 必须包含中文/);

  const missing = await run({
    name: 'pwsh',
    arguments: { command: 'echo hi', sandbox_permissions: 'workspace-write' },
  }, next);
  assert.equal(missing.kind, 'deny');

  const allowed = await run({
    name: 'pwsh',
    arguments: { command: 'echo hi', sandbox_permissions: 'workspace-write', justification: '需要写入 out 目录以导出结果' },
  }, next);
  assert.deepEqual(allowed, { kind: 'allow' });

  const plain = await run({ name: 'read', arguments: { file_path: 'README.md' } }, next);
  assert.deepEqual(plain, { kind: 'allow' });
});

test('tools/pre-execute validates ask_user_question question text', async () => {
  const { handlers } = harness();
  const run = handlers.get('tools/pre-execute').fn;
  const next = () => Promise.resolve({ kind: 'allow' });

  const denied = await run({ name: 'ask_user_question', arguments: { questions: [{ question: 'Which option?' }] } }, next);
  assert.equal(denied.kind, 'deny');
  assert.match(denied.reason, /question 必须包含中文/);

  const allowed = await run({
    name: 'ask_user_question',
    arguments: { questions: [{ question: '请选择方案？', header: '方案', options: [{ label: 'A' }, { label: 'B' }] }] },
  }, next);
  assert.deepEqual(allowed, { kind: 'allow' });
});

test('approval/request rejects non-Chinese sandbox escalation', async () => {
  const { handlers } = harness();
  const run = handlers.get('approval/request').fn;
  const next = () => Promise.resolve('unavailable');

  // reason 仍为英文 justification：即使 displayReason.zh 带中文模板，也应直接拒绝
  assert.equal(await run({
    reason: 'escalate sandbox to workspace-write: Need access',
    displayReason: { en: 'Allow', zh: '允许本次操作使用 workspace-write 权限：Need access' },
  }, next), 'rejected');

  // 只有 zh 缺失/不含汉字时才由 displayReason 分支拒绝
  assert.equal(await run({ displayReason: { en: 'Allow' } }, next), 'rejected');
  assert.equal(await run({
    reason: 'custom',
    displayReason: { en: 'Allow', zh: '允许本次操作' },
  }, next), 'unavailable');

  assert.equal(await run({ reason: 'escalate sandbox to workspace-write: Need access' }, next), 'rejected');
  assert.equal(await run({ reason: 'escalate sandbox to workspace-write: 需要写入 out 目录以导出结果' }, next), 'unavailable');
  assert.equal(await run({ reason: 'escalate sandbox to read-only: 需要读取文件' }, next), 'unavailable');
  assert.equal(await run({ reason: 'other reason' }, next), 'unavailable');
  assert.equal(await run({ reason: 'escalate sandbox to workspace-write: 需要写入' }, next), 'unavailable');
});
