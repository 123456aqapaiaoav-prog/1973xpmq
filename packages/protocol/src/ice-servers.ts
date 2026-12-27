export interface ParsedIceServer {
  urls: string | string[]
  username?: string
  credential?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseRtcIceServer(value: unknown): ParsedIceServer | undefined {
  if (!isRecord(value)) return undefined
  const record = value
  const urls = record.urls
  if (typeof urls !== 'string' && !(Array.isArray(urls) && urls.every(item => typeof item === 'string'))) {
    return undefined
  }
  return {
    urls,
    ...(typeof record.username === 'string' ? { username: record.username } : {}),
    ...(typeof record.credential === 'string' ? { credential: record.credential } : {}),
  }
}

export function parseRtcIceServers(values: unknown): ParsedIceServer[] {
  if (!Array.isArray(values)) return []
  const servers: ParsedIceServer[] = []
  for (const item of values) {
    const parsed = parseRtcIceServer(item)
    if (parsed !== undefined) servers.push(parsed)
  }
  return servers
}
