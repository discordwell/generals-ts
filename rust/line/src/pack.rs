//! A state on its way to another machine, made smaller: whatever has stood there before is said by where that was. Most of a state is numbers that are the same from one row to the next.

use xfer::{Error, Result};

/// A match has to be so long to be worth it.
const LEAST: usize = 6;
const TABLE: u32 = 16;

fn put_number(mut n: usize, to: &mut Vec<u8>) {
    while n > 0x7f {
        to.push(n as u8 | 0x80);
        n >>= 7
    }
    to.push(n as u8)
}
fn take_number(from: &mut &[u8]) -> Result<usize> {
    let mut n = 0;
    for shift in (0..35).step_by(7) {
        let (byte, rest) = from.split_first().ok_or(Error("PACK_ENDS"))?;
        *from = rest;
        n |= ((byte & 0x7f) as usize) << shift;
        if byte & 0x80 == 0 {
            return Ok(n);
        }
    }
    Err(Error("PACK_NUMBER"))
}

/// How many bytes come out, and then again and again: how many are new, these, how many are the same as others, and how far back those begin.
pub fn pack(bytes: &[u8]) -> Vec<u8> {
    let mut to = Vec::with_capacity(bytes.len() / 4 + 16);
    put_number(bytes.len(), &mut to);
    let mut table = vec![u32::MAX; 1 << TABLE];
    let word = |at: usize| u64::from_le_bytes(bytes[at..at + 8].try_into().unwrap_or_default());
    let (mut at, mut fresh) = (0, 0);
    while at + 8 <= bytes.len() {
        let here = word(at);
        let slot = &mut table[(here.wrapping_shl(16).wrapping_mul(0x9e3779b97f4a7c15) >> (64 - TABLE)) as usize];
        let before = std::mem::replace(slot, at as u32) as usize;
        if before == u32::MAX as usize || (word(before) ^ here) << 16 != 0 {
            // The longer nothing was found, the larger the steps.
            at += 1 + ((at - fresh) >> 6);
            continue;
        }
        let mut length = LEAST;
        while at + length + 8 <= bytes.len() {
            let same = (word(before + length) ^ word(at + length)).trailing_zeros() as usize / 8;
            length += same;
            if same < 8 {
                break;
            }
        }
        while at + length < bytes.len() && bytes[before + length] == bytes[at + length] {
            length += 1
        }
        put_number(at - fresh, &mut to);
        to.extend_from_slice(&bytes[fresh..at]);
        put_number(length - LEAST, &mut to);
        put_number(at - before, &mut to);
        at += length;
        fresh = at
    }
    put_number(bytes.len() - fresh, &mut to);
    to.extend_from_slice(&bytes[fresh..]);
    to
}

/// Of bytes that may come from anybody: never more than `most`.
pub fn unpack(mut from: &[u8], most: usize) -> Result<Vec<u8>> {
    let size = take_number(&mut from)?;
    if size > most {
        return Err(Error("PACK_SIZE"));
    }
    let mut to: Vec<u8> = Vec::with_capacity(size);
    loop {
        let fresh = take_number(&mut from)?;
        let (bytes, rest) = from.split_at_checked(fresh).ok_or(Error("PACK_ENDS"))?;
        from = rest;
        if to.len() + fresh > size {
            return Err(Error("PACK_SIZE"));
        }
        to.extend_from_slice(bytes);
        if to.len() == size {
            return if from.is_empty() { Ok(to) } else { Err(Error("PACK_ENDS")) };
        }
        let (length, back) = (take_number(&mut from)? + LEAST, take_number(&mut from)?);
        if back == 0 || back > to.len() || to.len() + length > size {
            return Err(Error("PACK_SIZE"));
        }
        let begins = to.len() - back;
        // It may reach into itself: so a row of the same bytes is said.
        if back >= length { to.extend_from_within(begins..begins + length) } else { (begins..begins + length).for_each(|at| to.push(to[at])) }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_packed_comes_out_again() {
        let mut number = 1u32;
        for round in 0..400usize {
            let bytes: Vec<u8> = (0..round * 7)
                .map(|at| {
                    number = number.wrapping_mul(1664525).wrapping_add(1013904223);
                    if number >> 24 < 200 { (at % (round % 30 + 1)) as u8 } else { (number >> 16) as u8 }
                })
                .collect();
            let packed = pack(&bytes);
            assert_eq!(unpack(&packed, bytes.len()).ok(), Some(bytes.clone()), "{round}");
            // Spoilt or cut off it gives an error or other bytes, and never stops the program.
            for at in 0..packed.len().min(40) {
                let mut spoilt = packed.clone();
                spoilt[at] ^= 1 << (round % 8);
                let _ = unpack(&spoilt, bytes.len());
                let _ = unpack(&packed[..at], bytes.len());
            }
        }
        assert!(pack(&[0; 100000]).len() < 20)
    }
}
