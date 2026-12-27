# 系统凭证存储设计

状态：代码实现已完成主要部分；`SecretStore` 抽象、文件/内存实现、Electron `safeStorage` 适配器、`ServerCredentialStore` 与 `IdentityStore` 的可选 SecretStore 写入/迁移/回滚/清理均已实现并有测试。Host、TUI 和 CLI 入口已通过 `DSH_REMOTE_SECRET_STORE` 显式选择并注入进程级 SecretStore；默认 `off` 保持现有文件格式。Windows 已用真实 Electron 45.8.2 验证 `safeStorage`、`DSH_REMOTE_SECRET_STORE=auto` provider 选择、实际 `SafeStorageSecretStore` 和跨重启读取；macOS/Linux 平台验收与默认启用仍待完成。Android/iOS 的移动端实现已经使用系统安全存储，并由 `packages/app-core/tests/storage-secure-store-contract.test.ts` 覆盖；本设计重点是 Desktop Host Plugin 的身份私钥与 refresh token。

## 现状

Host Plugin 在 `DSH_REMOTE_STORAGE_HOME`（默认用户目录下的 DSH 配置目录）保存：

- `device.json`：设备公开描述；
- `device.key`：Host 身份私钥 Base64；
- `server-credentials.json`：access token、refresh token 和相关设备/账号元数据。

文件写入走原子替换和 `0600` 权限，并在 Linux/macOS 上检查私有权限。这些措施防止同机其他普通用户读取，但不提供操作系统密钥库级别的静态加密；文件被备份、同步或离线读取时仍可能暴露私钥或 refresh token。

移动端共享代码 `packages/app-core/src/services/storage.ts` 已经通过 `expo-secure-store` 保存 `DeviceIdentity` 和 `DeviceCredentials`，并使用 `WHEN_UNLOCKED_THIS_DEVICE_ONLY`。本设计不重复实现 Android Keystore/Keychain，只核对移动端没有把这两类对象回退到普通文件存储。

## 威胁模型

需要改善：

- 同机离线磁盘读取、备份/同步目录外泄；
- 误把私钥或 token 写入日志、临时文件或诊断导出；
- 复制整个 DSH 配置目录后在新账号/新设备上直接使用旧凭证。

不在本次范围：

- 已取得当前 OS 用户会话的攻击者（可调用同一密钥库 API）；
- 硬件密钥 attestation、生物识别二次解锁、远程设备证明；
- 多用户共享同一个 OS 账户的运行环境。

## 目标

1. 在可用平台上把 Host 私钥和 refresh token 存入系统密钥库，或至少由系统密钥库密钥加密后再落盘。
2. 读取旧文件时透明迁移，迁移失败不能破坏现有凭证或导致身份变更。
3. 不把明文私钥、refresh token、加密密钥或迁移中间结果写入日志。
4. 保持现有 Server origin、deviceId、账号隔离及刷新锁语义。
5. Android/iOS 继续使用现有 `expo-secure-store`，并为“不得回退普通文件”补充契约测试。

## 存储抽象

建议在 `packages/plugin/src/secret-store.ts` 定义最小接口，避免身份库和凭据库各自直接依赖 Electron：

```ts
export interface SecretStore {
  readonly kind: 'os' | 'file'
  get(key: string): Promise<string | undefined>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}
```

建议 key 由固定前缀和作用域组成，不把 token 或路径直接拼进 key；实现使用：

- `ds-harness-remote.identity.privateKey.<deviceId>`
- `ds-harness-remote.credentials.refreshToken.<serverHash>.<deviceId>`

`serverHash` 使用 Server origin 的 SHA-256 截断值，避免把完整 URL 或 URL query 暴露在密钥库条目名中。`deviceId` 保持单个设备作用域；不同 Server 与不同设备不得共用条目。实现中的 identity key 以设备 ID 隔离，refresh token key 同时绑定 Server origin 与设备 ID。

## 平台策略

### Windows

优先使用 Electron `safeStorage`（DPAPI 保护的密文），由 Host Plugin 在可用的 Desktop 进程内注入适配器。密钥库不可用或 `safeStorage.isEncryptionAvailable()` 为 false 时，不应静默把新 refresh token 写成明文；保留现有文件格式并明确报告降级状态，等待实现评审决定是否强制阻止保存。

若 Electron API 在 CLI/TUI 或独立 Node 测试进程中不可用，使用注入的 `SecretStore` 假实现验证逻辑；生产路径必须显式选择实现，不能在未声明的情况下悄悄使用文件。

### macOS / Linux

同一适配器映射到 macOS Keychain / Linux Secret Service。Linux headless 可能没有 Secret Service；此时使用现有的 `0600` 文件实现作为显式降级，并在诊断中标记 `kind: 'file'`。桌面实现不能因为探测失败而删除既有文件。

### Windows/其他平台的非 Electron 运行

CLI、TUI、独立测试和安装器进程没有可靠的系统密钥库注入点。保留文件实现是兼容要求，但必须显式出现在实现选择结果中，且仍保持原子写入、权限检查和脱敏日志。

