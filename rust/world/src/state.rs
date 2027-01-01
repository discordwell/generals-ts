//! The whole state as bytes, for whoever has parted from the others or comes late, and its sums by part.

use crate::class::ClassInfo;
use crate::pools::Pool;
use crate::updates::Updates;
use crate::world::World;
use xfer::{Error, Names, Result, State};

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
        self.wake.take(from)
    }
}

impl World {
    /// Everything that a machine with the same rules needs to go on exactly as this one: who there is and where his rows lie, the order of the heap, sleeping modules, random numbers.
    /// References are numbers, so nothing has to be looked up when it comes in again.
    pub fn put_state(&self, to: &mut Vec<u8>) {
        (self.frame, self.seed).put(to);
        self.random.put(to);
        self.who.put(to);
        self.numbers.put(to);
        self.byNumber.put(to);
        self.updates.put(to);
        for (class, pool) in self.pools.iter().enumerate() {
            let Some(pool) = pool else { continue };
            (class as u16).put(to);
            pool.owners.put(to);
            pool.free.put(to);
            for place in (0..pool.owners.len()).filter(|place| pool.owners[*place] != 0) {
                // SAFETY: a row of the class is there.
                unsafe { (pool.info.put)(pool.at(place), to) }
            }
        }
        0u16.put(to);
        self.ones.iter().flatten().for_each(|entry| (entry.put)(&*entry.one, to))
    }
    /// Into a world that was made by the same rules and has had a row of each class that comes.
    pub fn take_state(&mut self, from: &mut &[u8]) -> Result<()> {
        let mut head = (0u32, 0u32);
        head.take(from)?;
        (self.frame, self.seed) = head;
        self.random.take(from)?;
        self.who.take(from)?;
        self.numbers.take(from)?;
        self.byNumber.take(from)?;
        self.updates.take(from)?;
        self.gone.clear();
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
        self.ones.iter_mut().flatten().try_for_each(|entry| (entry.take)(&mut *entry.one, from))
    }
    /// A world that is to take a state has to know its classes.
    pub fn knows(&mut self, classes: &[&'static ClassInfo]) {
        for info in classes {
            self.pools[info.number as usize].get_or_insert_with(|| Pool::new(info));
        }
    }
    /// A sum for each class and for each thing that is there once, and one for who there is and the random numbers. Each row is summed with the number of its owner, and the sums are added: no order is in it, of rows or of threads.
    /// So the first look says in which part two machines have parted.
    pub fn sums(&self) -> Vec<(&'static str, u64)> {
        let mut bytes = Vec::new();
        (self.frame, self.seed).put(&mut bytes);
        self.random.put(&mut bytes);
        self.byNumber.iter().map(|who| *who != 0).for_each(|there| bytes.push(there as u8));
        let mut sums = vec![("World", xfer::sum(&bytes))];
        for pool in self.pools.iter().flatten() {
            const PIECE: usize = 256;
            let parts: Vec<std::sync::atomic::AtomicU64> = (0..pool.owners.len().div_ceil(PIECE)).map(|_| Default::default()).collect();
            self.threads.run(parts.len(), |part| {
                let (mut bytes, mut sum) = (Vec::new(), 0u64);
                for place in part * PIECE..pool.owners.len().min((part + 1) * PIECE) {
                    if pool.owners[place] != 0 {
                        bytes.clear();
                        // What belongs to nobody says itself which one it is.
                        let owner = crate::Idx::<()>::of_bits(pool.owners[place]).filter(|owner| owner.class() == self.who);
                        owner.map_or(0, |owner| self.number(owner)).put(&mut bytes);
                        // SAFETY: a row of the class is there.
                        unsafe { (pool.info.put)(pool.at(place), &mut bytes) };
                        sum = sum.wrapping_add(xfer::sum(&bytes))
                    }
                }
                parts[part].store(sum, std::sync::atomic::Ordering::Relaxed)
            });
            sums.push((pool.info.name, parts.into_iter().fold(0, |sum, part| sum.wrapping_add(part.into_inner()))))
        }
        for entry in self.ones.iter().flatten() {
            bytes.clear();
            (entry.put)(&*entry.one, &mut bytes);
            sums.push((entry.name, xfer::sum(&bytes)))
        }
        sums
    }
    /// Of each row that is another in the other world, and of each thing that is there once, the first field that differs. Of each part at most so many rows.
    pub fn differences(&self, other: &World, most: usize) -> Vec<Difference> {
        let mut all = Vec::new();
        let mut look = |part: &str, whose: String, [mine, its]: [(Vec<u8>, Names); 2]| {
            if mine.0 == its.0 {
                return false;
            }
            let at = mine.0.iter().zip(&its.0).position(|(a, b)| a != b).unwrap_or(mine.0.len().min(its.0.len()));
            let (field, begins) = mine.1.of(at);
            let text = |bytes: &[u8]| bytes[begins.min(bytes.len())..bytes.len().min(begins + 16)].iter().map(|byte| format!("{byte:02x}")).collect();
            all.push(Difference { part: part.into(), whose, field, mine: text(&mine.0), its: text(&its.0) });
            true
        };
        for (mine, its) in self.pools.iter().zip(&other.pools) {
            let (Some(mine), Some(its)) = (mine, its) else { continue };
            let (name, mut count) = (mine.info.name, 0);
            for place in 0..mine.owners.len().max(its.owners.len()) {
                let row = |w: &World, pool: &Pool| {
                    let owner = pool.owners.get(place).copied().unwrap_or(0);
                    let (mut bytes, mut names) = (Vec::new(), Names::default());
                    let whose = crate::Idx::<()>::of_bits(owner).filter(|owner| owner.class() == w.who).map_or(0, |owner| w.number(owner));
                    names.field("whose it is", &whose, &mut bytes);
                    if owner != 0 {
                        // SAFETY: a row of the class is there.
                        unsafe { (pool.info.show)(pool.at(place), &mut bytes, &mut names) }
                    }
                    (whose, (bytes, names))
                };
                let (mine, its) = (row(self, mine), row(other, its));
                let whose = if mine.0 != 0 { format!("of {}", mine.0) } else { format!("at {place}") };
                count += look(name, whose, [mine.1, its.1]) as usize;
                if count >= most {
                    break;
                }
            }
        }
        for (mine, its) in self.ones.iter().flatten().zip(other.ones.iter().flatten()) {
            let show = |entry: &crate::world::Entry| {
                let (mut bytes, mut names) = (Vec::new(), Names::default());
                (entry.show)(&*entry.one, &mut bytes, &mut names);
                (bytes, names)
            };
            look(mine.name, String::new(), [show(mine), show(its)]);
        }
        all
    }
}

/// What differs between two worlds: the class, whose row (by his number, or by its place), the field, and its first bytes here and there.
pub struct Difference {
    pub part: String,
    pub whose: String,
    pub field: String,
    pub mine: String,
    pub its: String,
}
