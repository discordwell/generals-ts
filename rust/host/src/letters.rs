//! The letters of all, written beside the rules: on threads of their own, out of what the door has read at one moment. So the clock of the match waits for the door and not for the letters, however many there are, and when they take longer than until the next ones are due those go
//! later.

use crate::form::View;
use crate::late::Reading;
use crate::play::viewOf;
use crate::tape::Tape;
use door::{Door, Viewer};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::mpsc::{Receiver, Sender, channel};
use std::sync::{Arc, Mutex, MutexGuard, RwLock, TryLockError};
use std::thread::{Builder, JoinHandle};
use std::time::{Duration, Instant};
use threads::Threads;

/// What he knows, for whoever writes his letter and whoever takes his orders, one after the other
#[derive(Clone)]
pub struct Shared(Arc<Mutex<Viewer>>);
impl Shared {
    pub fn new(viewer: Viewer) -> Shared {
        Shared(Arc::new(Mutex::new(viewer)))
    }
    /// A fault while it was held has been noticed: he has got another one, or gets it now.
    pub fn lock(&self) -> MutexGuard<'_, Viewer> {
        self.0.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }
    /// None: his letter is just being written.
    pub fn ifFree(&self) -> Option<MutexGuard<'_, Viewer>> {
        match self.0.try_lock() {
            Ok(it) => Some(it),
            Err(TryLockError::Poisoned(poisoned)) => Some(poisoned.into_inner()),
            Err(TryLockError::WouldBlock) => None,
        }
    }
}
/// What somebody gets this time
pub struct Turn {
    pub who: usize,
    pub viewer: Shared,
    /// His letters begin anew with another one.
    pub series: u32,
    /// What has become of his line: that takes some milliseconds for somebody who knows much of a large map, and when a relay ends it is so for all at once.
    pub becomes: Option<Becomes>,
    pub confirmed: Vec<(u32, u64)>,
    pub view: View,
    /// How many bytes his letter may have. None: he gets none, and only sees what there is.
    pub room: Option<usize>,
}
#[derive(Clone, Copy, PartialEq)]
pub enum Becomes {
    /// He is told all anew.
    Anew,
    /// Nothing comes from him, and nothing is made for him until he is told all anew.
    Asleep,
}
pub struct Made {
    pub who: usize,
    pub series: u32,
    pub room: Option<usize>,
    pub letter: Vec<u8>,
    /// A fault in his letters. They have to begin anew, with another viewer.
    pub isBroken: bool,
}
/// The time of the match that these are of, and how fast its clock goes, in percent
#[derive(Clone, Copy)]
pub struct Moment {
    pub at: u32,
    pub step: u32,
    pub speed: u32,
}
pub struct Done {
    pub moment: Moment,
    /// What they were made of, for those who watch later
    pub reading: Option<Reading>,
    pub made: Vec<Made>,
    pub took: Duration,
}
type Job = (Moment, Option<bool>, Vec<Turn>);
pub struct Letters {
    jobs: Sender<Job>,
    done: Receiver<Done>,
    isBusy: bool,
    thread: JoinHandle<()>,
}
impl Letters {
    /// `wake` is called when some are ready.
    pub fn new(door: Arc<RwLock<Door>>, count: usize, wake: impl Fn() + Send + 'static) -> std::io::Result<Letters> {
        let (jobs, work) = channel::<Job>();
        let (sender, done) = channel();
        let thread = Builder::new().name("letters".into()).spawn(move || {
            threads::stand_behind();
            let (threads, mut tape) = (Threads::named("letter", count), Tape::default());
            while let Ok((moment, keeps, turns)) = work.recv() {
                let began = Instant::now();
                if let Ok(mut door) = door.write() {
                    door.see()
                }
                let mut keep = |isWhole, door: &Door| Reading { step: moment.step, isWhole, bytes: tape.write(&door.world, isWhole).into() };
                let reading = keeps.zip(door.read().ok()).map(|(isWhole, door)| keep(isWhole, &door));
                let mut all: Vec<(Turn, Option<Made>)> = turns.into_iter().map(|turn| (turn, None)).collect();
                if let Ok(door) = door.read() {
                    threads.each(&mut all[..], 1, |_, turns| turns.iter_mut().for_each(|(turn, made)| *made = Some(write(&door, turn))))
                }
                let made = all.into_iter().filter_map(|(_, made)| made).collect();
                if sender.send(Done { moment, reading, made, took: began.elapsed() }).is_err() {
                    return;
                }
                wake()
            }
        })?;
        Ok(Letters { jobs, done, isBusy: false, thread })
    }
    /// Whether the last ones are ready. Nobody reads the engine anew until then.
    pub fn isFree(&self) -> bool {
        // What everybody's letters are made of was at fault, and nobody will get one any more. Then the program ends and goes on with the match from its last state, or the second machine does.
        assert!(!self.thread.is_finished(), "the letters have broken off");
        !self.isBusy
    }
    /// `keeps`: what the door has read is wanted for those who watch later, and whether as a whole one.
    pub fn begin(&mut self, moment: Moment, keeps: Option<bool>, turns: Vec<Turn>) {
        self.isBusy = self.jobs.send((moment, keeps, turns)).is_ok()
    }
    pub fn take(&mut self) -> Option<Done> {
        let done = self.done.try_recv().ok()?;
        self.isBusy = false;
        Some(done)
    }
}
/// A fault in the letters of one ends neither those of the others nor the match.
fn write(door: &Door, turn: &mut Turn) -> Made {
    let Turn { who, viewer, series, becomes, confirmed, view, room } = turn;
    let letter = catch_unwind(AssertUnwindSafe(|| {
        let mut viewer = viewer.lock();
        match becomes {
            Some(Becomes::Anew) => viewer.again(),
            Some(Becomes::Asleep) => viewer.sleep(),
            None => {}
        }
        confirmed.drain(..).for_each(|(newest, before)| viewer.confirm(newest as i32, before));
        viewer.look(door);
        room.map_or(Vec::new(), |room| viewer.letter(door, &viewOf(*view), room))
    }));
    Made { who: *who, series: *series, room: *room, isBroken: letter.is_err(), letter: letter.unwrap_or_default() }
}
