//! What each computer player has done so far, kind by kind, as a line of JSON for each minute: `saves battle ... facts=yes`. judge/battlefacts.ts says the same of the engine in TypeScript, and judge/hardtable.ts holds
//! the two against each other.

use enums::KindOfType;
use math::basetype::Coord3D;
use object::*;
use rules::Ref;
use scripts::ScriptEngine;
use std::collections::{BTreeMap, BTreeSet};
use text::{NameKeyType, shown};
use world::{Idx, World};

/// What is only seen if one looks often: once in a second
#[derive(Default)]
pub struct Facts {
    /// Of each kind that somebody has made or built: when he had the first one
    firsts: BTreeMap<(u8, u32), u32>,
    /// Teams that were whole and sent off: how many of each kind, and which are counted already
    teams: BTreeMap<(u8, String), u32>,
    seen: BTreeSet<u32>,
}

fn list<T>(all: impl IntoIterator<Item = (String, T)>) -> String
where
    T: std::fmt::Display,
{
    let sorted: BTreeMap<String, T> = all.into_iter().collect();
    format!("{{{}}}", sorted.iter().map(|(name, value)| format!("\"{name}\":{value}")).collect::<Vec<_>>().join(","))
}
fn names(all: impl IntoIterator<Item = String>) -> String {
    let sorted: BTreeSet<String> = all.into_iter().collect();
    format!("[{}]", sorted.iter().map(|name| format!("\"{name}\"")).collect::<Vec<_>>().join(","))
}

/// One number for all things: who is there, where, which way he looks and how he is. It only looks, where the judge's sums ask weapons and change the game by that.
pub fn sumOfThings(w: &mut World) -> u32 {
    w.ask(|w| {
        let list = w.the::<logic::GameLogic>().objects.iter().rev();
        list.fold(0x811c_9dc5, |sum: u32, it| {
            let (row, health) = (&w[*it], Object::getActiveBody(w, *it).map_or(0.0, |body| w[body].m_currentHealth));
            let Coord3D { x, y, z } = *row.getPosition();
            let words = [w.number(*it)].into_iter().chain([x, y, z, row.getOrientation(), health].map(f32::to_bits));
            words.fold(sum, |sum, word| (sum ^ word).wrapping_mul(16777619))
        })
    })
}

impl Facts {
    /// `now`: the frame, 30 a second
    pub fn look(&mut self, w: &World, players: &[Idx<Player>], now: u32) {
        for &player in players {
            let number = w[player].m_playerIndex;
            for thing in w[player].m_scoreKeeper.m_objectsBuilt.keys() {
                self.firsts.entry((number, *thing)).or_insert(now);
            }
            for &kind in &w[player].m_playerTeamPrototypes {
                for &team in &w[kind].m_teamInstances {
                    let team = &w[team];
                    if team.m_active && !team.m_members.is_empty() && self.seen.insert(team.m_id) {
                        *self.teams.entry((number, shown(&w[kind].m_name).to_string())).or_insert(0) += 1
                    }
                }
            }
        }
    }
    pub fn say(&self, w: &mut World, players: &[Idx<Player>], now: u32) -> String {
        let mut lines = String::new();
        for &player in players {
            let (mut houses, mut units, mut trucks) = (BTreeMap::new(), BTreeMap::new(), 0);
            w.now_nobody(|w| {
                for it in Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()) {
                    trucks += u32::from(Object::isKindOf(w, it, KindOfType::KINDOF_HARVESTER));
                    let to = if Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) { &mut houses } else { &mut units };
                    *to.entry(shown(&Object::getTemplate(w, it).m_nameString).to_string()).or_insert(0) += 1
                }
            });
            let rules = w.rules::<Rules>();
            let thing = |number: &u32| shown(&rules.TheThingFactory[Ref::new(*number as usize)].m_nameString).to_string();
            let counts = |all: &ObjectCountMap| list(all.iter().map(|(number, count)| (thing(number), *count)));
            let (row, number) = (&w[player], w[player].m_playerIndex);
            let score = &row.m_scoreKeeper;
            let killed: i32 = score.m_objectsDestroyed.iter().filter(|(whose, _)| **whose != number).flat_map(|(_, all)| all.values()).sum();
            let upgrades = rules.TheUpgradeCenter.iter().filter(|(_, it)| row.m_upgradesCompleted.testForAll(it.m_upgradeMask));
            let sciences = row.m_sciences.iter().map(|it| shown(rules.TheNameKeyGenerator.keyToName(NameKeyType(it.0))).to_string());
            lines += &format!(
                "facts {{\"frame\":{now},\"player\":{number},\"side\":\"{}\",\"money\":{},\"earned\":{},\"spent\":{},\"made\":{},\"used\":{},\"rank\":{},\"points\":{},\"killed\":{killed},\"trucks\":{trucks},\"houses\":{},\"units\":{},\"built\":{},\"lost\":{},\"captured\":{},\"first\":{},\"teams\":{},\"sciences\":{},\"upgrades\":{}}}\n",
                shown(&row.m_side),
                row.m_money.m_money,
                score.m_totalMoneyEarned,
                score.m_totalMoneySpent,
                row.m_energy.m_energyProduction,
                row.m_energy.m_energyConsumption,
                row.m_rankLevel,
                row.m_skillPoints,
                list(houses),
                list(units),
                counts(&score.m_objectsBuilt),
                counts(&score.m_objectsLost),
                counts(&score.m_objectsCaptured),
                list(self.firsts.iter().filter(|((whose, _), _)| *whose == number).map(|((_, it), when)| (thing(it), *when))),
                list(self.teams.iter().filter(|((whose, _), _)| *whose == number).map(|((_, name), count)| (name.clone(), *count))),
                names(sciences),
                names(upgrades.map(|(_, it)| shown(&it.m_name).to_string())),
            )
        }
        let engine = w.the::<ScriptEngine>();
        let flags = engine.m_flags.iter().filter(|it| it.value && !it.name.is_empty()).map(|it| shown(&it.name).to_string());
        let counters = engine.m_counters.iter().filter(|it| !it.isCountdownTimer && !it.name.is_empty()).map(|it| (shown(&it.name).to_string(), it.value));
        lines + &format!("scripts {{\"frame\":{now},\"flags\":{},\"counters\":{}}}", names(flags), list(counters))
    }
}
