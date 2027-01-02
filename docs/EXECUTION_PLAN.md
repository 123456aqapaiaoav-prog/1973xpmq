# Execution Plan

> Living execution plan for the current repository. The full backlog remains in [TODO.md](TODO.md); this file tracks the active work queue and lets two independent tracks advance at the same time.

## Operating rules

- Do not wait for a user "continue" between completed tasks.
- No fixed cap on unblocked tracks, bugs, file-search shards, or web-research queries; the orchestrator admits work up to available CPU, memory, test, network and Git capacity, and queues excess work.
- Write workers use isolated branches/worktrees and own their files; one file has at most one writer at a time. Read-only searches may run concurrently.
- The Orchestrator is the only writer of this plan, `docs/TODO.md`, and `docs/EXPERIENCE.md`; integration and pushes are serialized.
- Every task must end with the relevant tests, type checks or builds, a clean `git diff`, a commit, and a push to `origin/main`. Fetch before integration; never force-push.
- Hardware, native SDK, upstream API, real-device and deployment work stays in the blocked table and is not counted as active progress.
- Record verification command, result, commit, source/experience status and follow-up unblocked work. A task may be marked complete from a runnable check only; source inspection alone is insufficient.
- Circuit breaker: after 5 consecutive failures, an environment/permission gap, or an unresolvable Git conflict, mark the task blocked and stop it.

## Concurrency control

| Queue / control | Entries | Owner | State |
|---|---|---|---|
| Task queue | D1 completion, mobile SecureStore contract, platform/native validation | Orchestrator | D1 done; platform items routed to X1/X2/X6 |
| Bug queue | none discovered in this round | BugFix workers | empty |
| Resource quota | adaptive CPU/memory/test/network; serial Git integration and push | Orchestrator | enforced |
| Integration queue | verified commits applied serially to `origin/main` | Integrator | serial |
| Push queue | one push at a time, no force-push | Integrator | serial |

| File lock / ownership | Writer | State |
|---|---|---|
| `docs/EXECUTION_PLAN.md`, `docs/TODO.md`, `docs/EXPERIENCE.md` | Orchestrator | exclusive |
| `packages/app-core/tests/storage-secure-store-contract.test.ts` | Orchestrator (verified in this round) | released after commit |

## Active tracks

| ID | Track | Task | Status | Parallel with | Verification | Done when |
|---|---|---|---|---|---|---|
| A1 | Dependency security | Resolve the remaining production audit advisories in `zod@3`, `image-size@1`, `domutils@3` / `css-what@6`, `minimatch`, `glob` and `uuid@7`, or prove and document an upstream blocker for each major upgrade | completed | B1, C1 | `pnpm audit --prod`, Android production export, full plugin suite, protocol and Server tests | Remaining advisories are zero or each surviving advisory has a verified compatibility blocker and a documented follow-up |
| B1 | Protocol / tunnel | Add Typert, CodeX and ACP tunnel golden vectors for accepted and rejected payloads, including strict extra-field, limit and `archivedFilter` rules | completed | A1, C1 | protocol conformance tests and type check | New vectors cover the documented tunnel shapes and the shared fixture gate passes |
| C1 | Windows Host | Verify and, where missing, implement Host instance lock, crash recovery and identity migration tests, including two-process coverage | completed | A1, B1 | full plugin tests on Windows plus targeted process-lock tests | The Windows Host lifecycle has executable multi-process coverage and no known lock/identity gap |
| D1 | Credentials | Move Plugin identity private key and refresh token toward system credential storage, starting with a Windows and Android design and testable abstraction | completed | A1 | design review, platform tests and no plaintext regression | The storage abstraction exists with platform implementations or an explicit, tested blocker |
| E1 | Noise | Independent Noise review with rekey/max-lifetime and disconnect key-cleanup decisions | completed | D1 | security design review and protocol/client tests | Decisions are recorded, protocol changes are specified, and cleanup behavior is covered by tests |
| F1 | Localization | Audit new Harness UI languages against Remote strings and `locale/*.json` metadata | completed | D1 | locale contract check and catalog inventory | Every supported language has a deliberate mapping or a documented fallback |

## Blocked / environment or upstream

