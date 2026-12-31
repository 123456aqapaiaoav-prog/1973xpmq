/**
 * Serialize settings writes and leave DSH's HMR AsyncLocalStorage context
 * before invoking configEditor. Otherwise a callback reached from a reload is
 * treated as a nested transaction. The pump is kept on globalThis so a hot
 * reload reuses the same queue.
 */

type Job = {
  run: () => Promise<void>
}

interface Pump {
  enqueue<T>(run: () => Promise<T>): Promise<T>
}

/**
 * The HMR service intentionally keeps its AsyncLocalStorage private.  The
 * runtime still exposes the storage's `exit()` method, which is the boundary
 * configEditor needs when a plugin callback was entered from an HMR reload.
 * Keep this structural so older Hosts without HMR continue to use the pump.
 */
export interface HmrContextLike {
  executing?: {
    exit?<T>(callback: () => T): T
  }
}

const PUMP_KEY = Symbol.for('ds-harness-remote.hmr-safe-settings-pump')

function createPump(): Pump {
  const queue: Job[] = []
  let wake!: () => void
  let sleeping = new Promise<void>(resolve => { wake = resolve })

  // Do not await this from plugin activation. Its continuation is deliberately
  // left at module initialization, outside the HMR transaction that may reload
  // the plugin later.
  void (async () => {
    for (;;) {
      if (queue.length === 0) {
        await sleeping
        sleeping = new Promise<void>(resolve => { wake = resolve })
      }
      const job = queue.shift()
      if (job === undefined) continue
      try {
        await job.run()
      } catch {
        // Each queued job owns the rejection of its own caller.
      }
    }
  })()

  return {
    enqueue<T>(run: () => Promise<T>): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        queue.push({
          run: async () => {
            try {
              resolve(await run())
            } catch (error) {
              reject(error)
            }
          },
        })
        wake()
      })
    },
  }
}

function isPump(value: unknown): value is Pump {
  return typeof value === 'object' && value !== null && 'enqueue' in value && typeof value.enqueue === 'function'
}

const existingPump: unknown = Reflect.get(globalThis, PUMP_KEY)
const pump: Pump = isPump(existingPump) ? existingPump : createPump()
if (!isPump(existingPump)) Reflect.set(globalThis, PUMP_KEY, pump)

export function runHmrSafe<T>(run: () => Promise<T>, hmr?: HmrContextLike): Promise<T> {
  return pump.enqueue(() => {
    const executing = hmr?.executing
    return typeof executing?.exit === 'function' ? executing.exit(run) : run()
  })
}
