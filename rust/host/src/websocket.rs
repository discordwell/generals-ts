//! The server's end of a WebSocket (RFC 6455): binary messages without compression. Nothing here knows a connection: bytes in, bytes out.

const CONTINUATION: u8 = 0;
const BINARY: u8 = 2;
const CLOSE: u8 = 8;
const PING: u8 = 9;
const PONG: u8 = 10;

fn sha1(bytes: &[u8]) -> [u8; 20] {
    let mut h: [u32; 5] = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
    let mut padded = bytes.to_vec();
    padded.push(0x80);
    padded.resize((padded.len() + 8).next_multiple_of(64) - 8, 0);
    padded.extend((bytes.len() as u64 * 8).to_be_bytes());
    for block in padded.as_chunks::<64>().0 {
        let mut w = [0u32; 80];
        for (to, from) in w.iter_mut().zip(block.as_chunks::<4>().0) {
            *to = u32::from_be_bytes(*from)
        }
        for i in 16..80 {
            w[i] = (w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]).rotate_left(1)
        }
        let [mut a, mut b, mut c, mut d, mut e] = h;
        for (i, word) in w.iter().enumerate() {
            let (f, k) = match i / 20 {
                0 => (b & c | !b & d, 0x5a827999),
                1 => (b ^ c ^ d, 0x6ed9eba1),
                2 => (b & c | b & d | c & d, 0x8f1bbcdc_u32),
                _ => (b ^ c ^ d, 0xca62c1d6),
            };
            let next = a.rotate_left(5).wrapping_add(f).wrapping_add(e).wrapping_add(k).wrapping_add(*word);
            (e, d, c, b, a) = (d, c, b.rotate_left(30), a, next)
        }
        for (sum, it) in h.iter_mut().zip([a, b, c, d, e]) {
            *sum = sum.wrapping_add(it)
        }
    }
    let mut all = [0; 20];
    all.as_chunks_mut::<4>().0.iter_mut().zip(h).for_each(|(to, it)| *to = it.to_be_bytes());
    all
}
fn base64(bytes: &[u8]) -> String {
    const LETTERS: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut text = String::new();
    for three in bytes.chunks(3) {
        let all = three.iter().enumerate().fold(0u32, |all, (i, byte)| all | u32::from(*byte) << (16 - 8 * i));
        for i in 0..4 {
            text.push(if i <= three.len() { LETTERS[(all >> (18 - 6 * i) & 63) as usize] as char } else { '=' })
        }
    }
    text
}
/// What a request has to be answered with that has this key
pub fn acceptance(key: &str) -> String {
    base64(&sha1(format!("{key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11").as_bytes()))
}

fn head(kind: u8, length: usize, mask: Option<[u8; 4]>, to: &mut Vec<u8>) {
    let isMasked = if mask.is_some() { 0x80 } else { 0 };
    to.push(0x80 | kind);
    match length {
        0..126 => to.push(isMasked | length as u8),
        126..0x10000 => {
            to.push(isMasked | 126);
            to.extend((length as u16).to_be_bytes())
        }
        _ => {
            to.push(isMasked | 127);
            to.extend((length as u64).to_be_bytes())
        }
    }
    to.extend(mask.into_iter().flatten())
}
pub fn message(bytes: &[u8]) -> Vec<u8> {
    let mut to = Vec::with_capacity(bytes.len() + 10);
    head(BINARY, bytes.len(), None, &mut to);
    to.extend_from_slice(bytes);
    to
}
/// As whoever has opened the connection has to send it
pub fn masked(bytes: &[u8], mask: [u8; 4]) -> Vec<u8> {
    let mut to = Vec::with_capacity(bytes.len() + 14);
    head(BINARY, bytes.len(), Some(mask), &mut to);
    to.extend(bytes.iter().enumerate().map(|(i, byte)| byte ^ mask[i & 3]));
    to
}
pub fn ping() -> Vec<u8> {
    vec![0x80 | PING, 0]
}
pub fn close() -> Vec<u8> {
    vec![0x80 | CLOSE, 2, 3, 0xe8]
}

