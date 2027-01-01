# Quality rescan report (interim)

Status: **INTERIM — NOT CONVERGED**. This is an orchestrator-run scan at the
round-40 budget boundary, not an independent Auditor cold-start audit.

- rescan_id: `rescan-2027-01-01-interim`
- Repository HEAD: `c62c275`
- Scope: `packages/**`, `apps/**`, `scripts/**` JavaScript/TypeScript source;
  repository quality matrix and ledger
- Independence: not independent (no fresh Auditor subagent/worktree)
- Clean environment: no

## Commands and observed results

| Check | Result |
| --- | --- |
| `git rev-parse HEAD` | `c62c275` |
| `git rev-parse origin/main` | `c62c275` at scan time |
| `pnpm exec oxlint --type-aware --quiet packages apps scripts` | 0 errors, 188 existing warnings |
| Oxlint with `typescript/no-unsafe-type-assertion: warn` (temporary config) | 464 source findings (292 plugin, 122 app-core, 35 client-core, 14 android, 1 server/web) |
| `node scripts/check-repository-contracts.mjs` | passed |
| `node --test scripts/check-repository-contracts.test.mjs` | 14 passed |
| In-scope file enumeration (excluding generated/dependency/build directories) | 1,170 files: JS/TS 1,152, Kotlin 13, Rust 3, Go 2 |

Assertion distribution:

- `packages/plugin`: 292
- `packages/app-core`: 122
- `packages/client-core`: 35
- `apps/android`: 14
- `apps/server/web`: 1

## Findings

| finding_id | language / dimension | rule_id | evidence | severity | status | suggested action | original batch |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-001 | JavaScript/TypeScript / type safety | JS-TYPE-002 | 464 `no-unsafe-type-assertion` source findings; plugin 292, app-core 122, client-core 35, apps/android 14, apps/server/web 1 | P1 | open | Continue Q3af assertion batches and add file gates | Q3a–Q3ae |
| R-002 | JavaScript/TypeScript / complexity | JS-CPLX-001 | Q4 queued; no final complexity/file-size evidence | P2 | open | Run complexity and file-size audit; split or document hotspots | Q4 |
| R-003 | JavaScript/TypeScript / resource lifecycle | JS-RES-001 | Q5 queued; no final listeners/timers/streams audit | P1 | open | Audit lifecycle and async loops; add targeted leak checks | Q5 |
| R-004 | JavaScript/TypeScript / tests | JS-TEST-001 | Q6 queued; full plugin suite retains pre-existing `codex-domain` timeout | P1 | open | Address test debt and the baseline timeout without weakening tests | Q6 |
| R-005 | Kotlin / all dimensions | KT-* | 7 Kotlin rows covered; ktlint/detekt pass on JDK 17/21, debug/release APKs built, AEHD emulator sign-in smoke passed; native unit tests/auth path/remote CI remain documented gaps | P1 | fixed | Re-run remote CI; add native/auth follow-ups | Q7 |
| R-006 | Rust / tests and coverage | RS-TEST-001 | Q8c queued; coverage/Miri/loom/fuzz/mutation evidence incomplete | P1 | open | Implement and run Q8c gates | Q8c |
| R-007 | JavaScript/TypeScript / static gates and CI | JS-GATE-001, JS-CI-001, Q9 | Q9 queued; final strict/coverage/CI evidence not collected | P2 | open | Complete Q9 strict gate, coverage and CI audit | Q9 |
| R-008 | Runtime / cold start | — | No clean-environment build/start/open/shutdown verification was performed for the whole project | P0 gate gap | open | Run isolated clean-environment build and runtime smoke before acceptance | all |
| R-009 | Plugin test suite | — | Pre-existing `tests/codex-domain.test.ts` timeout remains in the full suite | P1 | open | Diagnose and fix separately; do not waive or extend timeout | baseline |
| R-010 | Process / independence | — | No independent Auditor subagent; scan and retrospective ran in the main orchestrator | P2 | open | Repeat with a fresh Auditor in an isolated worktree | all |

## Coverage and consistency

- Rule matrix: 28 rows — 22 covered, 4 in_progress, 0 blocked, 2 queued; all
  `rescan_status` values remain `pending`.
- Completed batches: Q1, Q2, Q3a–Q3ae, Q7, Q8a, Q8b (36).
- Remaining batches: Q3af, Q4, Q5, Q6, Q8c, Q9.
- The ledger, plan and matrix agree on the 464-assertion count and completed
  batch IDs at this point.
- The full final required report corpus is present only as this interim report
  and [QUALITY_FINAL_RETROSPECTIVE.md](QUALITY_FINAL_RETROSPECTIVE.md); neither
  is an acceptance artifact.

## Convergence decision

Not converged. There are open P1 findings (and an unexecuted clean-environment
P0 runtime gate). No new P0 product failure was observed in the executed build
and targeted-test paths, but the required cold-start runtime gate was not
performed. The next round must continue remediation and then repeat an
independent cold-start rescan before any completion claim.
