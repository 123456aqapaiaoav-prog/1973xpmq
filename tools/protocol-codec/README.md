# Protocol base64url reference codecs

This directory contains independent Go and Rust implementations of the protocol's unpadded URL-safe Base64 codec. They mirror `packages/protocol/src/base64url.ts` and the cases in `packages/protocol/tests/base64url.test.ts`; they are developer conformance tools, not part of the shipped plugin bundle.

## Behavior

- Encoding is URL-safe Base64 without `=` padding.
- Decoding rejects a length congruent to 1 modulo 4 and every byte outside `[A-Za-z0-9_-]`.
- Like the TypeScript codec, decoding accepts non-canonical trailing bits. Protocol fields that require canonical Base64URL must re-encode the decoded bytes and compare before accepting them.

## Verify

```bash
cd tools/protocol-codec/go
go install honnef.co/go/tools/cmd/staticcheck@latest
go install golang.org/x/vuln/cmd/govulncheck@latest
go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@latest
gofmt -l .
go vet ./...
staticcheck ./...
govulncheck ./...
golangci-lint run ./...
go test -race -count=1 -coverprofile=coverage.out ./...
go tool cover -func=coverage.out
go test -run=^$ -fuzz=FuzzRoundTrip -fuzztime=5s
go test -run=^$ -bench=. -benchtime=1x -benchmem

cd ../rust
cargo fmt --check
cargo clippy --all-targets --all-features -- -D warnings
cargo test --all-targets --all-features
cargo test --doc
RUSTDOCFLAGS="-D warnings" cargo doc --no-deps
```

The CI workflow `.github/workflows/language-conformance.yml` runs formatting, vet/clippy, Go staticcheck/govulncheck/golangci-lint, tests, coverage (Go ≥90%), a fuzz smoke, benchmark smoke, Rust doctests and warning-free documentation for both implementations.
