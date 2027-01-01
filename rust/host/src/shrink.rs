//! A state without what the first one of the same match has too: nine tenths of it are the map, its ways and its trees. Every page that knows how the match began can work the first one out by itself, so a page that plays (docs/hosted.md, "The computer of a player") sends the relay only the rest.

use crate::bytes::*;
use std::collections::HashMap;

/// Pieces end where the bytes themselves say so, and not at each so manieth: what comes in between moves those behind it and does not change them. One of them has 64 to 2048 bytes, some 300 in the middle.
const LEAST: usize = 64;
const MOST: usize = 2048;
const ENDS: u64 = 0xff << 40;

/// Calls `each` with where a piece begins and ends.
fn pieces(bytes: &[u8], mut each: impl FnMut(usize, usize)) {
    let (mut from, mut mark) = (0, 0u64);
    for (at, byte) in bytes.iter().enumerate() {
        mark = (mark << 1).wrapping_add((u64::from(*byte) + 1).wrapping_mul(0x9e37_79b9_7f4a_7c15));
        let size = at + 1 - from;
        if size >= MOST || size >= LEAST && mark & ENDS == 0 {
            each(from, at + 1);
            (from, mark) = (at + 1, 0)
        }
    }
    if from < bytes.len() {
        each(from, bytes.len())
    }
}
#[derive(Clone, Copy, PartialEq)]
enum How {
    /// As it stands in the first one
    Of,
    New,
    /// There is as much in the first one, and only some of it is another. What differs is written, which is mostly nothing and packs well.
    Like,
}
const HOW: [How; 3] = [How::Of, How::New, How::Like];
struct Part {
    how: How,
    /// Where it is in the whole one and in the first one
    from: usize,
    of: usize,
    size: usize,
}
/// What `whole` needs of `first` to stand again
pub fn shrink(first: &[u8], whole: &[u8]) -> Vec<u8> {
    let mut known = HashMap::new();
    pieces(first, |from, to| {
        known.entry(xfer::sum(&first[from..to])).or_insert(from);
    });
    let mut parts: Vec<Part> = Vec::new();
    // Things stand in the same order in both, so a piece is looked for first where it would be behind the last one that was found.
    let mut next = 0;
    pieces(whole, |from, to| {
        let (piece, size) = (&whole[from..to], to - from);
        let there = first.get(next..next + size);
        let same = there.map_or(0, |there| there.iter().zip(piece).filter(|(a, b)| a == b).count());
        let (how, of) = if same == size {
            (How::Of, next)
        } else if let Some(at) = known.get(&xfer::sum(piece)).filter(|at| first.get(**at..**at + size) == Some(piece)) {
            (How::Of, *at)
        } else {
            (if same * 8 > size * 7 { How::Like } else { How::New }, next)
        };
        next = of + size;
        match parts.last_mut() {
            Some(last) if last.how == how && (how == How::New || last.of + last.size == of) => last.size += size,
            _ => parts.push(Part { how, from, of, size }),
        }
    });
    let to = &mut Writer::default();
    to.put(&xfer::sum(first).to_le_bytes());
    to.put(&xfer::sum(whole).to_le_bytes());
    to.uint(whole.len() as u32);
    for Part { how, from, of, size } in parts {
        to.uint(how as u32);
        to.uint(size as u32);
        if how != How::New {
            to.uint(of as u32)
        }
        match how {
            How::Of => {}
            How::New => to.put(&whole[from..from + size]),
            How::Like => whole[from..from + size].iter().zip(&first[of..]).for_each(|(a, b)| to.byte(a ^ b)),
        }
    }
    std::mem::take(&mut to.0)
}
/// None: it was made from another first one, or is damaged.
pub fn unshrink(first: &[u8], mut less: &[u8]) -> Option<Vec<u8>> {
    let from = &mut less;
    let sums = [(); 2].map(|()| exactly(from).map(u64::from_le_bytes));
    let size = uint(from).ok()? as usize;
    if sums[0] != Ok(xfer::sum(first)) {
        return None;
    }
    let mut whole = Vec::with_capacity(size.min(first.len() * 4));
    while !from.is_empty() {
        let how = *HOW.get(uint(from).ok()? as usize)?;
        let size = uint(from).ok()? as usize;
        if how == How::New {
            whole.extend_from_slice(take(from, size).ok()?);
            continue;
        }
        let at = uint(from).ok()? as usize;
        let there = first.get(at..at.checked_add(size)?)?;
        if how == How::Of { whole.extend_from_slice(there) } else { whole.extend(there.iter().zip(take(from, size).ok()?).map(|(a, b)| a ^ b)) }
    }
    (whole.len() == size && sums[1] == Ok(xfer::sum(&whole))).then_some(whole)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Bytes as good as by chance
    fn some(size: usize, mut seed: u32) -> Vec<u8> {
        let mut next = || {
            seed = seed.wrapping_mul(1_103_515_245).wrapping_add(12_345);
            (seed >> 16) as u8
        };
        (0..size).map(|_| next()).collect()
    }
    #[test]
    fn a_state_needs_only_what_the_first_one_has_not() {
        let first = some(200_000, 1);
        // Something more in the middle, something else at another place, and the end is gone.
        let mut whole = [&first[..70_000], &some(500, 2), &first[70_000..190_000]].concat();
        whole[20_000..20_100].fill(0);
        let less = shrink(&first, &whole);
        assert!(less.len() < 9_000, "{} bytes", less.len());
        assert_eq!(unshrink(&first, &less), Some(whole));
    }
    #[test]
    fn what_was_made_from_another_first_one_or_is_damaged_is_nothing() {
        let (first, whole) = (some(5_000, 1), some(4_000, 3));
        let less = shrink(&first, &whole);
        assert_eq!(unshrink(&first, &less), Some(whole));
        assert_eq!(unshrink(&first[1..], &less), None);
        for at in 0..less.len().min(60) {
            let mut other = less.clone();
            other[at] ^= 0x41;
            assert_eq!(unshrink(&first, &other), None, "the byte {at}")
        }
        assert_eq!(unshrink(&first, &less[..less.len() - 1]), None);
        assert_eq!(unshrink(&[], &shrink(&[], &[])), Some(Vec::new()))
    }
}
