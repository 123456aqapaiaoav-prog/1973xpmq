# Protocol base64url reference codecs

This directory contains independent Go and Rust implementations of the protocol's unpadded URL-safe Base64 codec. They mirror `packages/protocol/src/base64url.ts` and the cases in `packages/protocol/tests/base64url.test.ts`; they are developer conformance tools, not part of the shipped plugin bundle.

## Behavior

- Encoding is URL-safe Base64 without `=` padding.
- Decoding rejects a length congruent to 1 modulo 4 and every byte outside `[A-Za-z0-9_-]`.
- Like the TypeScript codec, decoding accepts non-canonical trailing bits. Protocol fields that require canonical Base64URL must re-encode the decoded bytes and compare before accepting them.

## Verify

```bash
cd tools/protocol-codec/go
gofmt -l .
go vet ./...
go test ./...
go test -run=^$ -bench=. -benchmem

cd ../rust
cargo fmt --check
cargo clippy --all-targets --all-features -- -D warnings
cargo test --all-targets --all-features
```

The CI workflow `.github/workflows/language-conformance.yml` runs the formatting, vet/clippy and test gates for both implementations.
