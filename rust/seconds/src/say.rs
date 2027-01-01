//! What is said of things: only what has changed since it was said last.

use crate::play::Scene;
use bitflags::UpgradeMaskType;
use enums::*;
use object::*;
use std::collections::BTreeMap;
use std::fmt::Write;
use weapons::*;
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
    upgrades: UpgradeMaskType,
    powers: Vec<bool>,
    isSeen: bool,
    ammo: [u32; 3],
}
#[derive(Default)]
pub struct Said {
    /// The step that is being done begins at this second.
    pub now: f64,
    pub out: String,
    ones: BTreeMap<u32, One>,
    /// Of both players: money, what power is made and used, upgrades
    players: [(u32, i32, i32, UpgradeMaskType); 2],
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
        let one = One {
            owner: owner(w, it),
            rank: w[it].m_experienceTracker.m_currentLevel.0,
            built: -1.0,
            upgrades: w[it].m_objectUpgradesCompleted,
            ..Default::default()
        };
        self.ones.insert(number, one);
        self.whole(w, number, it)
    }
    pub fn whole(&mut self, w: &World, number: u32, it: Obj) {
        let (now, _) = health(w, it);
        let one = self.ones.get_mut(&number).unwrap();
        (one.health, one.rank) = (now, w[it].m_experienceTracker.m_currentLevel.0);
        self.say(format_args!("whole {number} {now}"))
    }
    pub fn taken(&mut self, number: u32, old: u32) {
        let one = self.ones.remove(&old).unwrap_or_default();
        self.ones.insert(number, one);
        self.say(format_args!("taken {number} {old}"))
    }
    /// What is new in a set of upgrades
    fn has(&mut self, rules: &Rules, who: u32, old: UpgradeMaskType, now: UpgradeMaskType) {
        for (_, upgrade) in rules.TheUpgradeCenter.iter() {
            if now.testForAll(upgrade.m_upgradeMask) && !old.testForAll(upgrade.m_upgradeMask) {
                self.say(format_args!("has {who} {}", text::shown(&upgrade.m_name)))
            }
        }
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
    let Scene { w, things, numbers, said, watched, gone: left, minds, chance, isDark, rules, players: scene_players, .. } = scene;
    let numberOf = |id: u32| numbers.get(&id).copied().unwrap_or(0);
    for (_, seen) in std::mem::take(&mut w.the_mut::<Shown>().0) {
        if let Seen::Shot { who, weapon, slot, victim, pos, .. } | Seen::SilentShot { who, weapon, slot, victim, pos } = seen {
            // Where he stood then: by now he may have gone on. A bridge is shot at by its ends, and the other engine says where it lies.
            let bridge = w.find::<Object>(victim.0 as u32).filter(|victim| w.ask(|w| Object::isKindOf(w, *victim, KindOfType::KINDOF_BRIDGE)));
            let pos = bridge.map_or(pos, |bridge| *w[bridge].getPosition());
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
    // Whom a bullet kills at the end of a step goes in the next one, and is dead for good already.
    let gone: Vec<u32> = things.iter().filter(|(_, it)| !w.isThere(**it) || w[**it].isDestroyed()).map(|(number, _)| *number).collect();
    for number in gone {
        things.remove(&number);
        left.insert(number);
        said.ones.remove(&number);
        said.say(format_args!("gone {number}"))
    }
    if let Some(was) = chance
        && *was != w.random.words[0]
    {
        *was = w.random.words[0];
        said.say(format_args!("chance {was}"))
    }
    for (i, player) in scene_players.iter().enumerate().skip(1) {
        let it = &w[*player];
        let (money, made, used, upgrades) = (it.m_money.m_money, it.m_energy.getProduction(w.frame), it.m_energy.m_energyConsumption, it.m_upgradesCompleted);
        let was = said.players[i - 1];
        if money != was.0 {
            said.say(format_args!("money {i} {money}"))
        }
        if (made, used) != (was.1, was.2) {
            said.say(format_args!("energy {i} {made} {used}"))
        }
        if upgrades != was.3 {
            said.has(rules, i as u32, was.3, upgrades)
        }
        said.players[i - 1] = (money, made, used, upgrades)
    }
    for (number, it) in things.iter().map(|(number, it)| (*number, *it)) {
        let was = said.ones[&number].clone();
        let powers: Vec<bool> = w.now_nobody(|w| Scene::powersOf(w, it).into_iter().map(|power| SpecialPowerModule::isReady(w, power)).collect());
        let isSeen = *isDark && owner(w, it) == 2 && w.now_nobody(|w| Object_getShroudedStatus(w, it, 1)).0 <= ObjectShroudStatus::OBJECTSHROUD_PARTIAL_CLEAR.0;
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
            upgrades: object.m_objectUpgradesCompleted,
            powers,
            isSeen,
            ammo: was.ammo,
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
        if one.isSeen != was.isSeen {
            said.say(format_args!("seen {number} {}", if one.isSeen { "yes" } else { "no" }))
        }
        if one.upgrades != was.upgrades {
            said.has(rules, number, was.upgrades, one.upgrades)
        }
        if one.powers != was.powers {
            let names: Vec<String> = w.now_nobody(|w| {
                let name = |power| SpecialPowerModule::getSpecialPowerTemplate(w, power).map_or(String::new(), |it| text::shown(&it.m_name).to_string());
                Scene::powersOf(w, it).into_iter().map(name).collect()
            });
            for (i, name) in names.iter().enumerate() {
                if was.powers.get(i) != Some(&one.powers[i]) {
                    said.say(format_args!("power {number} {name} {}", if one.powers[i] { "ready" } else { "waiting" }))
                }
            }
        }
        if one.isDead && !was.isDead {
            said.say(format_args!("dead {number}"))
        }
        said.ones.insert(number, one);
        if let (Some(mind), Some(ai)) = (minds.get_mut(&number), w[it].m_ai)
            && *mind != Some(w[ai].getCurrentStateID())
        {
            let state = w[ai].getCurrentStateID();
            *mind = Some(state);
            said.say(format_args!("mind {number} {state}"))
        }
        if watched.contains(&number) {
            let (weapons, was) = (w[it].m_weaponSet.m_weapons, said.ones[&number].ammo);
            for (slot, weapon) in weapons.iter().enumerate() {
                let ammo = weapon.map_or(0, |weapon| w.now_nobody(|w| Weapon::getRemainingAmmo(w, weapon)));
                if ammo < 1000 && ammo != was[slot] {
                    said.say(format_args!("ammo {number} {slot} {ammo}"));
                    said.ones.get_mut(&number).unwrap().ammo[slot] = ammo
                }
            }
            let object = &w[it];
            let pos = object.getPosition();
            said.say(format_args!("place {number} {} {} {} {}", pos.x, pos.y, pos.z, object.getOrientation()));
            let turret = object.m_ai.and_then(|ai| w[ai].m_turretAI[0]);
            if let Some(turret) = turret {
                said.say(format_args!("turret {number} {} {}", w[turret].m_angle, w[turret].m_pitch))
            }
        }
    }
}
