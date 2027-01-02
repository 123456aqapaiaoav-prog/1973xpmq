# Code-quality remediation ledger

Source of truth: the four language quality files provided for Go, JavaScript, Kotlin and Rust. This ledger tracks the batch-by-batch remediation of the repository. A batch is complete only after implementation, relevant verification, record update, commit and push.

Rule-to-batch mapping: [QUALITY_RULE_MATRIX.md](QUALITY_RULE_MATRIX.md).

## Scope

- JavaScript/TypeScript: `.ts`, `.tsx`, `.js`, `.mjs`, `.cjs`.
- Kotlin: `.kt`.
- Go: `.go`.
- Rust: `.rs`.

ArkTS `.ets`, Swift `.swift`, Python and shell files are outside the literal scope of the four language files and remain tracked separately.

## Baseline (2026-12-27)

The first scan used the repository's normal Oxlint ignore rules/overrides plus type-aware quality thresholds: complexity 12, nesting 4, file 400 lines, function 60 lines, parameters 5. The run covered 1,121 JS/TS files and produced 30,425 raw warnings with 0 errors under the current repository configuration.

| Area | Non-test source | Notes |
| --- | ---: | --- |
| JS/TS warnings | 13,414 | tests 15,759; top-level scripts 1,252 |
| `no-unsafe-member-access` | 4,497 | raw type-aware warnings |
| `no-unsafe-assignment` | 2,359 | raw type-aware warnings |
| `no-unsafe-call` | 1,557 | raw type-aware warnings |
| `no-unsafe-type-assertion` | 730 | source only; 3,531 total |
| complexity > 12 | 1,127 | total 1,195 |
| functions > 60 lines | 651 | total 1,835 |
| files > 400 lines | 172 | total 292 |
| loops with `await` | 398 | total 1,139 |
| explicit `any` | 47 | total 602 |
| empty catch/block | 18 | fixed by batch Q1 |
| `console.*` | 46 | includes CLI/logger implementations; needs review |
| unused variables/imports | 80 | repository warnings |
| `react-hooks/exhaustive-deps` | 73 | repository warnings |

The scan also recorded 13 Kotlin files with 8 empty catches, 27 lines over 120 columns, 2 bounded `while (true)` loops, no `!!`, `GlobalScope`, `runBlocking`, TODO, `NotImplementedError`, `println` or `Thread.sleep`, and no ktlint/detekt configuration. Q7 later fixed the 8 empty catches and 27 long lines, added a checked Kotlin quality gate, and unblocked the native APK build; ktlint/detekt remain unconfigured.

Go/Rust baseline:

- Go codec: `gofmt`, `go vet`, `go test`, benchmark and 5-second fuzz passed; statement coverage 90.9%. Local `go test -race` could not run because CGO is disabled on the Windows host; the CI workflow runs it on Ubuntu.
- Rust codec: `cargo fmt --check`, `cargo clippy --locked --all-targets --all-features -- -D warnings`, `cargo test --locked --all-targets --all-features` (6 tests) and doc tests passed. Coverage/Miri/loom/fuzz/mutation gates are not configured yet.

Raw type-aware warnings include test doubles, library boundary types and intentional dynamic data. They are a debt baseline, not 30,425 confirmed functional bugs. Thresholds must not be satisfied by weakening checks or deleting tests.

## Batches

| Batch | Scope | Status | Verification / record |
| --- | --- | --- | --- |
| Q1 | JS/TS source empty catch/block diagnostics: 18 `no-empty` findings in 10 files; enable `eslint/no-empty` gate | completed | `4c1f40a`; app-core check/test, client-core test, plugin test, full Oxlint 0 errors / 188 existing warnings |
| Q2 | JS/TS source explicit `any`: 47 source + 1 script hit fixed; enable source/script gate (tests temporarily exempt) | completed | `473d946`; build, app-core/client-core/p2p/plugin tests, Android/iOS checks, full Oxlint 0 errors / 188 existing warnings |
| Q3a | JS/TS protocol/crypto source unsafe type assertions (11) and per-package gate | completed | `7060b82`; protocol/crypto/server/plugin/app-core tests, Android/iOS checks, full Oxlint 0 errors / 188 existing warnings |
| Q3b | JS/TS WebRTC source unsafe type assertions (19) and package gate | completed | `5959f00`; WebRTC/app-core/client-core/plugin tests, Android/iOS checks, full Oxlint 0 errors / 188 existing warnings |
| Q3c | JS/TS browser source unsafe type assertions (8) and package gate | completed | `f578dbd`; browser check/build/test 4, full Oxlint 0 errors / 188 existing warnings |
| Q3d | JS/TS server source unsafe type assertions (21) and package gate | completed | `9b374ea`; server check/test 133, full Oxlint 0 errors / 188 existing warnings |
| Q3e | JS/TS p2p source unsafe type assertions (20) and package gate | completed | `1425122`; p2p/webrtc/plugin/app-core tests, full Oxlint 0 errors / 188 existing warnings |
| Q3f | JS/TS tui-plugin source unsafe type assertions (2) and package gate | completed | `5fd79f6`; packages build, tui-plugin check/test, full Oxlint 0 errors / 188 existing warnings |
| Q3g | JS/TS client-core utility files type assertions (10) and file gates | completed | `ba172fb`; client-core/plugin tests, full Oxlint 0 errors / 188 existing warnings |
| Q3h | JS/TS app-core utility files type assertions (12) and file gates | completed | `5322cbc`; app-core check/test, Android/iOS checks, full Oxlint 0 errors / 188 existing warnings |
| Q3i | JS/TS plugin utility files type assertions (16 across 14 files) and file gates | completed | `cb6e5f2`; packages/plugin build, full plugin tests 157 files / 1,941 passed / 11 skipped (serial workers), full Oxlint 0 errors / 188 existing warnings |
| Q3j | JS/TS second plugin utility batch type assertions (18 across 16 files) and file gates | completed | `a3c08b7`; packages/plugin build, full plugin tests 157 files / 1,941 passed / 11 skipped (serial workers), full Oxlint 0 errors / 188 existing warnings |
| Q3k | JS/TS app-core screen/service type assertions (15 across 13 files) and file gates | completed | `4c40923`; app-core check/test, Android/iOS checks, packages build, full Oxlint 0 errors / 188 existing warnings |
| Q3l | JS/TS app-core bot/renderer type assertions (10 across 9 files) and file gates | completed | `63a4068`; app-core check/test, Android/iOS checks, packages build, full Oxlint 0 errors / 188 existing warnings |
| Q3m | JS/TS app-core helper files type assertions (27 across 11 files) and file gates | completed | `9a3657e`; app-core check/test, Android/iOS checks, packages build, full Oxlint 0 errors / 188 existing warnings |
| Q3n | JS/TS plugin endpoint/frame/runtime type assertions (17 across 10 files) and file gates | completed | `6ad28a2`; packages build, full plugin tests 157 files / 1,941 passed / 11 skipped (serial), full Oxlint 0 errors / 188 warnings, full repository contracts and contracts tests |
| Q3o | JS/TS plugin client/frame/path type assertions (22 across 10 files) and file gates | completed | `b116e6e`; packages build, plugin bundles rebuilt, full plugin tests 157 files / 1,941 passed / 11 skipped (serial), full Oxlint 0 errors / 188 warnings, full repository contracts and 14 contracts tests |
| Q3p | JS/TS plugin adapter/route/error type assertions (20 across 8 files) and file gates | completed | `d37e3e6`; packages build, plugin bundle rebuilt, full plugin tests 157 files / 1,941 passed / 11 skipped (serial), full Oxlint 0 errors / 188 warnings, full repository contracts and 14 contracts tests |
| Q3q | JS/TS plugin pairing/credential/workspace/replay type assertions (12 across 4 files) and file gates | completed | `e7546eb`; builds, plugin bundle verification, targeted tests 7 files / 190 passed, full suite 156/157 files (pre-existing codex-domain timeout), Oxlint and contracts passed |
| Q3r | JS/TS plugin route/upload/rpc-client type assertions (15 across 4 files) and file gates | completed | `6d7b839`; builds, bundle verification, targeted tests 8 files / 106 passed, plugin lifecycle 16 passed, Oxlint/contracts passed; full plugin suite retains pre-existing codex-domain timeout |
| Q3s | JS/TS plugin identity/secret/worktree/loopback type assertions (9 across 4 files) and file gates | completed | `013da49`; builds, bundle verification, targeted tests 8 files / 98 passed / 3 skipped, lifecycle 16 passed, Oxlint/contracts passed |
| Q3t | JS/TS plugin config/codex-policy/opencode type assertions (9 across 3 files) and file gates | completed | `2fd7ae5`; builds, bundle verification, targeted tests 5 files / 71 passed, lifecycle 16 passed, Oxlint/contracts passed |
| Q3u | JS/TS plugin ACP/stdin and encoded-publish type assertions (3 across 2 files) and file gates | completed | `4bba0f3`; builds, bundle verification, ACP gateway/stdio and single-encode tests 3 files / 79 passed, lifecycle 16 passed, Oxlint/contracts passed |
| Q3v | JS/TS plugin remote-tools/session-list-cache type assertions (6 across 2 files) and file gates | completed | `fd160a8`; builds, bundle verification, targeted tests 3 files / 31 passed, lifecycle 16 passed, Oxlint/contracts passed |
| Q3w | JS/TS app-core error/workspace-action type assertions (3 across 2 files) and file gates | completed | `7360083`; app-core check/test 138 files / 1,228 passed, Android/iOS checks, packages build, Oxlint/contracts passed |
| Q3x | JS/TS app-core bot-catalog/UI-artifacts type assertions (5 across 2 files) and file gates | completed | `e8ae61b`; app-core check/test 138 files / 1,228 passed, Android/iOS checks, packages build, Oxlint/contracts passed |
| Q3y | JS/TS app-core markdown referenced-files type assertions (2 in 1 file) and file gate | completed | `88b2a7e`; app-core check/test 138 files / 1,228 passed, Android/iOS checks, packages build, Oxlint/contracts passed |
| Q3z | JS/TS app-core Codex history event/view type assertions (2 in 1 file) and file gate | completed | `3366ec8`; app-core check/test 138 files / 1,228 passed, Android/iOS checks, packages build, Oxlint/contracts passed |
| Q3aa | JS/TS app-core terminal retention/frame type assertions (2 in 1 file) and file gate | completed | `2bfe835`; app-core check/test 138 files / 1,228 passed, Android/iOS checks, packages build, Oxlint/contracts passed |
| Q3ab | JS/TS plugin ACP virtual-history event type assertions (2 in 1 file) and file gate | completed | `567e7c8`; builds, bundle verification, targeted tests 3 files / 62 passed, lifecycle 16 passed, Oxlint/contracts passed |
| Q3ac | JS/TS plugin Antigravity transcript-watcher records (2 in 1 file) and file gate | completed | `d6840c5`; builds, bundle verification, targeted tests 3 files / 36 passed, lifecycle 16 passed, Oxlint/contracts passed |
| Q3ad | JS/TS plugin ACP method-policy schema/parse type assertions (4 in 1 file) and file gate | completed | `d3172ad`; builds, bundle verification, targeted tests 3 files / 11 passed / 1 skipped, lifecycle 16 passed, Oxlint/contracts passed |
| Q3ae | JS/TS plugin remote RPC loader/registry type assertions (4 in 1 file) and file gate | completed | `06bdad4`; builds, bundle verification, targeted tests 2 files / 6 passed, lifecycle 16 passed, Oxlint/contracts passed |
| Q3af | JS/TS remaining source unsafe type assertions and type-aware unsafe access | in_progress | 294 assertions fixed (8 scripts, 81 app-core, 205 plugin); 178 package/app assertions remain |
| Q4 | JS/TS file/function size and complexity hotspots | queued | — |
| Q5 | JS/TS resource lifecycle, `no-await-in-loop`, `no-console`, unused variables, hook dependencies | queued | — |
| Q6 | JS/TS test-suite quality debt (type-aware warnings, dead mocks, test-only patterns) | queued | — |
| Q7 | Kotlin: empty catches, line length, null safety, coroutines, ktlint/detekt/Android gates | completed | `409dace`, `4818ec5`, `63b46cf`; ktlint/detekt pass on JDK 17/21, CI matrix, debug/release APKs, AEHD emulator sign-in smoke; native unit harness/auth path documented gaps |
| Q8a | Go/Rust: Rust unit tests/doctests/docs, Go coverage/fuzz/benchmark CI gates | completed | `0e97934`; Go coverage 90.9%, fuzz smoke, benchmark smoke; Rust fmt/clippy/tests (6 unit + 6 integration), doctests, docs; full repository contracts passed after credential boundary repair `7b9e5df` |
| Q8b | Go codec: staticcheck, govulncheck and golangci-lint CI/local gates | completed | `b93691f`; Go vet/test/staticcheck/govulncheck/golangci-lint passed, YAML parsed, full repository contracts passed |
| Q8c | Go/Rust: Rust coverage, Miri/loom/fuzz/mutation gates as applicable | queued | — |
| Q9 | JS/TS strict tsconfig flags, coverage/property/Playwright/Stryker, SBOM, ai-guard and independent verification gates | queued | — |

