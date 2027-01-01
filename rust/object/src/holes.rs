//! Frames with holes: only some modules have turns, only some parts of a frame run, and some deeds are not done but written down. So what is there can be compared before the rest is. judge/holes.ts does the same to the
//! engine in TypeScript, by the same words, and judge/deeds.ts has the same list of deeds.
//!
//! A function that is in that list begins with [`deed!`]. In a game that costs a look at one bool.

use crate::*;
use math::basetype::Coord3D;
use math::real::realBits;
use std::collections::BTreeSet;
use std::sync::Mutex;
use world::One;
use xfer::State;

/// What a frame does beside the turns of the modules
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Debug)]
pub enum Part {
    scripts,
    terrain,
    paths,
    players,
    build,
    touch,
    destroy,
    delayed,
    victory,
}
const PARTS: [(&str, Part); 9] = [
    ("scripts", Part::scripts),
    ("terrain", Part::terrain),
    ("paths", Part::paths),
    ("players", Part::players),
    ("build", Part::build),
    ("touch", Part::touch),
    ("destroy", Part::destroy),
    ("delayed", Part::delayed),
    ("victory", Part::victory),
];
impl Part {
    pub fn name(self) -> &'static str {
        PARTS.iter().find(|(_, part)| *part == self).map_or("", |(name, _)| name)
    }
}
/// The deeds by their kinds, as judge/deeds.ts has them: `*` stands for every class that has a function of this name.
pub const DEEDS: [(&str, &str); 13] = [
    (
        "damage",
        "Object.attemptDamage Object.kill Object.topple Object.checkAndDetonateBoobyTrap *.fireCurrentWeapon *.fireCurrentWeapon_Coord3D Weapon.fireWeapon Weapon.fireWeapon_Object_Coord3D_ObjectID Weapon.forceFireWeapon Weapon.preFireWeapon WeaponStore.createAndFireTempWeapon WeaponStore.handleProjectileDetonation WeaponStore.setDelayedDamage StickyBombUpdate.detonate FlammableUpdate.tryToIgnite *.killAllContained *.harmAndForceExitAllContained *.killAllParkedUnits",
    ),
    ("heal", "Object.attemptHealing Object.attemptHealingFromSoleBenefactor *.setMaxHealth *.setHealee Player.healAllObjects TunnelTracker.healObjects"),
    ("destroy", "GameLogic.destroyObject Player.killPlayer"),
    (
        "make",
        "ThingFactory.newObject ObjectCreationList.createInternal ObjectCreationList.createInternal_Object_Coord3D_Coord3D_Real_UnsignedInt ObjectCreationList.createInternal_Object_Object_UnsignedInt BuildAssistant.buildObjectNow BuildAssistant.buildObjectLineNow *.construct",
    ),
    (
        "order",
        "AIUpdateInterface.aiDoCommand *.addTargeter *.transferAttack *.joinTeam *.setAttitude *.wakeUpAndAttemptToTarget *.gainOneBox *.loseOneBox *.setForceWantingState *.onEnslave *.onSlaverDamage *.onSlaverDie *.cancelTask *.beginAssault *.assistAttack",
    ),
    (
        "inside",
        "*.addToContain *.removeFromContain *.removeAllContained *.exitObjectViaDoor *.exitObjectByBudding *.exitObjectInAHurry *.onObjectWantsToEnterOrExit *.orderAllPassengersToExit *.orderAllPassengersToIdle *.orderAllPassengersToHackInternet TunnelTracker.onTunnelCreated TunnelTracker.onTunnelDestroyed",
    ),
    (
        "claim",
        "*.reserveDoorForExit *.unreserveDoorForExit *.reserveApproachPosition *.advanceApproachPosition *.cancelDock *.onApproachReached *.onEnterReached *.onExitReached *.reserveSpace *.releaseSpace *.reserveRunway *.releaseRunway *.transferRunwayReservationToNextInLineForTakeoff",
    ),
    (
        "owner",
        "Object.setTeam Object.setTemporaryTeam Object.defect Team.setControllingPlayer Team.deleteTeam TeamFactory.createTeam TeamFactory.createInactiveTeam TeamFactory.createTeamOnPrototype Player.transferAssetsFromThat ScriptEngine.transferObjectName",
    ),
    ("money", "Money.deposit Money.withdraw"),
    (
        "player",
        "Player.addPowerBonus Player.removePowerBonus Player.addRadar Player.removeRadar Player.addUpgrade Player.removeUpgrade Player.addSkillPoints Player.grantScience Player.changeBattlePlan Player.setAttackedBy Player.onUnitCreated Player.onStructureConstructionComplete Player.onStructureUndone Player.setUnitsVisionSpied",
    ),
    (
        "merit",
        "Object.scoreTheKill ExperienceTracker.addExperiencePoints ExperienceTracker.setExperienceAndLevel ExperienceTracker.setVeterancyLevel ScoreKeeper.addMoneyEarned ScoreKeeper.addMoneySpent",
    ),
    ("path", "Pathfinder.queueForPath"),
    ("touch", "Object.onCollide"),
];

