import type { Translate } from './client-locale.js'
import type { StatusFeed } from './status-stream.js'
import { CONTROL_RPC_PREFIX } from './control-route.js'
import { formatWorkspaceUploadBytes } from '@ds-harness-remote/protocol/format'

type Fetch = typeof globalThis.fetch

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Transport safety ceiling; the Host enforces its configured attachment limits. */
export const REMOTE_UPLOAD_MAX_BYTES = 192 * 1024 * 1024

export interface UploadService {
  post(request: { path: string; body: BodyInit; headers?: Record<string, string>; signal?: AbortSignal }): Promise<{ status: number; body: string }>
}

export function installRemoteUploadCarrier(service: UploadService,
  feed: Pick<StatusFeed<{ mode: string; controlUnavailable?: boolean }>, 'subscribe'>, original: Fetch, baseUrl: string, t?: Translate): () => void {
  const upload = createRemoteUploadFetch(original, baseUrl, t)
  let previous: UploadService['post'] | undefined
  const post: UploadService['post'] = async request => {
    const response = await upload(request.path, { method: 'POST', body: request.body, headers: request.headers,
      signal: request.signal, ...(request.body instanceof ReadableStream ? { duplex: 'half' } : {}) })
    return { status: response.status, body: await response.text() }
  }
  const restore = () => {
    if (previous !== undefined && service.post === post) service.post = previous
    previous = undefined
  }
  const unsubscribe = feed.subscribe(status => {
    if (status.controlUnavailable) return
    if (status.mode === 'local') restore()
    if (status.mode === 'remote' && previous === undefined) {
      previous = service.post
      service.post = post
    }
  })
  return () => { unsubscribe(); restore() }
}

export function createRemoteUploadFetch(original: Fetch, baseUrl: string, t?: Translate): Fetch {
  let sequence = 0
  const control = async (method: string, payload: unknown, signal: AbortSignal) => {
    const rpcId = `remote-upload-${++sequence}`
    const response = await original(new URL(`${CONTROL_RPC_PREFIX.slice(1)}/${method}`, baseUrl), {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId, method, payload }), signal,
    })
    if (!response.ok) throw new Error(`Remote upload control failed (HTTP ${response.status}).`)
    const envelopeRaw: unknown = await response.json()
    const envelope = isRecord(envelopeRaw) ? envelopeRaw : {}
    const result = isRecord(envelope.result) ? envelope.result : undefined
    const error = result !== undefined && isRecord(result.error) ? result.error : undefined
    const details = error !== undefined && isRecord(error.details) ? error.details : undefined
    if (envelope.type !== 'server-response' || envelope.rpcId !== rpcId || result?.ok !== true) {
      const bytes = details?.uploadLimitBytes
      if (t && envelope.rpcId === rpcId && typeof bytes === 'number' && Number.isSafeInteger(bytes) && bytes > 0) {
        const size = formatWorkspaceUploadBytes(bytes)
        throw new Error(t(details?.relay ? 'relayUploadTooLarge' : 'uploadTooLarge', { size }))
      }
      const message = error !== undefined && typeof error.message === 'string'
        ? error.message
        : 'Remote upload requires an updated Host plugin.'
      throw new Error(message)
    }
    return result?.value
  }
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), baseUrl)
    const target = new URL('api/session/uploadFileBinary', baseUrl)
    if (url.origin !== target.origin || url.pathname !== target.pathname) return original(input, init)
    const source = input instanceof Request ? input : undefined
    if ((init?.method ?? source?.method ?? 'GET').toUpperCase() !== 'POST') return original(input, init)
    const signal = AbortSignal.any([init?.signal ?? source?.signal ?? new AbortController().signal, AbortSignal.timeout(60_000)])
    const rawStatus: unknown = await control('status', {}, signal)
    if (!isRecord(rawStatus)) throw new Error('Remote Host status is invalid.')
    const mode = rawStatus.mode
    const connected = rawStatus.connected
    const backend = rawStatus.backend
    if (typeof mode !== 'string' || typeof connected !== 'boolean' || (backend !== undefined && typeof backend !== 'string')) {
      throw new Error('Remote Host status is invalid.')
    }
    const statusTarget = rawStatus.target
    const targetDeviceId = isRecord(statusTarget) && typeof statusTarget.deviceId === 'string' ? statusTarget.deviceId : undefined
    if (mode !== 'remote' || !connected) throw new Error('Remote Host is disconnected. Reconnect before uploading a file.')
    const sessionId = url.searchParams.get('sessionId')
    const mediaType = url.searchParams.get('mediaType')
    if (!sessionId || (mediaType !== null && !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(mediaType))) {
      throw new Error('A Session and a supported image media type, when provided, are required.')
    }
    if (backend !== undefined && backend !== 'harness') {
      const prefix = backend === 'antigravity' ? 'acp' : backend
      if (!sessionId.startsWith(prefix + ':')) throw new Error('The selected upload backend changed.')
    }
    // Read incrementally so even an unbounded stream cannot exhaust the client.
    const request = source ? new Request(source, init) : new Request(url, init)
    const reader = request.body?.getReader()
    const abortRead = () => { void reader?.cancel(signal.reason).catch(() => {}) }
    signal.addEventListener('abort', abortRead, { once: true })
    const chunks: Uint8Array[] = []
    let size = 0
    try {
      while (reader !== undefined) {
        signal.throwIfAborted()
        const next = await reader.read()
        if (next.done) break
        size += next.value.byteLength
        if (size > REMOTE_UPLOAD_MAX_BYTES) throw new Error('Remote upload exceeds the Remote transfer safety limit.')
        chunks.push(next.value)
      }
    } finally {
      signal.removeEventListener('abort', abortRead)
      await reader?.cancel().catch(() => {})
      reader?.releaseLock()
    }
    signal.throwIfAborted()
    let binary = ''
    for (const chunk of chunks) for (let i = 0; i < chunk.length; i += 0x8000) binary += String.fromCharCode(...chunk.subarray(i, i + 0x8000))
    const rawResult: unknown = await control('plugin.route', { route: 'api/session/uploadFileBinary', targetDeviceId, backend, body: {
      endpoint: mediaType === null ? 'file' : 'image', payload: { sessionId, ...(mediaType === null ? {} : { mediaType }), data: btoa(binary),
        ...(url.searchParams.has('name') ? { name: url.searchParams.get('name') } : {}) },
    } }, signal)
    if (!isRecord(rawResult) || typeof rawResult.status !== 'number' || !Number.isInteger(rawResult.status)
      || rawResult.status < 100 || rawResult.status > 599) {
      throw new Error('Remote upload response is invalid.')
    }
    return new Response(JSON.stringify(rawResult.json), { status: rawResult.status, headers: { 'content-type': 'application/json' } })
  }
}
