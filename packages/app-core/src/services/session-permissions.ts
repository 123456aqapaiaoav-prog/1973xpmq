import type { PermissionSelect, RemoteSession } from '../types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Old hosts embed options; new hosts publish only the current selection. Never infer a grant. */
export function sessionPermissions(session: RemoteSession): PermissionSelect | undefined {
  const value = session.projections?.values?.permissions
  if (!isRecord(value)) return undefined
  const source = value
  if (typeof source.currentValue !== 'string') return undefined
  const options = (Array.isArray(source.options) ? source.options : []).flatMap(option => {
    if (!isRecord(option)) return []
    const item = option
    if (typeof item.value !== 'string' || typeof item.name !== 'string') return []
    return [{ value: item.value, name: item.name, ...(typeof item.description === 'string' ? { description: item.description } : {}) }]
  })
  return { currentValue: source.currentValue, options }
}
