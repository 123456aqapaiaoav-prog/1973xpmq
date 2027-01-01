import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const scanRoots = ['plugins', 'modules'].map(name => join(appRoot, name))
const skippedDirectories = new Set(['node_modules', 'build', '.gradle'])
const maxLineLength = 120

function collectKotlinFiles(directory) {
  if (!existsSync(directory)) return []
  const files = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && entry.isDirectory()) continue
    if (entry.isDirectory() && skippedDirectories.has(entry.name)) continue
    const fullPath = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...collectKotlinFiles(fullPath))
    else if (entry.isFile() && /\.(?:kt|kts)$/.test(entry.name)) files.push(fullPath)
  }
  return files
}

function lineNumber(text, offset) {
  return text.slice(0, offset).split('\n').length
}

function checkFile(file) {
  const text = readFileSync(file, 'utf8')
  const findings = []
  const catches = /catch\s*\([^)]*\)\s*\{([^{}]*)\}/g
  for (const match of text.matchAll(catches)) {
    if ((match[1] ?? '').trim() === '') {
      findings.push(`${relative(appRoot, file)}:${lineNumber(text, match.index ?? 0)} empty catch block`)
    }
  }

  for (const [index, line] of text.split('\n').entries()) {
    const trimmed = line.trim()
    if (line.length > maxLineLength) {
      findings.push(`${relative(appRoot, file)}:${index + 1} line length ${line.length} exceeds ${maxLineLength}`)
    }
    if (trimmed.startsWith('//')) continue
    if (line.includes('!!')) findings.push(`${relative(appRoot, file)}:${index + 1} non-null assertion`)
    if (/\b(?:GlobalScope|runBlocking|Dispatchers\.Unconfined)\b/.test(line)) {
      findings.push(`${relative(appRoot, file)}:${index + 1} forbidden coroutine API`)
    }
  }
  return findings
}

const files = scanRoots.flatMap(collectKotlinFiles)
const findings = files.flatMap(checkFile)
if (findings.length > 0) {
  for (const finding of findings) console.error(`[GATE] ${finding}`)
  console.error(`Kotlin quality gate failed: ${findings.length} finding(s) across ${files.length} file(s).`)
  process.exitCode = 1
} else {
  console.log(`Kotlin quality gate passed: ${files.length} file(s), 0 findings.`)
}
