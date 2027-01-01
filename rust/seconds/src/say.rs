//! What is said of things: only what has changed since it was said last.

use crate::play::Scene;
use enums::*;
use object::*;
use std::collections::BTreeMap;
use std::fmt::Write;
use world::World;

/// The names of ObjectStatusTypes by their numbers. What changes in each step of a fight says nothing and is left out.
const STATUS: [&str; 45] = [
    "",
    "",
    "CAN_ATTACK",
    "UNDER_CONSTRUCTION",
    "UNSELECTABLE",
    "NO_COLLISIONS",
    "NO_ATTACK",
    "AIRBORNE_TARGET",
    "PARACHUTING",
    "REPULSOR",
    "HIJACKED",
    "AFLAME",
    "BURNED",
    "WET",
    "",
    "",
    "STEALTHED",
    "DETECTED",
    "CAN_STEALTH",
    "SOLD",
    "UNDERGOING_REPAIR",
    "RECONSTRUCTING",
    "MASKED",
    "",
    "IS_USING_ABILITY",
    "",
    "NO_ATTACK_FROM_AI",
    "IGNORING_STEALTH",
    "IS_CARBOMB",
    "DECK_HEIGHT_OFFSET",
    "RIDER1",
    "RIDER2",
    "RIDER3",
    "RIDER4",
    "RIDER5",
    "RIDER6",
    "RIDER7",
    "RIDER8",
    "FAERIE_FIRE",
    "MISSILE_KILLING_SELF",
    "REASSIGN_PARKING",
    "BOOBY_TRAPPED",
    "IMMOBILE",
    "DISGUISED",
    "DEPLOYED",
];
const DISABLED: [&str; 13] = [
    "DEFAULT",
    "HACKED",
    "EMP",
    "HELD",
    "PARALYZED",
    "UNMANNED",
    "UNDERPOWERED",
    "FREEFALL",
    "AWESTRUCK",
    "BRAINWASHED",
    "SUBDUED",
    "SCRIPT_DISABLED",
    "SCRIPT_UNDERPOWERED",
];
/// Of TheWeaponBonusNames
const RESTLESS: [&str; 5] = ["CONTINUOUS_FIRE_MEAN", "CONTINUOUS_FIRE_FAST", "VETERAN", "ELITE", "HERO"];

#[derive(Default, Clone)]
struct One {
    health: Real,
    subdued: Real,
    state: String,
    owner: u8,
    rank: i32,
    holder: u32,
    built: Real,
    isDead: bool,
}
#[derive(Default)]
pub struct Said {
    /// The step that is being done begins at this second.
    pub now: f64,
    pub out: String,
    ones: BTreeMap<u32, One>,
}

pub fn bodyOf(w: &World, it: Obj) -> Option<Idx<ActiveBody>> {
    w[it].m_body.and_then(|body| w.down(body))
}
fn health(w: &World, it: Obj) -> (Real, Real) {
    bodyOf(w, it).map_or((0.0, 0.0), |body| (w[body].m_currentHealth, w[body].m_currentSubdualDamage))
}
pub fn owner(w: &World, it: Obj) -> u8 {
    w[it].m_team.map_or(0, |team| w[team].m_player)
}

impl Said {
    fn say(&mut self, what: std::fmt::Arguments) {
        let _ = writeln!(self.out, "{} {what}", self.now);
    }
    pub fn meet(&mut self, w: &World, number: u32, it: Obj) {
        let one = One { owner: owner(w, it), rank: w[it].m_experienceTracker.m_currentLevel.0, built: -1.0, ..Default::default() };
        self.ones.insert(number, one);
        self.whole(w, number, it)
    }
    pub fn whole(&mut self, w: &World, number: u32, it: Obj) {
        let (now, _) = health(w, it);
        let one = self.ones.get_mut(&number).unwrap();
        (one.health, one.rank) = (now, w[it].m_experienceTracker.m_currentLevel.0);
        self.say(format_args!("whole {number} {now}"))
    }
    pub fn born(&mut self, w: &World, number: u32, it: Obj, maker: u32) {
        let (name, pos) = (text::shown(&w.rules::<Rules>().TheThingFactory[w[it].m_template].m_nameString).to_string(), *w[it].getPosition());
        self.say(format_args!("born {number} {name} {} {} {} {} {maker}", owner(w, it), pos.x, pos.y, pos.z))
    }
}

