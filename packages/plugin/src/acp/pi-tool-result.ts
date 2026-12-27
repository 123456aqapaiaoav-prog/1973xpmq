/** Browser-safe decoding of published pi-acp tool result notifications. */
type PiToolText = { type: 'text'; text: string }
interface PiToolUpdate extends Record<string, unknown> {
  content?: unknown
  rawOutput?: unknown
  _meta?: unknown
  status?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function textBlock(item: unknown): PiToolText | undefined {
  if (!isRecord(item)) return undefined
  if (item.type === 'text' && typeof item.text === 'string') return { type: 'text', text: item.text }
  if (item.type === 'content' && isRecord(item.content) && item.content.type === 'text' && typeof item.content.text === 'string') {
    return { type: 'text', text: item.content.text }
  }
  if (item.type === 'diff' && typeof item.path === 'string' && typeof item.newText === 'string'
    && (item.oldText === null || typeof item.oldText === 'string')) {
    return { type: 'text', text: `File: ${item.path}\n--- before\n${item.oldText ?? ''}\n+++ after\n${item.newText}` }
  }
  return undefined
}

function rawOutputTextBlock(item: unknown): PiToolText | undefined {
  return isRecord(item) && item.type === 'text' && typeof item.text === 'string'
    ? { type: 'text', text: item.text }
    : undefined
}

export function piToolResult(update: PiToolUpdate): { content: Array<{ type: 'text'; text: string }>; isError: boolean } {
  const content: PiToolText[] = Array.isArray(update.content)
    ? update.content.map(textBlock).filter((item): item is PiToolText => item !== undefined)
    : []
  if (content.length === 0 && isRecord(update.rawOutput) && Array.isArray(update.rawOutput.content)) {
    content.push(...update.rawOutput.content.map(rawOutputTextBlock).filter((item): item is PiToolText => item !== undefined))
  }
  const meta = isRecord(update._meta) ? update._meta : undefined
  const terminalOutput = meta !== undefined && isRecord(meta.terminal_output) ? meta.terminal_output : undefined
  const output = terminalOutput?.data
  if (typeof output === 'string') content.push({ type: 'text', text: output })
  return {
    content,
    isError: update.status === 'failed' || (isRecord(update.rawOutput) && update.rawOutput.isError === true),
  }
}
