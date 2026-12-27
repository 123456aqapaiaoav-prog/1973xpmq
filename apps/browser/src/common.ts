import type { RemoteHost } from './types.js'

/** Full serializable launcher state pushed from the service worker to the popup. */
export interface AppSettings { serverUrl: string }
export interface AppState {
  settings?: AppSettings
  authorized: boolean
  account?: string
  hosts: RemoteHost[]
  refreshing: boolean
  openingHostId?: string
  notice?: string
  authorizationBusy: boolean
  authorizationError?: string
}

export const emptyState: AppState = {
  authorized: false,
  hosts: [],
  refreshing: false,
  authorizationBusy: false,
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isRemoteHost(value: unknown): value is RemoteHost {
  return isRecord(value)
    && typeof value.deviceId === 'string'
    && typeof value.name === 'string'
    && typeof value.platform === 'string'
    && typeof value.online === 'boolean'
    && (value.lastSeenAt === undefined || typeof value.lastSeenAt === 'number')
    && (value.harnessVersion === undefined || typeof value.harnessVersion === 'string')
}

export function isAppState(value: unknown): value is AppState {
  if (!isRecord(value)) return false
  if (typeof value.authorized !== 'boolean'
    || !Array.isArray(value.hosts)
    || !value.hosts.every(isRemoteHost)
    || typeof value.refreshing !== 'boolean'
    || typeof value.authorizationBusy !== 'boolean') return false
  if (value.settings !== undefined
    && (!isRecord(value.settings) || typeof value.settings.serverUrl !== 'string')) return false
  return (value.account === undefined || typeof value.account === 'string')
    && (value.openingHostId === undefined || typeof value.openingHostId === 'string')
    && (value.notice === undefined || typeof value.notice === 'string')
    && (value.authorizationError === undefined || typeof value.authorizationError === 'string')
}

export function relativeTime(value: number): string {
  const elapsed = Math.max(0, Date.now() - value)
  if (elapsed < 60_000) return 'now'
  if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)}m ago`
  if (elapsed < 86_400_000) return `${Math.floor(elapsed / 3_600_000)}h ago`
  return `${Math.floor(elapsed / 86_400_000)}d ago`
}
