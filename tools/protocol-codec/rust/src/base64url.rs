//! Unpadded URL-safe Base64 codec matching the TypeScript protocol codec.

const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/// Error returned when input is not unpadded URL-safe Base64.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DecodeError {
    /// The number of encoded characters is invalid.
    InvalidLength,
    /// A character is outside the unpadded URL-safe Base64 alphabet.
    InvalidCharacter,
}

impl std::fmt::Display for DecodeError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::InvalidLength => formatter.write_str("invalid base64url length"),
            Self::InvalidCharacter => formatter.write_str("invalid base64url character"),
        }
    }
}

impl std::error::Error for DecodeError {}

/// Encodes bytes as unpadded URL-safe Base64.
///
/// # Examples
///
/// ```
/// use dsh_remote_protocol_codec::base64url::encode;
///
/// assert_eq!(encode(b"hello"), "aGVsbG8");
/// ```
#[must_use]
pub fn encode(data: &[u8]) -> String {
    let mut output = String::with_capacity(data.len().div_ceil(3) * 4);
    let (chunks, remainder) = data.as_chunks::<3>();
    for chunk in chunks {
        let value = (u32::from(chunk[0]) << 16) | (u32::from(chunk[1]) << 8) | u32::from(chunk[2]);
        output.push(ALPHABET[((value >> 18) & 0x3f) as usize] as char);
        output.push(ALPHABET[((value >> 12) & 0x3f) as usize] as char);
        output.push(ALPHABET[((value >> 6) & 0x3f) as usize] as char);
        output.push(ALPHABET[(value & 0x3f) as usize] as char);
    }

    match remainder {
        [] => {}
        [first] => {
            let value = u32::from(*first) << 16;
            output.push(ALPHABET[((value >> 18) & 0x3f) as usize] as char);
            output.push(ALPHABET[((value >> 12) & 0x3f) as usize] as char);
        }
        [first, second] => {
            let value = (u32::from(*first) << 16) | (u32::from(*second) << 8);
            output.push(ALPHABET[((value >> 18) & 0x3f) as usize] as char);
            output.push(ALPHABET[((value >> 12) & 0x3f) as usize] as char);
            output.push(ALPHABET[((value >> 6) & 0x3f) as usize] as char);
        }
        _ => unreachable!("remainder is shorter than three bytes"),
    }

    output
}

/// Decodes unpadded URL-safe Base64.
///
/// Like the TypeScript codec, decoding accepts non-canonical trailing bits.
/// Callers that require canonical protocol fields must re-encode the result and
/// compare it with the original input before accepting it.
///
/// # Errors
///
/// Returns [`DecodeError::InvalidLength`] when the input length is invalid, or
/// [`DecodeError::InvalidCharacter`] when a character is outside the unpadded
/// URL-safe Base64 alphabet.
///
/// # Examples
///
/// ```
/// use dsh_remote_protocol_codec::base64url::decode;
///
/// assert_eq!(decode("aGVsbG8").unwrap(), b"hello".to_vec());
/// ```
pub fn decode(value: &str) -> Result<Vec<u8>, DecodeError> {
    let bytes = value.as_bytes();
    if bytes.len() % 4 == 1 {
        return Err(DecodeError::InvalidLength);
    }

    let mut output = Vec::with_capacity(bytes.len() / 4 * 3 + 2);
    let (chunks, remainder) = bytes.as_chunks::<4>();
    for chunk in chunks {
        let first = decode_symbol(chunk[0])?;
        let second = decode_symbol(chunk[1])?;
        let third = decode_symbol(chunk[2])?;
        let fourth = decode_symbol(chunk[3])?;
        let value = (u32::from(first) << 18)
            | (u32::from(second) << 12)
            | (u32::from(third) << 6)
            | u32::from(fourth);
        output.push((value >> 16) as u8);
        output.push((value >> 8) as u8);
        output.push(value as u8);
    }

    match remainder {
        [] => {}
        [first, second] => {
            let first = decode_symbol(*first)?;
            let second = decode_symbol(*second)?;
            let value = (u32::from(first) << 18) | (u32::from(second) << 12);
            output.push((value >> 16) as u8);
        }
        [first, second, third] => {
            let first = decode_symbol(*first)?;
            let second = decode_symbol(*second)?;
            let third = decode_symbol(*third)?;
            let value =
                (u32::from(first) << 18) | (u32::from(second) << 12) | (u32::from(third) << 6);
            output.push((value >> 16) as u8);
            output.push((value >> 8) as u8);
        }
        _ => return Err(DecodeError::InvalidLength),
    }

    Ok(output)
}

fn decode_symbol(byte: u8) -> Result<u8, DecodeError> {
    match byte {
        b'A'..=b'Z' => Ok(byte - b'A'),
        b'a'..=b'z' => Ok(byte - b'a' + 26),
        b'0'..=b'9' => Ok(byte - b'0' + 52),
        b'-' => Ok(62),
        b'_' => Ok(63),
        _ => Err(DecodeError::InvalidCharacter),
    }
}

#[cfg(test)]
mod tests {
    use super::{decode, encode, DecodeError};

    #[test]
    fn encodes_empty_input() {
        assert_eq!(encode(&[]), "");
    }

    #[test]
    fn round_trips_bytes() {
        assert_eq!(decode("aGVsbG8"), Ok(b"hello".to_vec()));
    }

    #[test]
    fn rejects_invalid_length() {
        assert_eq!(decode("a"), Err(DecodeError::InvalidLength));
    }

    #[test]
    fn rejects_invalid_character() {
        assert_eq!(decode("ab+c"), Err(DecodeError::InvalidCharacter));
    }

    #[test]
    fn accepts_non_canonical_trailing_bits() {
        assert_eq!(decode("AB"), Ok(vec![0]));
    }

    #[test]
    fn error_messages_are_stable() {
        assert_eq!(
            DecodeError::InvalidLength.to_string(),
            "invalid base64url length"
        );
        assert_eq!(
            DecodeError::InvalidCharacter.to_string(),
            "invalid base64url character"
        );
    }
}