### Batch Q1 details

- Fixed the 18 actual AST `no-empty` diagnostics in:
  - `packages/plugin/src/acp.ts` (now rejects malformed/protocol-handler failures with context instead of swallowing them)
  - `packages/plugin/src/cli.ts`
  - `packages/plugin/src/dsh-web-upstream.ts`
  - `packages/plugin/src/harness-remote-bridge.ts`
  - `packages/client-core/src/harness-alpha-client.ts`
  - `packages/app-core/scripts/pdf-viewer.js`
  - `packages/app-core/src/screens/chat/messages.tsx`
  - `packages/app-core/src/screens/workspace-file-viewer.tsx`
  - `packages/app-core/src/services/lan-upload-transport.ts`
  - `packages/app-core/src/ui/selectable-text.tsx`
- Added `packages/plugin/tests/acp-stdio.test.ts` covering notification failure, malformed JSON and blank-line handling.
- Added `eslint/no-empty` as an error gate in `.oxlintrc.json`.
- Rebuilt and committed `packages/plugin/dist/index.js`.
- There are still many comment-documented best-effort cleanup catches in the repository; Q1 only removed the truly empty diagnostics. A later batch must decide whether those paths need observable error reporting or explicit typed outcomes.

Verification for Q1:

- `pnpm --filter @ds-harness-remote/app-core check` — passed
- `pnpm --filter @ds-harness-remote/app-core test` — 138 files / 1,228 tests passed
- `pnpm --filter @ds-harness-remote/client-core test` — 11 files / 144 tests passed
- `pnpm --filter ./packages/plugin test` — 157 files / 1,941 passed / 11 skipped
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `4c1f40a`

### Batch Q2 details

- Fixed explicit `any` in:
  - `apps/android/bench/index.tsx` (10)
  - `packages/app-core/src/services/browse-tracking.ts` (11)
  - `packages/app-core/src/ui/keyboard-inset.tsx` (2)
  - `packages/p2p/src/rtc-adapter.ts` (1)
  - `packages/plugin/src/acp/adapters/isolated-process.ts` (17)
  - `packages/plugin/src/acp/history-events.ts` (1)
  - `packages/plugin/src/acp/pi-tool-result.ts` (4)
  - `packages/plugin/src/workspace-bridge.ts` (1)
  - `scripts/transport-bench/host.ts` (1)
- Added `typescript/no-explicit-any` as an error gate in `.oxlintrc.json`.
- The test tree still contains 554 explicit-`any` findings; the gate has a temporary override for `**/tests/**`, `*.test.ts` and `*.test.tsx` until Q6. This is tracked debt, not full compliance.
- Rebuilt and committed `packages/plugin/dist/index.js`; updated the ACP history/configuration helpers and benchmark fixtures to typed records instead of `any`.

Verification for Q2:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter @ds-harness-remote/app-core check` — passed
- `pnpm --filter @ds-harness-remote/app-core test` — 138 files / 1,228 tests passed
- `pnpm --filter @ds-harness-remote/client-core test` — 11 files / 144 tests passed
- `pnpm --filter './packages/p2p' test` — 7 files / 72 tests passed
- `pnpm --filter './packages/plugin' test` — 157 files / 1,941 passed / 11 skipped
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `473d946`

### Batch Q3a details

- Removed unsafe type assertions in:
  - `packages/protocol/src/base64url.ts`
  - `packages/protocol/src/binary-workspace-read.ts`
  - `packages/protocol/src/ice-servers.ts`
  - `packages/protocol/src/index.ts` (gateway route, Zod schemas, relay payload)
  - `packages/protocol/src/transport-upgrade.ts`
  - `packages/crypto/src/node-chacha-poly.ts`
- Added record guards / typed Zod annotations / runtime `in` checks instead of narrowing casts; replaced the Node process global cast with `Reflect.get` plus a type guard.
- Added a per-package `no-unsafe-type-assertion` error gate for `packages/protocol/src/**/*.ts` and `packages/crypto/src/**/*.ts`.
- Rebuilt and committed `packages/plugin/dist/index.js`.
- Remaining `no-unsafe-type-assertion` and type-aware unsafe access in the rest of the source tree stays in Q3b; this batch is not a claim that the whole type-safety debt is gone.

Verification for Q3a:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/protocol' test` — 19 files / 166 tests passed
- `pnpm --filter '@ds-harness-remote/crypto' test` — 5 files / 28 tests passed
- `pnpm --filter './apps/server' test` — 6 files / 133 tests passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 tests passed
- `pnpm --filter './packages/plugin' test` — 157 files / 1,941 passed / 11 skipped
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `7060b82`

### Batch Q3b details

- Cleared all WebRTC source `no-unsafe-type-assertion` findings (19 assertion sites) in:
  - `packages/webrtc/src/adaptive-transport.ts`
  - `packages/webrtc/src/index.ts`
  - `packages/webrtc/src/upgraded-rtc-transport.ts`
  - `packages/webrtc/src/websocket-backpressure.ts`
