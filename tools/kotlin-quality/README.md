# Kotlin quality gates

Standalone Gradle project for the tracked Android Kotlin sources. It avoids
depending on the generated `apps/android/android` project, which is recreated
by `expo prebuild` and is not committed.

## Commands

```bash
cd tools/kotlin-quality
./gradlew ktlintCheck detekt --no-daemon
./gradlew ktlintFormat --no-daemon   # local formatting only
```

CI runs both checks on JDK 17 and 21 whenever an Android-affecting path
changes. The custom rule scan in
[`apps/android/scripts/check-kotlin-quality.mjs`](../../apps/android/scripts/check-kotlin-quality.mjs)
remains part of `pnpm --filter @ds-harness-remote/android check`.

## Detekt baseline

`detekt-baseline.xml` freezes the existing legacy findings so that new issues
fail the gate. The baseline must only shrink: remove entries by fixing the
underlying code, never by adding exceptions. Regenerate only for an intentional
baseline review with:

```bash
./gradlew detektBaseline --no-daemon
```

The gate uses `build.maxIssues: 0`; the complexity thresholds are cyclomatic 15,
cognitive 15 and long method 50.