/// `None` is all of them, as in every game.
#[derive(Clone, Default)]
pub struct Holes {
    /// The classes of modules that have turns
    pub turns: Option<BTreeSet<u16>>,
    pub parts: Option<BTreeSet<Part>>,
    /// Names of deeds, or `*.name`
    pub deeds: BTreeSet<String>,
}
impl Holes {
    /// As the words behind --turns, --parts and --holes: names between commas, or `all`. A hole is a deed or a kind of deeds.
    pub fn new(classes: &ModuleClasses, turns: &str, parts: &str, holes: &str) -> std::result::Result<Holes, String> {
        let words = |text: &str| text.split(',').filter(|word| !word.is_empty()).map(str::to_string).collect::<Vec<_>>();
        let class = |name: String| classes.all().find(|it| it.class.name == name).map(|it| it.class.number).ok_or(format!("there is no class {name}"));
        let part = |name: String| PARTS.iter().find(|(it, _)| *it == name).map(|(_, part)| *part).ok_or(format!("there is no part {name}"));
        let mut deeds = BTreeSet::new();
        for hole in words(holes) {
            match DEEDS.iter().find(|(kind, _)| *kind == hole) {
                Some((_, names)) => deeds.extend(names.split(' ').map(str::to_string)),
                None => _ = deeds.insert(hole),
            }
        }
        Ok(Holes {
            turns: if turns == "all" { None } else { Some(words(turns).into_iter().map(class).collect::<std::result::Result<_, String>>()?) },
            parts: if parts == "all" { None } else { Some(words(parts).into_iter().map(part).collect::<std::result::Result<_, String>>()?) },
            deeds,
        })
    }
    #[inline]
    pub fn hasTurn(&self, class: u16) -> bool {
        self.turns.as_ref().is_none_or(|turns| turns.contains(&class))
    }
}
impl One for Holes {
    const NUMBER: usize = ones::HOLES;
}
/// A game has none, and whoever makes some says it to each engine himself.
impl State for Holes {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> xfer::Result<()> {
        Ok(())
    }
}

/// Stands at the head of a deed: `deed!(w, Object.attemptDamage, victim, amount)`. If it is a hole it is written down, with whom it is done to and what is handed over, and the function ends with the answer that is nothing.
#[macro_export]
macro_rules! deed {
    ($w:expr, $class:ident.$method:ident, $whom:expr $(, $arg:expr)* $(,)?) => {
        if !$w.the::<$crate::Holes>().deeds.is_empty() && $crate::isHole(&*$w, concat!(stringify!($class), ".", stringify!($method))) {
            let said: Vec<String> = vec![$($crate::Said::said(&$arg, &*$w)),*];
            $crate::swallow(&*$w, concat!(stringify!($class), ".", stringify!($method)), $crate::Said::said(&$whom, &*$w), said.join(" "));
            return Default::default();
        }
    };
}
#[doc(hidden)]
pub fn isHole(w: &W, name: &str) -> bool {
    let deeds = &w.the::<Holes>().deeds;
    deeds.contains(name) || name.split_once('.').is_some_and(|(_, method)| deeds.contains(&format!("*.{method}")))
}

static SWALLOWED: Mutex<String> = Mutex::new(String::new());
/// The frame, who had his turn, the deed, on whom, and what was handed over
#[doc(hidden)]
pub fn swallow(w: &W, name: &str, whom: String, said: String) {
    let turn = w.turnOf().map_or("-".into(), |module| {
        let owner = w.owner::<_, Object>(module).map_or(0, |owner| w.number(owner));
        format!("{}#{owner}", moduleClass(w, module.up()).class.name)
    });
    SWALLOWED.lock().unwrap().push_str(&format!("{} {turn} {name} {whom} {said}\n", w.getFrame()))
}
/// The lines of all deeds that were not done since it was asked last
pub fn swallowed() -> String {
    std::mem::take(&mut SWALLOWED.lock().unwrap())
}

/// What is handed over, as `said` of judge/deeds.ts writes it: things by their number, numbers bit by bit.
pub trait Said {
    fn said(&self, w: &W) -> String;
}
impl Said for Obj {
    fn said(&self, w: &W) -> String {
        format!("#{}", w.number(*self))
    }
}
impl<T: Said> Said for Option<T> {
    fn said(&self, w: &W) -> String {
        self.as_ref().map_or("-".into(), |it| it.said(w))
    }
}
impl<T: Said + ?Sized> Said for &T {
    fn said(&self, w: &W) -> String {
        (**self).said(w)
    }
}
impl Said for Real {
    fn said(&self, _: &W) -> String {
        if self.fract() == 0.0 { format!("{}", *self as f64) } else { format!("f{:08x}", realBits(*self)) }
    }
}
impl Said for Coord3D {
    fn said(&self, _: &W) -> String {
        let bits = |it| format!("{:08x}", realBits(it));
        format!("({} {} {})", bits(self.x), bits(self.y), bits(self.z))
    }
}
macro_rules! shown {
    ($($t:ty),*) => {$(
        impl Said for $t {
            fn said(&self, _: &W) -> String {
                self.to_string()
            }
        }
    )*};
}
shown!(i32, u32, u16, u8, bool, str, String);
impl Said for enums::ObjectID {
    fn said(&self, _: &W) -> String {
        self.0.to_string()
    }
}
impl Said for ThingTemplateRef {
    fn said(&self, w: &W) -> String {
        if self.is_none() { "-".into() } else { text::shown(&rules(w).TheThingFactory[*self].m_nameString) }
    }
}
impl Said for WeaponTemplateRef {
    fn said(&self, w: &W) -> String {
        if self.is_none() { "-".into() } else { text::shown(&rules(w).TheWeaponStore[*self].m_name) }
    }
}
