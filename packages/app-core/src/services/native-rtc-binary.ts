import { requireOptionalNativeModule } from 'expo'
import { browserRtcFactory, type RtcBinarySender, type RtcPeerConnectionFactory } from '@ds-harness-remote/webrtc'

type NativeRtc = {
  isAvailable(): boolean
  send(peerConnectionId: number, reactTag: string, payload: Uint8Array): void
}

export function createNativeRtcSender(native: NativeRtc | undefined): RtcBinarySender | undefined {
  try { if (!native?.isAvailable()) return undefined } catch { return undefined }
  return (channel, data) => {
    // These fields belong to the pinned react-native-webrtc 124 data channel.
    // A different/native-less implementation retains its own public send method.
    const raw = channel !== null && typeof channel === 'object' ? channel : undefined
    const peerId = raw !== undefined && '_peerConnectionId' in raw ? raw._peerConnectionId : undefined
    const reactTag = raw !== undefined && '_reactTag' in raw ? raw._reactTag : undefined
    if (typeof peerId !== 'number' || !Number.isSafeInteger(peerId)
      || peerId < 0 || peerId > 0x7fffffff
      || typeof reactTag !== 'string' || !reactTag || reactTag.length > 128) return false
    native.send(peerId, reactTag, new Uint8Array(data))
    return true
  }
}

let checked = false
let sender: RtcBinarySender | undefined
export function nativeRtcFactory(): RtcPeerConnectionFactory | undefined {
  if (!checked) {
    checked = true
    sender = createNativeRtcSender(requireOptionalNativeModule<NativeRtc>('RemoteWebRtcBinary') ?? undefined)
  }
  return sender ? browserRtcFactory({ sendBinary: sender }) : undefined
}
