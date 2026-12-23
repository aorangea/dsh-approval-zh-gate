# dsh-approval-zh-gate

审批 / 授权 / 提问的中文硬校验宿主插件。

## 功能

1. **提示词规则**：通过 `ctx.systemPrompt.context()` 向每个会话注入「授权询问语言（硬规则）」。
2. **工具预执行校验（`tools/pre-execute`）**：
   - 参数含 `justification` 或 `sandbox_permissions` 时，`justification` 必须非空且至少包含一个汉字，否则返回中文拒绝理由；
   - `ask_user_question` 的每个 `questions[].question` 必须包含汉字，否则拒绝。
3. **审批请求兜底（`approval/request`）**：
   - `displayReason` 存在但 `displayReason.zh` 不含汉字时返回 `rejected`；
   - `reason` 为 `escalate sandbox to ...` 且不含汉字时返回 `rejected`。

## 判定标准

- 文本非空、且包含至少一个汉字（`\p{Script=Han}`）即视为中文。
- 不限制中英比例、不检查英文短语、不检查繁体字。

## 安装

把仓库放到本机插件目录，例如 `~/.dsh/plugins/dsh-approval-zh-gate`，然后在 DSH profile 的 `package.json` 中加入：

```jsonc
{
  "dependencies": {
    "dsh-approval-zh-gate": "link:C:\\Users\\<你的用户名>\\.dsh\\plugins\\dsh-approval-zh-gate"
  }
}
```

安装依赖后，将 `dsh-approval-zh-gate` 加入该 profile 的 `dsh.profile.bundles`，重启或重载 DSH 即可。也可以用 `plugin_manager` 的 `install_bundle` 安装本地插件目录。

## 配置

无需配置。`cordis.patch.yml` 插入的插件行为 `id: approval-zh-gate`，名称 `dsh-approval-zh-gate`。

## 限制

- 校验发生在宿主插件层；模型在被拒后会收到中文错误提示并重试。
- 只校验 `justification` 与 `ask_user_question` 的 `question` 字段；`header`、选项标签等未强制。
- `approval/request` 兜底仅覆盖含 `escalate sandbox to` 前缀的理由及非中文 `displayReason.zh`。
