import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { runCli } from '../src/cli.js'
import { IdentityStore } from '../src/identity-store.js'
import { ServerCredentialStore } from '../src/server-credentials.js'
import {
  FileSecretStore,
  MemorySecretStore,
  SecretStoreUnavailableError,
  type SafeStorageLike,
} from '../src/secret-store.js'
import {
  configureDefaultSecretStore,
  getDefaultSecretStore,
  resolveDefaultSecretStore,
  secretStoreMode,
  setDefaultSecretStore,
} from '../src/secret-store-provider.js'

const directories: string[] = []

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-secret-provider-'))
  directories.push(directory)
  return directory
}

afterEach(async () => {
  setDefaultSecretStore(undefined)
  await Promise.all(directories.splice(0).map(directory => rm(directory, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 100,
  })))
})

class FakeSafeStorage implements SafeStorageLike {
  available = true

  isEncryptionAvailable(): boolean {
    return this.available
  }

  encryptString(value: string): Buffer {
    return Buffer.from(Buffer.from(value, 'utf8').map(byte => byte ^ 0x5a))
  }

  decryptString(value: Buffer): string {
    return Buffer.from(value.map(byte => byte ^ 0x5a)).toString('utf8')
  }
}

describe('default SecretStore selection', () => {
  it('parses the explicit storage modes', () => {
    expect(secretStoreMode({})).toBe('off')
    expect(secretStoreMode({ DSH_REMOTE_SECRET_STORE: 'file' })).toBe('file')
    expect(secretStoreMode({ DSH_REMOTE_SECRET_STORE: 'auto' })).toBe('auto')
    expect(secretStoreMode({ DSH_REMOTE_SECRET_STORE: 'system' })).toBe('system')
    expect(() => secretStoreMode({ DSH_REMOTE_SECRET_STORE: 'invalid' })).toThrow(/off, file, auto, or system/)
  })

  it('uses the explicit file fallback without requiring Electron', async () => {
    const directory = await temporaryDirectory()
    const store = resolveDefaultSecretStore({
      directory,
      env: { DSH_REMOTE_SECRET_STORE: 'file' },
    })
    expect(store).toBeInstanceOf(FileSecretStore)
    expect(store?.kind).toBe('file')
    await store!.set('key', 'value')
    expect(await store!.get('key')).toBe('value')
  })

  it('requires OS encryption in system mode and falls back only in auto mode', async () => {
    const directory = await temporaryDirectory()
    const unavailable = new FakeSafeStorage()
    unavailable.available = false
    expect(resolveDefaultSecretStore({
      directory,
      env: { DSH_REMOTE_SECRET_STORE: 'auto' },
      safeStorage: unavailable,
    })?.kind).toBe('file')
    expect(() => resolveDefaultSecretStore({
      directory,
      env: { DSH_REMOTE_SECRET_STORE: 'system' },
      safeStorage: unavailable,
    })).toThrow(SecretStoreUnavailableError)

    const available = new FakeSafeStorage()
    const store = resolveDefaultSecretStore({
      directory,
      env: { DSH_REMOTE_SECRET_STORE: 'auto' },
      safeStorage: available,
    })
    expect(store?.kind).toBe('os')
    await store!.set('key', 'value')
    expect(await store!.get('key')).toBe('value')
  })

  it('wires the configured store into production constructors', async () => {
    const root = await temporaryDirectory()
    expect(configureDefaultSecretStore({
      directory: root,
      env: { DSH_REMOTE_SECRET_STORE: 'off' },
    })).toBeUndefined()
    expect(getDefaultSecretStore()).toBeUndefined()

    const store = configureDefaultSecretStore({
      directory: root,
      env: { DSH_REMOTE_SECRET_STORE: 'auto' },
      safeStorage: new FakeSafeStorage(),
    })
    expect(store?.kind).toBe('os')

    const credentialsDirectory = join(root, 'credentials')
    const identityDirectory = join(root, 'identity')
    await new ServerCredentialStore(credentialsDirectory).save({
      serverUrl: 'https://example.com',
      deviceId: 'device-1',
      authorizationMethod: 'owned_device',
      accessToken: 'access-token-value-123456',
      accessTokenExpiresAt: Date.now() + 60_000,
      refreshToken: 'refresh-token-value-123456',
      refreshTokenExpiresAt: Date.now() + 60_000,
    })
    const credentialsFile = JSON.parse(await readFile(join(credentialsDirectory, 'server-credentials.json'), 'utf8')) as Record<string, unknown>
    expect(credentialsFile.refreshToken).toBeUndefined()
    expect(credentialsFile.secretStorage).toBe('os')

    const identity = await new IdentityStore({ directory: identityDirectory, role: 'host' }).loadOrCreate('Default Store Host')
    expect(identity.privateKey).toBeTruthy()
    expect(existsSync(join(identityDirectory, 'device.key'))).toBe(false)
    const identityFile = JSON.parse(await readFile(join(identityDirectory, 'device.json'), 'utf8')) as Record<string, unknown>
    expect(identityFile.secretStorage).toBe('os')
    expect(await new IdentityStore({ directory: identityDirectory, role: 'host' }).loadExisting()).toEqual(identity)
  })

  it('configures the CLI from its supplied environment', async () => {
    const home = await temporaryDirectory()
    const code = await runCli(['help'], {
      env: { DSH_HOME: home, DSH_REMOTE_SECRET_STORE: 'file' },
      stdout: { write: () => undefined },
      stderr: { write: () => undefined },
    })
    expect(code).toBe(0)
    const store = getDefaultSecretStore()
    expect(store).toBeInstanceOf(FileSecretStore)
    expect((store as FileSecretStore).directory).toBe(join(home, '.ds-harness-remote-secrets'))
  })

  it('rejects an explicit off setting after a store was configured', () => {
    setDefaultSecretStore(new MemorySecretStore())
    expect(getDefaultSecretStore()).toBeDefined()
    const store = configureDefaultSecretStore({ env: { DSH_REMOTE_SECRET_STORE: 'off' } })
    expect(store).toBeUndefined()
    expect(getDefaultSecretStore()).toBeUndefined()
  })
})
