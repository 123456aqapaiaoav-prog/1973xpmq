import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ServerCredentialStore, ServerCredentialsInvalidError, type ServerCredentials } from '../src/server-credentials.js'
import { MemorySecretStore, type SecretStore } from '../src/secret-store.js'

const directories: string[] = []

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-credential-secret-'))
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
  failRemove = false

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
    if (this.failRemove) throw new Error('secret store unavailable')
    this.entries.delete(key)
  }
}

function credentials(
  overrides: Partial<Omit<ServerCredentials, 'schemaVersion'>> = {},
): Omit<ServerCredentials, 'schemaVersion'> {
  return {
    serverUrl: 'https://example.com',
    deviceId: 'device-1',
    authorizationMethod: 'owned_device',
    accessToken: 'access-token-value-123456',
    accessTokenExpiresAt: Date.now() + 60_000,
    refreshToken: 'refresh-token-value-123456',
    refreshTokenExpiresAt: Date.now() + 60_000,
    ...overrides,
  }
}

describe('ServerCredentialStore secret storage', () => {
  it('persists the refresh token outside the credential file and reads it back', async () => {
    const directory = await temporaryDirectory()
    const secret = new FakeSecretStore()
    const store = new ServerCredentialStore(directory, { secretStore: secret })
    const saved = await store.save(credentials())

    expect(saved.refreshToken).toBe('refresh-token-value-123456')
    const raw = await readFile(join(directory, 'server-credentials.json'), 'utf8')
    expect(raw).not.toContain('refresh-token-value-123456')
    const file = JSON.parse(raw) as Record<string, unknown>
    expect(file.refreshToken).toBeUndefined()
    expect(file.secretStorage).toBe('os')
    expect(file.secretVersion).toBe(1)

    expect(secret.entries.size).toBe(1)
    const [[key, value]] = [...secret.entries]
    expect(key).toContain('ds-harness-remote.host.credentials.refreshToken.')
    expect(key).toContain('device-1')
    expect(value).toBe('refresh-token-value-123456')
    expect(await store.load('https://example.com', 'device-1')).toEqual(saved)
  })

  it('does not create a plaintext credential file when the secret store cannot persist', async () => {
    const directory = await temporaryDirectory()
    const secret = new FakeSecretStore()
    secret.failSet = true
    const store = new ServerCredentialStore(directory, { secretStore: secret })

    await expect(store.save(credentials())).rejects.toThrow(/stored in the system secret store/)
    expect(await readdir(directory)).not.toContain('server-credentials.json')
    expect(secret.entries.size).toBe(0)
  })

  it('fails closed instead of falling back to plaintext for a secret-backed file', async () => {
    const directory = await temporaryDirectory()
    const writer = new ServerCredentialStore(directory, { secretStore: new FakeSecretStore() })
    await writer.save(credentials())

    await expect(new ServerCredentialStore(directory).load('https://example.com', 'device-1'))
      .rejects.toBeInstanceOf(ServerCredentialsInvalidError)
    await expect(new ServerCredentialStore(directory, { secretStore: new FakeSecretStore('file') })
      .load('https://example.com', 'device-1')).rejects.toThrow(/different secret storage mode/)
  })

  it('migrates a legacy plaintext record under the refresh lock and is idempotent', async () => {
    const directory = await temporaryDirectory()
    await new ServerCredentialStore(directory).save(credentials())
    const legacy = JSON.parse(await readFile(join(directory, 'server-credentials.json'), 'utf8')) as Record<string, unknown>
    expect(legacy.refreshToken).toBe('refresh-token-value-123456')

    const secret = new FakeSecretStore()
    const store = new ServerCredentialStore(directory, { secretStore: secret })
    const loaded = await store.withRefreshLock(() => store.load('https://example.com', 'device-1'))
    expect(loaded?.refreshToken).toBe('refresh-token-value-123456')
    const migrated = JSON.parse(await readFile(join(directory, 'server-credentials.json'), 'utf8')) as Record<string, unknown>
    expect(migrated.refreshToken).toBeUndefined()
    expect(migrated.secretStorage).toBe('os')
    expect(secret.entries.size).toBe(1)

    await store.withRefreshLock(() => store.load('https://example.com', 'device-1'))
    expect(secret.entries.size).toBe(1)
  })

  it('leaves a legacy record intact when the secret store cannot be read', async () => {
    const directory = await temporaryDirectory()
    await new ServerCredentialStore(directory).save(credentials())
    const secret = new FakeSecretStore()
    secret.failGet = true
    const store = new ServerCredentialStore(directory, { secretStore: secret })

    const loaded = await store.withRefreshLock(() => store.load('https://example.com', 'device-1'))
    expect(loaded?.refreshToken).toBe('refresh-token-value-123456')
    const file = JSON.parse(await readFile(join(directory, 'server-credentials.json'), 'utf8')) as Record<string, unknown>
    expect(file.refreshToken).toBe('refresh-token-value-123456')
    expect(file.secretStorage).toBeUndefined()
  })

  it('leaves a legacy record intact when the secret store cannot be written', async () => {
    const directory = await temporaryDirectory()
    await new ServerCredentialStore(directory).save(credentials())
    const secret = new FakeSecretStore()
    secret.failSet = true
    const store = new ServerCredentialStore(directory, { secretStore: secret })

    const loaded = await store.withRefreshLock(() => store.load('https://example.com', 'device-1'))
    expect(loaded?.refreshToken).toBe('refresh-token-value-123456')
    const file = JSON.parse(await readFile(join(directory, 'server-credentials.json'), 'utf8')) as Record<string, unknown>
    expect(file.refreshToken).toBe('refresh-token-value-123456')
    expect(file.secretStorage).toBeUndefined()
    expect(secret.entries.size).toBe(0)
  })

  it('keeps server and device scopes separate', async () => {
    const secret = new FakeSecretStore()
    const storeA = new ServerCredentialStore(await temporaryDirectory(), { secretStore: secret })
    const storeB = new ServerCredentialStore(await temporaryDirectory(), { secretStore: secret })
    await storeA.save(credentials({
      serverUrl: 'https://a.example',
      deviceId: 'device-a',
      refreshToken: 'refresh-token-a-123456',
    }))
    await storeB.save(credentials({
      serverUrl: 'https://b.example',
      deviceId: 'device-b',
      refreshToken: 'refresh-token-b-123456',
    }))

    expect(secret.entries.size).toBe(2)
    expect((await storeA.load('https://a.example', 'device-a'))?.refreshToken).toBe('refresh-token-a-123456')
    expect((await storeB.load('https://b.example', 'device-b'))?.refreshToken).toBe('refresh-token-b-123456')
    expect(await storeA.load('https://b.example', 'device-b')).toBeUndefined()
  })

  it('removes the secret entry when credentials are cleared', async () => {
    const directory = await temporaryDirectory()
    const secret = new FakeSecretStore()
    const store = new ServerCredentialStore(directory, { secretStore: secret })
    await store.save(credentials())

    await store.clear()
    expect(secret.entries.size).toBe(0)
    expect(await readdir(directory)).not.toContain('server-credentials.json')
  })

  it('rejects an in-memory store for persistent credentials', async () => {
    const store = new ServerCredentialStore(await temporaryDirectory(), {
      secretStore: new MemorySecretStore(),
    })
    await expect(store.save(credentials())).rejects.toThrow(/persistent secret store/)
  })
})