#[derive(Debug, PartialEq)]
pub enum Came {
    Message(Vec<u8>),
    /// An answer that has to go back
    Answer(Vec<u8>),
    /// He is there, and says nothing.
    Life,
    /// It is over, or what came is no WebSocket.
    End,
}
/// Puts together what comes in pieces.
#[derive(Default)]
pub struct Incoming {
    bytes: Vec<u8>,
    /// Of a message in several frames what is here
    parts: Option<Vec<u8>>,
}
impl Incoming {
    /// Bytes of a message that is not whole yet
    pub fn len(&self) -> usize {
        self.bytes.len() + self.parts.as_ref().map_or(0, Vec::len)
    }
    /// `isClient`: what comes here is what a server sends, without masks. No message may be longer than `most`.
    pub fn take(&mut self, piece: &[u8], most: usize, isClient: bool) -> Vec<Came> {
        self.bytes.extend_from_slice(piece);
        let (mut all, mut at) = (Vec::new(), 0);
        loop {
            match self.frame(at, most, isClient) {
                Ok(Some((size, came))) => {
                    at += size;
                    all.extend(came);
                    if all.last() == Some(&Came::End) {
                        break;
                    }
                }
                Ok(None) => break,
                Err(()) => {
                    all.push(Came::End);
                    break;
                }
            }
        }
        self.bytes.drain(..at);
        all
    }
    /// The frame that begins at `at`: how long it is, and what it says. None when it is not whole yet.
    fn frame(&mut self, at: usize, most: usize, isClient: bool) -> Result<Option<(usize, Option<Came>)>, ()> {
        let bytes = &self.bytes[at..];
        let (Some(first), Some(second)) = (bytes.first(), bytes.get(1)) else { return Ok(None) };
        let (kind, isLast, isMasked, short) = (first & 15, first & 0x80 != 0, second & 0x80 != 0, usize::from(second & 127));
        let more = if short == 126 {
            2
        } else if short == 127 {
            8
        } else {
            0
        };
        let Some(long) = bytes.get(2..2 + more) else { return Ok(None) };
        let length = if more == 0 { short } else { long.iter().fold(0usize, |sum, byte| sum.saturating_mul(256).saturating_add(usize::from(*byte))) };
        let before = self.parts.as_ref().map_or(0, Vec::len);
        if first & 0x70 != 0 || isMasked == isClient || length.saturating_add(before) > most || (kind >= CLOSE && (!isLast || length > 125)) {
            return Err(());
        }
        let body = 2 + more + if isMasked { 4 } else { 0 };
        let Some(content) = bytes.get(body..body + length) else { return Ok(None) };
        let mut content = content.to_vec();
        if isMasked {
            let mask = &bytes[body - 4..body];
            content.iter_mut().enumerate().for_each(|(i, byte)| *byte ^= mask[i & 3])
        }
        let came = match kind {
            CLOSE => Came::End,
            PING => {
                let mut answer = Vec::new();
                head(PONG, content.len(), None, &mut answer);
                answer.extend(content);
                Came::Answer(answer)
            }
            PONG => Came::Life,
            BINARY | CONTINUATION => {
                if (kind == CONTINUATION) != self.parts.is_some() {
                    return Err(());
                }
                let parts = self.parts.get_or_insert_default();
                parts.extend(content);
                if !isLast {
                    return Ok(Some((body + length, None)));
                }
                Came::Message(self.parts.take().unwrap_or_default())
            }
            _ => return Err(()),
        };
        Ok(Some((body + length, Some(came))))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_answer_of_the_rfc() {
        assert_eq!(acceptance("dGhlIHNhbXBsZSBub25jZQ=="), "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=")
    }
    #[test]
    fn messages_come_whole_however_they_are_cut() {
        let long: Vec<u8> = (0..70000u32).map(|i| i as u8).collect();
        for length in [0, 1, 125, 126, 5000, 70000] {
            let sent = masked(&long[..length], [1, 2, 3, 4]);
            for cut in [1, 7, 1000, 100_000] {
                let mut incoming = Incoming::default();
                let came: Vec<_> = sent.chunks(cut).flat_map(|piece| incoming.take(piece, 70000, false)).collect();
                assert_eq!(came, [Came::Message(long[..length].into())])
            }
        }
    }
    #[test]
    fn what_is_too_long_or_has_no_mask_ends_it() {
        assert_eq!(Incoming::default().take(&masked(&[0; 200], [0; 4])[..8], 199, false), [Came::End]);
        assert_eq!(Incoming::default().take(&message(&[0; 20]), 199, false), [Came::End]);
        assert_eq!(Incoming::default().take(&[0x82, 0xff, 255, 255, 255, 255, 255, 255, 255, 255], 199, false), [Came::End]);
        // Parts that together are too long
        let mut incoming = Incoming::default();
        let part = |kind: u8| [vec![kind, 0x80 | 100, 0, 0, 0, 0], vec![0; 100]].concat();
        assert_eq!(incoming.take(&part(BINARY), 250, false), []);
        assert_eq!(incoming.take(&part(CONTINUATION), 250, false), []);
        assert_eq!(incoming.take(&part(CONTINUATION), 250, false), [Came::End])
    }
}
