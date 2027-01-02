//! The whole state as bytes, for whoever has parted from the others or comes late, and its sums by part.

use crate::class::{Class, ClassInfo};
use crate::handles::{self, CLASSES, Idx};
use crate::pools::{Pool, Raw};
use crate::updates::{UpdateModule, Updates};
use crate::world::World;
use bynumber::ByNumber;
use math::unitrandom::mix;
use std::any::Any;
use std::sync::{Arc, Mutex};
use xfer::{Error, Names, Result, Retime, State, Unit};

impl State for Updates {
    fn put(&self, to: &mut Vec<u8>) {
        let heap = &self.heap;
        [&heap.modules, &heap.free, &heap.heap, &heap.priorities, &heap.places].iter().for_each(|list| list.put(to));
        self.of.put(to);
        self.wake.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        let heap = &mut self.heap;
        for list in [&mut heap.modules, &mut heap.free, &mut heap.heap, &mut heap.priorities, &mut heap.places] {
            list.take(from)?
        }
        self.of.take(from)?;
        self.wake.take(from)?;
        self.anyMayDoze();
        Ok(())
    }
    fn retime(&mut self, _: Unit, to: Retime) {
        self.of.retime(Unit::At, to);
        self.wake.retime(Unit::At, to)
    }
}

/// As `xfer::Runs`: who has which number. Nearly all of them mean nobody any more, and who is there is mostly alone.
fn put_numbers(all: &ByNumber, to: &mut Vec<u8>) {
    all.len().put(to);
    all.runs().into_iter().for_each(|(value, count)| (count, value).put(to))
}
fn take_numbers(from: &mut &[u8]) -> Result<ByNumber> {
    let (mut all, mut length, mut first) = (ByNumber::default(), 0u32, 0u32);
    length.take(from)?;
    // A few bytes may say a long list, and they come from others.
    if length > MOST_NUMBERS {
        return Err(Error("STATE_RUN"));
    }
    while first < length {
        let mut run = (0u32, 0u32);
        run.take(from)?;
        let (count, value) = run;
        // No two have the same row.
        if count == 0 || count > length - first || value != 0 && count > 1 {
            return Err(Error("STATE_RUN"));
        }
        if value != 0 {
            all.set(first, value)
        }
        first += count
    }
    all.grow(length);
    Ok(all)
}
/// A war of sixty-four for some days
const MOST_NUMBERS: u32 = 1 << 28;
/// So many rows are written and summed in one piece of work.
const PIECE: usize = 256;

