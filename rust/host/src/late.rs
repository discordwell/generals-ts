//! Those who watch later than the match: nobody who watches can tell a player anything of use. What they see is a match of its own, which runs beside the other one out of the same orders, so many seconds behind, on threads of its own. So each of them
//! looks where he likes and has letters for his own line, and the match that is played never waits for theirs.

use crate::form::View;
use crate::log::{Entry, Log};
use crate::play::viewOf;
use crate::replay::Follower;
use crate::setup::Setup;
use door::{Door, Limit, Viewer, Who};
use files::FileSystem;
use std::collections::{BTreeMap, VecDeque};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::PathBuf;
use std::sync::Arc;
use std::sync::mpsc::{Receiver, Sender, channel};
use std::time::{Duration, Instant};
use threads::Threads;

/// So long the late match goes on at most before its next letters. Where it cannot go as fast as the one that is played they come all the same, and it comes later; and it makes up for that as fast as it can.
const AT_ONCE: Duration = Duration::from_millis(60);
/// Beats after which nothing is kept any more for somebody who gets no letters
const FORGOTTEN: u32 = 150;

/// What somebody who watches gets this time
pub struct Turn {
    pub who: usize,
    /// His letters begin anew with another one.
    pub series: u32,
    pub confirmed: Vec<(u32, u64)>,
    pub view: View,
    pub room: usize,
}
pub struct Made {
    pub who: usize,
    pub series: u32,
    pub room: usize,
    pub letter: Vec<u8>,
}
enum Job {
    /// The match has come so far, or this has happened in it.
    Entry(Entry),
    /// The late match shall come as far as this step, and then these get letters.
    Beat(u32, Vec<Turn>),
}
/// What comes back of a beat
pub struct Done {
    /// So far the late match has come.
    pub step: u32,
    pub made: Vec<Made>,
}
pub struct Late {
    jobs: Sender<Job>,
    done: Receiver<Done>,
    /// It is at work, and gets the next beat when that is done.
    isBusy: bool,
}
impl Late {
    /// `before`: where the match lies on the disk when it has begun already, and the step where the late one should be. All of that takes some seconds, and nobody waits for it.
    pub fn begin(files: Arc<FileSystem>, setup: Setup, threads: usize, before: Option<(PathBuf, u32)>) -> Late {
        let (jobs, work) = channel();
        let (sender, done) = channel();
        let begin = move || -> Result<(), String> {
            threads::stand_behind();
            let mut follower = Follower::begin(&files, setup, Arc::new(Threads::named("late", threads)))?;
            let mut entries = VecDeque::new();
            if let Some((folder, step)) = before {
                // What comes to this match from now on comes here too. Twice is no matter: a step that has run counts no more.
                let (all, state) = Log::read(&folder, step).map_err(|error| error.to_string())?;
                state.into_iter().try_for_each(|state| follower.take(state))?;
                entries.extend(all)
            }
            follower.keepsShown = true;
            let door = Door::new(&mut follower.game.world);
            Match { follower, entries, door, viewers: BTreeMap::new(), secret: u32::from_le_bytes(crate::chance()) }.run(&work, &sender);
            Ok(())
        };
        let thread = std::thread::Builder::new().name("who watches later".into());
        // A fault of their match itself ends the program, which begins again with both.
        let run = move || catch_unwind(AssertUnwindSafe(begin)).unwrap_or_else(|_| std::process::abort());
        let begun = thread.spawn(move || run().unwrap_or_else(|error| println!("nobody can watch later: {error}")));
        Late { jobs, done, isBusy: begun.is_err() }
    }
    pub fn tell(&self, entry: Entry) {
        let _ = self.jobs.send(Job::Entry(entry));
    }
    /// Whether it takes a beat now
    pub fn isFree(&self) -> bool {
        !self.isBusy
    }
    pub fn beat(&mut self, step: u32, turns: Vec<Turn>) {
        self.isBusy = self.jobs.send(Job::Beat(step, turns)).is_ok()
    }
    /// What has been done since the last time
    pub fn take(&mut self) -> Option<Done> {
        let done = self.done.try_recv().ok()?;
        self.isBusy = false;
        Some(done)
    }
}