- Replaced frame-payload casts with runtime object guards, explicit field validation, lease acknowledgement validation, and local narrowed values; replaced timer `unref` casts with `'unref' in` checks and used `in` narrowing for the sequenced transport predicate.
- Added `packages/webrtc/src/**/*.ts` to the per-package `no-unsafe-type-assertion` error gate in `.oxlintrc.json`.
- Enabling the package gate surfaced assertions that the earlier broad scan had not reported; the per-package gate is authoritative for the WebRTC package.
- Rebuilt and committed `packages/plugin/dist/index.js`.

Verification for Q3b:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter './packages/webrtc' test` — 4 files / 57 tests passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 tests passed
- `pnpm --filter '@ds-harness-remote/client-core' test` — 11 files / 144 tests passed
- `pnpm --filter './packages/plugin' test` — 157 files / 1,941 passed / 11 skipped
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `5959f00`

### Batch Q3c details

- Cleared all browser-source `no-unsafe-type-assertion` findings (8 assertion sites):
  - `apps/browser/src/background.ts` (3): generic storage return and two `JSON.parse` casts.
  - `apps/browser/src/server-api.ts` (1): host-list entry narrowing.
  - `apps/browser/src/ui.ts` (4): command response and runtime message state narrowing.
- Added `isAppState` / `isRemoteHost` runtime guards in `apps/browser/src/common.ts`; added `parseDeviceIdentity` / `parseCredentials` in the background worker; replaced the host filter with a named type guard.
- Added `apps/browser/tests/common.test.ts` (3 tests) covering the state guard.
- Added `apps/browser/src/**/*.ts` to the per-package `no-unsafe-type-assertion` error gate.

Verification for Q3c:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --dir apps/browser check` — passed
- `pnpm --dir apps/browser build` — passed
- `pnpm --dir apps/browser test` — 2 files / 4 tests passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `f578dbd`

### Batch Q3d details

- Cleared all server-source `no-unsafe-type-assertion` findings (21 assertion sites; 5 appeared only after enabling the package gate):
  - `apps/server/src/attention-webhook.ts` (2): direct/cause error code reads.
  - `apps/server/src/gateway.ts` (13): socket/error guards, map-iterator helpers, JSON envelope validation, and protocol payload schemas.
  - `apps/server/src/logger.ts` (4): redaction object narrowing, record reads, and log-level narrowing.
  - `apps/server/src/store.ts` (2): persistence error code and encrypted `PairingSession` parsing.
- Gateway control payloads now parse through `helloPayloadSchema`, `connectRequestPayloadSchema`, `transportSelectedPayloadSchema`, `secureHandshakePayloadSchema`, and `relayPayloadSchema` instead of narrowing casts; invalid payloads fail with `AUTH_INVALID` / `INVALID_MESSAGE`.
- Added `isPairingSession` plus nested pairing-device, credentials, token, and state guards for decrypted persisted sessions.
- Added `apps/server/src/**/*.ts` to the per-package `no-unsafe-type-assertion` error gate.

Verification for Q3d:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter './apps/server' check` — passed (`tsc` + web `tsc`)
- `pnpm --filter './apps/server' test` — 6 files / 133 tests passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `9b374ea`

### Batch Q3e details

- Cleared all p2p-source `no-unsafe-type-assertion` findings (20 assertion sites) in `packages/p2p/src/rtc-adapter.ts`:
  - Replaced peer/data-channel handler getter/setter casts with stored callbacks and typed DOM wrappers.
  - Normalized `createOffer` / `createAnswer`, ICE candidates, data-channel message data, and WebRTC stats instead of asserting raw DOM results.
  - Replaced `raw.send(data as never)` with branch-specific send calls and `binaryType` with a runtime value check.
- Added `packages/p2p/tests/rtc-adapter.test.ts` (3 tests) for event normalization, offer/answer, messages, candidates, and stats conversion.
- Added `packages/p2p/src/**/*.ts` to the per-package `no-unsafe-type-assertion` error gate.
- Rebuilt and committed `packages/plugin/dist/index.js`.

Verification for Q3e:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter './packages/p2p' test` — 8 files / 75 tests passed
- `pnpm --filter './packages/webrtc' test` — 4 files / 57 tests passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 tests passed
- `pnpm --filter './packages/plugin' test` — 157 files / 1,941 passed / 11 skipped
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `1425122`

### Batch Q3f details

- Cleared both `no-unsafe-type-assertion` findings in `packages/tui-plugin/src/index.ts`:
  - Replaced the loader lookup cast with `isLoader` / `loaderEntryName` runtime guards.
  - Removed the cross-package Cordis context cast and passed the typed context directly; the current dependency graph typechecks without it.
- Added `packages/tui-plugin/src/**/*.ts` to the per-package `no-unsafe-type-assertion` error gate.

Verification for Q3f:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --dir packages/tui-plugin check` — passed
- `pnpm --dir packages/tui-plugin test` — bundle verification passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `5fd79f6`

### Batch Q3g details

- Cleared 10 `no-unsafe-type-assertion` findings across five client-core utility files:
  - `packages/client-core/src/codex-client.ts` (5): error code, source-kind array, Codex app-frame payload, JSON decode, and turn-id narrowing.
  - `packages/client-core/src/codex-subagent.ts` (1): record helper.
  - `packages/client-core/src/harness-questions.ts` (1): record helper.
  - `packages/client-core/src/push-target-client.ts` (1): AbortError name check.
  - `packages/client-core/src/transport-upgrader.ts` (2): timer `unref` checks.
- Added file-level `no-unsafe-type-assertion` gates for these five files; the remaining client-core files (about 28 assertions) stay in Q3h.
- Rebuilt and committed `packages/plugin/dist/index.js`.

Verification for Q3g:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/client-core' test` — 11 files / 144 tests passed
- `pnpm --filter './packages/plugin' test` — 157 files / 1,941 passed / 11 skipped
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `ba172fb`

### Batch Q3h details

- Cleared 12 `no-unsafe-type-assertion` findings across ten app-core utility files:
  - `lib/command-description.ts`, `lib/handoff-preview.ts`, `lib/workspace-key.ts`
  - `screens/chat/hardware-enter.ts`, `screens/chat/use-chat-scroll.ts`
  - `services/session-permissions.ts`
  - `state/attention-legacy.ts`, `state/attention-text.ts`, `state/ui-action-guard.ts`
  - `ui/theme.ts`
- Replaced record/environment/scroll-handler casts with runtime guards and typed locals; `sanitizeAttentionItems` now accepts a mutable array so unchanged input can be returned without a readonly-to-mutable assertion.
- Added file-level `no-unsafe-type-assertion` gates for these ten files.

Verification for Q3h:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 tests passed
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `5322cbc`

### Batch Q3i details

- Cleared 16 `no-unsafe-type-assertion` findings across 14 plugin utility files:
  - `acp/backend-probe-cache.ts`, `acp/history-events.ts`
  - `client-control.ts`, `client-runtime-contract.ts`, `client/host-mention.ts`
  - `codex/permissions.ts`, `harness-version.ts`
  - `hostc/api.ts`, `hostc/connection.ts`, `hostc/protocol/constants.ts`
  - `image-frame.ts`, `message-file-attachment.ts`
  - `model-share/borrower-coordinator.ts`, `remote-terminal-controller.ts`
- Replaced JSON/record/error/env/timer casts with runtime guards, typed locals, and explicit validation.
- Added file-level `no-unsafe-type-assertion` gates for these 14 files and rebuilt both plugin bundles.