impl World {
    /// Everything that a machine with the same rules needs to go on exactly as this one: who there is and where his rows lie, the order of the heap, sleeping modules, random numbers.
    /// References are numbers, so nothing has to be looked up when it comes in again.
    pub fn put_state(&self, to: &mut Vec<u8>) {
        (self.frame, self.seed).put(to);
        self.random.put(to);
        self.who.put(to);
        self.numbers.put(to);
        put_numbers(&self.byNumber, to);
        self.updates.put(to);
        self.gone.put(to);
        self.counted.put(to);
        for (class, pool) in self.pools.iter().enumerate() {
            let Some(pool) = pool else { continue };
            (class as u16).put(to);
            pool.owners.put(to);
            pool.free.put(to);
            self.in_pieces(pool.owners.len(), |piece, bytes: &mut Vec<u8>| {
                // SAFETY: a row of the class is there.
                piece.filter(|place| pool.owners[*place] != 0).for_each(|place| unsafe { (pool.info.put)(pool.at(place), bytes) })
            })
            .iter()
            .for_each(|bytes| to.extend_from_slice(bytes))
        }
        0u16.put(to);
        for entry in self.ones.iter().flatten() {
            let length = to.len();
            0u32.put(to);
            (entry.put)(&*entry.one, to);
            let size = (to.len() - length - 4) as u32;
            to[length..length + 4].copy_from_slice(&size.to_le_bytes())
        }
    }
    fn in_pieces<T: Default + Send>(&self, count: usize, work: impl Fn(std::ops::Range<usize>, &mut T) + Sync) -> Vec<T> {
        let pieces: Vec<Mutex<T>> = (0..count.div_ceil(PIECE)).map(|_| Mutex::default()).collect();
        self.threads.run(pieces.len(), |at| work(at * PIECE..count.min((at + 1) * PIECE), &mut pieces[at].lock().unwrap()));
        pieces.into_iter().map(|piece| piece.into_inner().unwrap()).collect()
    }
    /// Into a world that was made by the same rules and has had a row of each class that comes. Behind an error the world is of no use, and nobody is in it any more.
    pub fn take_state(&mut self, from: &mut &[u8]) -> Result<()> {
        handles::heed();
        let who = self.who;
        let taken = self.take_rows(from);
        let references = handles::heeded();
        let checked = taken.and_then(|()| if (who == 0 || who == self.who) && self.holds(&references) { Ok(()) } else { Err(Error("STATE_REFERENCE")) });
        if checked.is_err() {
            self.empty()
        }
        checked
    }
    /// A reference is a place in memory, and nobody asks again whether it is a good one. A state comes from others, and who means ill can write into it what he likes: so each has to be one of a row that is there, and of its class.
    fn holds(&self, references: &[(u32, u16)]) -> bool {
        let is = |bits: u32, class: u16| {
            Idx::<()>::of_bits(bits).is_some_and(|at| {
                let pool = self.pools.get(at.class() as usize).and_then(Option::as_ref);
                pool.is_some_and(|pool| at.place() < pool.owners.len() && (pool.info.number == class || pool.info.bases.contains(&class)))
            })
        };
        let isWho = |bits: u32| bits == 0 || is(bits, self.who);
        // The modules of each, which have their turns on his thread, are his own.
        let isHis = |place: usize, bits: u32| {
            is(bits, <UpdateModule as Class>::NUMBER)
                && Idx::<()>::of_bits(self.owner_of(bits)).is_some_and(|his| his.class() == self.who && his.place() == place)
        };
        let updates = &self.updates;
        references.iter().all(|(bits, class)| is(*bits, *class))
            && self.pools.iter().flatten().all(|pool| {
                let isOwn = |place: usize, bits: u32| Idx::<()>::of_bits(bits).is_some_and(|at| at.class() == pool.info.number && at.place() == place);
                // Who has turns is his own, or two of them would be at work on the rows of one.
                let isOfOthers = pool.info.number != self.who;
                pool.owners.iter().enumerate().all(|(place, bits)| *bits == 0 || isOwn(place, *bits) || isOfOthers && isWho(*bits))
            })
            && self.byNumber.runs().into_iter().all(|(bits, _)| isWho(bits))
            && self.gone.iter().all(|bits| isWho(*bits))
            && updates.heap.modules.iter().all(|bits| *bits == 0 || is(*bits, <UpdateModule as Class>::NUMBER))
            && updates.of.iter().all(|of| of.iter().enumerate().all(|(place, all)| all.iter().all(|(bits, _)| isHis(place, *bits))))
    }
    /// Nobody has a turn, no number finds anybody and no reference leads anywhere until another state has come.
    fn empty(&mut self) {
        self.pools.iter_mut().flatten().for_each(|pool| pool.owners.iter_mut().for_each(|owner| *owner = 0));
        *self.table = [Raw::NONE; CLASSES];
        self.updates = Updates::new(self.isExact());
        (self.byNumber, self.gone) = (ByNumber::default(), Vec::new())
    }
    fn take_rows(&mut self, from: &mut &[u8]) -> Result<()> {
        let mut head = (0u32, 0u32);
        head.take(from)?;
        (self.frame, self.seed) = head;
        self.random.take(from)?;
        self.who.take(from)?;
        self.numbers.take(from)?;
        self.byNumber = take_numbers(from)?;
        self.updates.take(from)?;
        self.gone.take(from)?;
        self.counted.take(from)?;
        for pool in self.pools.iter_mut().flatten() {
            (0..pool.owners.len()).for_each(|place| pool.renew(place));
            pool.owners.clear();
            pool.free.clear();
            self.table[pool.info.number as usize] = pool.raw()
        }
        loop {
            let mut class = 0u16;
            class.take(from)?;
            if class == 0 {
                break;
            }
            let Some(pool) = self.pools.get_mut(class as usize).and_then(Option::as_mut) else { return Err(Error("STATE_CLASS")) };
            pool.owners.take(from)?;
            pool.free.take(from)?;
            pool.reserve(pool.owners.len());
            self.table[class as usize] = pool.raw();
            for place in (0..pool.owners.len()).filter(|place| pool.owners[*place] != 0) {
                // SAFETY: a row of the class is there.
                unsafe { (pool.info.take)(pool.at(place), from) }?
            }
        }
        self.touched.all(self.numbers.len(), self.frame);
        self.ones.iter_mut().flatten().try_for_each(|entry| (entry.take)(&mut *entry.one, &mut part(from)?))
    }
    /// Between two frames: from now on the game has so many steps a second, and all that is in it lasts as long as before and is as fast (xfer/src/rate.rs). `rules` are the same ones, read for it.
    pub fn goOnWith(&mut self, steps: u32, rules: Arc<dyn Any + Send + Sync>) {
        assert!(!self.isExact(), "the original's order has the original's 30 steps");
        let to = Retime::new(self.steps, steps, self.frame);
        self.readFor(steps, rules);
        // The numbers of frames that have been come once more, and nobody shall draw the same as then.
        self.seed = mix(self.seed ^ steps);
        self.retime(to)
    }
    /// For a test: the frames go on with a number so much higher, and the game stays the same but for what it draws.
    pub fn goOnLater(&mut self, by: u32) {
        self.retime(Retime::later(by, self.frame))
    }
    fn retime(&mut self, to: Retime) {
        self.frame = to.at(self.frame);
        self.touched.all(self.numbers.len(), self.frame);
        self.updates.retime(Unit::Nothing, to);
        for pool in self.pools.iter_mut().flatten() {
            for place in (0..pool.owners.len()).filter(|place| pool.owners[*place] != 0) {
                // SAFETY: a row of the class is there, and nobody else has a reference to it.
                unsafe { (pool.info.retime)(pool.at(place), to) }
            }
        }
        self.ones.iter_mut().flatten().for_each(|entry| (entry.retime)(&mut *entry.one, to))
    }
    /// A world that is to take a state has to know its classes.
    pub fn knows(&mut self, classes: &[&'static ClassInfo]) {
        for info in classes {
            self.pools[info.number as usize].get_or_insert_with(|| Pool::new(info));
        }
    }

    fn sum_of_numbers(&self) -> u64 {
        let mut bytes = Vec::new();
        (self.frame, self.seed).put(&mut bytes);
        self.random.put(&mut bytes);
        self.gone.put(&mut bytes);
        self.nextObjectID().put(&mut bytes);
        xfer::sum(&bytes)
    }
    /// Each row is summed with the number of its owner, and the sums are added: no order is in it, of rows or of threads.
    fn sum_of_rows(&self, pool: &Pool, places: impl Iterator<Item = usize>, bytes: &mut Vec<u8>) -> u64 {
        places.filter(|place| pool.owners[*place] != 0).fold(0, |sum, place| {
            bytes.clear();
            self.number_at(pool, place).put(bytes);
            // SAFETY: a row of the class is there.
            unsafe { (pool.info.put)(pool.at(place), bytes) };
            sum.wrapping_add(xfer::sum(bytes))
        })
    }
    /// Of the owner of a row. What belongs to nobody says itself which one it is.
    fn number_at(&self, pool: &Pool, place: usize) -> u32 {
        let owner = pool.owners.get(place).copied().and_then(crate::Idx::<()>::of_bits);
        owner.filter(|owner| owner.class() == self.who).map_or(0, |owner| self.number(owner))
    }
    /// A sum for each class and for each thing that is there once, and one for who there is and the random numbers. So the first look says in which part two machines have parted.
    pub fn sums(&self) -> Vec<(&'static str, u64)> {
        self.sumsOf(|_| true)
    }
    /// The same of some parts only, by their names: those of a map are large.
    pub fn sumsOf(&self, isWanted: impl Fn(&str) -> bool) -> Vec<(&'static str, u64)> {
        let mut sums = vec![("World", self.sum_of_numbers())];
        for pool in self.pools.iter().flatten().filter(|pool| isWanted(pool.info.name)) {
            let parts = self.in_pieces(pool.owners.len(), |piece, sum: &mut u64| *sum = self.sum_of_rows(pool, piece, &mut Vec::new()));
            sums.push((pool.info.name, parts.into_iter().fold(0, u64::wrapping_add)))
        }
        for entry in self.ones.iter().flatten().filter(|entry| isWanted(entry.name)) {
            let mut bytes = Vec::new();
            (entry.put)(&*entry.one, &mut bytes);
            sums.push((entry.name, xfer::sum(&bytes)))
        }
        sums
    }
    /// The sum of one share of the state: who asks for one after the other, from 0 to `of`, has asked for all of it. So it costs next to nothing in each frame.
    pub fn sum_of_share(&self, share: usize, of: usize) -> u64 {
        let mut bytes = Vec::new();
        let rows = self
            .pools
            .iter()
            .flatten()
            .map(|pool| self.sum_of_rows(pool, (share..pool.owners.len()).step_by(of), &mut bytes))
            .fold(0, |sum: u64, it| sum.rotate_left(5) ^ it);
        // Of what is there once each begins with another share, since most of them have all that they say in their first.
        let ones = self.ones.iter().enumerate().filter_map(|(at, entry)| Some((at, entry.as_ref()?)));
        ones.fold(rows ^ self.sum_of_numbers(), |sum, (at, entry)| {
            bytes.clear();
            (entry.put_share)(&*entry.one, (share + at) % of, of, &mut bytes);
            sum.rotate_left(5) ^ xfer::sum(&bytes)
        })
    }
    /// For whoever measures: of each part how many rows it has, and how many bytes they are in the state.
    pub fn weigh(&self) -> Vec<(&'static str, usize, usize)> {
        let mut all = Vec::new();
        for pool in self.pools.iter().flatten() {
            let (mut bytes, mut rows) = (Vec::new(), 0);
            for place in (0..pool.owners.len()).filter(|place| pool.owners[*place] != 0) {
                rows += 1;
                // SAFETY: a row of the class is there.
                unsafe { (pool.info.put)(pool.at(place), &mut bytes) }
            }
            all.push((pool.info.name, rows, bytes.len()))
        }
        for entry in self.ones.iter().flatten() {
            let mut bytes = Vec::new();
            (entry.put)(&*entry.one, &mut bytes);
            all.push((entry.name, 1, bytes.len()))
        }
        all
    }

    /// For a test: each field of the state, with the class and the bytes. Not of what is too large to be looked at like that.
    pub fn eachField(&self, mut does: impl FnMut(&str, String, &[u8])) {
        for pool in self.pools.iter().flatten() {
            for place in (0..pool.owners.len()).filter(|place| pool.owners[*place] != 0) {
                let (mut bytes, mut names) = (Vec::new(), Names::default());
                // SAFETY: a row of the class is there.
                unsafe { (pool.info.show)(pool.at(place), &mut bytes, &mut names) };
                names.each(&bytes, |name, bytes| does(pool.info.name, name, bytes))
            }
        }
        for entry in self.ones.iter().flatten() {
            let (mut bytes, mut names) = (Vec::new(), Names::default());
            (entry.put)(&*entry.one, &mut bytes);
            if bytes.len() < 1 << 20 {
                bytes.clear();
                (entry.show)(&*entry.one, &mut bytes, &mut names);
                does(entry.name, String::new(), &bytes);
                names.each(&bytes, |name, bytes| does(entry.name, name, bytes))
            }
        }
    }

    /// For a test: who still points to a row that nobody has any more. Somebody new gets it, and then the reference is one to him. Whose it is, by his number, and the field
    pub fn dangling(&self) -> Vec<(&'static str, u32, String)> {
        let mut all = Vec::new();
        let mut look = |part: &'static str, whose: u32, (bytes, names): (Vec<u8>, Names)| {
            for at in &names.references {
                let bits = u32::from_le_bytes([0, 1, 2, 3].map(|i| bytes[at + i]));
                if self.owner_of(bits) == 0 {
                    all.push((part, whose, names.of(*at).0))
                }
            }
        };
        for pool in self.pools.iter().flatten() {
            for place in (0..pool.owners.len()).filter(|place| pool.owners[*place] != 0) {
                let mut shown = (Vec::new(), Names::default());
                // SAFETY: a row of the class is there.
                unsafe { (pool.info.show)(pool.at(place), &mut shown.0, &mut shown.1) };
                look(pool.info.name, self.number_at(pool, place), shown)
            }
        }
        for entry in self.ones.iter().flatten() {
            let mut shown = (Vec::new(), Names::default());
            (entry.show)(&*entry.one, &mut shown.0, &mut shown.1);
            look(entry.name, 0, shown)
        }
        all
    }

