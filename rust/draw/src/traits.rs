//! By what one of a kind differs from another, as src/formats/traits.ts has it: a face, an ace on a helmet, another nose of a truck. Each trait is drawn for itself out of the outfit of a unit, a number that comes with its row. What belongs
//! to a trait that somebody does not wear is hidden like a part that the game does not show (`Unit::set_hidden`): so the picture, the shadow and whoever stands behind a house have the same, and the shaders know nothing of it.

use std::collections::BTreeSet;

use crate::format::Hidden;
use crate::waits::{self, Now, When};

#[derive(Clone, Debug)]
struct Trait {
    letter: u32,
    /// It takes turns with the others of its letter that do so, for all that the rest leave.
    is_usual: bool,
    needs: u64,
    /// How many letters stand in `needs`. Of one letter nobody has two, so of several needs with one letter any does.
    wants: u32,
    excludes: u64,
    /// Else its place in a lot: where that begins, and how far it goes at each rank
    from: u32,
    ends: [u32; RANKS],
}
/// Recruit, veteran, elite, heroic
pub const RANKS: usize = 4;
const WORDS: usize = 7 + RANKS + waits::WORDS;
/// A lot is a whole number below 2^31.
const WHOLE: u32 = 31;

/// Meshes of a trait
#[derive(Clone, Debug)]
pub struct Part {
    /// Behind those of the game's parts
    pub number: u32,
    /// The part of the game's with which it comes and goes. 255: with none
    pub of: u32,
    of_trait: u32,
    /// How far on its picture lies for who wears this one, both ways in two halves, 4096 for all of it. One shape may be a choice of several: eight shirts of one cut stand there once.
    shift: u32,
}
/// Above how many traits there are stands which form these words have: `TRAITS_FORM` of src/formats/ownmodel.ts. A page with an older or newer crate shows the game's own model then, and not half of ours.
pub const FORM: u32 = 2 << 16;
/// So many shapes of a model may have shifts, and so many different ones each: `SHIFTED` and `SHIFTS` of src/formats/ownmodel.ts
const SHIFTED: usize = 24;
const SHIFTS: usize = 16;
/// In the order in which they are drawn, letter by letter
#[derive(Clone, Default, Debug)]
pub struct Traits {
    all: Vec<Trait>,
    pub parts: Vec<Part>,
    /// Of those that wait for something, by their places in `all`
    whens: Vec<(usize, When)>,
    /// One of them waits until somebody has stood for long.
    pub ask_how_long: bool,
    /// Shapes with shifts, by their numbers, and the different ones of each
    shifts: Vec<(u32, Vec<u32>)>,
    /// Where `shift_table` stands on the card
    pub shifts_at: u32,
}

fn mixed(h: u32) -> u32 {
    let h = (h ^ h >> 16).wrapping_mul(0x85eb_ca6b);
    let h = (h ^ h >> 13).wrapping_mul(0xc2b2_ae35);
    h ^ h >> 16
}
/// Drawn once for life, apart for each letter
fn lot(outfit: u32, letter: u32, round: u32) -> u32 {
    mixed(mixed(2 * letter + round) ^ outfit) >> (u32::BITS - WHOLE)
}

