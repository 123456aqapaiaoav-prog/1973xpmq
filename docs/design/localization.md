# 本地化覆盖与回退

状态：F1 审计结论（2026-12）。本文件记录 Harness 新增界面语言与 Remote 各层语言目录的映射，不把未翻译的界面伪装成已本地化。

## 语言清单

- 移动端共享核心 `packages/app-core/src/locales/` 支持 10 种语言：
  `en-US`、`zh-CN`、`zh-TW`、`ja-JP`、`es-ES`、`de-DE`、`fr-FR`、`ru-RU`、`uk-UA`、`pt-BR`。
- Host 插件注入 UI `packages/plugin/src/client-locale.ts` 目前注册 4 个字典：
  `en`、`zh`、`ru`、`uk`。
- 插件市场元数据 `locale/` 与 `packages/plugin/locale/` 现有 10 种语言：
  `en`、`ja`、`ru`、`uk`、`zh`、`de`、`es`、`fr`、`pt-BR`、`zh-TW`。
- HarmonyOS 客户端 `apps/harmony/entry/src/main/ets/services/I18n.ets` 支持中文与英文。
- 浏览器扩展 `apps/browser/_locales/*/messages.json` 支持中文与英文。

## 映射与回退

| Harness / 移动端语言 | 插件 UI 字典 | 市场元数据 | 回退策略 |
|---|---|---|---|
| `en-US` | `en` | `en` | 原文 |
| `zh-CN` | `zh` | `zh` | 简体中文原文 |
| `zh-TW` | 无独立字典 | `zh-TW` | 插件 UI 没有繁体字典，依赖 Host 默认回退；市场元数据有独立条目 |
| `ja-JP` | 无字典 | `ja` | 插件 UI 回退；市场元数据有独立条目 |
| `es-ES` | 无字典 | `es` | 插件 UI 回退；市场元数据有独立条目 |
| `de-DE` | 无字典 | `de` | 插件 UI 回退；市场元数据有独立条目 |
| `fr-FR` | 无字典 | `fr` | 插件 UI 回退；市场元数据有独立条目 |
| `ru-RU` | `ru` | `ru` | 俄文原文 |
| `uk-UA` | `uk` | `uk` | 乌克兰文原文 |
| `pt-BR` | 无字典 | `pt-BR` | 插件 UI 回退；市场元数据有独立条目 |

“插件 UI 回退”指 Host 的 locale 服务在没有对应字典时使用其默认语言（当前为英文）；这不是本仓库新增翻译的声明。移动端 10 种语言各自有完整字典，由 `satisfies Messages` / 类型检查约束。

## 市场元数据新增条目

为对齐 Harness 新增语言，补充了：

- `de`、`es`、`fr`、`pt-BR`、`zh-TW` 的 `locale/*.json` 与 `packages/plugin/locale/*.json`。
- 新增语言对应的 `README.<locale>.md`。这些详情页目前是英文 fallback，页首明确标注；本地化翻译可在后续单独提交，不需要改变元数据字段。
- 现有 `en`、`ja`、`ru`、`uk`、`zh` 条目保持不变。

## 校验

- `locale/` 与 `packages/plugin/locale/` 的 JSON 和 README 必须成对、字节一致。
- 运行 `node scripts/check-repository-contracts.mjs --manifests-only` 和 `git diff --check`。
- 该检查只保证文件契约，不把“语言支持”误判为 UI 文案已翻译；插件 UI 缺失字典的回退在迁移到新语言时必须另行评估。
