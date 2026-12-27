// Package base64url implements the protocol's unpadded URL-safe Base64 codec.
package base64url

import (
	"encoding/base64"
	"errors"
	"fmt"
)

// ErrInvalidBase64URL is returned when input is not unpadded URL-safe Base64.
var ErrInvalidBase64URL = errors.New("invalid base64url input")

// Encode returns the unpadded URL-safe Base64 encoding of data.
func Encode(data []byte) string {
	return base64.RawURLEncoding.EncodeToString(data)
}

// Decode decodes unpadded URL-safe Base64 input.
//
// Decode accepts non-canonical trailing bits, matching the TypeScript codec.
// Callers that require canonical protocol fields must re-encode the result and
// compare it with the original input before accepting it.
func Decode(text string) ([]byte, error) {
	if len(text)%4 == 1 {
		return nil, ErrInvalidBase64URL
	}
	for i := 0; i < len(text); i++ {
		if !isBase64URLByte(text[i]) {
			return nil, ErrInvalidBase64URL
		}
	}
	decoded, err := base64.RawURLEncoding.DecodeString(text)
	if err != nil {
		return nil, fmt.Errorf("%w: %w", ErrInvalidBase64URL, err)
	}
	return decoded, nil
}

func isBase64URLByte(c byte) bool {
	return (c >= 'A' && c <= 'Z') ||
		(c >= 'a' && c <= 'z') ||
		(c >= '0' && c <= '9') ||
		c == '-' || c == '_'
}
