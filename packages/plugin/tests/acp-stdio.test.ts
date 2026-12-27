import { describe, expect, it } from 'vitest'
import { StdioAcpAdapter } from '../src/acp.js'

const notificationScript = [
  "process.stdin.once('data', () => {",
  "  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', method: 'session/update', params: {} }) + '\\n')",
  "  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: 1, result: {} }) + '\\n')",
  '})',
  'setInterval(() => {}, 1000)',
].join('\n')

const malformedScript = [
  "process.stdin.once('data', () => {",
  "  process.stdout.write('not-json\\n')",
  "  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: 1, result: {} }) + '\\n')",
  '})',
  'setInterval(() => {}, 1000)',
].join('\n')

const blankLineScript = [
  "process.stdin.once('data', () => {",
  "  process.stdout.write('\\n')",
  "  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: 1, result: {} }) + '\\n')",
  '})',
  'setInterval(() => {}, 1000)',
].join('\n')

describe('StdioAcpAdapter notification handling', () => {
  it('rejects the RPC with context when an ACP notification handler fails', async () => {
    const adapter = new StdioAcpAdapter({
      id: 'pi',
      command: process.execPath,
      args: ['-e', notificationScript],
    })
    try {
      await expect(adapter.prompt(
        { sessionId: 'session-1', prompt: 'hello' },
        async () => {
          throw new Error('notification failed')
        },
      )).rejects.toThrow('ACP response handling failed')
    } finally {
      await adapter.close()
    }
  })

  it('rejects malformed JSON protocol output instead of silently ignoring it', async () => {
    const adapter = new StdioAcpAdapter({
      id: 'pi',
      command: process.execPath,
      args: ['-e', malformedScript],
    })
    try {
      await expect(adapter.prompt(
        { sessionId: 'session-1', prompt: 'hello' },
        async () => {},
      )).rejects.toThrow('ACP response handling failed')
    } finally {
      await adapter.close()
    }
  })

  it('skips blank protocol lines before the matching response', async () => {
    const adapter = new StdioAcpAdapter({
      id: 'pi',
      command: process.execPath,
      args: ['-e', blankLineScript],
    })
    try {
      await expect(adapter.prompt(
        { sessionId: 'session-1', prompt: 'hello' },
        async () => {},
      )).resolves.toBeUndefined()
    } finally {
      await adapter.close()
    }
  })
})
