import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserRtcFactory, type RtcIceCandidateInit } from '../src/rtc-adapter.js'

class FakeChannel {
  label = 'data'
  ordered = true
  readyState = 'open'
  bufferedAmount = 0
  bufferedAmountLowThreshold = 0
  binaryType = 'arraybuffer'
  onopen: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  onbufferedamountlow: (() => void) | null = null
  send(_data: string | ArrayBuffer): void {}
  close(): void {}
}

class FakePeerConnection {
  connectionState = 'new'
  iceConnectionState = 'new'
  iceGatheringState = 'new'
  signalingState = 'stable'
  onconnectionstatechange: (() => void) | null = null
  oniceconnectionstatechange: (() => void) | null = null
  onicegatheringstatechange: (() => void) | null = null
  onicecandidate: ((event: { candidate: unknown }) => void) | null = null
  ondatachannel: ((event: { channel: unknown }) => void) | null = null
  channel = new FakeChannel()
  createDataChannel(): FakeChannel { return this.channel }
  async createOffer(): Promise<{ type: string; sdp: string }> { return { type: 'offer', sdp: 'offer-sdp' } }
  async createAnswer(): Promise<{ type: string; sdp: string }> { return { type: 'answer', sdp: 'answer-sdp' } }
  async getStats(): Promise<Map<string, { type: string; id: string }>> {
    return new Map([['pair-1', { type: 'candidate-pair', id: 'pair-1' }]])
  }
  close(): void {}
}

function createFactoryPeer(): { peer: ReturnType<ReturnType<typeof browserRtcFactory>['create']>; raw: FakePeerConnection } {
  let raw: FakePeerConnection | undefined
  class StubPeerConnection extends FakePeerConnection {
    constructor(_configuration: unknown) {
      super()
      raw = this
    }
  }
  vi.stubGlobal('RTCPeerConnection', StubPeerConnection)
  const peer = browserRtcFactory().create({ iceServers: [] })
  if (raw === undefined) throw new Error('RTCPeerConnection was not constructed')
  return { peer, raw }
}

afterEach(() => vi.unstubAllGlobals())

describe('browserRtcFactory', () => {
  it('normalizes peer event handlers and offers', async () => {
    const { peer, raw } = createFactoryPeer()
    const events: string[] = []
    peer.onconnectionstatechange = () => events.push('state')
    peer.onicecandidate = event => events.push(event.candidate?.candidate ?? 'null')

    raw.onconnectionstatechange?.()
    raw.onicecandidate?.({ candidate: { candidate: 'candidate:1 1 udp 1 192.0.2.1 5000 typ host' } })

    expect(events).toEqual(['state', 'candidate:1 1 udp 1 192.0.2.1 5000 typ host'])
    await expect(peer.createOffer()).resolves.toEqual({ type: 'offer', sdp: 'offer-sdp' })
    await expect(peer.createAnswer()).resolves.toEqual({ type: 'answer', sdp: 'answer-sdp' })
  })

  it('normalizes data-channel messages and stats', async () => {
    const { peer, raw } = createFactoryPeer()
    const received: unknown[] = []
    const channel = peer.createDataChannel('data')
    channel.onmessage = event => received.push(event.data)

    raw.channel.onmessage?.({ data: new ArrayBuffer(4) })

    expect(received).toHaveLength(1)
    expect(received[0]).toBeInstanceOf(ArrayBuffer)
    const stats = await peer.getStats()
    const entries = [...stats]
    expect(entries).toEqual([['pair-1', { type: 'candidate-pair', id: 'pair-1' }]])
  })

  it('keeps candidate fields in the environment-agnostic shape', () => {
    const { peer, raw } = createFactoryPeer()
    const candidates: Array<RtcIceCandidateInit | null> = []
    peer.onicecandidate = event => candidates.push(event.candidate)
    raw.onicecandidate?.({
      candidate: { candidate: 'candidate:1 1 udp 1 192.0.2.1 5000 typ host', sdpMid: '0', sdpMLineIndex: 0, usernameFragment: 'u' },
    })
    expect(candidates).toEqual([{
      candidate: 'candidate:1 1 udp 1 192.0.2.1 5000 typ host',
      sdpMid: '0',
      sdpMLineIndex: 0,
      usernameFragment: 'u',
    }])
  })
})
