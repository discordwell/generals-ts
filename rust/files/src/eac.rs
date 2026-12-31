/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Copyright (C) Electronic Arts Canada Inc. 1995-2002. All rights reserved.
//!
//! Written anew in Rust after EAC/btreedecode.cpp and EAC/huffdecode.cpp of the library Compression, and changed: the published ones read and write past the ends of damaged data, these give nothing there.

fn number(bytes: &[u8]) -> usize {
    bytes.iter().fold(0, |n, &b| n << 8 | b as usize)
}

/// Bytes that do not come in the data stand for two others each, which can stand for two more. The rest are themselves, and a last kind (`clue`) says that the byte behind it is one that is used up.
pub fn BTREE_decode(source: &[u8], size: usize) -> Option<Vec<u8>> {
    let mut source = source;
    let mut take = |count: usize| {
        let (taken, rest) = source.split_at_checked(count)?;
        source = rest;
        Some(taken)
    };
    if number(take(2)?) == 0x47fb {
        take(3)?;
    }
    let length = number(take(3)?);
    let &[clue, nodes] = take(2)? else { return None };
    let mut pairs = [None; 256];
    for node in take(3 * nodes as usize)?.chunks_exact(3) {
        pairs[node[0] as usize] = Some((node[1], node[2]));
    }

    let mut dest = Vec::new();
    // What is still to be put, the next one last. A pair that stands for itself would grow for ever.
    let mut open: Vec<u8> = Vec::new();
    loop {
        let mut byte = take(1)?[0];
        if byte == clue {
            byte = take(1)?[0];
            if byte == 0 {
                return (length == size && dest.len() == size).then_some(dest);
            }
            dest.push(byte);
        } else {
            open.push(byte);
        }
        while let Some(byte) = open.pop() {
            match pairs[byte as usize] {
                Some((left, right)) if open.len() < 256 => open.extend([right, left]),
                Some(_) => return None,
                None => dest.push(byte),
            }
            if dest.len() > size {
                return None;
            }
        }
    }
}

struct Bits<'a> {
    source: &'a [u8],
    at: usize,
}
impl Bits<'_> {
    fn bits(&mut self, count: u32) -> Option<usize> {
        let mut value = 0;
        for _ in 0..count {
            value = value << 1 | (*self.source.get(self.at >> 3)? >> (7 - (self.at & 7)) & 1) as usize;
            self.at += 1;
        }
        Some(value)
    }
    /// 1nn, or n - 2 zeros, a one, and n bits
    fn number(&mut self) -> Option<usize> {
        if self.bits(1)? == 1 {
            return self.bits(2);
        }
        let mut count = 3;
        while self.bits(1)? == 0 {
            count += 1;
            if count > 24 {
                return None;
            }
        }
        Some(self.bits(count)? + (1 << count) - 4)
    }
    /// A code: the bits are asked for one by one until they are a number that is one of its length.
    fn symbol(&mut self, counts: &[usize], table: &[u8]) -> Option<u8> {
        let (mut code, mut first, mut index) = (0, 0, 0);
        for &count in counts {
            code = code << 1 | self.bits(1)?;
            first <<= 1;
            if code < first + count {
                return table.get(index + code - first).copied();
            }
            index += count;
            first += count;
        }
        None
    }
}

/// Huffman's codes, up to 16 bits long. One of them (`clue`) says that the last byte comes some times more, or that a byte without a code follows, or the end.
pub fn HUFF_decode(source: &[u8], size: usize) -> Option<Vec<u8>> {
    let mut source = Bits { source, at: 0 };
    let kind = source.bits(16)?;
    let field = if kind & 0x8000 != 0 { 32 } else { 24 };
    if kind & 0x100 != 0 {
        source.bits(field)?;
    }
    if source.bits(field)? != size {
        return None;
    }
    let clue = source.bits(8)? as u8;

    // How many codes each length has: those of the first length are the smallest, and the next begin behind them.
    let mut counts = Vec::new();
    let mut below = 0;
    loop {
        let count = source.number()?;
        counts.push(count);
        below = below * 2 + count;
        let all = 1 << counts.len();
        if below > all || counts.len() > 16 {
            return None;
        }
        if count > 0 && below == all {
            break;
        }
    }
    // Which byte each code is: how many of those that have none yet lie between it and the last one.
    let codes: usize = counts.iter().sum();
    let mut left: Vec<u8> = (0..=255).collect();
    let mut table = Vec::with_capacity(codes);
    let mut at = 0;
    for _ in 0..codes {
        at = (at + source.number()?).checked_rem(left.len())?;
        table.push(left.remove(at));
    }

    let mut dest: Vec<u8> = Vec::new();
    loop {
        let byte = source.symbol(&counts, &table)?;
        if byte != clue {
            dest.push(byte);
        } else {
            match source.number()? {
                0 if source.bits(1)? == 1 => break,
                0 => dest.push(source.bits(8)? as u8),
                times if times <= size => dest.resize(dest.len() + times, dest.last().copied().unwrap_or(0)),
                _ => return None,
            }
        }
        if dest.len() > size {
            return None;
        }
    }

    // What was packed can be how much each byte differs from the one before it, or how much this difference does.
    let (mut step, mut last) = (0u8, 0u8);
    match kind & !0x8100 {
        0x32fb => dest.iter_mut().for_each(|byte| {
            last = last.wrapping_add(*byte);
            *byte = last;
        }),
        0x34fb => dest.iter_mut().for_each(|byte| {
            step = step.wrapping_add(*byte);
            last = last.wrapping_add(step);
            *byte = last;
        }),
        _ => {}
    }
    (dest.len() == size).then_some(dest)
}
