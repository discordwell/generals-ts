//! Who of a kind pays for what: of a hundred rebels each has one shirt of eight. The card works out all corners that it is told to draw, and throws away only then what somebody does not show (`Unit::set_hidden`). So the triangles of each
//! part lie together, and a call draws a few parts that lie behind one another for those alone who show one of them.

use crate::enhance_curves::Span;
use crate::format::Hidden;

/// Triangles of one material that come and go together
#[derive(Clone, Copy, Debug)]
pub struct Piece {
    /// The number of a part of the game's model, or of one of the traits behind them
    pub part: u32,
    pub span: Span,
    /// How many different corners they have
    pub corners: u32,
}

/// Instead of one call more the card may as well work out so many corners for nothing.
const A_CALL: usize = 1200;

/// Some of them, a bit for each. None stands for all, as most parts have it.
struct Who {
    bits: Option<Vec<u64>>,
    count: usize,
}
impl Who {
    fn or(self, other: &Who) -> Who {
        let (Some(mut bits), Some(others)) = (self.bits, &other.bits) else { return Who { bits: None, count: self.count.max(other.count) } };
        bits.iter_mut().zip(others).for_each(|(bits, others)| *bits |= others);
        Who { count: bits.iter().map(|bits| bits.count_ones() as usize).sum(), bits: Some(bits) }
    }
}

/// What a call draws, and for whom, a bit for each, or None for all of them
pub type Call<'a> = (Span, Option<&'a [u64]>);

/// The calls that draw these pieces for some units, by what each of them does not show
pub fn calls(pieces: &[Piece], hidden: &[Hidden], mut call: impl FnMut(Call)) {
    let [by_any, by_all] = [0, 1].map(|all| {
        let both = |a: Hidden, b: &Hidden| std::array::from_fn(|k| if all == 1 { a[k] & b[k] } else { a[k] | b[k] });
        hidden.iter().fold([if all == 1 { u32::MAX } else { 0 }; 3], both)
    });
    let shows = |part: u32| {
        let (word, bit) = (part as usize / 32, part % 32);
        let is_hidden = |by: &Hidden| by.get(word).is_some_and(|bits| bits >> bit & 1 != 0);
        if !is_hidden(&by_any) {
            return Who { bits: None, count: hidden.len() };
        }
        if is_hidden(&by_all) {
            return Who { bits: None, count: 0 };
        }
        let mut bits = vec![0; hidden.len().div_ceil(64)];
        hidden.iter().enumerate().for_each(|(at, hidden)| bits[at / 64] |= (!is_hidden(hidden) as u64) << (at % 64));
        Who { count: bits.iter().map(|bits| bits.count_ones() as usize).sum(), bits: Some(bits) }
    };
    // What the next call has until now: its triangles, its corners and for whom
    let mut now: Option<(Span, usize, Who)> = None;
    // Corners that nobody shows, behind those of `now`, and where the next piece has to begin to lie behind these
    let (mut between, mut end) = (0, 0);
    for &Piece { part, span, corners } in pieces {
        let (who, corners, is_next) = (shows(part), corners as usize, span.0 == std::mem::replace(&mut end, span.0 + span.1));
        if who.count == 0 {
            // Behind a gap nothing goes along with what was before it.
            between = if is_next { between + corners } else { usize::MAX / 2 };
            continue;
        }
        now = Some(match now.take() {
            None => (span, corners, who),
            Some((before, _, others)) if !is_next || between >= usize::MAX / 2 => {
                call((before, others.bits.as_deref()));
                (span, corners, who)
            }
            Some((before, theirs, others)) => {
                let (apart, together) = (theirs * others.count + corners * who.count + A_CALL, theirs + between + corners);
                // As many as both have at least
                let all = if together * others.count.max(who.count) > apart { None } else { Some(Who { bits: others.bits.clone(), ..others }.or(&who)) };
                match all.filter(|all| together * all.count <= apart) {
                    Some(all) => ((before.0, span.0 + span.1 - before.0), together, all),
                    None => {
                        call((before, others.bits.as_deref()));
                        (span, corners, who)
                    }
                }
            }
        });
        between = 0;
    }
    if let Some((span, _, who)) = now {
        call((span, who.bits.as_deref()));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A body of 2,000 corners, three shirts of 1,000, of which each has one, and four badges of 20
    fn some() -> Vec<Piece> {
        let corners = [vec![2000], vec![1000; 3], vec![20; 4]].concat();
        let firsts = corners.iter().scan(0, |sum, &corners| Some(std::mem::replace(sum, *sum + corners)));
        firsts.zip(&corners).zip(0..).map(|((first, &corners), part)| Piece { part, span: (first, corners), corners }).collect()
    }
    /// Ten who wear the first and the second shirt in turns, and nobody the third. One of them has the last badge.
    fn ten() -> Vec<Hidden> {
        (0..10).map(|at| [0b0111_1000 | if at == 4 { 0 } else { 1 << 7 } | if at % 2 == 0 { 1 << 2 } else { 1 << 1 }, 0, 0]).collect()
    }
    fn drawn(pieces: &[Piece], hidden: &[Hidden]) -> Vec<(Span, Vec<usize>)> {
        let mut all = Vec::new();
        calls(pieces, hidden, |(span, who)| {
            all.push((span, (0..hidden.len()).filter(|&at| who.is_none_or(|who| who[at / 64] >> (at % 64) & 1 != 0)).collect()))
        });
        all
    }

    #[test]
    fn who_does_not_wear_it_does_not_pay_for_it() {
        let all = drawn(&some(), &ten());
        let (even, odd): (Vec<usize>, Vec<usize>) = (0..10).partition(|at| at % 2 == 0);
        assert_eq!(all, [((0, 2000), (0..10).collect()), ((2000, 1000), even), ((3000, 1000), odd), ((5060, 20), vec![4])]);
        // What is small goes along with what lies beside it: one more call would cost more.
        let small: Vec<Piece> = some().into_iter().map(|piece| Piece { corners: piece.corners / 50, ..piece }).collect();
        assert_eq!(drawn(&small, &ten()), [((0, 5080), (0..10).collect::<Vec<_>>())]);
    }

    #[test]
    fn everybody_gets_all_that_he_shows() {
        let mut number = 1u32;
        let mut next = || {
            number = number.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            number >> 16
        };
        for _ in 0..200 {
            let mut first = 0;
            let pieces: Vec<Piece> = (0..next() % 90)
                .map(|at| {
                    let corners = next() % 1500 + 1;
                    first += corners;
                    Piece { part: at + 20, span: (first - corners, corners), corners }
                })
                .collect();
            let hidden: Vec<Hidden> = (0..next() % 150).map(|_| [0; 3].map(|_| (next() | next() << 16) & (next() | next() << 16))).collect();
            let all = drawn(&pieces, &hidden);
            for (at, hidden) in hidden.iter().enumerate() {
                for &Piece { part, span, .. } in &pieces {
                    let times = all.iter().filter(|(drawn, who)| drawn.0 <= span.0 && span.0 + span.1 <= drawn.0 + drawn.1 && who.contains(&at)).count();
                    let shows = hidden.get(part as usize / 32).is_none_or(|bits| bits >> (part % 32) & 1 == 0);
                    assert!(times <= 1 && (times == 1 || !shows), "{times} times");
                }
            }
        }
    }
}