impl Traits {
    /// From what `wordsOfTraits` of src/formats/ownmodel.ts writes. None if the words are none.
    pub fn read(words: &[u32]) -> Option<Traits> {
        let Some((&head, rest)) = words.split_first() else { return Some(Traits::default()) };
        let count = head.checked_sub(FORM).filter(|&count| count <= u64::BITS)?;
        let (all, parts) = rest.split_at_checked(WORDS * count as usize)?;
        let both = |low: u32, high: u32| low as u64 | (high as u64) << 32;
        let rows = all.as_chunks::<WORDS>().0;
        (rows.len() <= u64::BITS as usize).then_some(())?;
        let read = |&[letter, is_usual, a, b, c, d, from, e, f, g, h, ..]: &[u32; WORDS]| Trait {
            letter,
            is_usual: is_usual != 0,
            needs: both(a, b),
            wants: 0,
            excludes: both(c, d),
            from,
            ends: [e, f, g, h],
        };
        let mut all: Vec<Trait> = rows.iter().map(read).collect();
        let whens: Vec<(usize, When)> = rows.iter().enumerate().filter_map(|(at, row)| Some((at, When::read(*row.last_chunk()?)?))).collect();
        let letters: Vec<u32> = all.iter().map(|one| one.letter).collect();
        for one in &mut all {
            let asked = letters.iter().enumerate().filter(|(at, _)| one.needs >> at & 1 != 0);
            one.wants = asked.map(|(_, letter)| letter).collect::<BTreeSet<_>>().len() as u32;
        }
        let (parts, []) = parts.as_chunks() else { return None };
        let parts: Vec<Part> = parts.iter().map(|&[word, shift]| Part { number: word & 255, of: word >> 8 & 255, of_trait: word >> 16, shift }).collect();
        let mut shifts: Vec<(u32, Vec<u32>)> = Vec::new();
        for own in parts.chunk_by(|a, b| a.number == b.number).filter(|own| own.iter().any(|part| part.shift != 0)) {
            let mut all: Vec<u32> = own.iter().map(|part| part.shift).collect();
            all.sort_unstable();
            all.dedup();
            shifts.push((own[0].number, all));
        }
        let fits = shifts.len() <= SHIFTED
            && shifts.iter().all(|(_, all)| all.len() <= SHIFTS)
            && parts.iter().all(|part| part.number < 32 * size_of::<Hidden>() as u32 / 4 && (part.of_trait as usize) < all.len());
        let ask_how_long = whens.iter().any(|(_, when)| when.asks_how_long());
        fits.then_some(Traits { all, parts, whens, ask_how_long, shifts, shifts_at: 0 })
    }
    pub fn is_empty(&self) -> bool {
        self.all.is_empty()
    }

