import { connectionLog } from './connection-log'

interface ForegroundServiceModule {
  notifyTask(hostId: string, sessionId: string, title: string, body: string): void
  notifyAttention?(hostId: string, deepLinkUrl: string, tag: string, title: string, body: string): void
  clearAttentionAlerts?(hostId: string): Promise<void> | void
  start(): Promise<void>
  stop(): Promise<void>
  setStatus(status: string, hostName: string, hostId: string): Promise<void>
  setWorkspace(hostId: string, label: string): Promise<void>
  waitUntilStopped(lifetimeId: string): Promise<void>
  isIgnoringBatteryOptimizations?(): Promise<boolean>
  requestIgnoreBatteryOptimizations?(): Promise<boolean>
  updateLiveTask?(hostId: string, sessionId: string, badge: string, title: string, statusText: string, isWaitingInput: boolean, updatedAtMs: number, summary: string): Promise<void>
  updateLiveTaskV3?(hostId: string, url: string, badge: string, title: string, status: string, waiting: boolean, updatedAt: number, summary: string, extra: number, phase: string, startedAt: number, count: string): Promise<void>
  updateLiveTaskV2?(
    hostId: string,
    deepLinkUrl: string,
    badge: string,
    title: string,
    statusText: string,
    isWaitingInput: boolean,
    updatedAtMs: number,
    summary: string,
    extraCount: number,
  ): Promise<void>
  clearLiveTask?(): Promise<void>
}

