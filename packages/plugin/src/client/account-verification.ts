import type { Translate } from '../client-locale.js'
import type { ClientReact } from './types.js'

export function useAccountVerification(React: ClientReact, scope: unknown) {
  const [pending, setPending] = React.useState<{ challenge: string; serverUrl: string } | undefined>(undefined)
  const [code, setCode] = React.useState('')
  const clear = () => {
    setPending(undefined)
    setCode('')
  }
  React.useEffect(clear, [scope])

  return {
    pending: pending !== undefined,
    ready: pending === undefined || code.trim().length > 0,
    verification: pending === undefined ? undefined : { ...pending, code },
    code,
    setCode,
    clear,
    handle(error: unknown): boolean {
      if (error === null || typeof error !== 'object') return false
      const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined
      if (code === 'TWO_FACTOR_EXPIRED') clear()
      if (code !== 'TWO_FACTOR_REQUIRED' || !('details' in error)) return false
      const details = error.details
      if (details === null || typeof details !== 'object') return false
      if (!('challenge' in details) || typeof details.challenge !== 'string'
        || !('serverUrl' in details) || typeof details.serverUrl !== 'string') return false
      setPending({ challenge: details.challenge, serverUrl: details.serverUrl })
      setCode('')
      return true
    },
    fields(t: Translate, busy: boolean, ...passwordFields: unknown[]): unknown {
      if (pending === undefined) return React.createElement(React.Fragment, null, ...passwordFields)
      return React.createElement(React.Fragment, null,
        React.createElement('input', {
          value: code, disabled: busy, autoComplete: 'one-time-code', maxLength: 64,
          placeholder: t('twoFactorCode'), 'aria-label': t('twoFactorCode'),
          onChange: (event: Event) => setCode(event.target instanceof HTMLInputElement ? event.target.value : ''),
        }),
        React.createElement('button', { type: 'button', disabled: busy, onClick: clear }, t('twoFactorRestart')),
      )
    },
  }
}
