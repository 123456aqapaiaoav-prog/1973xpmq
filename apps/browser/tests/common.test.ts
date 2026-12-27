import { describe, expect, it } from 'vitest'
import { emptyState, isAppState } from '../src/common.js'

describe('browser launcher state validation', () => {
  it('accepts the empty state', () => {
    expect(isAppState({ ...emptyState })).toBe(true)
  })

  it('rejects a malformed host entry', () => {
    expect(isAppState({
      ...emptyState,
      hosts: [{ deviceId: 'host-1', name: 'Host', platform: 'linux', online: 'yes' }],
    })).toBe(false)
  })

  it('rejects missing required state flags', () => {
    expect(isAppState({ hosts: [] })).toBe(false)
  })
})
