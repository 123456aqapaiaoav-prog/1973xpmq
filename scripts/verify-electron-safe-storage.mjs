import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const electron = process.argv[2] ?? process.env.ELECTRON_BIN
if (!electron) {
  console.error('Usage: ELECTRON_BIN=<electron executable> node scripts/verify-electron-safe-storage.mjs')
  process.exit(2)
}

const work = await mkdtemp(join(tmpdir(), 'dsh-electron-safe-storage-'))
const appDir = join(work, 'app')
const dataDir = join(work, 'data')
const userDataDir = join(work, 'user-data')

try {
  await mkdir(appDir, { recursive: true })
  await writeFile(join(appDir, 'package.json'), JSON.stringify({
    name: 'dsh-safe-storage-probe',
    private: true,
    type: 'module',
    main: 'probe.mjs',
  }))
  await build({
    entryPoints: [join(repoRoot, 'scripts', 'electron-safe-storage-probe.mjs')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    external: ['electron'],
    outfile: join(appDir, 'probe.mjs'),
    logLevel: 'silent',
  })

  const run = (name) => {
    const output = join(work, `${name}.json`)
    const env = { ...process.env, PROBE_DIR: dataDir, PROBE_OUT: output }
    delete env.ELECTRON_RUN_AS_NODE
    const result = spawnSync(electron, [appDir, `--user-data-dir=${userDataDir}`], {
      env,
      stdio: 'ignore',
      timeout: 60_000,
      windowsHide: true,
    })
    if (result.error) throw result.error
    if (result.status !== 0) throw new Error(`Electron probe ${name} exited with ${result.status}`)
    return JSON.parse(readFileSync(output, 'utf8'))
  }

  const first = run('first')
  const second = run('second')
  const checks = {
    osStore: first.storageKind === 'os',
    roundTrip: first.roundTrip === true,
    crossRestart: second.crossRestart === true,
    backingFile: first.backingFiles === 1 && second.backingFiles === 1,
    noPlaintext: first.plaintextInBackingFile === false && second.plaintextInBackingFile === false,
    noErrors: first.error === null && second.error === null,
  }
  console.log(JSON.stringify({ first, second, checks }, null, 2))
  if (!Object.values(checks).every(Boolean)) process.exitCode = 1
} finally {
  await rm(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
}
