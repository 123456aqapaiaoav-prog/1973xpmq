import type { RemoteGatewayStream } from '@ds-harness-remote/client-core'
import { createNativeRpcId } from './rpc-id'
import type { SessionTools, TerminalFrame, TerminalInfo } from './session-tools'

function isTerminalInfo(value: unknown): value is TerminalInfo {
  if (value === null || typeof value !== 'object') return false
  return 'id' in value && typeof value.id === 'string'
    && 'title' in value && typeof value.title === 'string'
    && 'state' in value && (value.state === 'running' || value.state === 'exited' || value.state === 'failed')
    && 'cols' in value && typeof value.cols === 'number'
    && 'rows' in value && typeof value.rows === 'number'
    && 'exitCode' in value && (typeof value.exitCode === 'number' || value.exitCode === null)
}

/** One physical attachment. Never reused on reconnect; uncertain input is never replayed. */
export class TerminalAttachment {
  private readonly controller = new AbortController()
  private readonly attachmentId = createNativeRpcId()
  private stream?: RemoteGatewayStream
  private retention?: RemoteGatewayStream
  private sequence?: number
  private writable = false
  private queuedBytes = 0
  private writes: Promise<void> = Promise.resolve()

  constructor(private readonly tools: SessionTools, private readonly sessionId: string,
    private readonly terminalId: string, private readonly maxInputBytes: number,
    private readonly render: (data: string, reset: boolean) => Promise<void>,
    private readonly state: (info: TerminalInfo, writable: boolean) => void) {}

  async follow(): Promise<void> {
    try {
      this.retention = await this.tools.retainTerminal(this.sessionId, this.terminalId, this.controller.signal)
      const retained = await this.retention[Symbol.asyncIterator]().next()
      if (retained.done || retained.value === null || typeof retained.value !== 'object'
        || !('type' in retained.value) || retained.value.type !== 'retained') throw new Error('Terminal retention failed')
      if (this.controller.signal.aborted) return
      const stream = await this.tools.followTerminal(this.sessionId, this.terminalId, this.attachmentId, this.controller.signal)
      this.stream = stream
      if (this.controller.signal.aborted) return
      for await (const value of stream) {
        if (this.controller.signal.aborted) return
        if (value === null || typeof value !== 'object' || !('type' in value)) throw new Error('Invalid terminal frame')
        if (value.type === 'snapshot') {
          if (!('sequence' in value) || !('screen' in value) || !('info' in value)
            || typeof value.sequence !== 'number' || typeof value.screen !== 'string'
            || !isTerminalInfo(value.info)) throw new Error('Invalid terminal snapshot')
          const frame: TerminalFrame = { type: 'snapshot', sequence: value.sequence, screen: value.screen, info: value.info }
          if (this.sequence !== undefined || !Number.isSafeInteger(frame.sequence)) throw new Error('Invalid terminal snapshot')
          this.sequence = frame.sequence
          await this.render(frame.screen, true)
          this.updateState(frame.info)
        } else if (value.type === 'output') {
          if (!('sequence' in value) || !('data' in value)
            || typeof value.sequence !== 'number' || typeof value.data !== 'string') throw new Error('Invalid terminal frame')
          const frame: TerminalFrame = { type: 'output', sequence: value.sequence, data: value.data }
          if (this.sequence === undefined || frame.sequence !== this.sequence + 1) throw new Error('Terminal output out of order')
          this.sequence = frame.sequence
          await this.render(frame.data, false)
        } else if (value.type === 'state') {
          if (!('info' in value) || !isTerminalInfo(value.info)) throw new Error('Invalid terminal frame')
          const frame: TerminalFrame = { type: 'state', info: value.info }
          this.updateState(frame.info)
        } else throw new Error('Invalid terminal frame')
      }
      if (!this.controller.signal.aborted) throw new Error('Terminal stream ended')
    } finally {
      this.writable = false
      this.controller.abort()
      await Promise.all([this.stream?.close().catch(() => undefined), this.retention?.close().catch(() => undefined)])
    }
  }

  write(data: string): Promise<void> {
    const bytes = new TextEncoder().encode(data).byteLength
    if (!this.writable || this.controller.signal.aborted || bytes > this.maxInputBytes || this.queuedBytes + bytes > 65536) {
      return Promise.reject(new Error('Terminal input unavailable'))
    }
    this.queuedBytes += bytes
    const operation = this.writes.then(async () => {
      if (!this.writable || this.controller.signal.aborted) throw new Error('Terminal detached')
      await this.tools.writeTerminal(this.sessionId, this.terminalId, this.attachmentId, data)
    }).catch(error => {
      this.dispose()
      throw error
    }).finally(() => { this.queuedBytes -= bytes })
    this.writes = operation.catch(() => undefined)
    return operation
  }

  async resize(cols: number, rows: number): Promise<void> {
    if (!this.writable || this.controller.signal.aborted) return
    await this.tools.resizeTerminal(this.sessionId, this.terminalId, this.attachmentId, cols, rows)
  }

  dispose(): void {
    this.writable = false
    this.controller.abort()
    void this.stream?.close().catch(() => undefined)
    void this.retention?.close().catch(() => undefined)
  }

  private updateState(info: TerminalInfo): void {
    if (info?.id !== this.terminalId) throw new Error('Unexpected terminal identity')
    this.writable = !this.controller.signal.aborted && this.sequence !== undefined && info.state === 'running'
      && info.controllerId === this.attachmentId
    this.state(info, this.writable)
  }
}
