use dsh_remote_protocol_codec::base64url::{decode, encode, DecodeError};

fn pattern(length: usize) -> Vec<u8> {
    (0..length)
        .map(|index| ((index * 31 + 17) & 0xff) as u8)
        .collect()
}

#[test]
fn encodes_known_vectors() {
    let cases: &[(&[u8], &str)] = &[
        (&[], ""),
        (&[0x00], "AA"),
        (&[0xff], "_w"),
        (b"hello", "aGVsbG8"),
        (&[0xfb, 0xff, 0xfe, 0x01], "-__-AQ"),
        (&[0x00, 0x01, 0x02], "AAEC"),
    ];
    for (input, expected) in cases {
        assert_eq!(encode(input), *expected);
    }
}

#[test]
fn round_trips_sizes() {
    for size in [0, 1, 2, 3, 4, 48 * 1024, 1024 * 1024] {
        let input = pattern(size);
        let decoded = decode(&encode(&input)).expect("encoded input must decode");
        assert_eq!(decoded, input, "size {size}");
    }
}

#[test]
fn rejects_invalid_input() {
    let cases = [
        ("a", DecodeError::InvalidLength),
        ("aaaaa", DecodeError::InvalidLength),
        ("ab+c", DecodeError::InvalidCharacter),
        ("ab/c", DecodeError::InvalidCharacter),
        ("abcd=", DecodeError::InvalidLength),
        ("ab==", DecodeError::InvalidCharacter),
        ("ab cd", DecodeError::InvalidLength),
        ("ab\ncd", DecodeError::InvalidLength),
        ("ab\tcd", DecodeError::InvalidLength),
        ("ab!c", DecodeError::InvalidCharacter),
        ("ab@c", DecodeError::InvalidCharacter),
    ];
    for (input, expected) in cases {
        assert_eq!(decode(input), Err(expected), "input {input:?}");
    }
}

#[test]
fn accepts_non_canonical_trailing_bits() {
    let decoded = decode("AB").expect("non-canonical input must decode");
    assert_eq!(decoded, vec![0x00]);
    assert_eq!(encode(&decoded), "AA");
}

#[test]
fn round_trips_every_single_byte() {
    for byte in 0u8..=255 {
        let input = [byte];
        assert_eq!(decode(&encode(&input)).expect("must decode"), input);
    }
}

#[test]
fn concurrent_round_trip() {
    let handles: Vec<_> = (0..8)
        .map(|worker| {
            std::thread::spawn(move || {
                for iteration in 0..64 {
                    let input = pattern((worker * 97 + iteration * 13) % 257);
                    let decoded = decode(&encode(&input)).expect("must decode");
                    assert_eq!(decoded, input);
                }
            })
        })
        .collect();
    for handle in handles {
        handle.join().expect("worker must not panic");
    }
}
