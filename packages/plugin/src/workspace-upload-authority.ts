import { isValidAcpBackendId } from './acp/method-policy.js'
import { parseCodexSessionId } from './codex/session-id.js'
import { RpcError } from './safe-error.js'
import type { LocalTypertGateway } from './typert-gateway-contract.js'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Resolve a session workspace root only through backend authority; never accept a Client cwd/path. */
export function resolveSessionWorkspaceRoot(
  gateway: LocalTypertGateway | undefined,
  supportsHarnessSessions: () => boolean,
  codex: (threadId: string) => Promise<string | undefined>,
  acp: (publicId: string, signal?: AbortSignal) => string | Promise<string | undefined>,
  unavailableError: () => RpcError = unavailable,
  lookupHarnessSessionRoot?: (sessionId: string, signal: AbortSignal) => Promise<string | undefined>,
): (sessionId: string, signal: AbortSignal) => Promise<string | undefined> {
  return async (sessionId, signal) => {
    signal.throwIfAborted()
    if (sessionId.startsWith('codex:')) {
      const parsed = parseCodexSessionId(sessionId)
      if (!parsed) throw unavailableError()
      return codex(parsed.threadId)
    }
    const colonIndex = sessionId.indexOf(':')
    if (colonIndex > 0) {
      const prefix = sessionId.slice(0, colonIndex)
      if (
        prefix === 'acp'
        || (
          prefix !== 'codex'
          && prefix !== 'harness'
          && prefix === prefix.trim()
          && isValidAcpBackendId(prefix)
        )
      ) {
        return acp(sessionId, signal)
      }
    }
    if (!gateway?.supportsCarrier || !supportsHarnessSessions()) throw unavailableError()
    if (lookupHarnessSessionRoot !== undefined) {
      const root = await lookupHarnessSessionRoot(sessionId, signal)
      signal.throwIfAborted()
      return root
    }
    // The official authenticated Peer filters this list by session visibility.
    const result = await gateway.dispatch('session/list', { args: { _request: {} } }, signal)
    signal.throwIfAborted()
    const value = result.ok ? result.value : undefined
    if (!isRecord(value) || !Array.isArray(value.items)) return undefined
    const item = value.items.find(entry => isRecord(entry) && entry.sessionId === sessionId)
    return isRecord(item) && typeof item.cwd === 'string' ? item.cwd : undefined
  }
}

/** Resolve only through backend authority; never accept a Client cwd/path. */
export function workspaceUploadRootResolver(
  gateway: LocalTypertGateway | undefined,
  supportsHarnessSessions: () => boolean,
  codex: (threadId: string) => Promise<string | undefined>,
  acp: (publicId: string, signal?: AbortSignal) => string | Promise<string | undefined>,
  lookupHarnessSessionRoot?: (sessionId: string, signal: AbortSignal) => Promise<string | undefined>,
): (sessionId: string, signal: AbortSignal) => Promise<string | undefined> {
  return resolveSessionWorkspaceRoot(gateway, supportsHarnessSessions, codex, acp, unavailable, lookupHarnessSessionRoot)
}

function unavailable() {
  return new RpcError('UPLOAD_WORKSPACE_UNAVAILABLE', 'The session workspace is unavailable.')
}
