import {
  createRpcError,
  createRpcResponse,
  type RemoteMessage,
  type RpcErrorPayload,
} from '@ds-harness-remote/protocol'
import { z } from 'zod'
import { normalizeRpcRouterOptions, type PositionalRpcRouterArgs } from './rpc-router/options.js'
import { buildRouteRegistry } from './rpc-router/registry.js'
import {
  type NormalizedRpcRouterDeps,
  type RouteHandler,
  type RpcRouterOptions,
} from './rpc-router/types.js'
import { RpcError, safeErrorCode, workspaceFileFailureReason } from './safe-error.js'

export { RpcError } from './safe-error.js'
export { HOST_CAPABILITIES, type RemoteCompactionRoute, type RpcRouterOptions } from './rpc-router/types.js'

const wireRequestSchema = z.object({ method: z.string().min(1), params: z.unknown() }).strict()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export class RpcRouter {
  private active = 0
  private readonly deps: NormalizedRpcRouterDeps
  private readonly routes: Map<string, RouteHandler>

  constructor(options?: RpcRouterOptions)
  constructor(...args: PositionalRpcRouterArgs)
  constructor(first?: RpcRouterOptions | number, ...rest: unknown[]) {
    this.deps = normalizeRpcRouterOptions(first, ...rest)
    this.routes = buildRouteRegistry(this.deps)
  }

  async closePeerStreams(): Promise<void> {
    this.deps.lanWeb?.dispose()
    this.deps.attention?.close()
    this.deps.loopback?.closeAll()
    this.deps.sessionTransfer?.close()
    // Buffered borrower streams die with the connection.
    this.deps.modelShare?.closeAll()
    this.deps.pluginStream?.closeAll()
    await Promise.all([
      this.deps.harnessRemote?.closeAll(),
      this.deps.codex?.closeAll(),
      this.deps.acp?.closeAll(),
      this.deps.workspaceUpload?.closeAll(),
      this.deps.lanUpload?.closeAll(),
      this.deps.transportUpgrade?.closeAll(),
      this.deps.dshWeb?.dispose(),
      this.deps.workspaceGit?.closeAll(),
    ])
  }

  async handle(message: RemoteMessage): Promise<RemoteMessage> {
    if (message.type !== 'rpc.request') {
      return createRpcError(message.id, 'INVALID_MESSAGE', 'Only RPC requests are accepted on the Host business channel.')
    }
    const parsedPayload = wireRequestSchema.safeParse(message.payload)
    if (!parsedPayload.success) return createRpcError(message.id, 'INVALID_MESSAGE', 'The RPC request payload is invalid.')
    if (!this.routes.has(parsedPayload.data.method)) {
      return createRpcError(message.id, 'METHOD_NOT_FOUND', 'The requested method does not exist.')
    }
    const method = parsedPayload.data.method
    const params = parsedPayload.data.params
    if (this.active >= this.deps.maxPending) {
      return createRpcError(message.id, 'RATE_LIMITED', 'Too many Host requests are already pending.', undefined, true)
    }
    this.active += 1
    const startedAt = performance.now()
    try {
      const result = await this.invoke(method, params)
      const subMethod = !method.startsWith('session.transfer.')
        && isRecord(params) && typeof params.method === 'string'
        ? params.method
        : undefined
      const endpoint = safeLogEndpoint(method, params)
      this.deps.logger?.info('host rpc ok', {
        method,
        ...(subMethod ? { subMethod } : {}),
        ...(endpoint ? { endpoint } : {}),
        durationMs: Math.round(performance.now() - startedAt),
      })
      return createRpcResponse(message.id, result)
    } catch (error: unknown) {
      const response = errorResponse(message.id, error)
      const failedEndpoint = safeLogEndpoint(method, params)
      const reason = workspaceFileFailureReason(error)
      this.deps.logger?.warn('host rpc failed', {
        method,
        ...(failedEndpoint ? { endpoint: failedEndpoint } : {}),
        durationMs: Math.round(performance.now() - startedAt),
        code: response.payload.code,
        retryable: response.payload.retryable,
        ...(reason === undefined ? {} : { reason }),
      })
      return response
    } finally {
      this.active -= 1
    }
  }

  private async invoke(method: string, params: unknown): Promise<unknown> {
    const handler = this.routes.get(method)
    if (!handler) {
      throw new RpcError('METHOD_NOT_FOUND', 'The requested method does not exist.')
    }
    return handler(params)
  }
}

const LOGGED_ENDPOINT_METHODS = new Set([
  'harness.remote.call',
  'harness.remote.stream.open',
])

function safeLogEndpoint(method: string, params: unknown): string | undefined {
  if (!LOGGED_ENDPOINT_METHODS.has(method)) {
    return undefined
  }
  const endpoint = isRecord(params) ? params.endpoint : undefined
  return typeof endpoint === 'string' && endpoint.length > 0 ? endpoint : undefined
}

function errorResponse(requestId: string, error: unknown): RemoteMessage<RpcErrorPayload> {
  const code = safeErrorCode(error)
  if (error instanceof RpcError) return createRpcError(requestId, code, error.message, error.details, error.retryable)
  return createRpcError(
    requestId,
    code,
    code === 'INVALID_MESSAGE' ? 'The RPC parameters are invalid.' : 'The Host could not complete the request.',
  )
}
