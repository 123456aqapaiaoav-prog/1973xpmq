function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isCommandTool(key: string): boolean {
  const name = key.toLowerCase().split(/[./]/).at(-1)!
  return key === 'codex.command' || name.startsWith('terminal_') || [
    'bash', 'pwsh', 'shell', 'shell_command', 'run_shell_command', 'exec_command',
    'write_stdin', 'run_command', 'command_status', 'send_command_input',
  ].includes(name)
}

/** Select the first nonblank explanation in backend field priority order. */
export function commandDescription(input: unknown): string | undefined {
  if (!isRecord(input)) return undefined
  const fields = input
  for (const key of [
    'description', // Harness Bash and Kimi Bash. Also supports Claude Code's Bash input shape.
    'toolSummary', // Native Antigravity (AGY) run_command, alongside CommandLine.
    'ToolSummary', 'tool_summary', // Compatibility aliases without a confirmed backend.
  ]) {
    const value = fields[key]
    if (typeof value !== 'string') continue
    const text = value.replace(/\s+/g, ' ').trim()
    if (text !== '') return text
  }
  return undefined
}