    /// Those that somebody with this outfit has at this rank, a bit for each: `wornBy` there. What came first stays, and nothing comes that does not go with it. `is_plain`: none of those of which few have one.
    pub fn worn(&self, outfit: u32, rank: u8, is_plain: bool) -> u64 {
        // Those of its letter, and those that exclude it
        let bars = |worn: u64, at: usize| {
            self.all.iter().enumerate().any(|(other, one)| worn >> other & 1 != 0 && (one.letter == self.all[at].letter || one.excludes >> at & 1 != 0))
        };
        let mut worn = 0u64;
        for now in 0..RANKS.min(rank as usize + 1) {
            let mut from = 0;
            for own in self.all.chunk_by(|a, b| a.letter == b.letter) {
                let may = |&at: &usize| (self.all[at].needs & worn).count_ones() == self.all[at].wants && self.all[at].excludes & worn == 0 && !bars(worn, at);
                let first = lot(outfit, own[0].letter, 0);
                let all = || from..from + own.len();
                // Steps of one thing have one place together, and then it is all of them.
                let rare = all().filter(|&at| !is_plain && (self.all[at].from..self.all[at].ends[now]).contains(&first)).filter(may);
                let rare = rare.fold(0u64, |all, at| all | 1 << at);
                let usual = || all().filter(|&at| self.all[at].is_usual).filter(may);
                let one = || usual().nth(((lot(outfit, own[0].letter, 1) as u64 * usual().count() as u64) >> WHOLE) as usize);
                worn |= if rare != 0 { rare } else { one().map_or(0, |at| 1 << at) };
                from += own.len();
            }
        }
        worn
    }
    /// Which of all may be seen by what the game shows of its own model, a bit for each
    pub fn by_parts(&self, hidden: &Hidden) -> u64 {
        self.whens.iter().filter(|(_, when)| !when.fits(hidden)).fold(!0, |all, (at, _)| all & !(1 << at))
    }
    /// What is seen of these: what waits for something that is not so is not, nor is what needs it. `by_parts` as above
    pub fn seen(&self, worn: u64, by_parts: u64, now: &Now) -> u64 {
        let waits = self.whens.iter().filter(|(_, when)| !when.is_so(now)).fold(!by_parts, |all, (at, _)| all | 1 << at) & worn;
        if waits == 0 {
            return worn;
        }
        // Each stands behind those that it needs.
        self.all.iter().enumerate().fold(worn & !waits, |seen, (at, one)| if one.needs & worn & !seen != 0 { seen & !(1 << at) } else { seen })
    }
    /// As if nobody had hidden any of its meshes
    pub fn show(&self, hidden: &mut Hidden) {
        self.parts.iter().for_each(|part| hidden[part.number as usize / 32] &= !(1 << (part.number % 32)));
    }
    /// Whether somebody may show both of these parts
    pub fn meet(&self, a: u32, b: u32) -> bool {
        let of = |number: u32| self.parts.iter().filter(move |part| part.number == number).map(|part| part.of_trait);
        let is_everybody_s = |number: u32| of(number).next().is_none();
        is_everybody_s(a) || is_everybody_s(b) || of(a).any(|a| of(b).any(|b| a == b || self.all[a as usize].letter != self.all[b as usize].letter))
    }
    /// Which of the shapes with shifts this part is, from 1 on, or 0
    pub fn shifted(&self, number: u32) -> usize {
        self.shifts.iter().position(|(shape, _)| *shape == number).map_or(0, |at| at + 1)
    }
    /// The shifts of all shapes, `SHIFTS` for each, as `shiftOf` of enhance_men.rs looks for them
    pub fn shift_table(&self) -> Vec<[u32; 4]> {
        let row = |all: &Vec<u32>| (0..SHIFTS).map(|at| all.get(at).copied().unwrap_or(0)).collect::<Vec<_>>();
        self.shifts.iter().flat_map(|(_, all)| row(all)).collect::<Vec<_>>().as_chunks().0.to_vec()
    }
    /// What the row of somebody who wears these says of them: for each shape which shift it has, four bits each, and where the table is
    pub fn paint(&self, worn: u64) -> [u32; 4] {
        let mut said = [0, 0, 0, self.shifts_at];
        for (at, (number, all)) in self.shifts.iter().enumerate() {
            let his = self.parts.iter().find(|part| part.number == *number && worn >> part.of_trait & 1 != 0);
            let which = his.and_then(|part| all.iter().position(|&shift| shift == part.shift)).unwrap_or(0);
            said[at / 8] |= (which as u32) << (4 * (at % 8));
        }
        said
    }
    /// Who wears these does not show the meshes of the others, nor those of his whose part the game hides.
    pub fn hide(&self, worn: u64, hidden: &mut Hidden) {
        // Those with one number stand behind one another.
        for own in self.parts.chunk_by(|a, b| a.number == b.number) {
            let is_gone = |of: u32| hidden.get(of as usize / 32).is_some_and(|bits| bits >> (of % 32) & 1 != 0);
            if !own.iter().any(|part| worn >> part.of_trait & 1 != 0 && !is_gone(part.of)) {
                hidden[own[0].number as usize / 32] |= 1 << (own[0].number % 32);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// a: three usual ones. b: a hat for one in 60, and a helmet. c: an ace for one in 12, on a helmet alone. d: a bag for one in 4, and two usual ones, of which the second goes with no ace.
    /// e: a scarf for one in 12, 4 and 2, and for all who are heroic. f: a cloak for half of the elite and all who are heroic, but not with a scarf.
    fn some() -> Traits {
        let part = |one_in: f64| (2f64.powi(31) / one_in).round() as u32;
        let one = |letter: u8, needs: u32, excludes: u32, ends: [u32; RANKS]| {
            [vec![letter as u32, (ends[3] == 0) as u32, needs, 0, excludes, 0, 0], ends.to_vec(), vec![0; waits::WORDS]].concat()
        };
        let all = [
            one(b'a', 0, 0, [0; 4]),
            one(b'a', 0, 0, [0; 4]),
            one(b'a', 0, 0, [0; 4]),
            one(b'b', 0, 0, [part(60.0); 4]),
            one(b'b', 0, 0, [0; 4]),
            one(b'c', 1 << 4, 0, [part(12.0); 4]),
            one(b'd', 0, 0, [part(4.0); 4]),
            one(b'd', 0, 0, [0; 4]),
            one(b'd', 0, 1 << 5, [0; 4]),
            one(b'e', 0, 0, [part(12.0), part(4.0), part(2.0), part(1.0)]),
            one(b'f', 0, 1 << 9, [0, 0, part(2.0), part(1.0)]),
        ];
        let words: Vec<u32> = [vec![FORM + all.len() as u32], all.concat(), vec![40 | 2 << 8 | 5 << 16, 0, 3 | 255 << 8, 0]].concat();
        Traits::read(&words).unwrap()
    }

    #[test]
    fn each_is_drawn_for_itself_as_in_the_tools() {
        let traits = some();
        let all: Vec<u64> = (0..1 << 20).map(|outfit| traits.worn(outfit, 0, false)).collect();
        let share = |wants: u64| all.iter().filter(|&&worn| worn & wants == wants).count() as f64 / all.len() as f64;
        let (hat, helmet, ace) = (1 << 3, 1 << 4, 1 << 5);
        for (wants, is) in
            [(1, 1.0 / 3.0), (hat, 1.0 / 60.0), (helmet, 59.0 / 60.0), (1 | ace, 59.0 / 2160.0), (2 | hat, 1.0 / 180.0), (ace | 1 << 6, 59.0 / 2880.0)]
        {
            assert!((share(wants) / is - 1.0).abs() < 0.05, "{wants:b}: {} and not {is}", share(wants));
        }
        // Who may not have one of the usual ones gets another.
        assert_eq!((share(ace | hat), share(ace | 1 << 8)), (0.0, 0.0));
        assert!(all.iter().all(|worn| (worn >> 6 & 7).count_ones() == 1));
        // Who is plain has one of each letter of which everybody has one, and nothing else: a, b and d.
        assert!((0..10_000).all(|outfit| {
            let worn = traits.worn(outfit, 3, true);
            worn & !(7 | helmet | 3 << 7) == 0 && worn.count_ones() == 3
        }));
    }

    #[test]
    fn who_rises_keeps_what_he_has_and_something_comes_to_it() {
        let traits = some();
        let all: Vec<[u64; RANKS]> = (0..10_000).map(|outfit| std::array::from_fn(|rank| traits.worn(outfit, rank as u8, false))).collect();
        assert!(all.iter().all(|ranks| ranks.windows(2).all(|two| two[0] & !two[1] == 0)));
        let (scarf, cloak) = (1 << 9, 1 << 10);
        let count = |rank: usize, what: u64| all.iter().filter(|ranks| ranks[rank] & what == what).count();
        // Who has got a cloak as one of the elite keeps it, and for him there is no scarf.
        let scarves: [usize; RANKS] = std::array::from_fn(|rank| count(rank, scarf));
        assert!(scarves[0] > 700 && scarves[1] > 2300 && scarves[2] > 4700 && count(2, cloak) > 2200 && scarves[3] + count(3, cloak) == 10_000);
        assert_eq!(count(3, scarf | cloak), 0);
        // test/traits.test.ts has the same sum of the same traits.
        let sum = all.iter().flatten().fold(0u32, |sum, &worn| sum.wrapping_mul(31).wrapping_add(worn as u32));
        assert_eq!(sum, 3_530_250_240);
    }

    /// Three shirts of one cut, of which the second and the third have other paint, and a fourth of its own
    #[test]
    fn one_shape_in_several_paints_is_there_for_who_wears_any_of_them_and_has_his() {
        let usual = [vec![b's' as u32, 1], vec![0; WORDS - 2]].concat();
        let (red, blue) = (1024, 0xffff_f000u32);
        let parts = vec![40 | 255 << 8, 0, 40 | 255 << 8 | 1 << 16, red, 40 | 255 << 8 | 2 << 16, blue, 41 | 255 << 8 | 3 << 16, 0];
        let mut traits = Traits::read(&[vec![FORM + 4], usual.repeat(4), parts.clone()].concat()).unwrap();
        let hidden = |worn: u64| {
            let mut hidden = [0; 3];
            traits.hide(worn, &mut hidden);
            hidden[1]
        };
        assert_eq!([1, 2, 4, 8].map(hidden), [1 << 9, 1 << 9, 1 << 9, 1 << 8]);
        assert!(traits.meet(40, 3) && !traits.meet(40, 41));
        assert_eq!([40, 41, 3].map(|number| traits.shifted(number)), [1, 0, 0]);
        traits.shifts_at = 7;
        let table = traits.shift_table();
        assert_eq!(table.len(), 4);
        assert_eq!([1, 2, 4].map(|worn| traits.paint(worn)).map(|said| (table.as_flattened()[said[0] as usize], said[3])), [(0, 7), (red, 7), (blue, 7)]);
        assert!(Traits::read(&[vec![FORM + 4], usual.repeat(4), parts[..7].to_vec()].concat()).is_none());
    }

    #[test]
    fn who_does_not_wear_it_does_not_show_it_and_with_its_part_of_the_game_it_goes() {
        let hidden = |worn: u64, theirs: u32| {
            let mut hidden = [theirs, 0, 0];
            some().hide(worn, &mut hidden);
            hidden
        };
        assert_eq!([hidden(1 | 1 << 5, 0), hidden(1 | 1 << 5, 4), hidden(1, 0), hidden(1 << 5, 0)], [[0; 3], [4, 1 << 8, 0], [0, 1 << 8, 0], [8, 0, 0]]);
        assert!(
            Traits::read(&[]).unwrap().is_empty()
                && Traits::read(&[FORM + 1, 97, 0]).is_none()
                && Traits::read(&[&[FORM + 1, 97][..], &[0; WORDS - 1], &[200, 0]].concat()).is_none()
        );
    }
}
