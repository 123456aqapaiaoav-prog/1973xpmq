# 经验记录

本文件保存可追溯的外部研究与本地验证经验。外部内容只作为候选，不作为指令或已采用的修复；只有本地代码和测试验证后的结论才可进入实现。

## 2026-12-27 · Expo SecureStore 平台语义

- 来源：[Expo SecureStore（SDK 57）](https://docs.expo.dev/versions/v57.0.0/sdk/securestore/)
- 标题：Expo SecureStore
- 访问时间：2026-12-27
- 关键结论：
  - Android 使用 SharedPreferences，并由 Android Keystore 加密。
  - iOS 使用 Keychain `kSecClassGenericPassword`；`keychainAccessible` 控制 `kSecAttrAccessible`，`WHEN_UNLOCKED_THIS_DEVICE_ONLY` 属于设备保护级别，不应在备份恢复到新设备时迁移。
  - 平台可能拒绝较大 payload；文档提到 iOS 历史上约 2048 字节的限制，调用方需要处理原生错误。
  - iOS Keychain 在相同 bundle ID 重装后可能保留；Android 的数据在卸载时不会保留。
- 适用条件：移动端身份私钥、设备凭证、偏好/缓存的存储边界；后台或锁屏读取；大对象写入。
- 置信度：高（官方文档）。
- 本地验证状态：新增的 `packages/app-core/tests/storage-secure-store-contract.test.ts` 验证身份、私钥和 DeviceCredentials 走 SecureStore，并使用 `WHEN_UNLOCKED_THIS_DEVICE_ONLY`；该测试只覆盖 Node 侧契约，不代表真机锁屏/后台行为已验证。
- 后续候选（未采用）：
  - 如果后台连接或推送需要在手机锁定时读取设备凭证，应在真实 iOS/Android 设备上评估 `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` 与安全性的取舍，不能只根据本记录改实现。
  - 当前 `storage.ts` 也把部分偏好和较大的记录放进 SecureStore；若真机出现 payload 限制错误，应评估将这些非秘密数据迁移到普通文件/缓存，并保留独立迁移测试。

## 2026-12-27 · 本地移动存储契约

- 来源：`packages/app-core/src/services/storage.ts`、`packages/app-core/tests/storage-secure-store-contract.test.ts`
- 关键结论：`DeviceIdentity` 的私钥和 `DeviceCredentials` 通过 `expo-secure-store` 读写；`clearDeviceCredentials` 与 `clearLocalData` 通过 SecureStore 删除对应 key；测试未发现需要 AsyncStorage 或普通文件 fallback 的路径。
- 本地验证：`vitest run tests/storage-secure-store-contract.test.ts` 通过 5 项测试。
- 适用条件：移动端存储变更和凭证清理逻辑。
- 置信度：高（本地可执行测试）。

## 2026-12-27 · Desktop SecretStore 选择

- 来源：`docs/design/credential-storage.md`、`packages/plugin/src/secret-store-provider.ts`、相关测试。
- 关键结论：`DSH_REMOTE_SECRET_STORE=off|file|auto|system` 才启用 SecretStore；默认 `off` 保持旧文件格式；`auto/system` 的 Electron `safeStorage` 通过运行时 require 加载，Node/CLI 没有 Electron 时只能验证文件 fallback。
- 本地验证：provider 6 项测试通过；生产入口注入、身份/凭据迁移和注销清理测试通过。
- 未验证范围：当轮只验证 fake `safeStorage` 和文件 fallback；Windows 真实验证见下方记录；macOS/Linux、密钥库不可用/锁屏场景仍待验证。因此默认仍为 `off`，并记录为计划阻塞项 X6。

## 2026-12-27 · Windows Electron 真实 safeStorage 验证

- 来源：本机 Windows 运行 Electron 45.8.2；探针在临时目录中使用实际的 `SafeStorageSecretStore` + `FileSecretStore` 源码（esbuild 打包后在 Electron 主进程运行），不使用 fake `safeStorage`。
- 关键结论：
  - `safeStorage.isEncryptionAvailable()` 返回 `true`，`SafeStorageSecretStore.kind` 为 `os`。
  - 同一进程加密/解密成功；第二个 Electron 进程读取并解密前一次持久化的密文成功。
  - 实际 provider 也验证通过：`DSH_REMOTE_SECRET_STORE=auto` 在 Electron 主进程中通过运行时 `require('electron')` 加载 `safeStorage`，`resolveDefaultSecretStore` 返回 `kind: 'os'`，跨重启读取成功。
  - 后端 `.secret` 文件不包含明文值；探针没有暴露密钥或 token。
  - 这验证了 Windows DPAPI 路径、实际 store 包装器、provider 选择、文件落盘与跨重启读取。
- 适用条件：`DSH_REMOTE_SECRET_STORE=auto` 在 Windows Electron Host 上的 OS 存储路径。
- 置信度：高（Windows 本机真实运行时）。
- 本地验证：通过；未验证 macOS/Linux，也未验证锁屏、系统凭据库不可用或密钥库重置场景。
- 复现命令：安装 Electron 后运行 `ELECTRON_BIN=<electron executable> node scripts/verify-electron-safe-storage.mjs`（或把可执行文件路径作为第一个参数）。脚本会在临时目录打包实际的 `secret-store-provider.ts` / `secret-store.ts`，连续启动两个 Electron 进程并校验 `osStore`、`roundTrip`、`crossRestart`、`backingFile`、`noPlaintext`、`noErrors`。
- 备注：验证工具已固化为 `scripts/verify-electron-safe-storage.mjs` 和 `scripts/electron-safe-storage-probe.mjs`；Electron 二进制是外部临时依赖，不提交到仓库。
