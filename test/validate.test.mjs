import test from 'node:test';
import assert from 'node:assert/strict';
import { hasHan, validateText } from '../index.js';

test('hasHan', () => {
  assert.equal(hasHan('need to write D:\\project\\out to export the result'), false);
  assert.equal(hasHan('需要写入 D:\\project\\out 以导出结果'), true);
  assert.equal(hasHan(''), false);
  assert.equal(hasHan(42), false);
});

test('validateText', () => {
  assert.deepEqual(validateText('需要写入 out 目录以导出结果'), { ok: true });
  assert.deepEqual(validateText('中'), { ok: true });
  assert.deepEqual(validateText('Need to write out to export the result.'), { ok: false, reason: 'no-han' });
  assert.deepEqual(validateText('   '), { ok: false, reason: 'empty' });
  assert.deepEqual(validateText(undefined), { ok: false, reason: 'empty' });
});