### Android / iOS

继续使用 `expo-secure-store`。核对 `DeviceIdentity`、`DeviceCredentials`、Server 会话设备 token 都只走 SecureStore；普通文件仅存放可公开的 UI 偏好和缓存。需要防止以后新增字段时把 token 拼进 JSON 文件。

## 生产入口选择

Host 插件 `apply`、TUI `applyTuiHost` 和 CLI `runCli` 在启动时根据 `DSH_REMOTE_SECRET_STORE` 选择进程级默认 SecretStore：

- 未设置、`off`、`0`：保持现有明文文件格式，不迁移；这是默认行为。
- `file`：使用 `FileSecretStore`，refresh token / 私钥写入独立的 `0600` 文件 store，并在凭证中标记 `secretStorage: 'file'`。
- `auto`、`1`：优先 Electron `safeStorage`；不可用时使用 `FileSecretStore`，启动日志记录 `kind: 'file'` 的降级状态。
- `system`、`os`：只允许 Electron `safeStorage`；启动时不可用则失败，不降级到文件。

SecretStore 数据目录默认为 `$DSH_HOME/.ds-harness-remote-secrets`；若 `DSH_REMOTE_STORAGE_HOME` 为绝对路径，则使用其下的 `.ds-harness-remote-secrets`。该目录位于 Remote identity/credential 树之外，不参与旧的存储所有权扫描。启动日志只记录选中的 `kind`，不记录 key、目录、token 或私钥。

平台验收前默认保持 `off`；设置上述变量后，第一次身份读取/创建或凭据刷新锁会触发迁移。迁移失败保留旧文件，不生成新身份，也不覆盖旧 token。

## 迁移流程

1. 读取现有文件并完成 schema、身份和权限校验。
2. 检查目标 `SecretStore` 是否可用。不可用时返回显式降级结果，不修改旧文件。
3. 把私钥或 refresh token 写入目标 store；写入后立即读回并比较，确认无误。
4. 用原子替换更新凭证记录，记录存储 mode/版本，并确保旧明文字段不再出现在新文件。
5. 只有第 4 步成功后才删除旧明文字段/旧临时文件；任何步骤失败都保留原文件并回滚新条目。
6. 迁移必须幂等；重复启动不会生成新 `deviceId`，也不会改变现有 token。

迁移和凭证刷新共享现有 refresh lock，不新增独立锁。读取旧凭证时如果发现锁被占用，应走既有等待/失败路径，而不是绕过锁迁移。

## 存储格式与兼容

- 现有 `device.json` 中的公开字段保持兼容；`device.key` 可以继续作为旧版本读取入口，但迁移成功后不再包含可用私钥。
- `server-credentials.json` 的 schema 版本只做加法字段，例如 `secretStorage: 'os' | 'file'`、`secretVersion: 1`，避免老版本误把空 token 当成有效凭证。
- 任何读取到“声明由 OS store 保存但无法访问 OS store”的状态都必须 fail closed，提示凭证不可用，而不是把空值当成未登录后重新生成 identity。
- 诊断导出只输出存储类型、是否迁移、失败 code，不输出密钥库条目名、token、私钥或 Server URL 的敏感部分。

## 测试计划

自动化测试（Node，使用注入的 fake secret store 和 fake safeStorage）：

- 新身份在 OS store 可用时只写入密文，不产生明文 `device.key` / refresh token。
- 旧文件迁移成功、迁移失败回滚、重复启动幂等。
- OS store 不可用时显式返回 fallback，且不破坏旧凭证。
- 不同 Server/设备/账号作用域互不覆盖。
- 日志和错误对象中不出现私钥、refresh token、token 前缀。
- 现有刷新锁、硬链接/权限错误和并发刷新测试保持通过。

平台验收（需要桌面/移动真机）：

- Windows Desktop 上 DPAPI 可用与不可用两种路径；重启后仍能读取同一身份并登录。
- macOS Keychain、Linux Secret Service 与 headless 降级路径。
- Android/iOS 杀进程重开、系统锁屏解锁后仍能读取 SecureStore，且日志导出无明文。

## 实施顺序

1. 增加 `SecretStore` 接口和文件/内存实现及单元测试。
2. 已增加 Electron `safeStorage` 适配器与 `DSH_REMOTE_SECRET_STORE` 注册选择逻辑；Host、TUI 和 CLI 入口已注入进程级默认 SecretStore。
3. 已迁移 `server-credentials` 的 refresh token 和 `device.key` 私钥（可选 SecretStore 写入、旧文件迁移、失败回滚和注销/重置清理已实现）；生产入口已接入显式选择，默认 `off`。
4. 更新 [Host 接入指南](../plugin-integration.md) 和 [TODO](../TODO.md)；浏览器扩展 `docs/PRIVACY.md` 仅覆盖扩展本地存储，不受 Desktop Host 凭证存储设计影响。
5. 在真实 Windows/macOS/Linux 版本上补平台验收后再默认启用。

本设计不改变现有协议字段、Server origin 隔离、身份恢复流程或移动端 SecureStore 契约。