fn state(w: &World, it: Obj) -> String {
    let object = &w[it];
    let status =
        STATUS.iter().enumerate().filter(|(bit, name)| !name.is_empty() && object.testStatus(ObjectStatusTypes(*bit as i32))).map(|(_, name)| name.to_string());
    let disabled =
        DISABLED.iter().enumerate().filter(|(bit, _)| object.isDisabledByType(DisabledType(*bit as i32))).map(|(_, name)| format!("DISABLED_{name}"));
    let bonuses = TheWeaponBonusNames
        .iter()
        .enumerate()
        .filter(|(bit, name)| object.m_weaponBonusCondition >> bit & 1 != 0 && !RESTLESS.contains(name))
        .map(|(_, name)| format!("BONUS_{name}"));
    status.chain(disabled).chain(bonuses).collect::<Vec<_>>().join(" ")
}

/// After a step
pub fn changes(scene: &mut Scene) {
    let Scene { w, things, numbers, said, watched, rules, .. } = scene;
    let numberOf = |id: u32| numbers.get(&id).copied().unwrap_or(0);
    for (_, seen) in std::mem::take(&mut w.the_mut::<Shown>().0) {
        if let Seen::Shot { who, weapon, slot, victim, pos } = seen {
            let pos = w.find::<Object>(victim.0 as u32).map_or(pos, |victim| *w[victim].getPosition());
            said.say(format_args!(
                "shot {} {} {} {} {} {}",
                numberOf(who.0 as u32),
                text::shown(&rules.TheWeaponStore[weapon].m_name),
                slot.0,
                pos.x,
                pos.y,
                pos.z
            ))
        }
    }
    let gone: Vec<u32> = things.iter().filter(|(_, it)| !w.isThere(**it)).map(|(number, _)| *number).collect();
    for number in gone {
        things.remove(&number);
        said.ones.remove(&number);
        said.say(format_args!("gone {number}"))
    }
    for (number, it) in things.iter().map(|(number, it)| (*number, *it)) {
        let was = said.ones[&number].clone();
        let object = &w[it];
        let (now, subdued) = health(w, it);
        let holder = object.m_containedBy.map_or(0, |holder| numberOf(w.number(holder)));
        let one = One {
            health: now,
            subdued,
            state: state(w, it),
            owner: owner(w, it),
            rank: object.m_experienceTracker.m_currentLevel.0,
            holder,
            built: object.m_constructionPercent,
            isDead: object.isEffectivelyDead(),
        };
        if one.health != was.health {
            said.say(format_args!("health {number} {now}"))
        }
        if one.subdued != was.subdued {
            said.say(format_args!("subdued {number} {subdued}"))
        }
        if one.state != was.state {
            said.say(format_args!("state {number} {}", one.state))
        }
        if one.owner != was.owner {
            said.say(format_args!("owner {number} {}", one.owner))
        }
        if one.rank != was.rank {
            said.say(format_args!("rank {number} {}", one.rank))
        }
        if one.holder != was.holder {
            said.say(format_args!("in {number} {holder}"))
        }
        if one.built != was.built {
            said.say(format_args!("built {number} {}", if one.built < 0.0 { 1.0 } else { one.built / 100.0 }))
        }
        if one.isDead && !was.isDead {
            said.say(format_args!("dead {number}"))
        }
        said.ones.insert(number, one);
        if watched.contains(&number) {
            let pos = object.getPosition();
            said.say(format_args!("place {number} {} {} {} {}", pos.x, pos.y, pos.z, object.getOrientation()));
            let turret = object.m_ai.and_then(|ai| w[ai].m_turretAI[0]);
            if let Some(turret) = turret {
                said.say(format_args!("turret {number} {} {}", w[turret].m_angle, w[turret].m_pitch))
            }
        }
    }
}
