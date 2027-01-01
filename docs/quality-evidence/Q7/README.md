# Q7 Kotlin quality and native build evidence

Status: **in progress** — native toolchain is unblocked, ktlint/detekt are wired
into CI, and debug plus release APKs were built and inspected; native tests,
device/emulator runtime checks and a fresh CI run remain open.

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
- Added `.editorconfig` Kotlin settings (`indent_size = 4`,
  `max_line_length = 120`, `ktlint_code_style = ktlint_official`) and formatted
  all 13 tracked Kotlin files with ktlint 1.8.0.
- Added the standalone [`tools/kotlin-quality`](../../../tools/kotlin-quality/README.md)
  Gradle project. It runs ktlint 1.8.0 and detekt 1.23.8 directly on the tracked
  Kotlin source and has a 157-entry detekt baseline with `build.maxIssues: 0`.
- Added the `kotlin-quality` CI job (JDK 17 and 21 matrix) and wired the Android
  APK and release workflows to the tracked CMake init script.
- Added `apps/android/plugins/gradle/android-native-compat.init.gradle` and
  `expo-build-properties` `android.cmakeVersion = "3.30.5"` so a clean clone
  applies the CMake and `libc++_shared` fix without a machine-local init script.
- Re-ran `expo prebuild --platform android --no-install`; the regenerated native
  project contains the formatted source, the Kotlin style property and
  `android.cmakeVersion=3.30.5`.

## Toolchain used

- JDK 17 (`17.0.2`), Gradle `9.3.1`
- Android SDK platform/build-tools `36`, NDK `27.1.12297006`, CMake `3.30.5`
- React Native `0.86.2`, Expo SDK-generated Android project

The build requires CMake `3.30.5` and explicit `-lc++_shared` linkage for the
generated native autolinking targets. `expo-build-properties` now writes
`android.cmakeVersion=3.30.5`, and the tracked Gradle init script supplies the
linker flag; the Android APK and release workflows pass that init script
explicitly. Without this, SDK CMake `3.22.1` omitted the C++ runtime and failed
with undefined `std::__ndk1`/`__cxa_*` symbols.

## Commands and observed results

| Check | Result |
| --- | --- |
| `node apps/android/scripts/check-kotlin-quality.mjs` | passed: 13 files, 0 findings |
| `pnpm --filter @ds-harness-remote/android check` | passed, including build renderers, workspace verification, Kotlin gate and `tsc --noEmit` |
| `pnpm --filter @ds-harness-remote/android test` | 1 file / 4 tests passed |
| `pnpm exec oxlint --type-aware --quiet packages apps scripts` | 0 errors, 188 existing warnings |
| `pnpm --dir apps/ios check` | passed workspace data-plane verification |
| `tools/kotlin-quality/gradlew ktlintCheck detekt --no-daemon` (JDK 17) | passed |
| `tools/kotlin-quality/gradlew ktlintCheck detekt --no-daemon` (JDK 21) | passed |
| `gradle --init-script ../plugins/gradle/android-native-compat.init.gradle` with `assembleDebug -PreactNativeArchitectures=arm64-v8a` | `BUILD SUCCESSFUL` (389 tasks, 361 executed, 28 up-to-date) |
| `aapt2 dump badging apps/android/android/app/build/outputs/apk/debug/app-debug.apk` | package `io.github.liguobao.dshremote`, versionCode `81`, versionName `0.6.13`, minSdk `26`, targetSdk `36` |
| `gradle --offline --init-script ../plugins/gradle/android-native-compat.init.gradle` with `:app:assembleRelease -PreactNativeArchitectures=arm64-v8a` | `BUILD SUCCESSFUL` (464 tasks, 276 executed, 188 up-to-date) |
| `aapt2 dump badging apps/android/android/app/build/outputs/apk/release/app-release.apk` | package `io.github.liguobao.dshremote`, versionCode `81`, versionName `0.6.13`, minSdk `26`, targetSdk `36` |
| Release APK embedded `assets/index.android.bundle` SHA-256 | `1725ea6681d416661a93286e5eaeb59e1af6932d8b11c50cb5abee5d19b2901d`, matching the generated bundle |

`apps/android/android/` is generated and ignored; it is not committed. The debug
APK was built from the prebuilt project and includes the Kotlin source changes.
The release verification used a locally seeded `react-android-0.86.2-release.aar`
from Aliyun because the direct Maven Central download was too slow on this host;
the checked-in Gradle build itself is unchanged and resolves the artifact normally
on CI.

## Remaining verification

- Add native-module unit tests or an Android device/emulator smoke test.
- Confirm the new `kotlin-quality` CI job and the existing `android-apk` CI job
  pass on the branch.
- No connected Android device or emulator was available; runtime start/open
  verification is still pending. The host has hardware virtualization disabled
  in Windows (`HypervisorPlatform` and `Hyper-V` off), so enabling an emulator
  accelerator requires a reboot; a physical Android device would avoid that.

## Emulator attempt

An Android Emulator 37.3.10 installation and an
`android-36;google_apis;x86_64` system image were installed to try a headless
runtime check. `emulator-check.exe accel` reported that the Android Emulator
hypervisor driver is not installed. `-accel off` was rejected because software
CPU emulation is disabled by default; forcing it with
`ANDROID_I_WANT_MY_TCG=yes` started the emulator but the device stayed `offline`
and the QEMU process made no CPU progress, so it was stopped. Windows
`HypervisorPlatform` and `Hyper-V` are disabled and enabling them requires a
reboot; there is no connected physical Android device. Runtime start/open
verification therefore remains pending rather than claimed.

Commits: `409dace` (Q7 source fixes and toolchain evidence) and `4818ec5`
(ktlint/detekt gates, formatting, CI and reproducible native build fix).
