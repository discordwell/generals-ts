//! Who has been touched: of each who has turns the last frame in which he had one, was told something, or a row of his was written. Whoever asks the same of all in every frame asks it again only of these, and what he knows of the others still holds.
//!
//! It says too much rather than too little: a turn that has changed nothing counts too. It is no part of the state. Who remembers what he has found forgets it when his part of the state is taken or its frames are turned over (`State::take`, `retime`).

use crate::world::World;
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};

/// By the place of who has turns
#[derive(Default)]
pub(crate) struct Touched(Vec<AtomicU32>);
impl Touched {
    #[inline(always)]
    pub fn touch(&self, place: usize, now: u32) {
        // A player lies where there may be nobody who has turns.
        if let Some(when) = self.0.get(place) {
            when.store(now, Relaxed)
        }
    }
    pub fn room(&mut self, places: usize, now: u32) {
        if self.0.len() < places {
            self.0.resize_with(places.next_power_of_two(), || AtomicU32::new(now))
        }
    }
    pub fn all(&mut self, places: usize, now: u32) {
        self.0.clear();
        self.room(places, now)
    }
}
impl World {
    /// Whether anything can have changed of the one who lies there, or of his modules, since somebody has looked in frame `since`: during that frame, or later.
    #[inline(always)]
    pub fn touchedSince(&self, place: usize, since: u32) -> bool {
        self.isThorough || self.touched.0.get(place).is_none_or(|when| when.load(Relaxed) >= since)
    }
    /// The places of all who have been touched since then
    pub fn allTouchedSince(&self, since: u32) -> impl Iterator<Item = usize> + '_ {
        (0..self.numbers.len()).filter(move |place| self.touchedSince(*place, since))
    }
}
