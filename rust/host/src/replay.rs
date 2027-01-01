//! A match is played again from what was written down, as fast as it goes.

use crate::game::Game;
use crate::log::{Entry, Stand};
use crate::play::Before;
use crate::setup::Setup;
use files::FileSystem;
use orders::Message;
use std::collections::BTreeMap;
use std::sync::Arc;
use threads::Threads;

/// A game that follows the entries of a log
pub struct Follower {
    pub setup: Setup,
    pub game: Game,
    /// So many steps have run.
    pub step: u32,
    stands: BTreeMap<u16, Stand>,
    /// A sum was another one.
    pub hasParted: bool,
    /// What is to be seen and heard stays in the world for a door.
    pub keepsShown: bool,
}
impl Follower {
    pub fn begin(files: &Arc<FileSystem>, setup: Setup, threads: Arc<Threads>) -> Result<Follower, String> {
        let mut game = Game::begin(files, &setup, threads)?;
        // As in Play::new
        game.step(&[]);
        Ok(Follower { setup, game, step: 0, stands: BTreeMap::new(), hasParted: false, keepsShown: false })
    }
    fn advance(&mut self, orders: &[Message]) {
        self.game.step(orders);
        if !self.keepsShown {
            self.game.forgetShown()
        }
        self.step += 1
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
            Entry::Begin(_) | Entry::End | Entry::Back(_) | Entry::Kept(_) | Entry::Wants(_) => {}
            Entry::Seat(seat) => {
                if let Some(who) = self.setup.sit(seat) {
                    self.stands.remove(&(who as u16));
                }
            }
            Entry::Unseat(ticket) => {
                self.setup.unseat(&ticket);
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
            Entry::Sum { step, sum } => {
                if step < self.step {
                    return Ok(());
                }
                self.runTo(step);
                self.hasParted |= self.game.sum() != sum
            }
            Entry::State { step, stands, bytes } => {
                self.game.take(&bytes)?;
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
    pub fn stands(&self) -> Vec<Stand> {
        self.stands.values().copied().collect()
    }
    pub fn before(&self) -> Before {
        Before { step: self.step, stands: self.stands() }
    }
}
