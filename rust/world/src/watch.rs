//! Where the time of a frame goes, for whoever measures. Without a watch each mark costs a look at one field.

use crate::turn::{Now, W};
use crate::world::World;
use std::collections::BTreeMap;
use std::sync::atomic::Ordering::Relaxed;
use std::time::Duration;
use threads::clock;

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
    /// What as many threads as `Threads::laid_on` says would have spared
    pub spared: Duration,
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
    spared: u64,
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
            spared: self.threads.spared_time.load(Relaxed),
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
        let allSpared = self.threads.spared_time.load(Relaxed);
        let Some(watch) = &mut self.watch else { return };
        let (time, shared, spared) = (now - watch.last, Duration::from_nanos(all - watch.shared), Duration::from_nanos(allSpared - watch.spared));
        (watch.last, watch.shared, watch.spared) = (now, all, allSpared);
        match watch.stages.iter_mut().find(|stage| stage.name == name) {
            Some(stage) => {
                stage.time += time;
                stage.shared += shared;
                stage.spared += spared
            }
            None => watch.stages.push(Stage { name, time, shared, spared }),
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
