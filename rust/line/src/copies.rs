//! The world as it was some seconds ago, for a machine that has gone another way than the others (game.rs). On the largest maps one copy has a hundred megabytes, and memory of WebAssembly never gets smaller again: so there are no more of them than are needed, none has more room than it fills, and
//! the next one goes into the room of the one that nobody needs any longer.

use std::collections::VecDeque;

/// The world behind so many steps, and what has come together for the next word.
struct Copy {
    step: u32,
    state: Vec<u8>,
}

pub struct Copies {
    all: VecDeque<Copy>,
    /// From one to the next, in steps
    every: u32,
    /// So old one has to be that is surely from before a fault
    old: u32,
}

impl Copies {
    pub fn new(every: u32, old: u32) -> Copies {
        Copies { all: VecDeque::new(), every, old }
    }
    /// Behind this step: `write` gives the state if it is time for a copy.
    pub fn keep(&mut self, step: u32, write: impl FnOnce(&mut Vec<u8>)) {
        if self.all.back().is_some_and(|copy| step < copy.step + self.every) {
            return;
        }
        let mut room = Vec::new();
        while self.all.get(1).is_some_and(|next| next.step + self.old <= step) {
            room = self.all.pop_front().map(|copy| copy.state).unwrap_or_default()
        }
        room.clear();
        // A state grows slowly. A vector that grows by itself takes twice as much, and the old and the new one at once.
        if let Some(last) = self.all.back() {
            room.reserve_exact(last.state.len() + last.state.len() / 32)
        }
        write(&mut room);
        if room.capacity() > room.len() + room.len() / 8 {
            room.shrink_to_fit()
        }
        self.all.push_back(Copy { step, state: room })
    }
    /// The newest from a time in which all was well yet, as far as the words behind this step can tell. All others go.
    pub fn take_before(&mut self, step: u32, told: u32) -> Option<Vec<u8>> {
        let at = self.all.iter().rposition(|copy| copy.step == 0 || copy.step + told <= step)?;
        let state = self.all.remove(at).map(|copy| copy.state);
        self.all.clear();
        state
    }
    pub fn clear(&mut self) {
        self.all.clear()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SIZE: usize = 1_000_000;
    fn play(copies: &mut Copies, until: u32) {
        (0..=until).for_each(|step| copies.keep(step, |bytes| (0..SIZE + step as usize).for_each(|_| bytes.push(step as u8))))
    }

    #[test]
    fn copies_take_hardly_more_than_they_hold() {
        let mut copies = Copies::new(300, 440);
        play(&mut copies, 3000);
        assert!(copies.all.len() <= 3, "{} copies", copies.all.len());
        let room: usize = copies.all.iter().map(|copy| copy.state.capacity()).sum();
        assert!(room < 3 * SIZE * 9 / 8, "{room} bytes for {} copies", copies.all.len())
    }
    #[test]
    fn one_from_before_the_fault_is_there_at_any_time() {
        for now in [140, 900, 1199, 1200, 2999] {
            let mut copies = Copies::new(300, 440);
            play(&mut copies, now);
            // The slowest says it 300 steps later.
            let step = now.saturating_sub(300);
            let state = copies.take_before(step, 140).unwrap_or_else(|| panic!("none at step {now}"));
            let from = (state.len() - SIZE) as u32;
            assert!(from == 0 || from + 140 <= step, "{from} for {step}");
            assert!(copies.take_before(step, 140).is_none())
        }
    }
}