Verification for Q3i:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter './packages/plugin' build` — passed
- Full plugin suite with one worker, `vitest run --minWorkers=1 --maxWorkers=1` — 157 files / 1,941 passed / 11 skipped
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Verification note: default-worker full plugin runs hit 5s/10s `codex-domain` timing-test timeouts under current host load; the affected tests passed in isolation, and no test timeout, assertion, or gate was changed. The serial full-suite run is the recorded pass.
- Commit: `cb6e5f2`

### Batch Q3j details

- Cleared 18 `no-unsafe-type-assertion` findings across 16 additional plugin files:
  - `acp/adapters/copilot-process.ts`
  - `client/hive-settings.ts`, `client/lan-web.ts`, `client/page-globals.ts`, `client/pairing-errors.ts`, `client/pairing.ts`
  - `codex/app-server.ts`, `codex/history-reader.ts`, `codex/sanitizers.ts`
  - `host-log-store.ts`
  - `model-share/failures.ts`, `plugin-stream.ts`, `remote-directory-browser.ts`, `terminal-policy.ts`, `update-check.ts`, `workspace-upload-authority.ts`
- Replaced DOM target, npm response, record, error-code, timer, stdout chunk, and unknown payload casts with runtime guards or explicit typed construction.
- Added file-level `no-unsafe-type-assertion` gates for these 16 files and rebuilt both plugin bundles.

Verification for Q3j:

- `pnpm --filter './packages/**' -r build` — passed
- Full plugin suite with one worker: `vitest run --minWorkers=1 --maxWorkers=1` — 157 files / 1,941 passed / 11 skipped
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `a3c08b7`

### Batch Q3k details

- Cleared 15 `no-unsafe-type-assertion` findings across 13 app-core files:
  - `screens/bot/reply-view.tsx` (3)
  - `screens/bot/use-bot-conversation-polling.ts`
  - `screens/chat/session-info.tsx`
  - `screens/intelligent-ui-card.tsx`
  - `screens/plugins-modal.tsx`
  - `screens/settings-screen.tsx`
  - `screens/workspace-file-viewer.tsx`
  - `services/app-update.ts`
  - `services/lan-upload-transport.ts`
  - `services/native-rtc-binary.ts`
  - `services/native-websocket-binary.ts`
  - `services/share-intent.ts`
  - `state/session-state.ts`
- Replaced native-module, release-response, presented-list, event-target, JSON, timeout and record casts with runtime checks; the settings navigation now iterates a typed section list.
- Added file-level `no-unsafe-type-assertion` gates for these 13 files.

Verification for Q3k:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 tests passed
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `4c40923`

### Batch Q3l details

- Cleared 10 `no-unsafe-type-assertion` findings across 9 app-core files:
  - `screens/bot/ds-bot-settings-subpages.tsx`
  - `screens/bot/editor.tsx` (2)
  - `screens/bot/mentions.ts`
  - `screens/bot/profile-sections.tsx`
  - `screens/bot/view-card.tsx`
  - `screens/bot/view-chart.tsx`
  - `screens/pdf-preview.tsx`
  - `services/chat-image-save-native.ts`
  - `ui/mermaid/mermaid-renderer.tsx`
- Replaced option-list, effort-list, mention target, table-row, chart category, native module, and renderer JSON casts with runtime validation and typed construction.
- Added file-level `no-unsafe-type-assertion` gates for these 9 files.

Verification for Q3l:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 tests passed
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `63a4068`

### Batch Q3m details

- Cleared 27 `no-unsafe-type-assertion` sites across 11 app-core files:
  - `screens/automation/use-automation-form.ts`
  - `screens/bot/replies.ts`
  - `screens/chat-process.ts`
  - `screens/chat/tool-semantics.ts`
  - `screens/session-title.ts`
  - `screens/workspace-files-panel.tsx`
  - `services/acp-backends.ts`
  - `state/acp-backend-helpers.ts`
  - `state/store.ts`
  - `ui/keyboard-inset.tsx`
  - `ui/markdown-helpers.ts`
- Replaced automation-picker, reply-envelope, args/todos, tool-semantic, session-title-field, native-module, event-payload, and callout casts with runtime guards or typed helpers.
- Added file-level `no-unsafe-type-assertion` gates for these 11 files.

Verification for Q3m:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 tests passed
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- `node scripts/check-repository-contracts.mjs --manifests-only` — passed
- `git diff --check` — passed
- Commit: `9a3657e`

### Batch Q8a details

- Registered `packages/plugin/src/secret-store.ts` in the dedicated plugin filesystem write allowlist, restoring the full repository contract gate (`7b9e5df`).
- Added six `#[cfg(test)]` unit tests for the Rust codec, two runnable documentation examples, `#![deny(missing_docs)]`, and `#[must_use]` on `encode`.
- Changed `language-conformance.yml` to run Go coverage with a 90% floor, Go fuzz smoke, Go benchmark smoke, Rust doctests, and warning-free Rust documentation.
- Updated the codec README verification commands.

Verification for Q8a:

- Go: `gofmt`, `go vet`, `go test` (coverage 90.9%), `go test -fuzz=FuzzRoundTrip -fuzztime=5s`, and benchmark smoke — passed
- Rust: `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test --all-targets --all-features` (6 unit + 6 integration), `cargo test --doc` (2), and `cargo doc` — passed
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Commit: `0e97934`
- Commit: `7b9e5df` (credential boundary allowlist repair)

### Batch Q3n details

- Cleared 17 `no-unsafe-type-assertion` sites across 10 plugin files:
  - `acp/virtual-harness.ts`
  - `acp/virtual-live.ts`
  - `acp/virtual-rpc-router.ts`
  - `acp/windows-spawn.ts` (3)
  - `client-codex-streams.ts` (2)
  - `hmr-safe-settings.ts` (2)
  - `hostc/protocol/frame.ts`
  - `local-mention-upload.ts`
  - `plugin-route-dispatcher.ts` (2)
  - `secret-store-provider.ts` (2)
- Replaced endpoint unions, model-selection records, child-process spawn results, Codex frame reception, HMR queue callbacks/global pump state, frame type bytes, upload bodies, dispatcher payloads, and Electron safeStorage module loads with guards or typed construction.
- Added file-level `no-unsafe-type-assertion` gates for these 10 files and rebuilt the committed plugin bundle.

Verification for Q3n:

- `pnpm --filter './packages/**' -r build` — passed
- Full plugin suite with one worker: 157 files / 1,941 passed / 11 skipped
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Commit: `6ad28a2`

### Batch Q3o details

- Cleared 22 `no-unsafe-type-assertion` sites across 10 plugin files:
  - `client/account-verification.ts` (2)
  - `client/footer-lane.ts` (2)
  - `client/header.ts` (2)
  - `client/navigation.ts` (2)
  - `client/task-notifications.ts` (2)
  - `codex/history-preview.ts` (2)
  - `frame-size-guard.ts` (2)
  - `hostc/streams.ts` (3)
  - `session-upstream-failure.ts` (2)
  - `workspace-path-guard.ts` (3)
- Replaced DOM event/target, storage JSON, footer measurement, notification records, history-preview handles, JSON sizing, HTTP iteration, WebSocket errors, upstream error codes, and workspace path casts with runtime validation or typed construction.
- Added file-level `no-unsafe-type-assertion` gates for these 10 files and rebuilt both committed plugin bundles.

Verification for Q3o:

- `pnpm --filter './packages/**' -r build` — passed
- Full plugin suite with one worker: 157 files / 1,941 passed / 11 skipped
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Commit: `b116e6e`

### Batch Q3p details

- Cleared 20 `no-unsafe-type-assertion` sites across 8 plugin files:
  - `acp/adapters/cursor-process.ts` (2)
  - `acp/adapters/kimi-process.ts` (2)
  - `acp/adapters/opencode-native-api.ts` (2)
  - `acp/image-content.ts` (2)
  - `acp/workspace-store.ts` (3)
  - `client-capabilities.ts` (3)
  - `control-route.ts` (3)
  - `safe-error.ts` (3)
- Replaced adapter params, chunk buffers, Kimi text extraction, OpenCode error/session results, image envelopes, empty persistence maps, capability arrays, client-request records, admitted-peer fields, and error details/reason casts with runtime validation or typed construction.
- Added file-level `no-unsafe-type-assertion` gates for these 8 files and rebuilt the committed plugin bundle.

Verification for Q3p:

- `pnpm --filter './packages/**' -r build` — passed
- Full plugin suite with one worker: 157 files / 1,941 passed / 11 skipped
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Commit: `d37e3e6`

### Batch Q8b details

- Added Go codec CI gates for `staticcheck`, `govulncheck`, and `golangci-lint`, installing the tools into the runner before use.
- Raised the Go codec job timeout to 15 minutes for the analyzer installation and checks.
- Updated the codec verification README with the new local tool commands.

Verification for Q8b:

- `go vet ./...` — passed
- `go test -count=1 ./...` — passed
- `staticcheck ./...` — passed
- `govulncheck ./...` — no vulnerabilities found
- `golangci-lint run ./...` — 0 issues
- Workflow YAML parsed successfully
- Full `node scripts/check-repository-contracts.mjs` — passed
- `git diff --check` — passed
- Commit: `b93691f`

### Batch Q3q details

- Cleared 12 `no-unsafe-type-assertion` sites across 4 plugin files:
  - `host-pairing.ts` (2)
  - `model-share/replay-source.ts` (3)
  - `server-credentials.ts` (4)
  - `workspace-git.ts` (3)
- Replaced discovery/response JSON, replay-source records, errno codes, credential-store reads, and workspace filesystem error codes with runtime guards or typed construction.
- Added file-level `no-unsafe-type-assertion` gates for these 4 files and rebuilt the plugin bundle.

Verification for Q3q:

- `pnpm --filter './packages/**' -r build` — passed
- `node scripts/verify-dsh-plugin.mjs` — passed
- Targeted tests (workspace-git, server-credentials, host-pairing, pairing-failure, model-share): 7 files / 190 passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full plugin suite (single worker): 156 files / 1,940 passed / 11 skipped, **1 pre-existing timeout** in `tests/codex-domain.test.ts` (`does not replace a populated reconnect baseline...`); the same test also times out with Q3q stashed at Q3p HEAD, so it is not caused by this batch. The earlier 3 additional codex timeouts passed individually after cleaning a leftover RTC helper process.
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Commit: `e7546eb`

### Batch Q3r details

