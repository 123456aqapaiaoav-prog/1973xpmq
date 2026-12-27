import { beforeEach, describe, expect, it, vi } from 'vitest'

type PlatformOS = 'android' | 'ios'

const mocks = vi.hoisted(() => {
  const platform: { OS: PlatformOS } = { OS: 'android' }
  return {
    secure: {
      WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'whenUnlockedThisDeviceOnly',
      getItemAsync: vi.fn(),
      setItemAsync: vi.fn(),
      deleteItemAsync: vi.fn(),
    },
    crypto: {
      getRandomBytes: vi.fn((length: number) => new Uint8Array(length).fill(7)),
      randomUUID: vi.fn(() => '00000000-0000-4000-8000-000000000001'),
    },
    application: { applicationId: 'test.app' },
    device: { modelName: 'Test Phone' },
    platform,
  }
})

vi.mock('expo-secure-store', () => mocks.secure)
vi.mock('expo-crypto', () => mocks.crypto)
vi.mock('expo-application', () => mocks.application)
vi.mock('expo-device', () => mocks.device)
vi.mock('react-native', () => ({ Platform: mocks.platform }))

import {
  clearDeviceCredentials,
  clearLocalData,
  createDeviceIdentity,
  loadDeviceCredentials,
  loadOrCreateIdentity,
  saveDeviceCredentials,
} from '../src/services/storage'
import type { DeviceCredentials } from '../src/types'

const secureOptions = { keychainAccessible: 'whenUnlockedThisDeviceOnly' }
const identityKey = 'dshremote.identity.v1'
const credentialsKey = 'dshremote.credentials.v1'
const compactionKey = 'dshremote.compactions.v1'

const credentials: DeviceCredentials = {
  serverUrl: 'https://example.com',
  deviceId: 'device-1',
  authorizationMethod: 'owned_device',
  accessToken: 'access-token-value',
  accessTokenExpiresAt: 1_788_000_000_000,
  refreshToken: 'refresh-token-value',
  refreshTokenExpiresAt: 1_789_000_000_000,
}

beforeEach(() => {
  const stored = new Map<string, string>()
  mocks.secure.getItemAsync.mockReset().mockImplementation(async (key: string) => stored.get(key) ?? null)
  mocks.secure.setItemAsync.mockReset().mockImplementation(async (key: string, value: string) => {
    stored.set(key, value)
  })
  mocks.secure.deleteItemAsync.mockReset().mockImplementation(async (key: string) => {
    stored.delete(key)
  })
  mocks.crypto.getRandomBytes.mockClear()
  mocks.crypto.randomUUID.mockClear()
  mocks.platform.OS = 'android'
})

describe('mobile credential storage contract', () => {
  it('stores the device private key in SecureStore with device-only accessibility', async () => {
    const identity = await createDeviceIdentity()

    expect(mocks.secure.setItemAsync).toHaveBeenCalledWith(
      identityKey,
      JSON.stringify(identity),
      secureOptions,
    )
    const raw = mocks.secure.setItemAsync.mock.calls[0]?.[1]
    expect(typeof raw).toBe('string')
    const stored: unknown = JSON.parse(String(raw))
    expect(stored).toMatchObject({
      privateKey: identity.privateKey,
      publicKey: identity.publicKey,
      platform: 'android',
    })
  })

  it('saves and loads device credentials only through SecureStore', async () => {
    await saveDeviceCredentials(credentials)

    expect(mocks.secure.setItemAsync).toHaveBeenCalledWith(
      credentialsKey,
      JSON.stringify(credentials),
      secureOptions,
    )
    expect(await loadDeviceCredentials('https://example.com', 'device-1')).toEqual(credentials)
    expect(await loadDeviceCredentials('https://example.com', 'another-device')).toBeUndefined()
    expect(mocks.secure.getItemAsync).toHaveBeenCalledWith(credentialsKey, secureOptions)
  })

  it('deletes credentials through SecureStore', async () => {
    await saveDeviceCredentials(credentials)
    await clearDeviceCredentials()

    expect(mocks.secure.deleteItemAsync).toHaveBeenCalledWith(credentialsKey, secureOptions)
    expect(await loadDeviceCredentials('https://example.com', 'device-1')).toBeUndefined()
  })

  it('clears identity and credentials as part of local data cleanup', async () => {
    await createDeviceIdentity()
    await saveDeviceCredentials(credentials)
    await clearLocalData()

    expect(mocks.secure.deleteItemAsync).toHaveBeenCalledWith(identityKey, secureOptions)
    expect(mocks.secure.deleteItemAsync).toHaveBeenCalledWith(credentialsKey, secureOptions)
    expect(mocks.secure.deleteItemAsync).toHaveBeenCalledWith(compactionKey, secureOptions)
    expect(await loadDeviceCredentials('https://example.com', 'device-1')).toBeUndefined()
  })

  it('repairs a persisted identity platform field without moving it out of SecureStore', async () => {
    mocks.platform.OS = 'ios'
    const stored = {
      deviceId: '00000000-0000-4000-8000-000000000001',
      name: 'Phone',
      platform: 'android',
      publicKey: 'public',
      privateKey: 'private',
    }
    await mocks.secure.setItemAsync(identityKey, JSON.stringify(stored), secureOptions)
    mocks.secure.setItemAsync.mockClear()

    const loaded = await loadOrCreateIdentity()
    expect(loaded).toEqual({ ...stored, platform: 'ios' })
    expect(mocks.secure.setItemAsync).toHaveBeenCalledWith(
      identityKey,
      JSON.stringify({ ...stored, platform: 'ios' }),
      secureOptions,
    )
  })
})
