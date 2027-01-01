//! Values as bytes, the same as src/net/bytes.ts writes and reads them. Reading trusts nothing: what does not fit is Malformed.

#[derive(Debug, PartialEq, Clone, Copy)]
pub struct Malformed;
pub type Read<T> = Result<T, Malformed>;

pub fn byte(from: &mut &[u8]) -> Read<u8> {
    let (first, rest) = from.split_first().ok_or(Malformed)?;
    *from = rest;
    Ok(*first)
}
pub fn flag(from: &mut &[u8]) -> Read<bool> {
    match byte(from)? {
        0 => Ok(false),
        1 => Ok(true),
        _ => Err(Malformed),
    }
}
pub fn take<'a>(from: &mut &'a [u8], size: usize) -> Read<&'a [u8]> {
    let (piece, rest) = from.split_at_checked(size).ok_or(Malformed)?;
    *from = rest;
    Ok(piece)
}
pub fn exactly<const N: usize>(from: &mut &[u8]) -> Read<[u8; N]> {
    Ok(*take(from, N)?.first_chunk().ok_or(Malformed)?)
}
/// 0 to 2^32 - 1: seven bits in each byte, the lowest first
pub fn uint(from: &mut &[u8]) -> Read<u32> {
    let mut value = 0u64;
    for shift in (0..).step_by(7) {
        let next = byte(from)?;
        value += u64::from(next & 127) << shift;
        if value > u64::from(u32::MAX) || (next == 0 && shift > 0) {
            return Err(Malformed);
        }
        if next < 128 {
            break;
        }
    }
    Ok(value as u32)
}
pub fn upTo(from: &mut &[u8], most: u32) -> Read<u32> {
    uint(from).and_then(|value| if value <= most { Ok(value) } else { Err(Malformed) })
}
pub fn word(from: &mut &[u8]) -> Read<u32> {
    exactly(from).map(u32::from_le_bytes)
}
pub fn blob<'a>(from: &mut &'a [u8], most: u32) -> Read<&'a [u8]> {
    let size = upTo(from, most)?;
    take(from, size as usize)
}
/// At most so many characters, as JavaScript counts them
pub fn text(from: &mut &[u8], most: u32) -> Read<String> {
    let text = std::str::from_utf8(blob(from, most * 3)?).map_err(|_| Malformed)?;
    if text.encode_utf16().count() <= most as usize { Ok(text.into()) } else { Err(Malformed) }
}

#[derive(Default)]
pub struct Writer(pub Vec<u8>);
impl Writer {
    pub fn byte(&mut self, value: u8) {
        self.0.push(value)
    }
    pub fn flag(&mut self, value: bool) {
        self.byte(value as u8)
    }
    pub fn put(&mut self, bytes: &[u8]) {
        self.0.extend_from_slice(bytes)
    }
    pub fn uint(&mut self, mut value: u32) {
        while value > 127 {
            self.byte(value as u8 | 128);
            value >>= 7
        }
        self.byte(value as u8)
    }
    pub fn word(&mut self, value: u32) {
        self.put(&value.to_le_bytes())
    }
    pub fn blob(&mut self, bytes: &[u8]) {
        self.uint(bytes.len() as u32);
        self.put(bytes)
    }
    pub fn text(&mut self, text: &str) {
        self.blob(text.as_bytes())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_come_back_and_spoilt_ones_do_not() {
        for value in [0, 1, 127, 128, 300, 0xffff, 1 << 21, u32::MAX] {
            let mut to = Writer::default();
            to.uint(value);
            assert_eq!(uint(&mut &to.0[..]), Ok(value));
            assert_eq!(uint(&mut &to.0[..to.0.len() - 1]), Err(Malformed))
        }
        assert_eq!(uint(&mut &[0x80, 0][..]), Err(Malformed));
        assert_eq!(uint(&mut &[0xff; 9][..]), Err(Malformed));
        assert_eq!(text(&mut &[2, 0xc3, 0x28][..], 10), Err(Malformed));
    }
}