- Cleared 15 `no-unsafe-type-assertion` sites across 4 plugin files:
  - `plugin-route-client.ts` (5)
  - `remote-upload-client.ts` (3)
  - `rpc-router.ts` (4)
  - `workspace-upload.ts` (3)
- Replaced error-name/cause fields, route-response statuses, upload envelopes/status/result objects, RPC request payloads, log endpoints, upload scope records, and link error codes with runtime guards or typed construction.
- Added file-level `no-unsafe-type-assertion` gates for these 4 files and rebuilt both plugin bundles.

Verification for Q3r:

- `pnpm --filter './packages/**' -r build` — passed
- `node scripts/verify-dsh-plugin.mjs` — passed
- Targeted tests (workspace upload, route client/bridge/dispatcher, remote upload, rpc-router): 8 files / 106 passed
- Plugin lifecycle start/stop tests: 16 passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Full plugin suite: the known pre-existing `codex-domain` timeout remains; Q3r is otherwise verified by the targeted and lifecycle tests above.
- Runnable evidence: build and plugin bundle verification passed; plugin lifecycle tests load, start and stop the plugin successfully. GUI/desktop opening is not applicable to this plugin boundary; no residual test helper process was observed after cleanup.
- Retrospective summary: all four files are pure boundary/type-guard changes; behavior preserved by targeted tests. No public API or dependency changes. The remaining risk is the pre-existing full-suite timeout, not Q3r behavior.
- Commit: `6d7b839`

### Batch Q3s details

- Cleared 9 `no-unsafe-type-assertion` sites across 4 plugin files:
  - `identity-store.ts` (2)
  - `loopback-preview.ts` (3)
  - `secret-store.ts` (2)
  - `worktree-route-guard.ts` (2)
- Replaced credential JSON records, secret-store errno codes, worktree fs error codes/record construction, and loopback body/WebSocket data handling with runtime guards.
- Added file-level `no-unsafe-type-assertion` gates for these 4 files and rebuilt the plugin bundle.

Verification for Q3s:

- `pnpm --filter './packages/**' -r build` — passed
- `node scripts/verify-dsh-plugin.mjs` — passed
- Targeted tests (identity/secret/credential store, worktree route, loopback): 8 files / 98 passed / 3 skipped
- Plugin lifecycle start/stop tests: 16 passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Full plugin suite retains the known pre-existing `codex-domain` timeout; no new failure was observed from Q3s targeted coverage.
- Runnable evidence: package build and bundle verification passed; lifecycle tests load/start/stop the plugin; no GUI startup applies to this plugin library boundary.
- Retrospective summary: all changes are localized boundary guards; no API or dependency changes. No subagents were used; validation was serial and targeted. Residual risk is the pre-existing full-suite timeout.
- Commit: `013da49`

### Batch Q3t details

- Cleared 9 `no-unsafe-type-assertion` sites across 3 plugin files:
  - `acp/adapters/opencode-process.ts` (3)
  - `codex/method-policy.ts` (3)
  - `config.ts` (3)
- Replaced session-update params/archive entries/stdout chunks, Codex schema keys/parse results, and volatile-schema probing with runtime guards and typed reconstruction.
- Added file-level `no-unsafe-type-assertion` gates for these 3 files and rebuilt the plugin bundle.

Verification for Q3t:

- `pnpm --filter './packages/**' -r build` — passed
- `node scripts/verify-dsh-plugin.mjs` — passed
- Targeted tests (config, ACP method policy, OpenCode process/native API, Codex virtual harness): 5 files / 71 passed
- Plugin lifecycle start/stop tests: 16 passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Full plugin suite retains the known pre-existing `codex-domain` timeout; Q3t targeted coverage passed with no new failure.
- Runnable evidence: package build and bundle verification passed; lifecycle tests load/start/stop the plugin; no GUI startup applies to this plugin library boundary.
- Retrospective summary: behavior-preserving guards only, no public API or dependency changes. Residual risk remains the pre-existing full-suite timeout.
- Commit: `2fd7ae5`

### Batch Q3u details

- Cleared 3 `no-unsafe-type-assertion` sites across 2 plugin files:
  - `acp.ts` (2)
  - `encoded-message.ts` (1)
- Replaced ACP session/new and session/load response casts with runtime guards, and replaced the encoded publish handler cast with a typed closure using `Reflect.apply`.
- Added file-level `no-unsafe-type-assertion` gates for these 2 files and rebuilt the plugin bundle.

Verification for Q3u:

- `pnpm --filter './packages/**' -r build` — passed
- `node scripts/verify-dsh-plugin.mjs` — passed
- Targeted tests (ACP gateway/stdio and single-encode reuse): 3 files / 79 passed
- Plugin lifecycle start/stop tests: 16 passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Full plugin suite retains the known pre-existing `codex-domain` timeout; Q3u targeted coverage passed with no new failure.
- Runnable evidence: package build and bundle verification passed; lifecycle tests load/start/stop the plugin. No GUI startup applies to this plugin library boundary.
- Retrospective summary: minimal guard-only changes; no API or dependency changes. Residual risk is the pre-existing full-suite timeout.
- Commit: `4bba0f3`

### Batch Q3v details

- Cleared 6 `no-unsafe-type-assertion` sites across 2 plugin files:
  - `remote-tools.ts` (3)
  - `session-list-cache.ts` (3)
- Replaced tool metadata keys/registry/inbox event casts and session projection/result/promise placeholders with runtime guards or typed construction.
- Added file-level `no-unsafe-type-assertion` gates for these 2 files and rebuilt the plugin bundle.

Verification for Q3v:

- `pnpm --filter './packages/**' -r build` — passed
- `node scripts/verify-dsh-plugin.mjs` — passed
- Targeted tests (remote-tools, remote-session-tools, session-list-cache): 3 files / 31 passed
- Plugin lifecycle start/stop tests: 16 passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Full plugin suite retains the known pre-existing `codex-domain` timeout; Q3v targeted coverage passed with no new failure.
- Runnable evidence: package build and bundle verification passed; lifecycle tests load/start/stop the plugin; no GUI startup applies to this plugin library boundary.
- Retrospective summary: guard-only changes preserving behavior; no API or dependency changes. Residual risk is the pre-existing full-suite timeout.
- Commit: `fd160a8`

### Batch Q3w details

- Cleared 3 `no-unsafe-type-assertion` sites across 2 app-core files:
  - `lib/errors.ts` (2)
  - `state/workspace-actions.ts` (1)
- Replaced error-detail remoteCode casts with `in`-guards and the Cursor client resolver cast with `Reflect.get`.
- Added file-level `no-unsafe-type-assertion` gates for these 2 files.

Verification for Q3w:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed (renderers, workspace data-plane verification, tsc)
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 passed
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Runnable evidence: shared build, app-core check, full app-core tests, and Android/iOS checks passed. App-core is a shared library; no GUI was opened in this headless environment.
- Retrospective summary: behavior-preserving guards only; no API, dependency, or platform-specific change. The app-core test suite covers the affected error and workspace-action paths. Residual risk is limited to the known full plugin suite `codex-domain` timeout, which is outside this app-core batch.
- Commit: `7360083`

### Batch Q3x details

- Cleared 5 `no-unsafe-type-assertion` sites across 2 app-core files:
  - `services/bot-catalog.ts` (2)
  - `state/ui-artifacts.ts` (3)
- Replaced agent-id/inbox casts with narrowed locals and flatMap guards; replaced UI-artifact version/block casts with runtime record guards.
- Added file-level `no-unsafe-type-assertion` gates for these 2 files.

Verification for Q3x:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 passed
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Runnable evidence: shared build, app-core check, full app-core tests, and Android/iOS checks passed. App-core is a shared library; no GUI was opened.
- Retrospective summary: guard-only changes preserving behavior; no API, dependency, or platform-specific changes.
- Commit: `e8ae61b`

### Batch Q3y details

- Cleared 2 `no-unsafe-type-assertion` sites in `app-core/src/ui/markdown.tsx` by copying readonly inputs into mutable arrays before returning or parsing referenced files.
- Added the file-level `no-unsafe-type-assertion` gate.

Verification for Q3y:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 passed
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Runnable evidence: shared build, app-core check, full app-core tests, and Android/iOS checks passed. App-core is a shared library; no GUI was opened.
- Retrospective summary: behavior-preserving array copies remove the assertions without changing referenced-file ordering. Residual risk is limited to the known full plugin suite `codex-domain` timeout, outside this app-core batch.
- Commit: `88b2a7e`

### Batch Q3z details

- Cleared 2 `no-unsafe-type-assertion` sites in `app-core/src/services/codex.ts` by reconstructing native session events and history views from validated fields instead of asserting them.
- Preserved optional `sourceEventSeqs`, `surfaceOp`, and `ignorable` only when their runtime shapes validate.
- Added the file-level `no-unsafe-type-assertion` gate.

Verification for Q3z:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 passed
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Runnable evidence: shared build, app-core check, full app-core tests, and Android/iOS checks passed. App-core is a shared library; no GUI was opened.
- Retrospective summary: field-level validation preserves valid event/view data and drops only malformed optional fields that were previously forced through by assertions.
- Commit: `3366ec8`

