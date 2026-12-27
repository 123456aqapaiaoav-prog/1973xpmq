import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { resolveDefaultSecretStore } from '../packages/plugin/src/secret-store-provider.ts'

const directory = String(process.env.PROBE_DIR)
const out = String(process.env.PROBE_OUT)
const key = 'ds-harness-remote.credentials.refreshToken.platform-probe'
const value = 'platform-probe-refresh-value'

async function main() {
  await app.whenReady()
  const result = {
    electron: process.versions.electron,
    platform: process.platform,
    arch: process.arch,
    storageKind: null,
    roundTrip: false,
    crossRestart: null,
    backingFiles: 0,
    plaintextInBackingFile: null,
    error: null,
  }
  try {
    const store = resolveDefaultSecretStore({
      directory,
      env: { DSH_REMOTE_SECRET_STORE: 'auto' },
    })
    result.storageKind = store?.kind ?? null
    if (store !== undefined) {
      const existing = await store.get(key)
      if (existing === undefined) {
        await store.set(key, value)
        result.roundTrip = (await store.get(key)) === value
      } else {
        result.crossRestart = existing === value
      }
      const files = fs.existsSync(directory)
        ? fs.readdirSync(directory).filter(name => name.endsWith('.secret'))
        : []
      result.backingFiles = files.length
      if (files.length > 0) {
        const raw = fs.readFileSync(path.join(directory, files[0]), 'utf8')
        result.plaintextInBackingFile = raw.includes(value)
      }
    }
  } catch (error) {
    result.error = String(error && error.stack ? error.stack : error)
  }
  fs.writeFileSync(out, JSON.stringify(result, null, 2))
}

main()
  .catch((error) => {
    try {
      fs.writeFileSync(out, JSON.stringify({ error: String(error && error.stack ? error.stack : error) }, null, 2))
    } catch (writeError) {
      process.stderr.write(`${String(writeError)}\n`)
    }
    process.exitCode = 1
  })
  .finally(() => {
    app.quit()
  })
