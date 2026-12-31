import type { Translate } from '../client-locale.js'
import { messageOf } from './presentation.js'

/**
 * Name the Server's reason for a failed pairing action. Collapsing every code into
 * the connection notice reported a revoked Host identity as a network outage.
 *
 * `details.remoteCode` wins over `code` because the loopback control envelope keeps
 * the domain code there; a failure without any code is still a local one, so it
 * falls back to the existing message mapping.
 */
export function pairingFailureMessage(reason: unknown, t: Translate): string {
  const source = reason !== null && typeof reason === 'object' ? reason : undefined
  const details = source !== undefined && 'details' in source && typeof source.details === 'object' && source.details !== null
    ? source.details
    : undefined
  const remoteCode = details !== undefined && 'remoteCode' in details && typeof details.remoteCode === 'string'
    ? details.remoteCode
    : undefined
  const directCode = source !== undefined && 'code' in source && typeof source.code === 'string' ? source.code : undefined
  const code = remoteCode ?? directCode
  switch (code) {
    case 'PAIRING_UNSUPPORTED': return t('pairingUnsupported')
    case 'PAIRING_DEVICE_CONFLICT': return t('pairingDeviceConflict')
    case 'PAIRING_ACCOUNT_CONFLICT': return t('pairingAccountConflict')
    case 'PAIRING_ATTEMPT_USED': return t('pairingAttemptUsed')
    case 'PAIRING_NOT_FOUND':
    case 'PAIRING_CLOSED':
    case 'PAIRING_NOT_CLAIMED': return t('pairingSessionGone')
    case 'RATE_LIMITED':
    case 'PAIRING_BUSY': return t('pairingRateLimited')
    case 'SERVER_NOT_CONFIGURED': return t('pairingSaveServer')
    case 'PAIRING_CONNECTION_FAILED': return t('pairingError')
    default: return code === undefined ? messageOf(reason, t) : t('pairingRequestRejected', { code })
  }
}
