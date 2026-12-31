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
//! Translated to Rust and changed: EAC/refdecode.cpp and EAC/refencode.cpp of the library Compression.

/// Backward references of up to 131072 bytes, after a header of two bytes with the kind (0x100 a size to skip, 0x8000 sizes of four bytes) and the unpacked size:
///
/// ```text
/// 0ffnnndd ffffffff                      copy 3 to 10 bytes from up to 1024 back
/// 10nnnnnn ddffffff ffffffff             copy 4 to 67 bytes from up to 16384 back
/// 110fnndd ffffffff ffffffff nnnnnnnn    copy 5 to 1028 bytes from up to 131072 back
/// 111ddddd                               4 to 112 new bytes
/// 111111dd                               the end
/// ```
///
/// f is the distance less one, d the number of new bytes that come before the copy.
///
/// The published REF_decode reads and writes past the ends of a damaged stream. This is the reference's version, which gives nothing there; for a whole stream both do the same.
pub fn REF_decode_bounded(source: &[u8], destLen: usize) -> Option<Vec<u8>> {
    let mut source = source;
    let mut take = |count: usize| {
        let (taken, rest) = source.split_at_checked(count)?;
        source = rest;
        Some(taken)
    };
    let number = |bytes: &[u8]| bytes.iter().fold(0usize, |n, &b| n << 8 | b as usize);

    let kind = number(take(2)?);
    let fieldBytes = if kind & 0x8000 != 0 { 4 } else { 3 };
    if kind & 0x100 != 0 {
        take(fieldBytes)?;
    }
    let ulen = number(take(fieldBytes)?);
    if ulen > destLen {
        return None;
    }

    let mut dest: Vec<u8> = Vec::with_capacity(ulen);
    loop {
        let first = take(1)?[0] as usize;
        let (mut litRun, mut offset, mut matchRun) = (first & 3, 0, 0);
        if first < 0x80 {
            let second = take(1)?[0] as usize;
            offset = ((first & 0x60) << 3) + second + 1;
            matchRun = ((first & 0x1c) >> 2) + 3;
        } else if first < 0xc0 {
            let rest = take(2)?;
            litRun = rest[0] as usize >> 6;
            offset = ((rest[0] as usize & 0x3f) << 8) + rest[1] as usize + 1;
            matchRun = (first & 0x3f) + 4;
        } else if first < 0xe0 {
            let rest = take(3)?;
            offset = ((first & 0x10) << 12) + ((rest[0] as usize) << 8) + rest[1] as usize + 1;
            matchRun = ((first & 0x0c) << 6) + rest[2] as usize + 5;
        } else if first < 0xfc {
            litRun = ((first & 0x1f) << 2) + 4;
        }

        dest.extend_from_slice(take(litRun)?);
        if first >= 0xfc {
            break;
        }
        if offset > dest.len() || dest.len() + matchRun > destLen {
            return None;
        }
        // The copy may run into what it writes: then it repeats what lies there, and each piece can be longer than the one before.
        let from = dest.len() - offset;
        let mut left = matchRun;
        while left > 0 {
            let piece = left.min(dest.len() - from);
            dest.extend_from_within(from..from + piece);
            left -= piece;
        }
    }
    (dest.len() == ulen).then_some(dest)
}

fn hashOf(from: &[u8], at: usize) -> usize {
    ((from[at] as usize) << 8 | from[at + 2] as usize) ^ (from[at + 1] as usize) << 4
}

/// Appends the packed data.
pub fn REF_encode(source: &[u8], dest: &mut Vec<u8>) {
    let size = (source.len() as u32).to_be_bytes();
    if source.len() > 0xffffff {
        dest.extend([0x90, 0xfb]);
        dest.extend(size);
    } else {
        dest.extend([0x10, 0xfb]);
        dest.extend(&size[1..]);
    }
    refcompress(source, dest);
}

/// `maxback` and `quick` of the C++ are the same at every call, 131071 and 0.
fn refcompress(from: &[u8], dest: &mut Vec<u8>) {
    const NONE: i32 = -1;
    let mut hashtbl = vec![NONE; 65536];
    let mut link = vec![NONE; 131072];
    let mut run = 0;
    let mut at = 0;

    /// Takes new bytes from the front of the run, 112 at a time, until at most 3 are left.
    fn literals(from: &[u8], at: usize, run: &mut usize, dest: &mut Vec<u8>) {
        while *run > 3 {
            let tlen = (*run & !3).min(112);
            dest.push((0xe0 + (tlen >> 2) - 1) as u8);
            dest.extend_from_slice(&from[at - *run..at - *run + tlen]);
            *run -= tlen;
        }
    }

    // The original keeps four bytes back at the end.
    while at + 4 <= from.len() {
        let len = from.len() - 4 - at;
        let (mut boffset, mut blen, mut bcost) = (0, 2, 2);
        let mlen = len.min(1028);
        let minhoffset = at.saturating_sub(131071) as i32;

        let hash = hashOf(from, at);
        let mut known = hashtbl[hash];
        while known >= minhoffset {
            let tptr = known as usize;
            known = link[tptr & 131071];
            if from[at + blen] != from[tptr + blen] {
                continue;
            }
            let tlen = from[at..at + mlen].iter().zip(&from[tptr..]).position(|(a, b)| a != b).unwrap_or(mlen);
            if tlen <= blen {
                continue;
            }
            let toffset = at - 1 - tptr;
            let tcost = match toffset {
                0..1024 if tlen <= 10 => 2,
                0..16384 if tlen <= 67 => 3,
                _ => 4,
            };
            if tlen + bcost > blen + tcost {
                (blen, bcost, boffset) = (tlen, tcost, toffset);
                if blen >= 1028 {
                    break;
                }
            }
        }

        let mut remember = |at: usize| {
            let hash = hashOf(from, at);
            link[at & 131071] = hashtbl[hash];
            hashtbl[hash] = at as i32;
        };
        if bcost >= blen || len < 4 {
            remember(at);
            at += 1;
            run += 1;
            continue;
        }
        literals(from, at, &mut run, dest);
        match bcost {
            2 => dest.extend([(((boffset >> 8) << 5) + ((blen - 3) << 2) + run) as u8, boffset as u8]),
            3 => dest.extend([(0x80 + (blen - 4)) as u8, ((run << 6) + (boffset >> 8)) as u8, boffset as u8]),
            _ => dest.extend([(0xc0 + ((boffset >> 16) << 4) + (((blen - 5) >> 8) << 2) + run) as u8, (boffset >> 8) as u8, boffset as u8, (blen - 5) as u8]),
        }
        dest.extend_from_slice(&from[at - run..at]);
        run = 0;
        (at..at + blen).for_each(&mut remember);
        at += blen;
    }

    run += from.len() - at;
    at = from.len();
    literals(from, at, &mut run, dest); // no match at end, use literal
    dest.push((0xfc + run) as u8); // end of stream command + 0..3 literal
    dest.extend_from_slice(&from[at - run..]);
}
