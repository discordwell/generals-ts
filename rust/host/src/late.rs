//! Those who watch later than the match: nobody who watches can tell a player anything of use. They see what the door has read of the match, kept for so long (tape.rs). Who watches sees everything, so the same readings serve all of them, and nothing of the match is worked out a second time. Each of them looks
//! where he likes and has letters for his own line, on threads of their own, and the match that is played never waits for theirs.

use crate::form::View;
use crate::play::viewOf;
use crate::tape::Player;
use door::{Viewer, Who};
use std::collections::{BTreeMap, VecDeque};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::Arc;
use std::sync::mpsc::{Receiver, Sender, channel};
use std::time::{Duration, Instant};
use threads::Threads;

/// So long readings are taken up at most before the next letters go out. Where that is not enough for all that are due the letters go all the same, and the rest comes with the next ones.
const AT_ONCE: Duration = Duration::from_millis(60);
/// When more than so many wait, two seconds of them, those before the last whole one are left out.
const MANY: usize = 30;
/// Beats after which nothing is kept any more for somebody who gets no letters
const FORGOTTEN: u32 = 150;

/// What the door has read before this step, as `Tape` has written it
#[derive(Clone, Debug, PartialEq)]
pub struct Reading {
    pub step: u32,
    /// With everything: whoever reads can begin with it.
    pub isWhole: bool,
    pub bytes: Arc<[u8]>,
}
/// Those of the last while, the oldest first, which is a whole one
#[derive(Default)]
pub struct Readings {
    all: VecDeque<Reading>,
    /// So many of them have been given to who reads.
    given: usize,
    /// What was before this step may be seen: it is long enough ago, or it is how a match begins.
    open: u32,
}
impl Readings {
    /// Of a match that begins: how it looks in its first second nobody has to wait for.
    pub fn begin(steps: u32) -> Readings {
        Readings { open: steps, ..Default::default() }
    }
    /// The newest one, or on the second machine one of before it had come to the match: those are given to it afterwards.
    pub fn push(&mut self, reading: Reading) {
        let i = self.all.partition_point(|it| it.step <= reading.step);
        if reading.isWhole || i > 0 {
            self.all.insert(i, reading)
        }
    }
    pub fn all(&self) -> VecDeque<Reading> {
        self.all.clone()
    }
    /// Those up to this step that have not been given yet. The first one comes as soon as it may be seen, so that there is something before the match is so far.
    fn due(&mut self, step: u32) -> Vec<Reading> {
        let (mut due, open) = (Vec::new(), self.open);
        while let Some(it) = self.all.get(self.given).filter(|it| it.step <= step || self.given == 0 && it.step <= open) {
            due.push(it.clone());
            self.given += 1
        }
        self.forget(step);
        due
    }
    /// Whoever begins to read at this step or later begins with the last whole one before it. What is older goes.
    pub fn forget(&mut self, step: u32) {
        let begins = self.all.iter().take_while(|it| it.step <= step).enumerate().filter(|(_, it)| it.isWhole).map(|(i, _)| i).last().unwrap_or(0);
        self.all.drain(..begins);
        self.given = self.given.saturating_sub(begins);
        self.open = self.open.max(step)
    }
    /// The match goes on from this step on another machine, or otherwise than it was: who reads begins anew.
    pub fn from(mut self, step: u32) -> Readings {
        self.all.retain(|it| it.step <= step);
        self.given = 0;
        self
    }
}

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
/// What comes back of a beat
pub struct Done {
    /// The step of the last reading that they have seen
    pub step: u32,
    pub made: Vec<Made>,
}
pub struct Late {
    jobs: Sender<(Vec<Reading>, Vec<Turn>)>,
    done: Receiver<Done>,
    /// It is at work, and gets the next beat when that is done.
    isBusy: bool,
}
impl Late {
    pub fn begin(threads: usize) -> Late {
        let (jobs, work) = channel();
        let (sender, done) = channel();
        let run = move || {
            threads::stand_behind();
            Match {
                player: Player::default(),
                step: None,
                waiting: VecDeque::new(),
                threads: Threads::named("late", threads),
                viewers: BTreeMap::new(),
                secret: u32::from_le_bytes(crate::chance()),
            }
            .run(&work, &sender)
        };
        // A fault in what all of them see ends the program, which begins again with the match.
        let run = move || catch_unwind(AssertUnwindSafe(run)).unwrap_or_else(|_| std::process::abort());
        let begun = std::thread::Builder::new().name("who watches later".into()).spawn(run);
        Late { jobs, done, isBusy: begun.is_err() }
    }
    /// Whether it takes a beat now
    pub fn isFree(&self) -> bool {
        !self.isBusy
    }
    /// They come as far as this step, and then these get letters.
    pub fn beat(&mut self, readings: &mut Readings, step: u32, turns: Vec<Turn>) {
        self.isBusy = self.jobs.send((readings.due(step), turns)).is_ok()
    }
    /// What has been done since the last time
    pub fn take(&mut self) -> Option<Done> {
        let done = self.done.try_recv().ok()?;
        self.isBusy = false;
        Some(done)
    }
}

