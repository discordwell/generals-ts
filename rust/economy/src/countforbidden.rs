//! Of the pro rules how many a player has of a kind: docs/pro-rules.md. Ours and not translated.

use crate::*;
use enums::*;
use object::*;
use world::{Idx, W};

/// What something is for the rules: a hole is what rises from it, and nothing any more when that stands beside it.
fn thingOf(w: &W, it: Obj) -> ThingTemplateRef {
    let hole = if Object::isKindOf(w, it, KindOfType::KINDOF_REBUILD_HOLE) { RebuildHoleBehavior::of(w, it) } else { None };
    let Some(hole) = hole else { return w[it].m_template };
    let isRising = w.findObjectByID(w[hole].m_reconstructingID).is_some_and(|building| !w[building].isEffectivelyDead());
    if isRising { ThingTemplateRef::NONE } else { w[hole].m_rebuildTemplate }
}
/// What the player has of a kind, also under construction, ordered in a factory, or about to rise from a hole
pub fn countForbidden(w: &W, player: Idx<Player>, isOne: &dyn Fn(ThingTemplateRef) -> bool) -> i32 {
    let is = |thing: ThingTemplateRef| (thing.is_some() && isOne(thing)) as i32;
    let ordered = |it: Obj, entry: &ProductionEntry| match entry.m_type {
        ProductionType::PRODUCTION_UNIT => is(entry.m_objectToProduce),
        _ => is(replacementOf(w, it, entry.m_upgradeToResearch)),
    };
    let count = |it: Obj| {
        let made = ProductionUpdate::of(w, it).map_or(0, |factory| w[factory].m_productionQueue.iter().map(|entry| ordered(it, entry)).sum());
        is(thingOf(w, it)) + made
    };
    Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()).map(count).sum()
}
