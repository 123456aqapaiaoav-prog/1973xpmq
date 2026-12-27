# Noise 安全审查与密钥生命周期

状态：审查结论与 v1 决策已记录；v1 限额、关闭清理和错误分类已实现，仅 v2 transport rekey 仍待后续实现。

## 审查范围

- Noise IK 握手、transport 密钥与 nonce/counter 归属；
- 正常关闭、异常关闭、断线、重连和 LAN 上传的密钥/分片清理；
- 长期连接 rekey、最大生命周期和失败恢复；
- Host、Desktop Client、Android/iOS SecureTransport 与共享 codec。

## 已确认事实

- `packages/crypto/src/noise.ts` 的 `NoiseIkSession` 只包装一次 Noise IK 握手和一个 transport state；v1 没有 in-band rekey。现已加入 age/frame/byte 计数与 `NOISE_SESSION_EXPIRED`。
- `NoiseIkSession.destroy()` 会释放 transport/handshake 引用并清空 expected static key，但 clatterjs 不提供密钥缓冲区擦除接口；不能宣称内存中的密钥已保证清零。
- clatterjs 已提供运输层 `rekeySender()` / `rekeyReceiver()`。按 Noise 规范，`rekey()` 只替换对称密钥，不重置 nonce/counter；但当前 DSH 协议没有协商该能力，v1 不启用。
- Host `ServerNoiseChannel.close()`、Desktop `ClientSecureTransport.close()`、移动端 `SecureTransport.close()`、LAN 上传 close 路径都会重置 `SecureMessageCodec` 并销毁 Noise session。
- 重新连接会创建新的 carrier 和新的 Noise session；不会把旧 connectionId/prologue 的会话密钥复用到新连接。
- Host 对已存在 tunnel 的第二个 `secure.handshake` 和重复 `connect.incoming` 都是忽略/拒绝；Relay `counter` 与 DSHU/reorder/drain 逻辑都依赖当前 Noise counter 单调递增。因此“在既有 tunnel 上重新做一次 IK 握手”不是 v1 wire-compatible。
- 审查时发现的清理风险（除 clatterjs 密钥擦除外均已处理）：
  - `SerialSend` 此前不能拒绝排队中的发送闭包；排队闭包可能捕获明文。
  - Host `tunnel.pendingHandshake` 及相关引用在 drop 路径需要显式清理。
  - 移动端 `SecureTransport.close()` 的通知回调/消息回调需要确认最终释放。
  - Host LAN upload 的本地 codec/socket 引用清理不完整。
  - clatterjs 密钥无法由当前 wrapper 主动擦除。

## v1 决策

1. **最大生命周期（已实现）**
   - 单方向上限：24 小时、`2^32` 帧、`2^48` 密文字节；数值由 `packages/crypto` 导出的常量作为唯一来源。
   - 只限制一条 Noise transport，不影响同一控制连接上的其他 tunnel。
   - 达到限额时 fail-closed：销毁该 tunnel/session 并走新的连接和重新握手；不继续使用旧密钥，不降级传输方式。
   - 不使用 `SECURE_CHANNEL_FAILED` 作为正常轮换/年龄关闭的错误码，以免被客户端重连策略视为不可重试。

2. **v1 不做带内 rekey**
   - 不在已有 tunnel 上发起第二次 Noise IK，也不实现 epoch 字段。
   - 轮换通过完整重连完成：新 connectionId、新 prologue、新 ephemeral、新 Relay counter 空间。

3. **v2 可选的透明轮换**
   - 若产品要求不中断业务的密钥轮换，优先使用 Noise transport `rekeySender/rekeyReceiver`，因为它保留 nonce/counter，不需要改变 wire counter，也不会破坏 Relay/DSHU 的单调顺序。
   - 必须新增能力协商，不能让仅支持旧版的 peer 被动收到 rekey：
     - Host 能力：`remote.secure.rekey.v1`；
     - 双向确认后才能启用；
     - 具体 RPC 名称/消息类型在后续协议版本中定义，不在 v1 私自定义。
   - 需要新的 Noise golden vectors，覆盖轮换前后 counter 连续、轮换边界、篡改和重放失败。
   - 新 IK 握手 + epoch 方案需要协议 v2 的单调 wire sequence 与握手哈希绑定，暂不纳入 v1。

4. **清理要求**
   - `SecureMessageCodec.reset()` 后，旧的未完成分片不能被重新拼装；已增加协议测试覆盖。
   - `SerialSend.abort(error)` 必须拒绝排队中的发送并拒绝后续排队；已实现并接入 Host/Client/LAN close 路径。
   - 关闭时继续重置两个 codec、销毁 Noise session、清除 timer/回调/可取消的队列。
   - 不把 clatterjs 当前无法擦除密钥包装成“已清零”；在文档中保留该限制。

## 实现状态

已完成：

- `NoiseIkSession` 记录 transport 建立时间、双向帧数和密文字节数；`encrypt` / `decrypt` 前检查 24 小时、`2^32` 帧和 `2^48` 密文字节上限，超限抛出 `NOISE_SESSION_EXPIRED`。
- `ClientSecureTransport` 将限额错误映射为可重试 `TRANSPORT_CLOSED`；Host `ServerNoiseChannel` 接收超限时只关闭当前 tunnel，发送超限返回 `TRANSPORT_CLOSED`。
- `packages/webrtc/src/serial-send.ts` 增加 `abort()`；排队项立即拒绝，后续 `run()` 拒绝，活动项允许自然 settle。
- `ServerNoiseChannel.close()`、`ClientSecureTransport.close()` 和移动端 `LanUploadTransport.fail()` 调用 `abort()`。
- Host tunnel drop 清理 `pendingHandshake` / `pendingIce` 和 channel 引用；移动端 `SecureTransport.close()` 释放 message/close 处理器。
- Host LAN upload dispose 释放 socket 监听、Noise session 和 codec 引用。
- protocol 增加 `SecureMessageCodec.reset()` 丢弃未完成分片装配的回归测试。

待完成：

- v2 能力协商与 transport rekey 实现（暂不进入本次 v1）。

## 验证结果

- crypto：`noise.test.ts` 覆盖年龄、双向 frame/byte 限额和 `NOISE_SESSION_EXPIRED`；现有握手、篡改、重放和 destroy 测试保持通过。
- plugin：`client-secure-transport.test.ts` 覆盖到期后 retryable `TRANSPORT_CLOSED`；`server-connection.test.ts` 覆盖 Host 接收到期只关闭当前 channel；Host/Client 测试套件通过。
- mobile：`transport-upgrade-android.test.ts`、`lan-upload-transport.test.ts` 通过，验证 Noise limit 改动下升级、跨 leg 重排和 LAN 上传路径。
- protocol：`frame-limits.test.ts` 覆盖 `SecureMessageCodec.reset()` 不重组旧分片。
- 普通传输错误仍走既有 reconnect 分类；不把 expiry 映射为 `SECURE_CHANNEL_FAILED`。

## 残余风险

- clatterjs 的密钥对象在 GC 前可能保留密钥材料；需要上游提供擦除支持或后续替换，不能只靠 wrapper 声称已擦除。
- 24 小时强制重连会中断在途 RPC；协议中的 mutation “结果未知”仍须由既有幂等/恢复规则处理，不能重放 Prompt、审批或终端输入。
- 该审查是代码与文档级审查，不是第三方密码学审计；如需要外部独立审计，应另行安排。
