//! A table by the numbers of things. A number is given once and never again, so in a battle of hours there are millions of them, and all but some thousand mean nobody any more. A plain list would grow for as long as the battle lasts, by some megabytes an hour in each place that has one. This one has room
//! for who is there: numbers that lie side by side share a block, and a block of which nobody is left is given to others.

/// So many numbers share a block.
const BLOCK: usize = 64;

/// Of each number something that is not 0, or 0: nobody
#[derive(Clone)]
pub struct ByNumber {
    length: u32,
    /// Of each row of numbers its block. 0 is the one in which there is nobody.
    places: Vec<u32>,
    blocks: Vec<[u32; BLOCK]>,
    /// Of each block how many are in it
    counts: Vec<u32>,
    free: Vec<u32>,
}
impl Default for ByNumber {
    fn default() -> ByNumber {
        ByNumber { length: 0, places: Vec::new(), blocks: vec![[0; BLOCK]], counts: vec![0], free: Vec::new() }
    }
}
impl ByNumber {
    #[inline(always)]
    pub fn get(&self, number: u32) -> u32 {
        let place = self.places.get(number as usize / BLOCK).map_or(0, |it| *it as usize);
        self.blocks[place][number as usize % BLOCK]
    }
    /// One more than the highest number that it has been told of
    pub fn len(&self) -> u32 {
        self.length
    }
    pub fn is_empty(&self) -> bool {
        self.length == 0
    }
    /// Numbers up to here have been given.
    pub fn grow(&mut self, length: u32) {
        self.length = self.length.max(length)
    }
    pub fn clear(&mut self) {
        *self = ByNumber::default()
    }
    pub fn set(&mut self, number: u32, value: u32) {
        self.grow(number + 1);
        let (row, at) = (number as usize / BLOCK, number as usize % BLOCK);
        let place = self.places.get(row).copied().unwrap_or(0);
        if place == 0 {
            if value != 0 {
                let place = self.free.pop().unwrap_or(self.blocks.len() as u32);
                if place as usize == self.blocks.len() {
                    self.blocks.push([0; BLOCK]);
                    self.counts.push(0)
                }
                self.places.resize(self.places.len().max(row + 1), 0);
                self.places[row] = place;
                self.blocks[place as usize][at] = value;
                self.counts[place as usize] = 1
            }
            return;
        }
        let old = std::mem::replace(&mut self.blocks[place as usize][at], value);
        let count = &mut self.counts[place as usize];
        *count = *count + u32::from(value != 0) - u32::from(old != 0);
        if *count == 0 {
            self.places[row] = 0;
            self.free.push(place)
        }
    }
    /// Neighbours with the same value count as one: each value with how many have it, one after the other.
    pub fn runs(&self) -> Vec<(u32, u32)> {
        let mut all: Vec<(u32, u32)> = Vec::new();
        let mut more = |value: u32, count: u32| match all.last_mut() {
            Some(last) if last.0 == value => last.1 += count,
            _ if count > 0 => all.push((value, count)),
            _ => {}
        };
        for row in 0..(self.length as usize).div_ceil(BLOCK) {
            let count = BLOCK.min(self.length as usize - row * BLOCK);
            match self.places.get(row) {
                Some(place) if *place != 0 => self.blocks[*place as usize][..count].iter().for_each(|value| more(*value, 1)),
                _ => more(0, count as u32),
            }
        }
        all
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn chance(number: &mut u32) -> u32 {
        *number = number.wrapping_mul(1664525).wrapping_add(1013904223);
        *number >> 8
    }
    fn runsOf(all: &[u32]) -> Vec<(u32, u32)> {
        all.chunk_by(|a, b| a == b).map(|run| (run[0], run.len() as u32)).collect()
    }

    #[test]
    fn it_says_the_same_as_a_plain_list() {
        let (mut plain, mut table, mut number) = (vec![0u32], ByNumber::default(), 5);
        table.grow(1);
        for i in 0..40_000 {
            let value = 1 + chance(&mut number) % 1000;
            plain.push(value);
            table.set(plain.len() as u32 - 1, value);
            // Most live for a short time, and some go on.
            for _ in 0..chance(&mut number) % 3 {
                let old = plain.len().saturating_sub(1 + chance(&mut number) as usize % 3000);
                plain[old] = 0;
                table.set(old as u32, 0)
            }
            if i % 10_000 == 0 {
                plain.resize(plain.len() + 777, 0);
                table.grow(plain.len() as u32)
            }
        }
        assert_eq!(table.len() as usize, plain.len());
        assert!((0..plain.len() as u32 + 100).all(|at| table.get(at) == plain.get(at as usize).copied().unwrap_or(0)));
        assert_eq!(table.runs(), runsOf(&plain));
        table.clear();
        assert!(table.is_empty() && table.get(3) == 0 && table.runs().is_empty())
    }
    /// Ten million have been, which is a battle of sixty-four for five hours, and a thousand are there.
    #[test]
    fn whoever_is_gone_takes_no_room() {
        let mut table = ByNumber::default();
        for number in 0..10_000_000 {
            table.set(number, 7);
            if number >= 1000 {
                table.set(number - 1000, 0)
            }
        }
        assert!(table.blocks.len() < 30 && table.places.len() * 4 < 1_000_000, "{} blocks and {} rows", table.blocks.len(), table.places.len());
        assert_eq!(table.runs(), [(0, 9_999_000), (7, 1000)])
    }
}