struct Match {
    player: Player,
    /// Of the last reading, if there was one
    step: Option<u32>,
    waiting: VecDeque<Reading>,
    threads: Threads,
    /// Of each with the series of his letters and the beats since he got one. Whoever has had none for long begins anew when he is here again: he sees all that there is.
    viewers: BTreeMap<usize, (u32, u32, Viewer)>,
    secret: u32,
}
impl Match {
    fn run(&mut self, jobs: &Receiver<(Vec<Reading>, Vec<Turn>)>, done: &Sender<Done>) {
        while let Ok((readings, turns)) = jobs.recv() {
            self.waiting.extend(readings);
            overtakes(&mut self.waiting);
            // Whoever begins in the middle has to come to where they are first.
            let longest = if self.step.is_some() { AT_ONCE } else { Duration::MAX };
            let began = Instant::now();
            goesOn(longest, || began.elapsed(), || self.read());
            let made = self.letters(turns);
            if done.send(Done { step: self.step.unwrap_or(0), made }).is_err() {
                return;
            }
        }
    }
    /// The next reading that waits. What is heard in it is told once, so each of them looks at each.
    fn read(&mut self) -> bool {
        let Some(Reading { step, bytes, .. }) = self.waiting.pop_front() else { return false };
        // They were written by this program, here or on the other machine.
        self.player.read(&bytes).expect("what was kept can be read");
        self.step = Some(step);
        let door = &self.player.door;
        let mut all: Vec<(&usize, &mut Viewer, bool)> = self.viewers.iter_mut().map(|(who, (.., viewer))| (who, viewer, false)).collect();
        self.threads.each(&mut all[..], 1, |_, some| {
            some.iter_mut().for_each(|(_, viewer, isBroken)| *isBroken = catch_unwind(AssertUnwindSafe(|| viewer.look(door))).is_err())
        });
        let broken: Vec<usize> = all.iter().filter(|it| it.2).map(|it| *it.0).collect();
        broken.iter().for_each(|who| drop(self.viewers.remove(who)));
        true
    }
    fn letters(&mut self, turns: Vec<Turn>) -> Vec<Made> {
        if self.step.is_none() {
            return Vec::new();
        }
        let (door, secret) = (&self.player.door, self.secret);
        for turn in &turns {
            let (series, beats, viewer) = self.viewers.entry(turn.who).or_insert_with(|| {
                let mut viewer = Viewer::new(Who::Watcher, secret, Default::default());
                viewer.look(door);
                (turn.series, 0, viewer)
            });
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
        type One<'a> = (usize, &'a mut Viewer, Turn, Option<Made>);
        let mut all: Vec<One> = self.viewers.iter_mut().filter_map(|(who, (.., viewer))| Some((*who, viewer, turns.remove(who)?, None))).collect();
        self.threads.each(&mut all[..], 1, |_, some| {
            for (who, viewer, Turn { series, confirmed, view, room, .. }, made) in some {
                let write = || {
                    confirmed.drain(..).for_each(|(newest, before)| viewer.confirm(newest as i32, before));
                    viewer.letter(door, &viewOf(*view), *room)
                };
                *made = catch_unwind(AssertUnwindSafe(write)).ok().map(|letter| Made { who: *who, series: *series, room: *room, letter })
            }
        });
        let broken: Vec<usize> = all.iter().filter(|it| it.3.is_none()).map(|it| it.0).collect();
        let made = all.into_iter().filter_map(|(.., made)| made).collect();
        broken.iter().for_each(|who| drop(self.viewers.remove(who)));
        made
    }
}
/// On a machine that is too slow for all readings who watches does not fall behind more and more.
fn overtakes(waiting: &mut VecDeque<Reading>) {
    if let Some(whole) = waiting.iter().rposition(|it| it.isWhole).filter(|i| *i > MANY) {
        waiting.drain(..whole);
    }
}
/// One after the other until there is none (`next` says so), but not for much longer than this by that clock. Whether all are done
fn goesOn(longest: Duration, now: impl Fn() -> Duration, mut next: impl FnMut() -> bool) -> bool {
    let began = now();
    while next() {
        if now() - began > longest {
            return false;
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn when_not_all_can_be_taken_up_at_once_the_letters_do_not_wait_for_it() {
        // Thirty that take 10 ms each, by a clock of its own: on a machine with other work a real one goes as it likes.
        let (passed, mut left, mut beats) = (std::cell::Cell::new(0), 30, Vec::new());
        let now = || Duration::from_millis(passed.get());
        loop {
            let (began, before) = (passed.get(), left);
            let areAllDone = goesOn(Duration::from_millis(40), now, || {
                passed.set(passed.get() + 10);
                left -= 1;
                left > 0
            });
            beats.push((before - left, passed.get() - began));
            if areAllDone {
                break;
            }
        }
        // All at once they would be one beat, and the next one would be longer still.
        assert_eq!(beats, [(5, 50); 6])
    }
    /// A whole one at each tenth step
    fn readings(steps: std::ops::RangeInclusive<u32>) -> Readings {
        let mut all = Readings::default();
        steps.for_each(|step| all.push(Reading { step, isWhole: step % 10 == 0, bytes: [step as u8].into() }));
        all
    }
    fn steps(all: &[Reading]) -> Vec<u32> {
        all.iter().map(|it| it.step).collect()
    }
    #[test]
    fn a_machine_that_has_nothing_of_before_shows_nothing_of_now() {
        // It has come to the match at step 500, and leads it from step 510 on. Who watches is to see it 180 steps later.
        let mut all = readings(500..=505).from(510);
        assert_eq!(steps(&all.due(330)), Vec::<u32>::new());
        (510..=700).for_each(|step| all.push(Reading { step, isWhole: false, bytes: [0].into() }));
        assert_eq!(steps(&all.due(499)), Vec::<u32>::new());
        assert_eq!(steps(&all.due(501)), [500, 501])
    }
    #[test]
    fn each_reading_is_given_once_and_nobody_begins_in_the_middle() {
        // Before the first whole one there is nothing to begin with.
        let mut all = readings(7..=25);
        assert_eq!((all.all.len(), all.all[0].step), (16, 10));
        all.open = 10;
        // The match has not come so far yet: its beginning is there all the same, once.
        assert_eq!((steps(&all.due(3)), steps(&all.due(4))), (vec![10], vec![]));
        assert_eq!(steps(&all.due(12)), [11, 12]);
        assert_eq!(steps(&all.due(21)), (13..=21).collect::<Vec<_>>());
        // Whoever goes on with it needs the whole one before, and nothing older.
        assert_eq!(all.all[0].step, 20);
        assert_eq!(steps(&all.due(24)), [22, 23, 24])
    }
    #[test]
    fn whoever_has_fallen_behind_goes_on_with_what_is_whole() {
        let beginsAfter = |mut waiting: VecDeque<Reading>| {
            overtakes(&mut waiting);
            waiting[0].step
        };
        // A beat that took long is made up for, and nothing that was heard in it is left out.
        assert_eq!(beginsAfter(readings(10..=40).all()), 10);
        assert_eq!(beginsAfter(readings(10..=57).all()), 50);
        // Whoever begins has a whole one first, and the next one is not there yet.
        let all = readings(10..=99).all().into_iter().map(|it| Reading { isWhole: it.step == 10, ..it });
        assert_eq!(beginsAfter(all.collect()), 10)
    }
    #[test]
    fn what_was_before_the_second_machine_came_is_given_to_it_afterwards() {
        // It has come at step 40 while a beat was being written.
        let (first, mut second) = (readings(10..=40), Readings::default());
        (41..=45).for_each(|step| second.push(Reading { step, isWhole: step == 41, bytes: [step as u8].into() }));
        first.all().into_iter().take(25).for_each(|it| second.push(it));
        // The first one has died before all were there: from the next whole one on it goes on.
        assert_eq!(steps(&second.from(45).due(43)), (10..=34).chain(41..=43).collect::<Vec<_>>())
    }
    #[test]
    fn another_machine_or_the_match_gone_back_goes_on_from_the_same_moment() {
        let mut first = readings(10..=40);
        first.due(27);
        // The second machine has come to step 38 only, and has them from the last whole one on.
        let mut second = first.from(38);
        assert_eq!(steps(&second.due(28)), (20..=28).collect::<Vec<_>>());
        // It goes back to before what they see: they stand still until the match has come there again.
        let mut back = second.from(24);
        assert_eq!(steps(&back.due(5)), [20]);
        assert_eq!(steps(&back.due(6)), Vec::<u32>::new());
        back.push(Reading { step: 24, isWhole: true, bytes: [0].into() });
        assert_eq!(steps(&back.due(24)), [21, 22, 23, 24, 24])
    }
}