| ID | Task | Blocker |
|---|---|---|
| X1 | Android background, Doze/OEM, TalkBack, large-font and real-device network matrix | Requires physical Android devices and native runtime; Node tests are not sufficient. Includes SecureStore locked-device/background and large-payload validation |
| X2 | iOS native device, APNs/Live Activity and cross-device matrix | Requires macOS, signing and physical devices. Includes iOS SecureStore Keychain accessibility and backup/restore behavior |
| X3 | HarmonyOS `entry@ohosTest` device runner | Requires HarmonyOS SDK/device runner and native test execution |
| X4 | Real coturn, NAT/UDP, Relay fallback and container-restart matrix | Requires a deployment with real network paths |
| X5 | Attention Inbox passive background subscription and DSH-Go Dart vectors | Requires official gateway/host implementation outside this repository |
| X6 | macOS/Linux real Electron `safeStorage` acceptance and default enablement for `DSH_REMOTE_SECRET_STORE=auto/system` | Windows validated with Electron 45.8.2 (actual provider auto selection, DPAPI round-trip, cross-restart decrypt, actual `SafeStorageSecretStore`); macOS/Linux still require those OSes; default remains `off` |
| X7 | Noise transport `rekey` v2 capability negotiation and cross-version rollout | Requires protocol v2 capability/product decision; v1 remains full reconnect key rotation |

## Blocker probe log (2026-12-27)

- X6 Windows: installed Electron 45.8.2 in a temporary directory outside the repository; `safeStorage.isEncryptionAvailable()` was true, actual `SafeStorageSecretStore` + `FileSecretStore` round-trip passed, a second Electron process decrypted the persisted ciphertext, the backing file contained no plaintext, and the real `DSH_REMOTE_SECRET_STORE=auto` provider selected `kind: 'os'` through the runtime `require('electron')` path and passed cross-restart. Reproduce with `ELECTRON_BIN=<electron executable> node scripts/verify-electron-safe-storage.mjs`. macOS/Linux remain unverified.
- X1/X2/X3: `adb`, `emulator`, `java`, `gradle`, `xcodebuild`, `hvigorw` and physical devices were unavailable; `ANDROID_HOME` / `ANDROID_SDK_ROOT` / `JAVA_HOME` were unset. Minimum external dependencies: X1 physical Android device plus SDK/Java/Gradle; X2 macOS, Xcode, signing and a physical iOS device; X3 HarmonyOS SDK and device runner.
- X4: `docker`, `podman`, `turnserver` and `coturn` were unavailable. Minimum external dependency: a Linux/container host with real coturn and controllable NAT/UDP paths.
- X5/X7: no DSH-Go Dart/Flutter toolchain was available; X5 requires the official gateway/DSH-Go implementation, X7 requires a protocol v2/product decision.
- Tiny-file scan: 1657 project files scanned excluding `.git`, `node_modules`, `dist`, `.expo`, `next`, `build`; **0 files ≤ 20 bytes**. No tiny-file integration was needed.

## Backlog mapping

- Protocol and security: [TODO.md](TODO.md) `协议与安全`
- Host and compatibility: [TODO.md](TODO.md) `Host、安装与兼容`
- Network and recovery: [TODO.md](TODO.md) `网络与恢复`
- Android and UI: [TODO.md](TODO.md) `Android 与界面`
- DS-Bot: [TODO.md](TODO.md) `DS-Bot`
- CodeX and ACP: [TODO.md](TODO.md) `CodeX 与 ACP`
- Tools and self-hosting: [TODO.md](TODO.md) `工具与自部署`

## Current status

