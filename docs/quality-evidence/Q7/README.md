# Q7 Kotlin quality and native build evidence

Status: **in progress** — native toolchain is unblocked and the debug APK was
built; ktlint/detekt, native tests, release packaging and device/emulator
runtime checks remain open.

## Baseline findings

- Kotlin source files in scope: 13.
- Empty catch blocks: 8.
- Lines over 120 columns: 27.
- Existing scan found no `!!`, `GlobalScope`, `runBlocking`, `Dispatchers.Unconfined`, TODO,
  `NotImplementedError`, `println` or `Thread.sleep`.
- Existing project had no ktlint/detekt configuration.

## Changes verified

- The 8 empty catches now carry explicit best-effort recovery comments; no
  catch body is left empty without documentation.
- The 27 long lines were wrapped without changing behavior.
- Added `apps/android/scripts/check-kotlin-quality.mjs`, run through
  `pnpm --filter @ds-harness-remote/android check`; it gates empty catches,
  lines over 120 columns, `!!`, `GlobalScope`, `runBlocking` and
  `Dispatchers.Unconfined`.
- Added `apps/android/plugins/with-kotlin-quality.js` and registered it in
  `apps/android/app.json`; prebuild writes `kotlin.code.style=official` into the
  generated `gradle.properties`.
- Re-ran `expo prebuild --platform android --no-install`; the regenerated native
  project contains the source changes and the Kotlin style property.

## Toolchain used

- JDK 17 (`17.0.2`), Gradle `9.3.1`
- Android SDK platform/build-tools `36`, NDK `27.1.12297006`, CMake `3.30.5`
- React Native `0.86.2`, Expo SDK-generated Android project

The build required forcing CMake `3.30.5` and explicitly linking
`-lc++_shared` for the generated native autolinking targets; those fixes were
applied through a local Gradle init script, not a repo-tracked change. The
default SDK CMake `3.22.1` omitted the C++ runtime from the link line and failed
with undefined `std::__ndk1`/`__cxa_*` symbols.

## Commands and observed results

| Check | Result |
| --- | --- |
| `node apps/android/scripts/check-kotlin-quality.mjs` | passed: 13 files, 0 findings |
| `pnpm --filter @ds-harness-remote/android check` | passed, including build renderers, workspace verification, Kotlin gate and `tsc --noEmit` |
| `pnpm --filter @ds-harness-remote/android test` | 1 file / 4 tests passed |
| `pnpm exec oxlint --type-aware --quiet packages apps scripts` | 0 errors, 188 existing warnings |
| `pnpm --dir apps/ios check` | passed workspace data-plane verification |
| `gradle assembleDebug -PreactNativeArchitectures=arm64-v8a` | `BUILD SUCCESSFUL` (389 tasks, 361 executed, 28 up-to-date) |
| `aapt2 dump badging apps/android/android/app/build/outputs/apk/debug/app-debug.apk` | package `io.github.liguobao.dshremote`, versionCode `81`, versionName `0.6.13`, minSdk `26`, targetSdk `36` |

`apps/android/android/` is generated and ignored; it is not committed. The debug
APK was built from the prebuilt project and includes the Kotlin source changes.

## Remaining verification

- Configure and run ktlint and detekt with a checked failure threshold.
- Add native-module unit tests or an Android device/emulator smoke test.
- Build and verify the release APK with an embedded Hermes bundle.
- Add or confirm an Android CI APK job that runs the Kotlin gate.
- No connected Android device or emulator was available; runtime start/open
  verification is still pending.
