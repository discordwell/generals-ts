//! Where the time of a frame goes, for whoever measures. Without a watch each mark costs a look at one field.

use crate::turn::{Now, W};
use crate::world::World;
use std::collections::BTreeMap;
use std::sync::atomic::Ordering::Relaxed;
use std::time::{Duration, Instant};

/// What the clock says, from some beginning on. `isAlone`: the time that the processor has worked for this thread, where the system tells it, so what else the machine does is not in it. That is for one thread; what several do together only the wall's clock can say.
pub fn clock(isAlone: bool) -> Duration {
    #[cfg(target_os = "linux")]
    if isAlone {
        #[repr(C)]
        struct Time(i64, i64);
        unsafe extern "C" {
            fn clock_gettime(clock: i32, to: *mut Time) -> i32;
        }
        let (mut time, CLOCK_THREAD_CPUTIME_ID) = (Time(0, 0), 3);
        // SAFETY: it writes two numbers of 64 bits, as a timespec is on a system of 64 bits.
        unsafe { clock_gettime(CLOCK_THREAD_CPUTIME_ID, &mut time) };
        return Duration::new(time.0 as u64, time.1 as u32);
    }
    static BEGIN: std::sync::LazyLock<Instant> = std::sync::LazyLock::new(Instant::now);
    let _ = isAlone;
    BEGIN.elapsed()
}

/// What the turns of a batch and the deeds behind them are called: docs/fast-order.md
pub(crate) const TURNS: [&str; 8] = ["0 THINK", "1 MOVE", "2 REST", "3 LAST", "4 TOUCH", "5 WAYS", "6 PLAYERS", "7 between"];
pub(crate) const DEEDS: [&str; 8] =
    ["0 THINK, deeds", "1 MOVE, deeds", "2 REST, deeds", "3 LAST, deeds", "4 TOUCH, deeds", "5 WAYS, deeds", "6 PLAYERS, deeds", "7 between, deeds"];

#[derive(Clone)]
pub struct Stage {
    pub name: &'static str,
    /// In all frames together
    pub time: Duration,
    /// Of it that in which all threads could help
    pub shared: Duration,
}
/// What something that is done again and again took
#[derive(Clone, Copy, Default)]
pub struct Spent {
    pub all: Duration,
    pub count: u64,
    pub longest: Duration,
}
impl Spent {
    pub fn add(&mut self, more: &Spent) {
        self.all += more.all;
        self.count += more.count;
        self.longest = self.longest.max(more.longest)
    }
}
pub struct Watch {
    last: Duration,
    shared: u64,
    /// Also how long each turn and each deed takes, which costs two looks at the clock for each
    pub isDeep: bool,
    pub stages: Vec<Stage>,
    /// How many deeds there were of each rank behind each batch, and how many were told to somebody
    pub deeds: BTreeMap<(u32, u8), (u64, u64)>,
    /// How long the modules of each class had their turns, on all threads together, and how many there were
    pub turns: BTreeMap<&'static str, Spent>,
    /// The same for deeds, by the names of the functions that leave them, and for what `Now::timed` is given
    pub sites: BTreeMap<&'static str, Spent>,
}

impl World {
    /// From now on each stage of a frame is measured, and with `isDeep` each turn and each deed.
    pub fn watch_it(&mut self, isDeep: bool) {
        self.threads.watched.store(true, Relaxed);
        self.watch = Some(Box::new(Watch {
            last: clock(self.threads.count() == 1),
            shared: self.threads.shared_time.load(Relaxed),
            isDeep,
            stages: Vec::new(),
            deeds: BTreeMap::new(),
            turns: BTreeMap::new(),
            sites: BTreeMap::new(),
        }))
    }
    /// What the clock says, where each turn and each deed is measured
    #[inline(always)]
    pub(crate) fn watched(&self) -> Option<Duration> {
        self.watch.as_ref().filter(|watch| watch.isDeep).map(|_| clock(self.threads.count() == 1))
    }
    /// What has been done since the last mark was this.
    #[inline(always)]
    pub fn mark(&mut self, stage: &'static str) {
        if self.watch.is_some() {
            self.note_stage(stage)
        }
    }
    #[cold]
    fn note_stage(&mut self, name: &'static str) {
        let (now, all) = (clock(self.threads.count() == 1), self.threads.shared_time.load(Relaxed));
        let Some(watch) = &mut self.watch else { return };
        let (time, shared) = (now - watch.last, Duration::from_nanos(all - watch.shared));
        (watch.last, watch.shared) = (now, all);
        match watch.stages.iter_mut().find(|stage| stage.name == name) {
            Some(stage) => {
                stage.time += time;
                stage.shared += shared
            }
            None => watch.stages.push(Stage { name, time, shared }),
        }
    }
}

impl W<'_> {
    /// A part of a rule that somebody wants to see by a name of its own, where each turn is measured
    #[inline]
    pub fn timed<R>(&mut self, name: &'static str, does: impl FnOnce(&mut Self) -> R) -> R {
        let begin = self.world().watched();
        let result = does(self);
        if let (Some(begin), Some(end)) = (begin, self.world().watched()) {
            self.out.note_deed(name, end - begin)
        }
        result
    }
}
impl Now<'_> {
    #[inline]
    pub fn timed<R>(&mut self, name: &'static str, does: impl FnOnce(&mut Self) -> R) -> R {
        let begin = self.0.world().watched();
        let result = does(self);
        if let (Some(begin), Some(end)) = (begin, self.0.world().watched()) {
            self.0.out.note_deed(name, end - begin)
        }
        result
    }
}