### Batch Q3aa details

- Cleared 2 `no-unsafe-type-assertion` sites in `app-core/src/services/terminal-attachment.ts` by validating the retention frame and constructing typed snapshot/output/state terminal frames.
- Added `isTerminalInfo` runtime guarding for terminal metadata and a file-level gate.

Verification for Q3aa:

- `pnpm --filter './packages/**' -r build` — passed
- `pnpm --filter '@ds-harness-remote/app-core' check` — passed
- `pnpm --filter '@ds-harness-remote/app-core' test` — 138 files / 1,228 passed
- `pnpm --dir apps/android check` — passed
- `pnpm --dir apps/ios check` — passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Runnable evidence: shared build, app-core check, full app-core tests, and Android/iOS checks passed. App-core is a shared library; no GUI was opened.
- Retrospective summary: invalid terminal frames now fail through the same error paths instead of flowing through type assertions; valid frames render with identical semantics.
- Commit: `2bfe835`

### Batch Q3ab details

- Cleared 2 `no-unsafe-type-assertion` sites in `plugin/src/acp/virtual-history.ts` by preserving already-valid native event entries by identity and constructing a typed event for missing/non-finite timestamps.
- Preserved valid optional `surfaceOp`; malformed optional values are dropped.
- Added the file-level `no-unsafe-type-assertion` gate; rebuilt the plugin bundle.

Verification for Q3ab:

- `pnpm --filter './packages/**' -r build` — passed
- `node scripts/verify-dsh-plugin.mjs` — passed
- Targeted tests (ACP virtual harness/history/subsystems): 3 files / 62 passed
- Plugin lifecycle start/stop tests: 16 passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Runnable evidence: shared build and bundle verification passed; lifecycle tests start/stop the plugin.
- Retrospective summary: the initial reconstruction changed object identity for valid events; the existing identity test caught it and the final code preserves identity for valid entries while constructing only normalized malformed-time entries.
- Commit: `567e7c8`

### Batch Q3ac details

- Cleared 2 `no-unsafe-type-assertion` sites in `plugin/src/acp/adapters/antigravity/transcript-watcher.ts` by normalizing parsed records into `StepLogRecord` instead of asserting JSON results.
- Preserved permissive partial records required by existing tests: missing status defaults to `RUNNING`, missing timestamps normalize to empty strings, and malformed optional fields are dropped.
- Added the file-level `no-unsafe-type-assertion` gate; rebuilt the plugin bundle.

Verification for Q3ac:

- `pnpm --filter './packages/**' -r build` — passed
- `node scripts/verify-dsh-plugin.mjs` — passed
- Targeted tests (Antigravity watcher/loader/process): 3 files / 36 passed
- Plugin lifecycle start/stop tests: 16 passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Runnable evidence: shared build and bundle verification passed; lifecycle tests start/stop the plugin.
- Retrospective summary: the first strict guard rejected existing partial-record fixtures (14 failures); normalization retained permissive input compatibility and all 36 targeted tests then passed.
- Commit: `d6840c5`

### Batch Q3ad details

- Cleared 4 `no-unsafe-type-assertion` sites in `plugin/src/acp/method-policy.ts` by using an allowlist guard, schema lookup after narrowing, and normalized parsed params.
- The optional `dsh/workspaceList` schema now returns `{}` when Zod yields no data, preserving the record contract.
- Added the file-level `no-unsafe-type-assertion` gate; rebuilt the plugin bundle.

Verification for Q3ad:

- `pnpm --filter './packages/**' -r build` — passed (first build exposed an optional-schema `undefined` data union, fixed with `?? {}`)
- `node scripts/verify-dsh-plugin.mjs` — passed
- Targeted tests (ACP method policy/workspace controls, AGL image store): 3 files / 11 passed / 1 skipped
- Plugin lifecycle start/stop tests: 16 passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Runnable evidence: shared build and bundle verification passed; lifecycle tests start/stop the plugin.
- Retrospective summary: the optional ACP workspace-list schema required normalization to an empty record; behavior for non-optional schemas is unchanged.
- Commit: `d3172ad`

### Batch Q3ae details

- Cleared 4 `no-unsafe-type-assertion` sites in `plugin/src/remote-rpc-plugins.ts` by adding `isLoader`/`isRegistry` guards around Cordis loader and Typert registry lookups.
- Invalid plugin metadata lookups now fail closed through the existing catch paths.
- Added the file-level `no-unsafe-type-assertion` gate; rebuilt the plugin bundle.

Verification for Q3ae:

- `pnpm --filter './packages/**' -r build` — passed
- `node scripts/verify-dsh-plugin.mjs` — passed
- Targeted tests (remote RPC plugins/allowlist): 2 files / 6 passed
- Plugin lifecycle start/stop tests: 16 passed
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors / 188 existing warnings
- Full `node scripts/check-repository-contracts.mjs` — passed
- `node --test scripts/check-repository-contracts.test.mjs` — 14 passed
- `git diff --check` — passed
- Runnable evidence: shared build and bundle verification passed; lifecycle tests start/stop the plugin.
- Retrospective summary: guard-only changes preserving existing fail-closed behavior; no public API or dependency changes.
- Commit: `06bdad4`

### Batch Q7 details

- Fixed all 8 empty Kotlin catch blocks in `RemoteForegroundService.kt` and
  `RemoteProcessTextModule.kt` with explicit best-effort recovery comments.
- Wrapped all 27 Kotlin lines over 120 columns in `InlineSelection.kt`,
  `RemoteDownloadsModule.kt`, `RemoteForegroundService.kt` and
  `RemoteProcessTextModule.kt`.
- Added `apps/android/scripts/check-kotlin-quality.mjs` and wired it into the
  Android `check` script; it gates empty catch bodies, lines over 120 columns,
  `!!`, `GlobalScope`, `runBlocking` and `Dispatchers.Unconfined`.
- Added `apps/android/plugins/with-kotlin-quality.js` and registered it in
  `app.json`; generated projects now set `kotlin.code.style=official`.
- Added `.editorconfig` Kotlin settings (`indent_size = 4`,
  `max_line_length = 120`, `ktlint_code_style = ktlint_official`) and formatted
  all 13 tracked Kotlin files with ktlint 1.8.0.
- Added the standalone `tools/kotlin-quality` Gradle project (ktlint 1.8.0,
  detekt 1.23.8, JDK 17/21) with a 157-entry detekt baseline and
  `build.maxIssues: 0`; added the `kotlin-quality` CI job.
- Added `apps/android/plugins/gradle/android-native-compat.init.gradle` and
  `expo-build-properties` `android.cmakeVersion = "3.30.5"` so clean clones,
  `scripts/install-android-release.sh`, CI APK and release jobs apply the CMake
  and explicit `-lc++_shared` fix without a machine-local init script.
- Unblocked the native toolchain with JDK 17.0.2, Gradle 9.3.1, Android SDK 36,
  NDK 27.1.12297006 and CMake 3.30.5.
- Re-ran `expo prebuild --platform android --no-install` and built both the
  debug and release APKs with the tracked init script and formatted Kotlin
  source. The release APK embeds the generated Hermes bundle whose SHA-256 is
  `1725ea6681d416661a93286e5eaeb59e1af6932d8b11c50cb5abee5d19b2901d`.

Verification for Q7:

- `node apps/android/scripts/check-kotlin-quality.mjs` — 13 files, 0 findings
- `pnpm --filter @ds-harness-remote/android check` — passed
- `pnpm --filter @ds-harness-remote/android test` — 1 file / 4 tests passed
- `tools/kotlin-quality/gradlew ktlintCheck detekt --no-daemon` — passed on JDK
  17 and JDK 21
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors /
  188 existing warnings
- `pnpm --dir apps/ios check` — passed
- `gradle --init-script ../plugins/gradle/android-native-compat.init.gradle` plus `assembleDebug -PreactNativeArchitectures=arm64-v8a` — `BUILD SUCCESSFUL`
- `aapt2 dump badging` — package `io.github.liguobao.dshremote`, versionCode 81,
  minSdk 26, targetSdk 36
- `gradle --offline --init-script ../plugins/gradle/android-native-compat.init.gradle`
  with `:app:assembleRelease -PreactNativeArchitectures=arm64-v8a` — `BUILD SUCCESSFUL`
  (464 tasks, 276 executed, 188 up-to-date); release APK embedded bundle hash
  matches the generated bundle.
- Runtime: AEHD 2.2 was installed, an API 36 x86_64 AVD booted, the x86_64
  release APK installed, and MainActivity reached the sign-in screen with
  `ReactNativeJS` `Running "main"` and no `AndroidRuntime` fatal; HOME and
  force-stop left no app PID.
- Evidence: `docs/quality-evidence/Q7/README.md`
- Documented Q7 gaps: native-module unit tests, an authenticated sign-in smoke
  path, and a fresh CI run of `kotlin-quality` / `android-apk`; the batch is
  marked complete with these gaps explicit rather than hidden.