function legacySessionIdFromDeepLink(deepLinkUrl: string): string {
  try {
    const parsed = new URL(deepLinkUrl)
    return parsed.searchParams.get('session') ?? ''
  } catch {
    return ''
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isReactNativeModule(value: unknown): value is typeof import('react-native') {
  return isRecord(value) && isRecord(value.NativeModules) && isRecord(value.Platform)
}

function isForegroundServiceModule(value: unknown): value is ForegroundServiceModule {
  return isRecord(value) && typeof value.notifyTask === 'function' && typeof value.start === 'function' && typeof value.stop === 'function'
}

function optionalNativeModule(rn: typeof import('react-native')): ForegroundServiceModule | undefined {
  const native: unknown = rn.NativeModules.DshRemoteForegroundService
  return isForegroundServiceModule(native) ? native : undefined
}

function reactNative(): typeof import('react-native') | undefined {
  // Keep Node/Vitest service tests independent from React Native's native
  // entrypoint. Metro resolves this require in the Android bundle.
  try {
    const rn: unknown = require('react-native')
    return isReactNativeModule(rn) ? rn : undefined
  } catch {
    return undefined
  }
}

function nativeModule(rn: typeof import('react-native')): ForegroundServiceModule {
  const native = optionalNativeModule(rn)
  if (native === undefined) throw new Error('Android connection service is missing. Rebuild and reinstall the APK.')
  return native
}

async function requestService(native: ForegroundServiceModule, phase: 'start' | 'stop'): Promise<void> {
  try {
    await native[phase]()
    connectionLog('foreground-service', { phase, outcome: 'completed' })
  } catch (error) {
    connectionLog('foreground-service', { phase, outcome: 'failed' })
    throw error
  }
}

/** iOS/web/Node skip this Android-only service; Android requires a rebuilt native module. */
export const foregroundService = {
  notifyTask(hostId: string, sessionId: string, title: string, body: string): void {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return
    nativeModule(rn).notifyTask(hostId, sessionId, title.slice(0, 100), body)
  },
  notifyAttention(hostId: string, deepLinkUrl: string, tag: string, title: string, body: string): void {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return
    const native = optionalNativeModule(rn)
    if (native === undefined) return
    const safeTitle = title.slice(0, 100)
    if (typeof native.notifyAttention === 'function') {
      native.notifyAttention(hostId, deepLinkUrl, tag, safeTitle, body)
      return
    }
    native.notifyTask(hostId, legacySessionIdFromDeepLink(deepLinkUrl), safeTitle, body)
  },
  async clearAttentionAlerts(hostId: string): Promise<void> {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return
    try {
      const native = optionalNativeModule(rn)
      await native?.clearAttentionAlerts?.(hostId)
    } catch {
      // Best-effort clear; older APKs without clearAttentionAlerts safely no-op.
    }
  },
  async start(): Promise<void> {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return
    const native = nativeModule(rn)
    // Notification denial does not prohibit an FGS, but without this request
    // Android 13+ hides its notification from the drawer.
    if (Number(rn.Platform.Version) >= 33 && rn.AppState.currentState === 'active') {
      const permission = rn.PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      if (!await rn.PermissionsAndroid.check(permission)) await rn.PermissionsAndroid.request(permission)
    }
    await requestService(native, 'start')
  },
  async stop(): Promise<void> {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return
    await requestService(nativeModule(rn), 'stop')
  },
  async setStatus(status: 'connecting' | 'connected' | 'reconnecting', hostName = '', hostId = ''): Promise<void> {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return
    await nativeModule(rn).setStatus(status, hostName, hostId)
  },
  async setWorkspace(hostId: string, label: string): Promise<void> {
    const rn = reactNative()
    if (rn?.Platform.OS === 'android') await nativeModule(rn).setWorkspace(hostId, label)
  },
  async waitUntilStopped(lifetimeId: string): Promise<void> {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return
    await nativeModule(rn).waitUntilStopped(lifetimeId)
  },
  async isIgnoringBatteryOptimizations(): Promise<boolean> {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return false
    try {
      return (await nativeModule(rn).isIgnoringBatteryOptimizations?.()) ?? false
    } catch {
      return false
    }
  },
  async requestIgnoreBatteryOptimizations(): Promise<boolean> {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return true
    try {
      return (await nativeModule(rn).requestIgnoreBatteryOptimizations?.()) ?? false
    } catch {
      return false
    }
  },
  async updateLiveTask(
    hostId: string,
    sessionId: string,
    badge: string,
    title: string,
    statusText: string,
    isWaitingInput: boolean,
    updatedAtMs: number,
    summary: string,
  ): Promise<void> {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return
    try {
      const native = optionalNativeModule(rn)
      await native?.updateLiveTask?.(hostId, sessionId, badge, title, statusText, isWaitingInput, updatedAtMs, summary)
    } catch {
      // Best-effort live task update.
    }
  },
  async updateLiveTaskV2(
    hostId: string,
    deepLinkUrl: string,
    badge: string,
    title: string,
    statusText: string,
    isWaitingInput: boolean,
    updatedAtMs: number,
    summary: string,
    extraCount: number,
    details?: { phase: string; startedAtMs: number; countText: string },
  ): Promise<void> {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return
    const native = optionalNativeModule(rn)
    if (native === undefined) return
    if (details && typeof native.updateLiveTaskV3 === 'function') {
      await native.updateLiveTaskV3(hostId, deepLinkUrl, badge, title, statusText, isWaitingInput,
        updatedAtMs, summary, extraCount, details.phase, details.startedAtMs, details.countText)
      return
    }
    if (typeof native.updateLiveTaskV2 === 'function') {
      await native.updateLiveTaskV2(
        hostId,
        deepLinkUrl,
        badge,
        title,
        statusText,
        isWaitingInput,
        updatedAtMs,
        summary,
        Math.max(0, Math.floor(extraCount)),
      )
      return
    }
    await native.updateLiveTask?.(
      hostId,
      legacySessionIdFromDeepLink(deepLinkUrl),
      badge,
      title,
      statusText,
      isWaitingInput,
      updatedAtMs,
      summary,
    )
  },
  async clearLiveTask(): Promise<void> {
    const rn = reactNative()
    if (rn?.Platform.OS !== 'android') return
    try {
      const native = optionalNativeModule(rn)
      await native?.clearLiveTask?.()
    } catch {
      // Best-effort live task clear.
    }
  },
}

