package base64url

import (
	"bytes"
	"errors"
	"sync"
	"testing"
)

func makePatternBytes(length int) []byte {
	data := make([]byte, length)
	for i := range data {
		data[i] = byte((i*31 + 17) & 0xff)
	}
	return data
}

func TestEncodeKnownVectors(t *testing.T) {
	cases := []struct {
		name string
		in   []byte
		want string
	}{
		{name: "empty", in: []byte{}, want: ""},
		{name: "one-byte-zero", in: []byte{0x00}, want: "AA"},
		{name: "one-byte-ff", in: []byte{0xff}, want: "_w"},
		{name: "hello", in: []byte("hello"), want: "aGVsbG8"},
		{name: "four-byte-view", in: []byte{0xfb, 0xff, 0xfe, 0x01}, want: "-__-AQ"},
		{name: "three-byte", in: []byte{0x00, 0x01, 0x02}, want: "AAEC"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := Encode(tc.in); got != tc.want {
				t.Fatalf("Encode(%x) = %q, want %q", tc.in, got, tc.want)
			}
		})
	}
}

func TestRoundTripSizes(t *testing.T) {
	sizes := []int{0, 1, 2, 3, 4, 48 * 1024, 1024 * 1024}
	for _, size := range sizes {
		input := makePatternBytes(size)
		encoded := Encode(input)
		decoded, err := Decode(encoded)
		if err != nil {
			t.Fatalf("size %d: Decode failed: %v", size, err)
		}
		if !bytes.Equal(decoded, input) {
			t.Fatalf("size %d: round trip mismatch", size)
		}
	}
}

func TestDecodeRejectsInvalid(t *testing.T) {
	invalid := []string{
		"a",
		"aaaaa",
		"ab+c",
		"ab/c",
		"abcd=",
		"ab==",
		"ab cd",
		"ab\ncd",
		"ab\tcd",
		"ab!c",
		"ab@c",
	}
	for _, input := range invalid {
		if _, err := Decode(input); !errors.Is(err, ErrInvalidBase64URL) {
			t.Errorf("Decode(%q) error = %v, want ErrInvalidBase64URL", input, err)
		}
	}
}

func TestDecodeAcceptsNonCanonicalTrailingBits(t *testing.T) {
	decoded, err := Decode("AB")
	if err != nil {
		t.Fatalf("Decode(AB) failed: %v", err)
	}
	if !bytes.Equal(decoded, []byte{0x00}) {
		t.Fatalf("Decode(AB) = %x, want 00", decoded)
	}
	if Encode(decoded) != "AA" {
		t.Fatalf("Encode(decoded) = %q, want canonical AA", Encode(decoded))
	}
}

func TestConcurrentRoundTrip(t *testing.T) {
	var wg sync.WaitGroup
	for worker := 0; worker < 16; worker++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := 0; i < 32; i++ {
				input := makePatternBytes((worker*97 + i*13) % 257)
				decoded, err := Decode(Encode(input))
				if err != nil {
					t.Errorf("worker %d iteration %d: %v", worker, i, err)
					return
				}
				if !bytes.Equal(decoded, input) {
					t.Errorf("worker %d iteration %d: round trip mismatch", worker, i)
					return
				}
			}
		}()
	}
	wg.Wait()
}

func BenchmarkEncode(b *testing.B) {
	data := makePatternBytes(1024)
	b.ReportAllocs()
	b.SetBytes(int64(len(data)))
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_ = Encode(data)
	}
}

func BenchmarkDecode(b *testing.B) {
	encoded := Encode(makePatternBytes(1024))
	b.ReportAllocs()
	b.SetBytes(int64(len(encoded)))
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_, _ = Decode(encoded)
	}
}

func FuzzRoundTrip(f *testing.F) {
	f.Add([]byte{})
	f.Add([]byte("hello"))
	f.Add(makePatternBytes(128))
	f.Fuzz(func(t *testing.T, data []byte) {
		decoded, err := Decode(Encode(data))
		if err != nil {
			t.Fatalf("Decode(Encode(%x)) failed: %v", data, err)
		}
		if !bytes.Equal(decoded, data) {
			t.Fatalf("round trip mismatch for %x: got %x", data, decoded)
		}
	})
}
