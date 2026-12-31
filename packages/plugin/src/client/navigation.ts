import type { RemoteWorkspaceSelection, WorkspacesClientServiceLike } from './types.js'

export const pendingWorkspaceSelectionKey = 'dsh-remote:pending-workspace-selection'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Keep a stored target session when the Host pending selection omitted or replaced it. */
export function mergePendingWorkspaceSelection(
  host: RemoteWorkspaceSelection | undefined,
  stored: RemoteWorkspaceSelection | undefined,
): RemoteWorkspaceSelection | undefined {
  if (host === undefined) return stored
  if (stored === undefined) return host
  if (host.targetDeviceId !== stored.targetDeviceId || host.workspaceId !== stored.workspaceId) return host
  if (host.backend !== undefined && stored.backend !== undefined && host.backend !== stored.backend) return host
  if (typeof stored.sessionId !== 'string' || stored.sessionId.length === 0) return host
  return {
    ...host,
    sessionId: stored.sessionId,
    ...(stored.notification ? { notification: stored.notification } : {}),
    ...(host.backend === undefined && stored.backend !== undefined ? { backend: stored.backend } : {}),
  }
}

export function storedWorkspaceSelection(): RemoteWorkspaceSelection | undefined {
  const raw = window.sessionStorage.getItem(pendingWorkspaceSelectionKey)
  if (raw === null) return undefined
  try {
    const value: unknown = JSON.parse(raw)
    if (!isRecord(value)) throw new Error('invalid')
    const targetDeviceId = value.targetDeviceId
    const workspaceId = value.workspaceId
    if (typeof targetDeviceId !== 'string' || typeof workspaceId !== 'string') throw new Error('invalid')
    const backend = value.backend
    if (backend !== undefined
      && backend !== 'harness'
      && backend !== 'codex'
      && (typeof backend !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,31}$/i.test(backend) || backend.toLowerCase() === 'acp')) throw new Error('invalid')
    const sessionId = value.sessionId
    if (sessionId !== undefined && typeof sessionId !== 'string') throw new Error('invalid')
    let notification: RemoteWorkspaceSelection['notification']
    if (value.notification !== undefined) {
      if (!isRecord(value.notification)) throw new Error('invalid')
      const id = value.notification.id
      const updatedAt = value.notification.updatedAt
      if (typeof id !== 'string' || !id || id.length > 256 || !sessionId
        || (updatedAt !== undefined && !Number.isSafeInteger(updatedAt))) throw new Error('invalid')
      notification = { id, ...(typeof updatedAt === 'number' ? { updatedAt } : {}) }
    }
    return {
      targetDeviceId,
      workspaceId,
      ...(typeof backend === 'string' ? { backend } : {}),
      ...(typeof sessionId === 'string' ? { sessionId } : {}),
      ...(notification === undefined ? {} : { notification }),
    }
  } catch {
    window.sessionStorage.removeItem(pendingWorkspaceSelectionKey)
    return undefined
  }
}

export function workspacesReady(snapshot: ReturnType<WorkspacesClientServiceLike['list']['getSnapshot']>): boolean {
  return snapshot.baselinesReady === true || snapshot.phase === 'ready'
}
