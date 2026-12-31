//! What parts of the work have found, in the order of the rows.

use crate::Threads;
use std::ops::Range;

/// Keeps its memory from one time to the next.
pub struct Gathered<T> {
    parts: Vec<Vec<T>>,
    used: usize,
}

impl<T> Default for Gathered<T> {
    fn default() -> Self {
        Gathered { parts: Vec::new(), used: 0 }
    }
}

impl<T> Gathered<T> {
    pub fn iter(&self) -> impl Iterator<Item = &T> {
        self.parts[..self.used].iter().flatten()
    }

    pub fn len(&self) -> usize {
        self.parts[..self.used].iter().map(Vec::len).sum()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }
}

impl Threads {
    /// Forgets what is in `found`, cuts the numbers below `rows` into ranges of `size`, and calls `work` with each and a list of its own for what it finds.
    pub fn gather<T: Send>(&self, found: &mut Gathered<T>, rows: usize, size: usize, work: impl Fn(Range<usize>, &mut Vec<T>) + Sync) {
        found.used = rows.div_ceil(size);
        if found.parts.len() < found.used {
            found.parts.resize_with(found.used, Vec::new);
        }
        self.each(&mut found.parts[..found.used], 1, |part, list| {
            list[0].clear();
            work(part * size..rows.min((part + 1) * size), &mut list[0]);
        });
    }
}
