# Execution Plan

> Living execution plan for the current repository. The full backlog remains in [TODO.md](TODO.md); this file tracks the active work queue and lets two independent tracks advance at the same time.

## Operating rules

- Do not wait for a user "continue" between completed tasks.
- Keep up to two unblocked tracks active at once; when one track is blocked or waiting on a long verification run, advance the other.
- Every task must end with the relevant tests, type checks or builds, a clean `git diff`, a commit, and a push to `origin/main`.
- Hardware, native SDK, upstream API and deployment work stays in the blocked table and is not counted as active progress.
- Update this table when a task starts, completes, or becomes blocked. Do not mark a task complete from source inspection alone when a runnable check exists.

## Active tracks

| ID | Track | Task | Status | Parallel with | Verification | Done when |
|---|---|---|---|---|---|---|
| A1 | Dependency security | Resolve the remaining production audit advisories in `zod@3`, `image-size@1`, `domutils@3` / `css-what@6`, `minimatch`, `glob` and `uuid@7`, or prove and document an upstream blocker for each major upgrade | completed | B1, C1 | `pnpm audit --prod`, Android production export, full plugin suite, protocol and Server tests | Remaining advisories are zero or each surviving advisory has a verified compatibility blocker and a documented follow-up |
| B1 | Protocol / tunnel | Add Typert, CodeX and ACP tunnel golden vectors for accepted and rejected payloads, including strict extra-field, limit and `archivedFilter` rules | completed | A1, C1 | protocol conformance tests and type check | New vectors cover the documented tunnel shapes and the shared fixture gate passes |
| C1 | Windows Host | Verify and, where missing, implement Host instance lock, crash recovery and identity migration tests, including two-process coverage | completed | A1, B1 | full plugin tests on Windows plus targeted process-lock tests | The Windows Host lifecycle has executable multi-process coverage and no known lock/identity gap |
| D1 | Credentials | Move Plugin identity private key and refresh token toward system credential storage, starting with a Windows and Android design and testable abstraction | in_progress | A1 | design review, platform tests and no plaintext regression | The storage abstraction exists with platform implementations or an explicit, tested blocker |
| E1 | Noise | Independent Noise review with rekey/max-lifetime and disconnect key-cleanup decisions | completed | D1 | security design review and protocol/client tests | Decisions are recorded, protocol changes are specified, and cleanup behavior is covered by tests |
| F1 | Localization | Audit new Harness UI languages against Remote strings and `locale/*.json` metadata | completed | D1 | locale contract check and catalog inventory | Every supported language has a deliberate mapping or a documented fallback |

## Blocked / environment or upstream

| ID | Task | Blocker |
|---|---|---|
| X1 | Android background, Doze/OEM, TalkBack, large-font and real-device network matrix | Requires physical Android devices and native runtime; Node tests are not sufficient |
| X2 | iOS native device, APNs/Live Activity and cross-device matrix | Requires macOS, signing and physical devices |
| X3 | HarmonyOS `entry@ohosTest` device runner | Requires HarmonyOS SDK/device runner and native test execution |
| X4 | Real coturn, NAT/UDP, Relay fallback and container-restart matrix | Requires a deployment with real network paths |
| X5 | Attention Inbox passive background subscription and DSH-Go Dart vectors | Requires official gateway/host implementation outside this repository |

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
- Last verified: repository contracts (localized metadata), crypto Noise tests (28), Windows plugin full suite (156 files / 1938 passed / 11 skipped), protocol (166), WebRTC (57), Server (133), Android check and production export; SecretStore unit tests (5); credential secret-store tests (9); identity secret-store tests (7); secret-store provider tests (6); server-credentials tests (16)
- Completed tracks: A1 (dependency security), B1 (tunnel golden vectors), C1 (Windows Host lock/identity coverage), E1 (Noise limits and cleanup), F1 (localization coverage and fallback)
- Active pair: D1 (refresh-token/device.key SecretStore wiring, migration, rollback, cleanup and `DSH_REMOTE_SECRET_STORE` production entry selection implemented; platform acceptance and default enablement pending)
- Next queued: none; D1 platform acceptance and default enablement remain
- Dependency audit: 49 → 13 advisories; remaining high/moderate items are documented upstream blockers (Metro `image-size`, react-native-svg `domutils` / `css-what`, `xcode` `uuid@7`, `glob@13`)
