//! The rules of one game: what the files and the map say, and then the changes that its players have chosen, turned into the steps of this game. After that they do not change any more.

use crate::*;
use ini::{Fields, Rated, framesToSteps};
use text::shown;

/// What has numbers of its own, by the word with which its block begins in a file
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Kind {
    Object,
    Weapon,
    Armor,
    Locomotor,
    SpecialPower,
    Upgrade,
    Science,
}
/// A number of the files that the players of a game have changed: as if the line `field = value` stood in the block of this name. So a value is what the files have there: milliseconds, percent, names.
#[derive(Clone, Debug)]
pub struct Change {
    pub kind: Kind,
    pub name: AsciiString,
    /// Of an object its module, by its tag or the name of its class. Empty for what stands in the block of the object itself.
    pub module: AsciiString,
    pub field: AsciiString,
    pub value: AsciiString,
}

impl Rules {
    /// The changes of a game's rules, one after the other, over the files and the map. It goes before `finish`. An error says which one cannot be, and the rules are not to be used then.
    pub fn change(&mut self, changes: &[Change]) -> Result<()> {
        assert!(self.rate == 0, "changes come before `finish`");
        changes.iter().try_for_each(|it| {
            let what = || format!("{:?} {} {}: {} = {}\n", it.kind, shown(&it.name), shown(&it.module), shown(&it.field), shown(&it.value));
            self.changeOne(it).map_err(|e| e.inside(what()))
        })
    }
    fn changeOne(&mut self, it: &Change) -> Result<()> {
        if [&it.field, &it.value].iter().any(|text| text.iter().any(|c| matches!(c, b'\n' | b';' | 0))) {
            return error("INI_INVALID_DATA", "more than a line");
        }
        let mut text = [&it.field[..], b" = ", &it.value, b"\nEnd\n"].concat();
        INI::ready(&mut text);
        let mut ini = INI::new(&text, b"changes", INILoadType::INI_LOAD_CREATE_OVERRIDES, None);
        let key = self.TheNameKeyGenerator.nameToKey(&it.name);

        fn one<T: Clone + Fields<Rules>>(rules: &mut Rules, ini: &mut INI, key: NameKeyType, store: fn(&mut Rules) -> &mut Overridables<T>) -> Result<()> {
            let all = store(rules);
            let at = all.find(key);
            if at.is_none() {
                return error("INI_INVALID_DATA", "there is none of this name");
            }
            let at = all.getFinalOverride(at);
            let mut template = all[at].clone();
            ini.initFromINI(&mut template, rules)?;
            store(rules)[at] = template;
            Ok(())
        }
        match it.kind {
            Kind::Weapon => return one(self, &mut ini, key, |rules| &mut rules.TheWeaponStore),
            Kind::Armor => return one(self, &mut ini, key, |rules| &mut rules.TheArmorStore),
            Kind::Locomotor => return one(self, &mut ini, key, |rules| &mut rules.TheLocomotorStore),
            Kind::SpecialPower => return one(self, &mut ini, key, |rules| &mut rules.TheSpecialPowerStore),
            Kind::Upgrade => return one(self, &mut ini, key, |rules| &mut rules.TheUpgradeCenter),
            Kind::Science => return one(self, &mut ini, key, |rules| &mut rules.TheScienceStore),
            Kind::Object => {}
        }
        // Things that began as copies of one share the data of their modules: this one gets its own.
        let at = self.TheThingFactory.find(key);
        if at.is_none() {
            return error("INI_INVALID_DATA", "there is none of this name");
        }
        let at = self.TheThingFactory.getFinalOverride(at);
        let mut modules = std::mem::take(&mut self.TheThingFactory[at].m_behaviorModuleInfo);
        for info in &mut modules {
            let copy = self.moduleDatas.whole(info.data).copy();
            info.data = self.moduleDatas.push(copy)
        }
        let module = modules.iter().find(|info| info.m_moduleTag == it.module || info.first.as_bytes() == &it.module[..]).map(|info| info.data);
        self.TheThingFactory[at].m_behaviorModuleInfo = modules;
        if it.module.is_empty() {
            return one(self, &mut ini, key, |rules| &mut rules.TheThingFactory);
        }
        let Some(module) = module else { return error("INI_INVALID_DATA", "it has no such module") };
        let mut data = self.moduleDatas.whole(module).copy();
        ini.initFromINI(&mut Whole(&mut *data), self)?;
        self.moduleDatas.replace(module, data);
        Ok(())
    }

    /// For a game of 30 steps a second, as the original has them, or of 60. Everything stays the same in seconds (crate `ini`, rate.rs).
    pub fn finish(mut self, steps: u32) -> Rules {
        assert!(self.rate == 0, "the rules of a game are finished once");
        assert!(steps == 30 || steps == 60, "a game has 30 or 60 steps a second");
        self.rate = steps;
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

struct Whole<'a>(&'a mut dyn ModuleData);
impl Fields<Rules> for Whole<'_> {
    fn field(&mut self, name: &str, ini: &mut INI, rules: &mut Rules) -> Result<bool> {
        self.0.field(name, ini, rules)
    }
}