struct Match {
    follower: Follower,
    /// What has happened in the match and has still to happen here
    entries: VecDeque<Entry>,
    door: Door,
    /// Of each with the series of his letters and the beats since he got one. Whoever has had none for long begins anew when he is here again: he sees all that there is.
    viewers: BTreeMap<usize, (u32, u32, Viewer)>,
    secret: u32,
}
impl Match {
    fn run(&mut self, jobs: &Receiver<Job>, done: &Sender<Done>) {
        while let Ok(job) = jobs.recv() {
            match job {
                Job::Entry(entry) => self.entries.push_back(entry),
                Job::Beat(to, turns) => {
                    self.advance(to);
                    // The match has gone over to this machine in its middle, or goes on from another day, and the first state that there is of it lies behind this step. Whoever watches sees it when it is time for that.
                    let isEarly = self.follower.step > to;
                    if isEarly || self.viewers.is_empty() && turns.is_empty() {
                        self.follower.game.forgetShown()
                    } else {
                        self.door.stands = self.follower.game.stands();
                        self.door.look(&mut self.follower.game.world)
                    }
                    let made = if isEarly { Vec::new() } else { self.letters(turns) };
                    if done.send(Done { step: self.follower.step.min(to), made }).is_err() {
                        return;
                    }
                }
            }
        }
    }
    /// What is to be seen gathers in the world until the door looks.
    fn advance(&mut self, to: u32) {
        let isThere = goesOn(AT_ONCE, || {
            let Some(entry) = self.entries.pop_front_if(|entry| entry.step().unwrap_or(0) < to) else { return false };
            // It has the same rules and the same orders as the match itself, and nobody can do anything about it here.
            if let Err(error) = self.follower.take(entry) {
                eprintln!("who watches later sees another match: {error}")
            }
            true
        });
        // Nothing has happened in the steps that are left, if the match has come as far.
        if isThere {
            self.follower.runTo(to)
        }
    }
    fn letters(&mut self, turns: Vec<Turn>) -> Vec<Made> {
        let (door, secret) = (&self.door, self.secret);
        for turn in &turns {
            let new = || (turn.series, 0, Viewer::new(Who::Watcher, secret, Limit::default()));
            let (series, beats, viewer) = self.viewers.entry(turn.who).or_insert_with(new);
            *beats = 0;
            if *series != turn.series {
                *series = turn.series;
                viewer.again()
            }
        }
        self.viewers.retain(|_, (_, beats, _)| {
            *beats += 1;
            *beats < FORGOTTEN
        });
        let mut turns: BTreeMap<usize, Turn> = turns.into_iter().map(|turn| (turn.who, turn)).collect();
        // As in play.rs: a fault in the letters of one is his alone. His page confirms none of those that come then, and so they begin anew (`Person::listens`).
        type One<'a> = (usize, &'a mut Viewer, Option<Turn>, Option<Made>, bool);
        let mut all: Vec<One> = self.viewers.iter_mut().map(|(who, (.., viewer))| (*who, viewer, turns.remove(who), None, false)).collect();
        self.follower.game.world.threads.each(&mut all[..], 1, |_, some| {
            for (who, viewer, turn, made, isBroken) in some {
                let write = || {
                    viewer.look(door);
                    let Turn { series, confirmed, view, room, .. } = turn.take()?;
                    confirmed.into_iter().for_each(|(newest, before)| viewer.confirm(newest as i32, before));
                    Some(Made { who: *who, series, room, letter: viewer.letter(door, &viewOf(view), room) })
                };
                match catch_unwind(AssertUnwindSafe(write)) {
                    Ok(letter) => *made = letter,
                    Err(_) => *isBroken = true,
                }
            }
        });
        let broken: Vec<usize> = all.iter().filter(|it| it.4).map(|it| it.0).collect();
        let made = all.into_iter().filter_map(|(.., made, _)| made).collect();
        broken.iter().for_each(|who| drop(self.viewers.remove(who)));
        made
    }
}
/// One after the other until there is none (`next` says so), but not for much longer than this. Whether all are done
fn goesOn(longest: Duration, mut next: impl FnMut() -> bool) -> bool {
    let began = Instant::now();
    while next() {
        if began.elapsed() > longest {
            return false;
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_match_that_cannot_keep_up_is_shown_all_the_same_and_later() {
        let (mut left, mut beats) = (30, 0);
        let mut step = || {
            std::thread::sleep(Duration::from_millis(10));
            left -= 1;
            left > 0
        };
        while !goesOn(Duration::from_millis(40), &mut step) {
            beats += 1
        }
        // All at once they would be one beat, and the next one would be longer still.
        assert!((3..=7).contains(&beats), "{beats}")
    }
}
