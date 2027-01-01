import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { SafeCodedError } from './safe-error.js'

/** Minimal secret store contract shared by file fallback and OS keychain adapters. */
export interface SecretStore {
  readonly kind: 'os' | 'file' | 'memory'
  get(key: string): Promise<string | undefined>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}

export class SecretStoreUnavailableError extends SafeCodedError<'SECRET_STORE_UNAVAILABLE'> {
  constructor(message = 'The system credential store is unavailable.') {
    super('SECRET_STORE_UNAVAILABLE', message)
  }
}

export class SecretStoreInvalidError extends SafeCodedError<'SECRET_STORE_INVALID'> {
  constructor(message = 'The stored credential is unreadable.') {
    super('SECRET_STORE_INVALID', message)
  }
}

export interface SafeStorageLike {
  isEncryptionAvailable(): boolean
  encryptString(plainText: string): Buffer
  decryptString(encrypted: Buffer): string
}

function assertKey(key: string): void {
  if (key.length === 0 || key.includes('\0')) throw new SecretStoreInvalidError('The credential key is invalid.')
}

const RETRYABLE_REPLACE_CODES = new Set(['EPERM', 'EACCES', 'EBUSY', 'EEXIST'])

async function replaceFile(temporary: string, path: string): Promise<void> {
  let lastError: unknown
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      await rename(temporary, path)
      return
    } catch (error) {
      const code = error !== null && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
        ? error.code
        : undefined
      if (!RETRYABLE_REPLACE_CODES.has(code ?? '')) throw error
      lastError = error
      await new Promise(resolve => setTimeout(resolve, 25 * 2 ** attempt))
    }
  }
  throw lastError
}

async function atomicWrite(path: string, value: string): Promise<void> {
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`
  await writeFile(temporary, value, { encoding: 'utf8', mode: 0o600, flag: 'wx' })
  try {
    await replaceFile(temporary, path)
  } catch (error) {
    await rm(temporary, { force: true })
    throw error
  }
}

/** Process-local implementation used by tests and short-lived non-persistent contexts. */
export class MemorySecretStore implements SecretStore {
  readonly kind = 'memory' as const
  private readonly values = new Map<string, string>()

  async get(key: string): Promise<string | undefined> {
    assertKey(key)
    return this.values.get(key)
  }

  async set(key: string, value: string): Promise<void> {
    assertKey(key)
    this.values.set(key, value)
  }

  async remove(key: string): Promise<void> {
    assertKey(key)
    this.values.delete(key)
  }
}

/**
 * Explicit compatibility fallback for CLI/TUI and headless runtimes without a
 * system keychain. It is still plaintext at rest; callers must surface `kind`.
 */
export class FileSecretStore implements SecretStore {
  readonly kind = 'file' as const

  constructor(readonly directory: string) {}

  private path(key: string): string {
    assertKey(key)
    return join(this.directory, `${createHash('sha256').update(key).digest('hex')}.secret`)
  }

  async get(key: string): Promise<string | undefined> {
    try {
      return await readFile(this.path(key), 'utf8')
    } catch (error) {
      if (error !== null && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return undefined
      throw error
    }
  }

  async set(key: string, value: string): Promise<void> {
    await mkdir(this.directory, { recursive: true, mode: 0o700 })
    await atomicWrite(this.path(key), value)
  }

  async remove(key: string): Promise<void> {
    await rm(this.path(key), { force: true })
  }
}

/**
 * Adapter over Electron safeStorage (DPAPI, Keychain, or Secret Service). The
 * OS-backed ciphertext is persisted through a supplied backing store.
 */
export class SafeStorageSecretStore implements SecretStore {
  readonly kind = 'os' as const

  constructor(
    private readonly safeStorage: SafeStorageLike,
    private readonly backing: SecretStore,
  ) {}

  private assertAvailable(): void {
    if (!this.safeStorage.isEncryptionAvailable()) throw new SecretStoreUnavailableError()
  }

  async get(key: string): Promise<string | undefined> {
    this.assertAvailable()
    const encoded = await this.backing.get(key)
    if (encoded === undefined) return undefined
    try {
      const ciphertext = Buffer.from(encoded, 'base64')
      if (ciphertext.toString('base64') !== encoded) throw new SecretStoreInvalidError()
      return this.safeStorage.decryptString(ciphertext)
    } catch (error) {
      if (error instanceof SecretStoreInvalidError) throw error
      throw new SecretStoreInvalidError()
    }
  }

  async set(key: string, value: string): Promise<void> {
    this.assertAvailable()
    let ciphertext: Buffer
    try {
      ciphertext = this.safeStorage.encryptString(value)
    } catch {
      throw new SecretStoreUnavailableError('The system credential store could not encrypt the credential.')
    }
    await this.backing.set(key, ciphertext.toString('base64'))
  }

  async remove(key: string): Promise<void> {
    await this.backing.remove(key)
  }
}
