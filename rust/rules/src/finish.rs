//! The rules of one game: what the files and the map say, and then what its players have chosen (changes.rs), turned into the steps of this game. After that they do not change any more.

use crate::*;
use ini::{Rated, framesToSteps};

impl Rules {
    /// For a game of 30 steps a second, as the original has them, or of 60. Everything stays the same in seconds (crate `ini`, rate.rs).
    pub fn finish(mut self, steps: u32) -> Rules {
        assert!(self.rate == 0, "the rules of a game are finished once");
        assert!(steps == 30 || steps == 60, "a game has 30 or 60 steps a second");
        self.rate = steps;
        self.equivalents = Equivalents::new(self.TheThingFactory.room());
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
            weapon.m_stepsPerFrame = (steps / 30) as i32;
            // One line of the file says both.
            for frames in [&mut weapon.m_minDelayBetweenShots, &mut weapon.m_maxDelayBetweenShots] {
                *frames = framesToSteps(*frames as u32, steps) as i32
            }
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
        self
    }
    /// LOGICFRAMES_PER_SECOND of the game that these rules are for
    pub fn steps(&self) -> u32 {
        if self.rate == 0 { 30 } else { self.rate }
    }
}