    /// For a test: each row, by its class, whose it is and the how many it is of his: its fields, where a reference is the number of who owns what it points to. So two worlds can be held against each other in which the rows lie otherwise.
    /// What belongs to nobody has for a number what stands first in it, as the number of a team.
    pub fn eachRow(&self, mut does: impl FnMut((&'static str, u32, usize), Vec<(String, Vec<u8>)>)) {
        let who = |bits: u32| {
            let Some(at) = crate::Idx::<()>::of_bits(bits) else { return bits };
            self.pools
                .get(at.class() as usize)
                .and_then(Option::as_ref)
                .map_or(u32::MAX, |pool| (at.class() as u32) << 23 | self.number_at(pool, at.place()) & 0x7f_ffff)
        };
        let fields = |(mut bytes, names): (Vec<u8>, Names)| {
            for at in &names.references {
                let bits = u32::from_le_bytes([0, 1, 2, 3].map(|i| bytes[at + i]));
                bytes[*at..at + 4].copy_from_slice(&who(bits).to_le_bytes())
            }
            let mut all = Vec::new();
            names.each(&bytes, |name, bytes| all.push((name, bytes.to_vec())));
            if all.is_empty() { vec![(String::new(), bytes)] } else { all }
        };
        for pool in self.pools.iter().flatten() {
            let mut counts = std::collections::BTreeMap::new();
            for place in (0..pool.owners.len()).filter(|place| pool.owners[*place] != 0) {
                let mut shown = (Vec::new(), Names::default());
                // SAFETY: a row of the class is there.
                unsafe { (pool.info.show)(pool.at(place), &mut shown.0, &mut shown.1) };
                let owner = self.number_at(pool, place);
                let first = shown.0.first_chunk().map_or(0, |four| u32::from_le_bytes(*four));
                let whose = if owner == 0 { first } else { owner };
                let count = counts.entry(whose).or_insert(0);
                does((pool.info.name, whose, *count), fields(shown));
                *count += 1
            }
        }
        for entry in self.ones.iter().flatten() {
            let mut shown = (Vec::new(), Names::default());
            (entry.show)(&*entry.one, &mut shown.0, &mut shown.1);
            does((entry.name, 0, 0), fields(shown))
        }
    }

    /// For a test: some bit of the state is another from now on, as if the memory of this machine had a fault. Which one follows from the number. What it was, or nothing where it could not be.
    pub fn spoil(&mut self, number: u64) -> Option<String> {
        let mut rest = number;
        let mut chosen = |count: usize| {
            rest = xfer::sum(&rest.to_le_bytes());
            (rest % count.max(1) as u64) as usize
        };
        let (w, all) = (&*self, self.pools.iter().flatten().map(|pool| pool.owners.iter().filter(|owner| **owner != 0).count()).sum());
        let mut left = chosen(all);
        let (class, place) = w.pools.iter().enumerate().find_map(|(class, pool)| {
            let places = pool.as_ref()?.owners.iter().enumerate().filter(|(_, owner)| **owner != 0);
            places.map(|(place, _)| place).nth(left).map(|place| (class, place)).or_else(|| {
                left -= pool.as_ref()?.owners.iter().filter(|owner| **owner != 0).count();
                None
            })
        })?;
        let pool = self.pools[class].as_ref()?;
        let (mut bytes, mut names) = (Vec::new(), Names::default());
        // SAFETY: a row of the class is there.
        unsafe { (pool.info.show)(pool.at(place), &mut bytes, &mut names) };
        let bit = chosen(bytes.len() * 8);
        let was = bytes.clone();
        *bytes.get_mut(bit / 8)? ^= 1 << (bit % 8);
        let mut from = &bytes[..];
        // SAFETY: a row of the class is there, and nobody else has a reference to it.
        if unsafe { (pool.info.take)(pool.at(place), &mut from) }.is_err() || !from.is_empty() {
            // SAFETY: as above.
            unsafe { (pool.info.take)(pool.at(place), &mut &was[..]) }.ok()?;
            return None;
        }
        Some(format!("{} of {}: {}, bit {bit} of {}", pool.info.name, self.number_at(pool, place), names.of(bit / 8).0, bytes.len() * 8))
    }

    /// Against the state of another machine behind the same frame: of each row, and of each thing that is there once, the first field that differs. Of each part at most so many rows.
    pub fn differences(&self, state: &[u8], most: usize) -> Result<Vec<Difference>> {
        self.differencesBut(state, most, &[])
    }
    /// The same, when some fields may be others: those whose names have one of these in them
    pub fn differencesBut(&self, state: &[u8], most: usize, but: &[&str]) -> Result<Vec<Difference>> {
        // What its rows look like needs a row of each class, and nothing else of a world.
        let mut its = World::new(self.order, 0, self.rules.clone(), self.threads.clone());
        its.knows(&self.pools.iter().flatten().map(|pool| pool.info).collect::<Vec<_>>());
        let mut from = state;
        its.take_state(&mut from)?;
        let mut all = Vec::new();
        for (mine, its_) in self.pools.iter().flatten().zip(its.pools.iter().flatten()) {
            let row = |w: &World, pool: &Pool, place: usize| {
                let (mut bytes, mut names) = (Vec::new(), Names::default());
                let isThere = pool.owners.get(place).is_some_and(|owner| *owner != 0);
                names.field("is there", &isThere, &mut bytes);
                names.field("whose it is", &w.number_at(pool, place), &mut bytes);
                if isThere {
                    // SAFETY: a row of the class is there.
                    unsafe { (pool.info.show)(pool.at(place), &mut bytes, &mut names) }
                }
                (bytes, names)
            };
            let rows = (0..mine.owners.len().max(its_.owners.len())).filter_map(|place| {
                let whose = [(self, mine), (&its, its_)].map(|(w, pool)| w.number_at(pool, place)).into_iter().find(|number| *number != 0);
                let whose = whose.map_or(format!("at {place}"), |number| format!("of {number}"));
                difference(mine.info.name, whose, &row(self, mine, place), &row(&its, its_, place).0, but)
            });
            all.extend(rows.take(most))
        }
        for entry in self.ones.iter().flatten() {
            let (mut bytes, mut names) = (Vec::new(), Names::default());
            (entry.show)(&*entry.one, &mut bytes, &mut names);
            all.extend(difference(entry.name, String::new(), &(bytes, names), part(&mut from)?, but))
        }
        Ok(all)
    }
}
/// What comes next with its length before it
fn part<'a>(from: &mut &'a [u8]) -> Result<&'a [u8]> {
    let mut length = 0u32;
    length.take(from)?;
    let (part, rest) = from.split_at_checked(length as usize).ok_or(Error("STATE_ENDS"))?;
    *from = rest;
    Ok(part)
}

