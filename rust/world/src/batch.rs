//! A frame in both orders.

use crate::class::Class;
use crate::handles::Idx;
use crate::turn::{Mode, W};
use crate::updates::{self, PHASES, Turn, UpdateModule};
use crate::world::World;

/// How many have their turn in one piece of a batch. It decides nothing but the speed.
const PIECE: usize = 64;

/// The number of the batch for what is done while none runs. Batches of the game are 0 to 6.
pub(crate) const BETWEEN: u32 = 7;

/// What those who have a turn in a batch may look at.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Sees {
    /// Everybody, as he was before the batch.
    All,
    /// Only what is their own, and what is there for all. It is written in place, and a test build stops at a look at somebody else.
    Themselves,
}

impl World {
    /// The turns of all update modules that are due in this frame. `turn` is what GameLogic::update does around `UpdateModule::update`; `sees` says for each phase what its modules look at.
    ///
    /// In the exact order one after the other, as the heap has them. In the fast one the four phases of the original are batches 0 to 3, and `between` is called when each of them has been settled.
    pub fn update_modules(&mut self, turn: Turn, sees: [Sees; PHASES], mut between: impl FnMut(&mut World, u8)) {
        if self.isExact() {
            return updates::in_order(self, turn);
        }
        let mut due = Vec::new();
        for phase in 0..PHASES as u8 {
            due.clear();
            let now = self.frame;
            self.updates.begun[phase as usize] = true;
            due.extend(self.updates.wake[phase as usize].iter().enumerate().filter(|(_, wake)| **wake <= now).map(|(place, _)| place as u32));
            let class = self.who;
            self.batch(phase as u32, due.len(), sees[phase as usize], |w, i| {
                w.begin_turn((class as u32) << 23 | due[i]);
                updates::in_batch(w, phase, turn)
            });
            between(self, phase)
        }
    }

    /// `count` turns side by side, and then what they have left for others. `turn` begins with [`W::begin`].
    pub fn batch(&mut self, batch: u32, count: usize, sees: Sees, turn: impl Fn(&mut W, usize) + Sync) {
        self.batch_of(PIECE, batch, count, sees, turn)
    }
    /// The same for turns that take so long that each of them is worth a thread: a search for a way.
    pub fn batch_of_long(&mut self, batch: u32, count: usize, sees: Sees, turn: impl Fn(&mut W, usize) + Sync) {
        self.batch_of(1, batch, count, sees, turn)
    }
    fn batch_of(&mut self, piece: usize, batch: u32, count: usize, sees: Sees, turn: impl Fn(&mut W, usize) + Sync) {
        assert!(!self.isExact() && batch <= BETWEEN);
        self.pieces(count, piece, if sees == Sees::All { Mode::Copies } else { Mode::InPlace }, turn);
        self.mark(crate::watch::TURNS[batch as usize]);
        self.settle(batch);
        self.mark(crate::watch::DEEDS[batch as usize])
    }
    /// A new frame begins.
    pub fn next_frame(&mut self) {
        self.frame += 1;
        self.updates.begun = Default::default();
        self.outside = 0
    }
    /// Those of this class who have gone in this frame, each once, in the order in which it happened. Their rows are still there.
    pub fn take_gone<T: Class>(&mut self) -> Vec<Idx<T>> {
        let gone = std::mem::take(&mut self.gone).into_iter().filter_map(Idx::<T>::of_bits);
        let (gone, others): (Vec<_>, Vec<_>) = gone.partition(|it| it.class() == T::NUMBER);
        self.gone = others.into_iter().map(Idx::bits).collect();
        gone
    }
    /// None of these modules has a turn any more; those that never had one do not matter.
    pub fn leaveModules<T>(&mut self, who: Idx<T>, modules: &[Idx<crate::BehaviorModule>]) {
        let modules: Vec<_> = modules.iter().filter_map(|module| self.down(*module)).collect();
        updates::leave(self, who, modules.into_iter())
    }
    /// None of these modules has a turn any more.
    pub fn leave<T>(&mut self, who: Idx<T>, modules: impl Iterator<Item = Idx<UpdateModule>>) {
        updates::leave(self, who, modules)
    }
}

impl W<'_> {
    /// In a batch: whose turn it is now, and what for: the occasion of his random numbers, 1 to 511.
    #[inline(always)]
    pub fn begin<T>(&mut self, who: Idx<T>, occasion: u16) {
        debug_assert!(occasion > 0 && occasion < 512);
        self.begin_turn(who.bits());
        self.begin_random(occasion)
    }
}
