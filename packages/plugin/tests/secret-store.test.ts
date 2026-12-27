import { mkdtemp, readdir, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  FileSecretStore,
  MemorySecretStore,
  SafeStorageSecretStore,
  SecretStoreInvalidError,
  SecretStoreUnavailableError,
} from '../src/secret-store.js'

const directories: string[] = []

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-secret-store-'))
  directories.push(directory)
  return directory
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map(directory => rm(directory, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 100,
  })))
})

class FakeSafeStorage {
  available = true

  isEncryptionAvailable(): boolean {
    return this.available
  }

  encryptString(plainText: string): Buffer {
    return Buffer.from(Buffer.from(plainText, 'utf8').map(byte => byte ^ 0xa5))
  }

  decryptString(encrypted: Buffer): string {
    return Buffer.from(encrypted.map(byte => byte ^ 0xa5)).toString('utf8')
  }
}

describe('SecretStore abstraction', () => {
  it('round-trips values and isolates keys in the memory store', async () => {
    const store = new MemorySecretStore()
    await store.set('server-a/device-a', 'first')
    await store.set('server-a/device-b', 'second')

    expect(await store.get('server-a/device-a')).toBe('first')
    expect(await store.get('server-a/device-b')).toBe('second')
    await store.remove('server-a/device-a')
    expect(await store.get('server-a/device-a')).toBeUndefined()
    expect(await store.get('server-a/device-b')).toBe('second')
  })

  it('persists a file fallback without exposing the key in a filename', async () => {
    const directory = await temporaryDirectory()
    const store = new FileSecretStore(directory)
    const key = 'ds-harness-remote.host.identity.privateKey.device-a'

    await store.set(key, 'private-value')
    expect(await store.get(key)).toBe('private-value')
    expect(await new FileSecretStore(directory).get(key)).toBe('private-value')

    const entries = await readdir(directory)
    expect(entries).toHaveLength(1)
    expect(entries[0]).not.toContain('device-a')
    expect(entries[0]).toMatch(/^[0-9a-f]{64}\.secret$/)
    if (process.platform !== 'win32') {
      expect((await stat(join(directory, entries[0]!))).mode & 0o777).toBe(0o600)
    }

    await store.set(key, 'replacement')
    expect(await store.get(key)).toBe('replacement')
    expect(await readdir(directory)).toHaveLength(1)
    await store.remove(key)
    expect(await store.get(key)).toBeUndefined()
  })

  it('encrypts values through the safeStorage adapter and stores only ciphertext', async () => {
    const safeStorage = new FakeSafeStorage()
    const backing = new MemorySecretStore()
    const store = new SafeStorageSecretStore(safeStorage, backing)
    const key = 'ds-harness-remote.host.credentials.refreshToken.server.device'
    const value = 'refresh-token-value'

    await store.set(key, value)
    expect(await store.get(key)).toBe(value)
    const stored = await backing.get(key)
    expect(stored).toBeDefined()
    expect(stored).not.toBe(value)
    expect(Buffer.from(stored!, 'base64').toString('utf8')).not.toContain(value)
    await store.remove(key)
    expect(await backing.get(key)).toBeUndefined()
  })

  it('fails closed when the system store is unavailable', async () => {
    const safeStorage = new FakeSafeStorage()
    safeStorage.available = false
    const store = new SafeStorageSecretStore(safeStorage, new MemorySecretStore())

    await expect(store.get('key')).rejects.toBeInstanceOf(SecretStoreUnavailableError)
    await expect(store.set('key', 'value')).rejects.toMatchObject({ code: 'SECRET_STORE_UNAVAILABLE' })
  })

  it('rejects corrupt or non-canonical ciphertext instead of returning plaintext', async () => {
    const safeStorage = new FakeSafeStorage()
    const backing = new MemorySecretStore()
    const store = new SafeStorageSecretStore(safeStorage, backing)

    await backing.set('key', 'not-base64***')
    await expect(store.get('key')).rejects.toBeInstanceOf(SecretStoreInvalidError)
  })
})
