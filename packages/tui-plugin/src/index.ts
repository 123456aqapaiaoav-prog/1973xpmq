import type { Context } from '@deepseek-ai/cordis'
import { applyTuiHost, Config } from '../../plugin/src/index.js'
import type { Config as ConfigShape, EntryConfig } from '../../plugin/src/config.js'

export const name = 'ds-harness-remote-tui'
export { Config }

const requiredHostApiPackages = [
  '@deepseek-ai/dsh-client-connection',
  '@deepseek-ai/dsh-client-file-upload',
  '@deepseek-ai/dsh-session-log-export',
  '@deepseek-ai/dsh-session-reference',
  '@deepseek-ai/dsh-session-stats',
  '@deepseek-ai/dsh-session-turn-outline',
  '@deepseek-ai/dsh-host-plugin-inventory',
  '@deepseek-ai/dsh-api-session-controller',
  '@deepseek-ai/dsh-api-job-controller',
  '@deepseek-ai/dsh-api-terminal-controller',
  '@deepseek-ai/dsh-api-workspace-files',
  '@deepseek-ai/dsh-api-settings-controller',
  '@deepseek-ai/dsh-api-workspace-controller',
  '@deepseek-ai/dsh-api-remotes',
  '@deepseek-ai/dsh-workspace-changes',
] as const

interface LoaderLike {
  entries(): Iterable<unknown>
}

function isLoader(value: unknown): value is LoaderLike {
  return typeof value === 'object' && value !== null && 'entries' in value && typeof value.entries === 'function'
}

function loaderEntryName(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  if ('disabled' in value && value.disabled === true) return undefined
  if (!('options' in value) || typeof value.options !== 'object' || value.options === null) return undefined
  if (!('name' in value.options) || typeof value.options.name !== 'string') return undefined
  return value.options.name
}

/** Keep the terminal entry separate from the browser and Desktop Host entry. */
export function apply(ctx: Context, entry: EntryConfig | ConfigShape | undefined = undefined): void {
  const loader: unknown = ctx.get('loader')
  if (!isLoader(loader)) {
    throw new Error('dsh-TUI Remote requires the official DSH profile loader.')
  }
  const available = new Set<string>()
  for (const item of loader.entries()) {
    const name = loaderEntryName(item)
    if (name !== undefined) available.add(name)
  }
  const missing = requiredHostApiPackages.filter(packageName => !available.has(packageName))
  if (missing.length > 0) {
    throw new Error(`dsh-TUI Remote Host API packages are missing or disabled: ${missing.join(', ')}`)
  }
  applyTuiHost(ctx, entry)
}
