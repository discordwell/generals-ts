/*
 * After puff.c of zlib
 * Copyright (C) 2002-2013 Mark Adler
 * For conditions of distribution and use, see NOTICES.md
 */

//! Written anew after contrib/puff/puff.c of zlib, and changed. What zlib packed (RFC 1950 and 1951), for the maps of the first game that an early editor saved.

const LENGTH_BASE: [usize; 29] = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LENGTH_BITS: [u32; 29] = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const WAY_BASE: [usize; 30] =
    [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const WAY_BITS: [u32; 30] = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDER: [usize; 19] = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/// How many codes each length has, and the symbols in the order of their codes.
struct Codes {
    counts: [u16; 16],
    symbols: Vec<u16>,
}
fn codesOf(lengths: &[u8]) -> Codes {
    let mut counts = [0; 16];
    lengths.iter().for_each(|&length| counts[length as usize] += 1);
    counts[0] = 0;
    let mut symbols: Vec<u16> = (0..lengths.len() as u16).filter(|&symbol| lengths[symbol as usize] != 0).collect();
    symbols.sort_by_key(|&symbol| lengths[symbol as usize]);
    Codes { counts, symbols }
}

struct Bits<'a> {
    source: &'a [u8],
    at: usize,
    bit: u32,
}
impl Bits<'_> {
    fn bits(&mut self, count: u32) -> Option<usize> {
        let mut value = 0;
        for i in 0..count {
            value |= (*self.source.get(self.at)? as usize >> self.bit & 1) << i;
            self.bit += 1;
            if self.bit == 8 {
                self.bit = 0;
                self.at += 1;
            }
        }
        Some(value)
    }
    fn symbol(&mut self, codes: &Codes) -> Option<usize> {
        let (mut code, mut first, mut index) = (0, 0, 0);
        for &count in &codes.counts[1..] {
            let count = count as usize;
            code |= self.bits(1)?;
            if code < first + count {
                return codes.symbols.get((index + code).checked_sub(first)?).map(|&symbol| symbol as usize);
            }
            index += count;
            first = (first + count) << 1;
            code <<= 1;
        }
        None
    }
}

/// Unpacks `source`, at most to `most` bytes; none when the data are damaged or become more.
pub fn inflate(source: &[u8], most: usize) -> Option<Vec<u8>> {
    if source.len() < 2 || source[0] & 15 != 8 || !u16::from_be_bytes([source[0], source[1]]).is_multiple_of(31) || source[1] & 32 != 0 {
        return None;
    }
    inflateRaw(&source[2..], most)
}
/// The same without the two bytes in front, as in a ZIP archive
pub fn inflateRaw(source: &[u8], most: usize) -> Option<Vec<u8>> {
    let mut out: Vec<u8> = Vec::with_capacity(most);
    let mut input = Bits { source, at: 0, bit: 0 };
    let mut isLast = false;
    while !isLast {
        isLast = input.bits(1)? == 1;
        let (codes, ways) = match input.bits(2)? {
            0 => {
                if input.bit != 0 {
                    input.bit = 0;
                    input.at += 1;
                }
                let length = input.bits(16)?;
                if length ^ 0xffff != input.bits(16)? || out.len() + length > most {
                    return None;
                }
                out.extend_from_slice(source.get(input.at..input.at + length)?);
                input.at += length;
                continue;
            }
            1 => {
                let mut lengths = [8; 288];
                lengths[144..256].fill(9);
                lengths[256..280].fill(7);
                (codesOf(&lengths), codesOf(&[5; 30]))
            }
            2 => {
                let (literals, distances, count) = (input.bits(5)? + 257, input.bits(5)? + 1, input.bits(4)? + 4);
                let mut small = [0; 19];
                for &place in &ORDER[..count] {
                    small[place] = input.bits(3)? as u8;
                }
                let lengthCodes = codesOf(&small);
                let mut lengths: Vec<u8> = Vec::new();
                while lengths.len() < literals + distances {
                    let (value, count) = match input.symbol(&lengthCodes)? {
                        16 => (*lengths.last()?, 3 + input.bits(2)?),
                        17 => (0, 3 + input.bits(3)?),
                        18 => (0, 11 + input.bits(7)?),
                        length => (length as u8, 1),
                    };
                    lengths.resize(lengths.len() + count, value);
                }
                if lengths.len() > literals + distances {
                    return None;
                }
                (codesOf(&lengths[..literals]), codesOf(&lengths[literals..]))
            }
            _ => return None,
        };
        loop {
            let symbol = input.symbol(&codes)?;
            match symbol {
                0..256 => {
                    if out.len() == most {
                        return None;
                    }
                    out.push(symbol as u8);
                }
                256 => break,
                _ => {
                    let length = LENGTH_BASE.get(symbol - 257)? + input.bits(LENGTH_BITS[symbol - 257])?;
                    let way = input.symbol(&ways)?;
                    let from = out.len().checked_sub(WAY_BASE.get(way)? + input.bits(WAY_BITS[way])?)?;
                    if out.len() + length > most {
                        return None;
                    }
                    (from..from + length).for_each(|at| out.push(out[at]));
                }
            }
        }
    }
    Some(out)
}
