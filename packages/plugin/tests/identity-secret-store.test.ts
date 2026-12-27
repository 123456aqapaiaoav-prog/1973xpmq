import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  IdentityStore,
  assertOwnedRemoteStorage,
  initializeCleanDefaultIdentityDirectory,
  prepareDefaultIdentityDirectory,
} from '../src/identity-store.js'
import { ServerCredentialStore } from '../src/server-credentials.js'
import type { SecretStore } from '../src/secret-store.js'

const directories: string[] = []

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-identity-secret-'))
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

class FakeSecretStore implements SecretStore {
  readonly entries = new Map<string, string>()
  failGet = false
  failSet = false

  constructor(readonly kind: 'os' | 'file' = 'os') {}

  async get(key: string): Promise<string | undefined> {
    if (this.failGet) throw new Error('secret store unavailable')
    return this.entries.get(key)
  }

  async set(key: string, value: string): Promise<void> {
    if (this.failSet) throw new Error('secret store unavailable')
    this.entries.set(key, value)
  }

  async remove(key: string): Promise<void> {
    this.entries.delete(key)
  }
}

describe('IdentityStore secret storage', () => {
  it('creates a secret-backed identity without a device.key file', async () => {
    const directory = await temporaryDirectory()
    const secret = new FakeSecretStore()
    const store = new IdentityStore({ directory, role: 'host', secretStore: secret })
    const identity = await store.loadOrCreate('Secret Host')

    const record = JSON.parse(await readFile(join(directory, 'device.json'), 'utf8')) as Record<string, unknown>
    expect(record.secretStorage).toBe('os')
    expect(record.secretVersion).toBe(1)
    expect(record.privateKey).toBeUndefined()
    expect(existsSync(join(directory, 'device.key'))).toBe(false)
    expect(secret.entries.size).toBe(1)
    const [key, value] = [...secret.entries][0]!
    expect(key).toContain('ds-harness-remote.identity.privateKey.')
    expect(key).toContain(identity.deviceId)
    expect(value).toBe(identity.privateKey)
    expect(await store.loadExisting()).toEqual(identity)
  })

  it('fails closed for a marked identity without the matching secret store', async () => {
    const directory = await temporaryDirectory()
    const writer = new IdentityStore({
      directory,
      role: 'host',
      secretStore: new FakeSecretStore(),
    })
    await writer.loadOrCreate('Secret Host')

    await expect(new IdentityStore({ directory, role: 'host' }).loadExisting())
      .rejects.toThrow(/requires an available system secret store/)
    await expect(new IdentityStore({
      directory,
      role: 'host',
      secretStore: new FakeSecretStore('file'),
    }).loadExisting()).rejects.toThrow(/different secret storage mode/)
  })

  it('migrates device.key into the secret store and removes the legacy file', async () => {
    const directory = await temporaryDirectory()
    const legacy = new IdentityStore({ directory, role: 'host' })
    const original = await legacy.loadOrCreate('Migrating Host')
    expect(existsSync(join(directory, 'device.key'))).toBe(true)

    const secret = new FakeSecretStore()
    const store = new IdentityStore({ directory, role: 'host', secretStore: secret })
    const loaded = await store.loadOrCreate('Migrating Host')
    expect(loaded.deviceId).toBe(original.deviceId)
    expect(loaded.privateKey).toBe(original.privateKey)
    const record = JSON.parse(await readFile(join(directory, 'device.json'), 'utf8')) as Record<string, unknown>
    expect(record.secretStorage).toBe('os')
    expect(record.secretVersion).toBe(1)
    expect(existsSync(join(directory, 'device.key'))).toBe(false)
    expect(secret.entries.size).toBe(1)

    await store.loadOrCreate('Migrating Host')
    expect(secret.entries.size).toBe(1)
  })

  it('keeps a legacy identity when the secret store write fails', async () => {
    const directory = await temporaryDirectory()
    const legacy = new IdentityStore({ directory, role: 'host' })
    const original = await legacy.loadOrCreate('Fallback Host')
    const secret = new FakeSecretStore()
    secret.failSet = true
    const store = new IdentityStore({ directory, role: 'host', secretStore: secret })

    const loaded = await store.loadOrCreate('Fallback Host')
    expect(loaded).toEqual(original)
    expect(existsSync(join(directory, 'device.key'))).toBe(true)
    const record = JSON.parse(await readFile(join(directory, 'device.json'), 'utf8')) as Record<string, unknown>
    expect(record.secretStorage).toBeUndefined()
    expect(secret.entries.size).toBe(0)
  })

  it('removes the old private key when the identity is reset', async () => {
    const directory = await temporaryDirectory()
    const secret = new FakeSecretStore()
    const store = new IdentityStore({ directory, role: 'host', secretStore: secret })
    const first = await store.loadOrCreate('Reset Host')
    const firstKey = `ds-harness-remote.identity.privateKey.${first.deviceId}`
    expect(secret.entries.has(firstKey)).toBe(true)

    const second = await store.reset('Reset Host')
    expect(second.deviceId).not.toBe(first.deviceId)
    expect(secret.entries.has(firstKey)).toBe(false)
    expect(secret.entries.has(`ds-harness-remote.identity.privateKey.${second.deviceId}`)).toBe(true)
    expect(existsSync(join(directory, 'device.key'))).toBe(false)
    expect(secret.entries.size).toBe(1)
  })

  it('prepares the default storage with a secret-backed identity', async () => {
    const home = await temporaryDirectory()
    const secret = new FakeSecretStore()
    const options = { homeDirectory: home, env: {}, role: 'host' as const, secretStore: secret }
    await initializeCleanDefaultIdentityDirectory({ ...options, deviceName: 'Default Host' })
    const directory = await prepareDefaultIdentityDirectory(options)

    expect(existsSync(join(directory, 'device.key'))).toBe(false)
    const loaded = await new IdentityStore({ directory, role: 'host', secretStore: secret }).loadExisting()
    expect(loaded?.name).toBe('Default Host')
  })

  it('lets ownership validation verify a secret-backed identity and credentials', async () => {
    const directory = await temporaryDirectory()
    const secret = new FakeSecretStore()
    const identity = await new IdentityStore({ directory, role: 'host', secretStore: secret })
      .loadOrCreate('Owned Host')
    await new ServerCredentialStore(directory, { secretStore: secret }).save({
      serverUrl: 'https://example.com',
      deviceId: identity.deviceId,
      authorizationMethod: 'owned_device',
      accessToken: 'access-token-value-123456',
      accessTokenExpiresAt: Date.now() + 60_000,
      refreshToken: 'refresh-token-value-123456',
      refreshTokenExpiresAt: Date.now() + 60_000,
    })

    await expect(assertOwnedRemoteStorage(directory, { secretStore: secret })).resolves.toBeUndefined()
    await expect(assertOwnedRemoteStorage(directory)).rejects.toThrow()
  })
})