- Commit: `409dace` (initial Q7 source fixes and toolchain evidence); follow-up
  `4818ec5` adds ktlint/detekt, the Kotlin CI job, formatting and reproducible
  native build configuration.

### Batch Q3af details (in progress)

- Cleared 8 script assertions: 3 in `scripts/check-device-pairing.ts`
  (pairing resolution/claim guards and a typed WebSocket factory) and 5 in
  `scripts/transport-bench/host.ts` (ArrayBuffer copy helper, request/output
  guards and Buffer narrowing).
- Added file-level `typescript/no-unsafe-type-assertion` gates for both scripts.
- `pnpm exec oxlint --type-aware --quiet packages apps scripts` — 0 errors /
  188 existing warnings; source assertion scan is 464 after this batch.
- No standalone runtime smoke was possible for these tooling scripts:
  `check-device-pairing.ts` requires the external C# server fixture and
  `transport-bench/host.ts` is a long-running benchmark host. The remaining
  Q3af work is package/app source assertions.
- Commit: `f1e5244`.

#### Q3af app-core sub-batch

- Cleared 9 assertions: 3 in `packages/app-core/src/screens/chat-images.ts`
  (record/media-type guards), 3 in `message-actions.tsx` (safe model field reads)
  and 3 in `chat-screen.tsx` (safe error name/code/message reads).
- Added file-level gates for all three files.
- Verification: `pnpm --filter @ds-harness-remote/app-core check` passed; full
  app-core suite passed (138 files / 1,228 tests); targeted
  `chat-images-preview.test.ts` + `message-actions.test.ts` passed (10 tests);
  Android/iOS workspace checks passed; full Oxlint 0 errors / 188 warnings.
- Runnable gate: rebuilt the x86_64 release APK after bundling, installed and
  launched it on the AEHD emulator; `am start` returned `Status: ok`,
  `LaunchState: COLD`, top resumed activity `MainActivity`, no fatal logcat.
- Source assertion scan is 455 after this sub-batch.
- Commit: `ec8eeb8`.

#### Q3af app-core transcript sub-batch

- Cleared 3 assertions in `packages/app-core/src/screens/chat/use-chat-transcript.ts`
  by guarding projection/team records and member/task entries.
- Added the file-level gate. Targeted scan of the changed file reports 0
  `no-unsafe-type-assertion` findings; full Oxlint remains 0 errors / 188 warnings.
- Verification: app-core check passed; full app-core suite passed (138 files /
  1,228 tests); rebuilt x86_64 release APK, installed and launched on the AEHD
  emulator (`Status: ok`, `LaunchState: COLD`, top resumed activity `MainActivity`).
- Remaining source assertion count: 452.
- Commit: `e569f9f`.

#### Q3af plugin-route-bridge sub-batch

- Cleared 3 assertions in `packages/plugin/src/plugin-route-bridge.ts` by parsing
  the worktree body with the existing Zod schema and guarding the sanitized
  DS-Bot route body.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js` and
  verified the plugin bundle.
- Verification: plugin `check` passed; plugin-route bridge + lifecycle tests
  passed (2 files / 34 tests); full Oxlint 0 errors / 188 warnings; full
  packages build passed; repository contracts passed.
- Remaining source assertion count: 449.
- Blockers: none. Runnable evidence: plugin lifecycle start/stop tests and
  Android/iOS workspace checks passed in the surrounding verification run.
- Commit: `64c8403`.

#### Q3af harness-remote-bridge sub-batch

- Cleared 3 assertions in `packages/plugin/src/harness-remote-bridge.ts`
  (schedule error code, ENOENT code and image-reference record guards).
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js` and verified
  the plugin bundle.
- Verification: plugin `check` passed; bridge + route + lifecycle tests passed
  (3 files / 114 tests); full Oxlint 0 errors / 188 warnings; full packages build
  passed; Android/iOS checks passed; repository contracts passed.
- Remaining source assertion count: 446.
- Blockers: none.
- Commit: `a69a809`.

#### Q3af lan-upload sub-batch

- Cleared 4 assertions in `packages/plugin/src/lan-upload.ts` by narrowing
  WebSocket binary input and RPC request payload/params before dispatch.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; LAN upload tests passed (9 tests); full
  Oxlint 0 errors / 188 warnings; full packages build passed; plugin bundle
  verification passed; Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 442.
- Blockers: none.
- Commit: `450a00b`.

#### Q3af remote-terminal-provider sub-batch

- Cleared 4 assertions in `packages/plugin/src/remote-terminal-provider.ts` by
  narrowing spawn errors, validating the Host terminal handle, and adapting
  stream output without unchecked casts.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; remote-terminal provider + controller
  tests passed (2 files / 22 tests); full Oxlint 0 errors / 188 warnings;
  full packages build, plugin bundle verification, Android/iOS checks and
  repository contracts passed.
- Remaining source assertion count: 438.
- Blockers: none.
- Commit: `e023a0b`.

#### Q3af workspace-bridge sub-batch

- Cleared 4 assertions in `packages/plugin/src/workspace-bridge.ts` by typing the
  async iterator completion result and guarding filesystem error codes.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; CodeX workspace bridge + terminal provider
  tests passed (17 passed, 1 skipped); full Oxlint 0 errors / 188 warnings; full
  packages build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 434.
- Blockers: none.
- Commit: `d190a32`.

#### Q3af dsh-web-upstream sub-batch

- Cleared 4 assertions in `packages/plugin/src/dsh-web-upstream.ts` by guarding
  the Web server listener, legacy browser auth and entry-url auth shapes.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; `dsh-web-host.test.ts` passed (34 tests);
  full Oxlint 0 errors / 188 warnings; full packages build, plugin bundle
  verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 430.
- Blockers: none.
- Commit: `23b5fb0`.

#### Q3af compaction-store sub-batch

- Cleared 4 assertions in `packages/app-core/src/services/compaction-store.ts` by
  validating persisted compaction states before constructing typed scopes.
- Added the file-level gate.
- Verification: app-core `check` passed; full app-core suite passed (138 files /
  1,228 tests); full Oxlint 0 errors / 188 warnings; Android/iOS checks and
  repository contracts passed.
- Runnable gate: x86_64 release APK rebuilt and installed on the AEHD emulator;
  `am start` returned `Status: ok` / `LaunchState: COLD`; after dismissing the
  optional update dialog the sign-in screen rendered; force-stop left no PID and
  no `AndroidRuntime` fatal.
- Environment note: the pnpm virtual store was moved behind a short-path junction
  outside the repository to keep CMake prefab commands below Windows MAX_PATH;
  this is an ignored local-environment workaround, not a repository change.
- Remaining source assertion count: 426.
- Blockers: none.
- Commit: `aa58d29`.

#### Q3af loopback-host sub-batch

- Cleared 4 assertions in `packages/plugin/src/loopback-host.ts`: three HTTP
  `read()` results and one WebSocket message payload now pass through binary
  buffer guards instead of casts.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; `loopback.test.ts` passed (10 tests);
  full Oxlint 0 errors / 188 warnings; full packages build, plugin bundle
  verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 422.
- Blockers: none.
- Commit: `b4f13ab`.

#### Q3af hostc-protocol-messages sub-batch

- Cleared 5 assertions in `packages/plugin/src/hostc/protocol/messages.ts`
  by validating JSON records and constructing typed OPEN/HEAD payloads from
  narrowed fields.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; hostc protocol + stream tests passed
  (2 files / 18 tests); full Oxlint 0 errors / 188 warnings; full packages build,
  plugin bundle verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 417.
- Blockers: none.
- Commit: `906c08d`.

#### Q3af acp-gateway sub-batch

- Cleared 5 assertions in `packages/plugin/src/acp/gateway.ts`: tool-call
  arguments, replay params, Antigravity history probe, respond envelope and the
  buffered logger were narrowed or constructed without unchecked casts.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; ACP gateway + connection-isolation tests
  passed (2 files / 86 tests); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository contracts
  passed.
- Remaining source assertion count: 412.
- Blockers: none.
- Commit: `7a9963c`.

#### Q3af model-share-settings-store sub-batch

- Cleared 6 assertions in `packages/plugin/src/model-share/settings-store.ts`
  by replacing record casts with `isRecord` guards for the root store, host,
  borrower, sources and model-name maps.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; model-share + watch tests passed
  (2 files / 104 tests); full Oxlint 0 errors / 188 warnings; full packages build,
  plugin bundle verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 406.
- Blockers: none.
- Commit: `b0c9fbb`.

#### Q3af plugin-http sub-batch

- Cleared 7 assertions in `packages/plugin/src/plugin-http.ts` by guarding the
  WebServer, Connection, Loader and owner-peer shapes instead of casting them.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; `plugin-http.test.ts` passed (6 tests);
  full Oxlint 0 errors / 188 warnings; full packages build, plugin bundle
  verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 399.
- Blockers: none.
- Commit: `386870c`.

#### Q3af remote-typert-gateway sub-batch

- Cleared 6 assertions in `packages/plugin/src/remote-typert-gateway.ts` by
  validating stream frames, transferred frames, event payloads and session-list
  arrays instead of casting them.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; remote-typert + gateway-switch tests
  passed (2 files / 30 tests); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository contracts
  passed.
