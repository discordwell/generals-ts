//! One who sits behind the door: a player, or somebody who watches.

use crate::capture::{Door, WATCHER};
use crate::orders::{Desk, Limit, Refused};
use object::Rules;
use orders::Message;
use seen::{Glance, Settings, View};

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Who {
    /// His number in the game's list of players
    Player(u8),
    /// He is on every side.
    Watcher,
}

/// It has everything that it needs of its own: many of them look and write at the same time, each on a thread.
#[derive(Clone)]
pub struct Viewer {
    pub who: Who,
    seen: seen::Viewer,
    desk: Desk,
}

impl Viewer {
    /// `secret`: a number of the host's that nobody hears of (`seen::Settings`).
    pub fn new(who: Who, secret: u32, limit: Limit) -> Viewer {
        let player = match who {
            Who::Player(player) => player,
            Who::Watcher => WATCHER,
        };
        Viewer { who, seen: seen::Viewer::new(player, Settings::new(secret)), desk: Desk::new(limit, 0) }
    }

    /// He begins in the middle of a game: `Door::memories`, before his first look.
    pub fn remember(&mut self, past: &seen::World) {
        self.seen.remember(past)
    }
    /// Behind each `Door::look`, also when he gets no letter for it: what turns and what is heard is told once.
    pub fn look(&mut self, door: &Door) {
        self.seen.look(&door.world)
    }
    /// His next letter, of about so many bytes at most. What does not fit comes with the next ones, what he looks at first.
    pub fn letter(&mut self, door: &Door, view: &View, most: usize) -> Vec<u8> {
        self.seen.settings.most = most;
        self.seen.letter(&door.world, view)
    }
    /// In the place of letters, for a program in this process: what he knows as plain arrays (`seen::Glance`). Always the same ones for the same viewer
    pub fn glance(&mut self, door: &Door, to: &mut Glance) {
        self.seen.glance(&door.world, to)
    }
    /// `seen::Viewer::counts`
    pub fn counts(&self) -> [(&'static str, usize); 11] {
        self.seen.counts()
    }
    pub fn sureOf(&self) -> std::collections::BTreeMap<u8, usize> {
        self.seen.sureOf()
    }
    /// What his machine says it has: `Guest::confirmation`
    pub fn confirm(&mut self, newest: i32, before: u64) {
        self.seen.confirm(newest, before)
    }
    /// He comes back, or has lost the thread: he is told everything anew.
    pub fn again(&mut self) {
        self.seen.again()
    }

    /// Nothing has come back from him for long: `seen::Viewer::sleep`. Until `again` nobody asks for a letter.
    pub fn sleep(&mut self) {
        self.seen.sleep()
    }
    pub fn isAsleep(&self) -> bool {
        self.seen.isAsleep()
    }

    /// An order of his has come, in the bytes of a room, with 1 + his name for a thing and 0 for nobody. `letter` is the newest that he had: a name that has gone to somebody else since means nobody.
    pub fn order(&mut self, door: &Door, rules: &Rules, letter: i32, bytes: &[u8]) {
        let Who::Player(player) = self.who else { return };
        let thing = |name: i32| u16::try_from(name - 1).ok().and_then(|name| self.seen.meant(name, letter)).map_or(0, |id| id as i32);
        let message = orders::fromNames(rules, player, bytes, thing);
        self.desk.take(door.now, message)
    }
    /// Which thing he means by this name, when that letter is the newest that he has
    pub fn meant(&self, name: u16, letter: i32) -> Option<u32> {
        self.seen.meant(name, letter)
    }
    /// Those of his orders that count in the next step
    pub fn due(&mut self, door: &Door) -> Vec<Message> {
        self.desk.due(door.now)
    }
    pub fn refused(&self) -> Refused {
        self.desk.refused
    }
}