/// What differs between two worlds: the class, whose row (by his number, or by its place), the field, and its first bytes here and there.
#[derive(Clone, Debug)]
pub struct Difference {
    pub part: &'static str,
    pub whose: String,
    pub field: String,
    pub mine: String,
    pub its: String,
}
fn difference(part: &'static str, whose: String, (mine, names): &(Vec<u8>, Names), its: &[u8], but: &[&str]) -> Option<Difference> {
    if mine == its {
        return None;
    }
    let mut all = (0..mine.len().min(its.len())).filter(|at| mine[*at] != its[*at]).map(|at| (at, names.of(at)));
    let (at, (field, begins)) = match all.find(|(_, (field, _))| !but.iter().any(|name| field.contains(name))) {
        Some(found) => found,
        None if mine.len() == its.len() => return None,
        None => (mine.len().min(its.len()), names.of(mine.len().min(its.len()))),
    };
    // Of a long field that has no names inside the place at which it differs.
    let from = if at - begins < 16 { begins } else { at };
    let text = |bytes: &[u8]| bytes[from.min(bytes.len())..bytes.len().min(from + 16)].iter().map(|byte| format!("{byte:02x}")).collect();
    Some(Difference { part, whose, field: if from == begins { field } else { format!("{field} + {}", at - begins) }, mine: text(mine), its: text(its) })
}
