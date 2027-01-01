//! Where the time of a frame goes, for whoever measures. Without a watch each mark costs a look at one field.

use crate::world::World;
use std::collections::BTreeMap;
use std::sync::atomic::Ordering::Relaxed;
use std::time::{Duration, Instant};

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
pub struct Watch {
    last: Instant,
    shared: u64,
    pub stages: Vec<Stage>,
    /// How many deeds there were of each rank behind each batch, and how many were told to somebody
    pub deeds: BTreeMap<(u32, u8), (u64, u64)>,
    /// How long the modules of each class had their turns, on all threads together, and how many there were
    pub turns: BTreeMap<&'static str, (Duration, u64)>,
    /// The same for deeds, by the names of the functions that leave them
    pub sites: BTreeMap<&'static str, (Duration, u64)>,
}

impl World {
    /// From now on each stage of a frame is measured.
    pub fn watch_it(&mut self) {
        self.threads.watched.store(true, Relaxed);
        self.watch = Some(Box::new(Watch {
            last: Instant::now(),
            shared: self.threads.shared_time.load(Relaxed),
            stages: Vec::new(),
            deeds: BTreeMap::new(),
            turns: BTreeMap::new(),
            sites: BTreeMap::new(),
        }))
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
        let (now, all) = (Instant::now(), self.threads.shared_time.load(Relaxed));
        let Some(watch) = &mut self.watch else { return };
        let (time, shared) = (now - watch.last, Duration::from_nanos(all - watch.shared));
        (watch.last, watch.shared) = (now, all);
        match watch.stages.iter_mut().find(|stage| std::ptr::eq(stage.name, name)) {
            Some(stage) => {
                stage.time += time;
                stage.shared += shared
            }
            None => watch.stages.push(Stage { name, time, shared }),
        }
    }
}