- Latest pushed commit: see `git log -1` on `origin/main` (plan avoids self-referential hashes)
- Repository working tree: clean
- Last verified: repository contracts (localized metadata), app-core full tests (138 files / 1228 passed), app-core `check`, client-core tests (11 files / 144 passed), browser `check`/`build`/tests (2 files / 4 passed), tui-plugin `check`/test, p2p tests (8 files / 75 passed), Android and iOS `check`, full Oxlint (0 errors / 188 existing warnings after Q1 `no-empty`, Q2 `no-explicit-any`, Q3a protocol/crypto, Q3b webrtc, Q3c browser, Q3d server, Q3e p2p, Q3f tui-plugin, Q3g client-core utility, Q3h app-core utility, Q3i/Q3j plugin utility, Q3k app-core screen/service, Q3l app-core bot/renderer and Q3m app-core helper `no-unsafe-type-assertion` gates), mobile SecureStore contract tests (5), crypto Noise tests (28), Windows plugin full suite (157 files / 1941 passed / 11 skipped), protocol (166), WebRTC (57), Server (133), Android check and production export; SecretStore unit tests (5); credential secret-store tests (9); identity secret-store tests (7); secret-store provider tests (6); server-credentials tests (16); Windows Electron 45.8.2 real `safeStorage` probe (actual `DSH_REMOTE_SECRET_STORE=auto` provider selection, DPAPI round-trip, cross-restart decrypt, actual `SafeStorageSecretStore`, no plaintext in backing file)
- Completed tracks: A1 (dependency security), B1 (tunnel golden vectors), C1 (Windows Host lock/identity coverage), D1 (SecretStore wiring, migration, production selection and mobile SecureStore contract), E1 (Noise limits and cleanup), F1 (localization coverage and fallback)
- Active pair: none
- Next queued: none; X1–X7 remain blocked; X6 Windows portion validated, macOS/Linux and default enablement remain
- Completion definition: every executable plan track is completed or recorded in the blocked table; plan and experience notes are traceable
- Dependency audit: 49 → 13 advisories; remaining high/moderate items are documented upstream blockers (Metro `image-size`, react-native-svg `domutils` / `css-what`, `xcode` `uuid@7`, `glob@13`)

## Quality remediation goal (2026-12-27)

- Active plan: [QUALITY_REMEDIATION_LEDGER.md](QUALITY_REMEDIATION_LEDGER.md)
- Scope: the Go, JavaScript, Kotlin and Rust quality files.
- Batch Q1: completed (`4c1f40a`); Batch Q2: completed (`473d946`); Batch Q3a: completed (`7060b82`); Batch Q3b: completed (`5959f00`); Batch Q3c: completed (`f578dbd`); Batch Q3d: completed (`9b374ea`); Batch Q3e: completed (`1425122`); Batch Q3f: completed (`5fd79f6`); Batch Q3g: completed (`ba172fb`); Batch Q3h: completed (`5322cbc`); Batch Q3i: completed (`cb6e5f2`); Batch Q3j: completed (`a3c08b7`); Batch Q3k: completed (`4c40923`); Batch Q3l: completed (`63a3308`); Batch Q3m: completed (`9a3657e`); Batch Q8a: completed (`0e97934`); Batch Q3n: completed (`6ad28a2`); Batch Q3o: completed (`b116e6e`); Batch Q3p: completed (`d37e3e6`); Batch Q3q: completed (`e7546eb`); Batch Q3r: completed (`6d7b839`); Batch Q3s: completed (`013da49`); Batch Q3t: completed (`2fd7ae5`); Batch Q3u: completed (`4bba0f3`); Batch Q3v: completed (`fd160a8`); Batch Q3w: completed (`7360083`); Batch Q3x: completed (`e8ae61b`); Batch Q3y: completed (`88b2a7e`); Batch Q3z: completed (`3366ec8`); Batch Q3aa: completed (`2bfe835`); Batch Q3ab: completed (`567e7c8`); Batch Q3ac: completed (`d6840c5`); Batch Q3ad: completed (`d3172ad`); Batch Q3ae: completed (`06bdad4`); Q7 Kotlin: completed (`409dace`, `4818ec5`; toolchain unblocked, ktlint/detekt pass on JDK 17/21, CI job added, debug/release APKs built, AEHD emulator sign-in smoke passed; native unit tests and authenticated path documented gaps); Q3af (JS/TS unsafe type assertions) in_progress: 142 assertions fixed (8 scripts, 25 app-core, 109 plugin), 330 package/app assertions remaining; Batch Q8b: completed (`b93691f`); Q8c (Rust coverage and heavier gates) queued; current source assertion scan: 330. Interim retrospective and rescan are recorded in `docs/QUALITY_FINAL_RETROSPECTIVE.md` and `docs/QUALITY_RESCAN_REPORT.md`; they mark the goal as not converged.
