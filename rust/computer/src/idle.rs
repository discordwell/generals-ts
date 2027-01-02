//! Not in the original, and nothing here plays: why money lies there with a computer player of the level Brutal, for whoever looks for what holds it up (`start everybody idle=yes`).

use crate::*;
use economy::ProductionUpdate;
use members::members;

/// For less than this nothing can be had that is worth a word.
const NOTHING: u32 = 300;

#[members(Idles)]
impl AISkirmishPlayer {
    /// Money for which somebody could be trained lies there behind its turn: how much, and why it is not spent
    pub fn whyIdle(w: &mut Now, this: Idx<AISkirmishPlayer>) -> Option<(u32, String)> {
        let has = Self::purse(w, this);
        if has < NOTHING {
            return None;
        }
        let standing = Self::buildings(w, w[this].m_player);
        let trainers = Self::trainers(w, &standing);
        let cheapest = trainers.iter().flat_map(|(_, things)| things).map(|thing| rules(w).thing(*thing).m_buildCost as u32).min();
        let isFree = |w: &Now| trainers.iter().any(|(factory, _)| ProductionUpdate::of(w, *factory).is_some_and(|it| w[it].m_productionCount == 0));
        if let Some((_, buy)) = Self::nextOf(w, this, &[]) {
            let cost = Self::priceOf(w, this, &buy);
            let what = match buy {
                Buy::Building(_, kind) => bitflags::KindOfMaskType::getBitNames()[kind.0 as usize].to_lowercase(),
                Buy::Soldier(..) => "a soldier".into(),
                Buy::Dozer => "a dozer".into(),
                Buy::Gatherer => "who gathers".into(),
                Buy::Upgrade(_) => "an upgrade".into(),
            };
            let while_ = if isFree(w) { "a factory does nothing" } else { "its factories work" };
            return Some((has, if cost > has { format!("saves for {what}, {while_}") } else { format!("could have {what} and has not ordered it") }));
        }
        let sites = standing.iter().filter(|it| hasStatus(w, **it, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)).count();
        let why = if cheapest.is_none() {
            "no factory stands"
        } else if isFree(w) {
            "nobody seems worth it, a factory does nothing"
        } else if !Self::hasFreeDozer(w, this) {
            "its factories work, no dozer is free"
        } else if sites >= 3 {
            "its factories work, three sites at once"
        } else if !w[this].m_brutal.m_vain.is_empty() {
            "its factories work, no room for a building"
        } else {
            "its factories work, and it wants no more of them"
        };
        Some((has, why.into()))
    }
}
