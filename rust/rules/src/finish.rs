//! The rules of one game: what the files and the map say, and then what its players have chosen (changes.rs), turned into the steps of this game. After that they do not change any more.

use crate::*;
use ini::{Rated, framesToSteps};

impl Rules {
    /// For a game of 30 steps a second, as the original has them, or of 60, or of fewer in macro mode. Everything stays the same in seconds (crate `ini`, rate.rs).
    pub fn finish(mut self, steps: u32) -> Rules {
        assert!(self.rate == 0, "the rules of a game are finished once");
        self.rate = steps;
        self.equivalents = Equivalents::new(self.TheThingFactory.room());
        self.byKind = ByKind::default();
        if steps == 30 {
            return self;
        }
        fn all<T: Rated>(store: &mut Overridables<T>, steps: u32) {
            store.iter_mut().for_each(|it| it.rate(steps, ""))
        }
        self.TheGlobalData.rate(steps, "");
        self.TheAIData.rate(steps, "");
        all(&mut self.TheWeaponStore, steps);
        for weapon in self.TheWeaponStore.iter_mut() {
            weapon.m_steps = steps as i32
        }
        for dfx in self.TheDamageFXStore.iter_mut().flat_map(|it| it.m_dfx.iter_mut().flatten()) {
            dfx.m_damageFXThrottleTime = framesToSteps(dfx.m_damageFXThrottleTime, steps)
        }
        all(&mut self.TheLocomotorStore, steps);
        all(&mut self.TheSpecialPowerStore, steps);
        all(&mut self.TheUpgradeCenter, steps);
        all(&mut self.TheThingFactory, steps);
        self.TheObjectCreationListStore.iter_mut().for_each(|list| list.m_nuggets.rate(steps, ""));
        self.moduleDatas.iter_mut().for_each(|data| data.rate(steps, ""));
        if steps < 30 {
            self.lookSeldom(steps)
        }
        self
    }
    /// Macro mode: nobody looks around himself more often than once a second.
    fn lookSeldom(&mut self, second: u32) {
        let once = |rate: &mut u32| *rate = std::cmp::max(*rate, second);
        once(&mut self.TheAIData.m_guardEnemyScanRate);
        once(&mut self.TheAIData.m_guardEnemyReturnScanRate);
        for data in self.moduleDatas.iter_mut().map(|data| data.as_any_mut()) {
            if let Some(it) = data.downcast_mut::<StealthDetectorUpdateModuleData>() {
                once(&mut it.m_updateRate)
            } else if let Some(it) = data.downcast_mut::<HordeUpdateModuleData>() {
                once(&mut it.m_updateRate)
            }
        }
    }
    /// LOGICFRAMES_PER_SECOND of the game that these rules are for
    pub fn steps(&self) -> u32 {
        if self.rate == 0 { 30 } else { self.rate }
    }
}
