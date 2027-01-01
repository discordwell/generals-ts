/*
 *  LZH-Light algorithm implementation v 1.0
 *  Copyright (C) Sergey Ignatchenko 1998
 *  This  software  is  provided  "as is"  without  express  or implied
 *  warranty.
 *
 *  Permission to use, copy, modify, distribute and sell this  software
 *  for any purpose is hereby  granted  without  fee,  subject  to  the
 *  following restrictions:
 *  1. this notice may not be removed or altered;
 *  2. altered source versions must be plainly marked as such, and must
 *     not be misrepresented as being the original software.
 */

//! ALTERED: written anew in Rust after LZHLDecompressor::decompress and HuffStat of Huff.cpp, and only what unpacks.

use std::cmp::Reverse;

const LZBUFBITS: u32 = 16;
const LZMIN: usize = 4;
const NHUFFSYMBOLS: usize = 256 + 16 + 2;
/// The two symbols behind the lengths of the copies
const NEW_TABLES: usize = NHUFFSYMBOLS - 2;
const END: usize = NHUFFSYMBOLS - 1;

/// Of a copy longer than 7 + LZMIN bytes: how many more bits its length has, and from where it counts
const MATCH: [(u32, usize); 8] = [(1, 8), (2, 10), (3, 14), (4, 22), (5, 38), (6, 70), (7, 134), (8, 262)];
/// Of the distance of a copy, by its first three bits
const WAY: [(u32, usize); 8] = [(0, 0), (0, 1), (1, 2), (2, 4), (3, 8), (4, 16), (5, 32), (6, 64)];

/// Where each of the 16 groups of symbols begins, and how many bits say which of its symbols it is
fn groups(nBits: [u32; 16]) -> [(usize, u32); 16] {
    let mut pos = 0;
    nBits.map(|bits| {
        let first = pos;
        pos += 1 << bits;
        (first, bits)
    })
}

struct Bits<'a> {
    source: &'a [u8],
    bits: u32,
    have: u32,
}
impl Bits<'_> {
    fn get(&mut self, count: u32) -> Option<usize> {
        while self.have < count {
            let (&byte, rest) = self.source.split_first()?;
            self.source = rest;
            self.bits = self.bits << 8 | byte as u32;
            self.have += 8;
        }
        self.have -= count;
        Some((self.bits >> self.have & ((1 << count) - 1)) as usize)
    }
}

/// So many symbols at least lie between two tables, one with another: a table costs as much as a thousand of them, and a damaged file can have nothing else.
const LEAST_BETWEEN: usize = 128;

/// A symbol is four bits for one of 16 groups, then as many bits as the group has for its place in it. Now and then the packer orders the symbols anew, by how often each came so far, and says how many bits each
/// group has. Both hold over the ends of the blocks of 500000 bytes in which a file is packed. None when the data are damaged or longer than `size`.
pub fn LZHLDecompress(source: &[u8], size: usize) -> Option<Vec<u8>> {
    let mut stat = [0i16; NHUFFSYMBOLS];
    let early = [0, 32, 48, 255];
    let mut symbols: Vec<usize> = (256..272).chain(early).chain((0..255).filter(|symbol| !early.contains(symbol))).chain([NEW_TABLES, END]).collect();
    let mut table = groups([2, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5]);

    let mut bits = Bits { source, bits: 0, have: 0 };
    let mut dest: Vec<u8> = Vec::new();
    let (mut symbolCount, mut tableCount) = (0, 0);
    loop {
        symbolCount += 1;
        let (first, nBits) = table[bits.get(4)?];
        let symbol = *symbols.get(first + bits.get(nBits)?)?;
        stat[symbol] = stat[symbol].wrapping_add(1);
        match symbol {
            0..256 => dest.push(symbol as u8),
            NEW_TABLES => {
                tableCount += 1;
                if tableCount > 16 + symbolCount / LEAST_BETWEEN {
                    return None;
                }
                symbols.sort_by_key(|&symbol| Reverse((stat[symbol], symbol)));
                stat.iter_mut().for_each(|count| *count >>= 1);
                let mut last = 0;
                let mut nBits = [0; 16];
                for group in &mut nBits {
                    while bits.get(1)? == 0 {
                        last += 1;
                    }
                    if last > 8 {
                        return None;
                    }
                    *group = last;
                }
                table = groups(nBits);
            }
            END if bits.source.is_empty() => return (dest.len() == size).then_some(dest),
            END => bits.have = 0, // The next block begins with a byte.
            _ => {
                let length = LZMIN
                    + match MATCH.get(symbol.wrapping_sub(256 + 8)) {
                        Some(&(more, base)) => base + bits.get(more)?,
                        None => symbol - 256,
                    };
                let (more, base) = WAY[bits.get(3)?];
                let way = (base << (LZBUFBITS - 7)) + bits.get(more + LZBUFBITS - 7)?;
                if way == 0 {
                    return None;
                }
                // Byte by byte: the copy may run into what it writes. The packer also looks before the first byte, where its memory is empty.
                for _ in 0..length {
                    dest.push(dest.len().checked_sub(way).map_or(0, |from| dest[from]));
                }
            }
        }
        if dest.len() > size {
            return None;
        }
    }
}
