/**
 * dsh-approval-zh-gate
 *
 * 审批 / 授权 / 提问的中文硬校验：
 *  1. 向系统提示词注入中文授权语言规则（所有会话可用）；
 *  2. tools/pre-execute：带 justification / sandbox_permissions 的调用，其 justification
 *     必须包含中文汉字；ask_user_question 的每个 question 必须包含中文汉字；
 *  3. approval/request：兜底拒绝不含中文的沙箱提权请求 / 非中文 displayReason。
 */

export const name = 'approval-zh-gate';
export const inject = ['systemPrompt', 'tools'];

const HAN = /\p{Script=Han}/u;

export const RULE_TEXT = `## 授权询问语言（硬规则）

- 任何向用户索取授权、审批、提权或确认的界面文本，一律使用简体中文：工具 justification、sandbox_permissions 的 justification、风险说明、ask_user_question 的 header / question / 选项标签。
- justification 写成一句中文，包含：动作 + 具体权限 + 原因。例如：「需要写入 D:\\demo\\out 目录以导出结果」。
- 不出现英文授权话术，不中英混排；命令、路径、标识符、错误原文保持原样。
- justification 与 ask_user_question 的提问文本必须包含中文汉字，否则该工具调用会被宿主直接拒绝并提示重写。`;

/** 是否包含至少一个汉字。 */
export function hasHan(value) {
  return typeof value === 'string' && HAN.test(value);
}

/** 校验一段授权 / 提问文本：非空且至少包含一个汉字即通过。 */
export function validateText(value) {
  if (typeof value !== 'string' || value.trim().length === 0) return { ok: false, reason: 'empty' };
  if (!hasHan(value)) return { ok: false, reason: 'no-han' };
  return { ok: true };
}

export function apply(ctx) {
  ctx.effect(() => ctx.systemPrompt.context({
    name: 'approval-zh:rule',
    order: 300,
    required: true,
    interpolate: false,
    text: RULE_TEXT,
  }), 'approval-zh:rule');

  ctx.on('tools/pre-execute', (exec, next) => {
    const args = exec?.arguments;
    if (args !== null && typeof args === 'object') {
      if (args.justification !== undefined || args.sandbox_permissions !== undefined) {
        if (!hasHan(args.justification)) {
          return {
            kind: 'deny',
            reason: `工具 ${exec.name} 的 justification 必须包含中文：请用一句简体中文写清“动作 + 具体权限 + 原因”后重试。`,
          };
        }
      }
      if (exec.name === 'ask_user_question' && Array.isArray(args.questions)) {
        const bad = args.questions.findIndex((q) => !hasHan(q?.question));
        if (bad >= 0) {
          return {
            kind: 'deny',
            reason: `ask_user_question 的第 ${bad + 1} 个 question 必须包含中文：请用简体中文重新组织提问后重试。`,
          };
        }
      }
    }
    return next();
  }, { global: true, prepend: true });

  ctx.on('approval/request', (request, next) => {
    if (request?.displayReason !== undefined && !hasHan(request.displayReason.zh)) {
      return 'rejected';
    }
    if (typeof request?.reason === 'string'
      && /^escalate sandbox to\b/.test(request.reason)
      && !hasHan(request.reason)) {
      return 'rejected';
    }
    return next();
  }, { global: true, prepend: true });
}
