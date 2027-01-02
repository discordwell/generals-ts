//! A match is played again from what was written down, as fast as it goes.

use crate::faults;
use crate::game::Game;
use crate::log::{Entry, Stand};
use crate::play::{Before, SUMS};
use crate::setup::Setup;
use files::FileSystem;
use orders::Message;
use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::Arc;
use threads::Threads;

/// A game that follows the entries of a log
pub struct Follower {
    pub setup: Setup,
    pub game: Game,
    /// So many steps have run.
    pub step: u32,
    stands: BTreeMap<u16, Stand>,
    /// Who is out, by his slot, and since which step
    pub fell: BTreeMap<u8, u32>,
    /// A sum was another one.
    pub hasParted: bool,
    /// Where it lies on the disk, if it is this machine's own
    pub folder: Option<PathBuf>,
}
impl Follower {
    pub fn begin(files: &Arc<FileSystem>, setup: Setup, threads: Arc<Threads>) -> Result<Follower, String> {
        let mut game = Game::begin(files, &setup, threads)?;
        // As in Play::new
        game.step(&[]);
        Ok(Follower { setup, game, step: 0, stands: BTreeMap::new(), fell: BTreeMap::new(), hasParted: false, folder: None })
    }
    fn advance(&mut self, orders: &[Message]) {
        faults::step(&mut self.game, self.folder.as_deref(), self.step, orders);
        self.game.forgetShown();
        self.step += self.setup.steps / self.game.rate()
    }
    pub fn runTo(&mut self, step: u32) {
        while self.step < step {
            self.advance(&[])
        }
    }
    /// Those of steps that have run already count no more.
    pub fn take(&mut self, entry: Entry) -> Result<(), String> {
        match entry {
            // Whoever follows gets the whole match anew when it goes back.
            Entry::Begin(_) | Entry::End | Entry::Back(_) | Entry::Reading(_) | Entry::Kept(_) | Entry::Wants(_) => {}
            Entry::Seat(seat) => {
                if let Some(who) = self.setup.sit(seat) {
                    self.stands.remove(&(who as u16));
                }
            }
            Entry::Unseat(ticket) => {
                self.setup.unseat(&ticket);
            }
            Entry::Again { was, ticket } => {
                self.setup.again(&was, ticket);
            }
            Entry::Name(seat) => {
                self.setup.rename(&seat.ticket, &seat.name);
            }
            Entry::Step { step, stands, orders } => {
                if step < self.step {
                    return Ok(());
                }
                self.runTo(step);
                self.stand(stands);
                self.advance(&orders)
            }
            Entry::Ran(step) => self.runTo(step),
            Entry::Stands { step, stands } => {
                if step >= self.step {
                    self.runTo(step);
                    self.stand(stands)
                }
            }
            Entry::Fell { step, slot } => {
                self.fell.entry(slot).or_insert(step);
            }
            Entry::Sum { step, sum } => {
                if step < self.step {
                    return Ok(());
                }
                self.runTo(step);
                self.hasParted |= self.game.shareOf(step / SUMS) != sum
            }
            Entry::Rate { step, rate } => {
                if step < self.step {
                    return Ok(());
                }
                self.runTo(step);
                self.game.goOnWith(rate)
            }
            Entry::State { step, rate, stands, bytes } => {
                self.game.take(&bytes, rate)?;
                self.step = step;
                self.stands.clear();
                self.stand(stands);
                self.hasParted = false
            }
        }
        Ok(())
    }
    fn stand(&mut self, stands: Vec<Stand>) {
        self.stands.extend(stands.into_iter().map(|it| (it.who, it)))
    }
    /// Of a step that is not played again: how many of their blocks had come counts all the same, or their pages would wait for an answer to those for ever.
    pub fn standLater(&mut self, stands: Vec<Stand>) {
        for it in stands {
            let was = self.stands.entry(it.who).or_insert(it);
            (was.life, was.heard) = (it.life, it.heard)
        }
    }
    pub fn stands(&self) -> Vec<Stand> {
        self.stands.values().copied().collect()
    }
    pub fn before(&self) -> Before {
        Before { step: self.step, stands: self.stands(), fell: self.fell.clone(), ..Default::default() }
    }
}
