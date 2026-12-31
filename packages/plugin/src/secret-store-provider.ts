import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import {
  FileSecretStore,
  SafeStorageSecretStore,
  SecretStoreUnavailableError,
  type SafeStorageLike,
  type SecretStore,
} from './secret-store.js'

export type SecretStoreMode = 'off' | 'file' | 'auto' | 'system'

export interface ResolveSecretStoreOptions {
  env?: NodeJS.ProcessEnv
  directory?: string
  safeStorage?: SafeStorageLike
}

let defaultSecretStore: SecretStore | undefined

function isSafeStorageLike(value: unknown): value is SafeStorageLike {
  return typeof value === 'object' && value !== null
    && 'isEncryptionAvailable' in value && typeof value.isEncryptionAvailable === 'function'
    && 'encryptString' in value && typeof value.encryptString === 'function'
    && 'decryptString' in value && typeof value.decryptString === 'function'
}

/** The process-wide store selected explicitly at a Host/CLI entrypoint. */
export function getDefaultSecretStore(): SecretStore | undefined {
  return defaultSecretStore
}

export function setDefaultSecretStore(store: SecretStore | undefined): void {
  defaultSecretStore = store
}

export function secretStoreMode(env: NodeJS.ProcessEnv = process.env): SecretStoreMode {
  const raw = (env.DSH_REMOTE_SECRET_STORE ?? '').trim().toLowerCase()
  if (raw === '' || raw === 'off' || raw === '0' || raw === 'false') return 'off'
  if (raw === 'file') return 'file'
  if (raw === 'auto' || raw === '1' || raw === 'true') return 'auto'
  if (raw === 'system' || raw === 'os') return 'system'
  throw new Error('DSH_REMOTE_SECRET_STORE must be one of off, file, auto, or system.')
}

export function defaultSecretStoreDirectory(options: ResolveSecretStoreOptions = {}): string {
  if (options.directory !== undefined) return options.directory
  const env = options.env ?? process.env
  const configured = env.DSH_REMOTE_STORAGE_HOME
  const home = configured !== undefined && isAbsolute(configured)
    ? configured
    : env.DSH_HOME || join(homedir(), '.dsh')
  return join(home, '.ds-harness-remote-secrets')
}

/**
 * Resolve the explicitly requested storage mode. Mode `off` preserves legacy
 * plaintext files; `auto` uses OS encryption when available and otherwise
 * selects the explicit file fallback. `system` never falls back.
 */
export function resolveDefaultSecretStore(options: ResolveSecretStoreOptions = {}): SecretStore | undefined {
  const env = options.env ?? process.env
  const mode = secretStoreMode(env)
  if (mode === 'off') return undefined
  const fileStore = new FileSecretStore(options.directory ?? defaultSecretStoreDirectory(options))
  if (mode === 'file') return fileStore

  const safeStorage = options.safeStorage ?? loadElectronSafeStorage()
  if (safeStorage?.isEncryptionAvailable() === true) {
    return new SafeStorageSecretStore(safeStorage, fileStore)
  }
  if (mode === 'system') {
    throw new SecretStoreUnavailableError('Electron safeStorage is unavailable for DSH_REMOTE_SECRET_STORE=system.')
  }
  return fileStore
}

export function configureDefaultSecretStore(options: ResolveSecretStoreOptions = {}): SecretStore | undefined {
  const store = resolveDefaultSecretStore(options)
  defaultSecretStore = store
  return store
}

/**
 * Load Electron's main-process safeStorage without statically bundling it.
 * The indirect request keeps esbuild from trying to resolve Electron in a
 * Node-only build or in a client bundle.
 */
export function loadElectronSafeStorage(): SafeStorageLike | undefined {
  const electronVersion: unknown = Reflect.get(process.versions, 'electron')
  if (typeof electronVersion !== 'string') return undefined
  try {
    const request = ['electron'].join('')
    const electron: unknown = createRequire(import.meta.url)(request)
    if (typeof electron !== 'object' || electron === null || !('safeStorage' in electron)) return undefined
    return isSafeStorageLike(electron.safeStorage) ? electron.safeStorage : undefined
  } catch {
    return undefined
  }
}