- Remaining source assertion count: 393.
- Blockers: none.
- Commit: `4bb8bbf`.

#### Q3af model-share-host sub-batch

- Cleared 7 assertions in `packages/plugin/src/model-share/host.ts` by guarding
  provider failures, image message/block records and constructing a valid
  `ImageAttachmentRef`; provider failures are normalized into `LlmFailure` via
  the official `ProviderRequestId` constructor.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; model-share + image-isolation tests
  passed (2 files / 105 tests); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository contracts
  passed.
- Remaining source assertion count: 386.
- Blockers: none.
- Commit: `3873fdb`.

#### Q3af remote-session-tools sub-batch

- Cleared 7 assertions in `packages/plugin/src/remote-session-tools.ts` by
  guarding worktree results, session targets, history record arrays and inbox
  projections; the generic record helper now uses `isRecord`.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; `remote-session-tools.test.ts` passed
  (20 tests); full Oxlint 0 errors / 188 warnings; full packages build, plugin
  bundle verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 379.
- Blockers: none.
- Commit: `1458c07`.

#### Q3af claude-process sub-batch

- Cleared 6 assertions in `packages/plugin/src/acp/adapters/claude-process.ts`
  by guarding session ids, history results and update params; ACP modes and
  commands now pass runtime validators.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; `acp-claude-history.test.ts` passed
  (12 tests); full Oxlint 0 errors / 188 warnings; full packages build, plugin
  bundle verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 373.
- Blockers: none.
- Commit: `2722680`.

#### Q3af client-runtime sub-batch

- Cleared 5 assertions in `packages/plugin/src/client-runtime.ts`: image reader
  call, directory listing, workspace creation, plugin route result and feature
  probe key now use validated values without casts.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; `client-runtime.test.ts` passed
  (37 tests); full Oxlint 0 errors / 188 warnings; full packages build, plugin
  bundle verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 368.
- Blockers: none.
- Commit: `a019228`.

#### Q3af antigravity transcript-loader sub-batch

- Cleared 6 assertions in
  `packages/plugin/src/acp/adapters/antigravity/transcript-loader.ts` by parsing
  transcript records and SQLite rows through validators; the SQLite module is
  checked before constructing `DatabaseSync`.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; transcript loader + watcher tests passed
  (2 files / 23 tests); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 362.
- Blockers: none.
- Commit: `74d6399`.

#### Q3af app-core native module guards sub-batch

- Cleared 9 assertions in `packages/app-core/src/services/foreground-service.ts`
  and `live-surface.ts` by validating React Native / Expo module values and
  driving foreground and live-activity native modules through checked accessors.
- Added both file-level gates.
- Verification: app-core `check` passed; full app-core suite passed
  (138 files / 1228 tests); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 353.
- Blockers: none.
- Commit: `bde32ed`.

#### Q3af client model-sharing UI sub-batch

- Cleared 8 assertions in `packages/plugin/src/client/model-sharing.ts` by
  checking DOM event targets (`HTMLInputElement`, `HTMLSelectElement`,
  `HTMLElement`, `HTMLDetailsElement`) before reading checked/value/open state.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; full Oxlint 0 errors / 188 warnings; full
  packages build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 345.
- Blockers: none.
- Commit: `5645fd8`.

#### Q3af owner-peer sub-batch

- Cleared 6 assertions in `packages/plugin/src/owner-peer.ts`: constructor,
  abort signal, dispose result, effect callback and returned stop callback are
  now validated without type assertions.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; owner-peer + peer-slot-ownership tests
  passed (2 files / 17 tests); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 339.
- Blockers: none.
- Commit: `e278739`.

#### Q3af model-share adapter sub-batch

- Cleared 9 assertions in `packages/plugin/src/model-share/adapter.ts`:
  messages, image blocks and refs use record guards; request ids are restored
  through `ProviderRequestId`; transport constructor and stream chunks use
  validated values.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; model-share + control + cancellation
  tests passed (3 files / 121 tests); full Oxlint 0 errors / 188 warnings; full
  packages build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 330.
- Blockers: none.
- Commit: `2970a0a`.

#### Q3af image-preview-metadata sub-batch

- Cleared 17 assertions in
  `packages/app-core/src/services/image-preview-metadata.ts` by replacing
  byte-index `as number` casts with undefined-safe reads.
- Added the file-level gate.
- Verification: app-core `check` passed; workspace-file-preview test passed
  (23 tests); full Oxlint 0 errors / 188 warnings; full packages build, plugin
  bundle verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 313.
- Blockers: none.
- Commit: `d83c2c7`.

#### Q3af isolated-process sub-batch

- Cleared 17 assertions in
  `packages/plugin/src/acp/adapters/isolated-process.ts` by guarding params,
  inbound messages, load results, config option results and history
  modes/commands with runtime validators.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; all 7 ACP process test files passed
  (67 tests); full Oxlint 0 errors / 188 warnings; full packages build, plugin
  bundle verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 296.
- Blockers: none.
- Commit: `9a09eb3`.

#### Q3af client settings UI sub-batch

- Cleared 17 assertions in `packages/plugin/src/client/settings.ts` by reading
  checkbox `checked`, input/textarea `value` and details `open` through
  structural event-target helpers that also work in Node tests without DOM
  constructors.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js` and
  `client.github.js`.
- Verification: plugin `check` passed; settings debug/ sign-in/ HMR tests passed
  (3 files / 29 tests); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 279.
- Blockers: none.
- Commit: `2f8d849`.

#### Q3af codex rpc-handlers sub-batch

- Cleared 16 assertions in `packages/plugin/src/codex/rpc-handlers.ts`:
  string params use a typed reader; project roots and sanitized thread list
  use record/array guards.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; `codex-domain.test.ts` passed
  (57 tests / 3 skipped); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 263.
- Blockers: none.
- Commit: `d233b18`.

#### Q3af server-connection sub-batch

- Cleared 15 assertions in `packages/plugin/src/server-connection.ts`:
  control payloads now use the exported protocol schemas; lease acks use the
  lease schema; WebSocket socket and terminate checks use runtime guards.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; `server-connection.test.ts` passed
  (62 tests); full Oxlint 0 errors / 188 warnings; full packages build, plugin
  bundle verification, Android/iOS checks and repository contracts passed.
- Remaining source assertion count: 248.
- Blockers: none.
- Commit: `f84ef7d`.

#### Q3af antigravity-process sub-batch

- Cleared 18 assertions in
  `packages/plugin/src/acp/adapters/antigravity-process.ts` by guarding
  request params, model selection, prompt content, stdout chunks/events, tool
  info and result records.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js`.
- Verification: plugin `check` passed; `acp-antigravity-process.test.ts`
  passed (13 tests); full Oxlint 0 errors / 188 warnings; full packages build,
  plugin bundle verification, Android/iOS checks and repository contracts
  passed.
- Remaining source assertion count: 230.
- Blockers: none.
- Commit: `f6c37d3`.

#### Q3af client workspaces UI sub-batch

- Cleared 13 assertions in `packages/plugin/src/client/workspaces.ts` by reading
  event `checked`/`value`, focus targets, DOM containment and rejection codes
  through structural guards.
- Added the file-level gate; rebuilt `packages/plugin/dist/index.js` and
  `client.github.js`.
- Verification: plugin `check` passed; workspace selection + ACP workspace
  control tests passed (2 files / 6 tests, 1 skipped); full Oxlint 0 errors /
  188 warnings; full packages build, plugin bundle verification, Android/iOS
  checks and repository contracts passed.
- Remaining source assertion count: 217.
- Blockers: none.
- Commit: `97b367a`.

#### Q3af app-core state reducer sub-batch

- Cleared 10 assertions in `packages/app-core/src/state/event-reducer.ts`
  and `session-actions.ts` using record guards, native event guards, typed find
  predicates and typed recovery-code extraction.
- Added both file-level gates.
- Verification: app-core `check` passed; full app-core suite passed
  (138 files / 1228 tests); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 207.
- Blockers: none.
- Commit: `69a6af4`.

#### Q3af cursor service sub-batch

- Cleared 4 assertions in `packages/app-core/src/services/cursor.ts` by using
  kind-narrowed tool/message items and flat-mapping validated text blocks.
- Added the file-level gate.
- Verification: app-core `check` passed; full app-core suite passed
  (138 files / 1228 tests); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 203.
- Blockers: none.
- Commit: `a313305`.

#### Q3af message-helpers sub-batch

- Cleared 25 assertions in
  `packages/app-core/src/state/message-helpers.ts` by guarding inbox rows,
  sources, settled/active questions, deep-equality records and reusing prior
  arrays without a cast.
- Added the file-level gate.
- Verification: app-core `check` passed; full app-core suite passed
  (138 files / 1228 tests); full Oxlint 0 errors / 188 warnings; full packages
  build, plugin bundle verification, Android/iOS checks and repository
  contracts passed.
- Remaining source assertion count: 178.
- Blockers: none.
- Commit: `7da9052`.
