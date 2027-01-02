//! Of the pro rules how many a player has of a kind: docs/pro-rules.md. Ours and not translated.

use crate::*;
use enums::*;
use ground::TerrainLogic;
use math::basetype::{Coord3D, REAL_TO_INT};
use object::*;
use text::AsciiString;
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

/// What the name of an area calls them, as `LIMITED` in src/engine/prorules.ts
const LIMITED: [(&str, KindOfType); 3] =
    [("defences", KindOfType::KINDOF_FS_BASE_DEFENSE), ("superweapons", KindOfType::KINDOF_FS_SUPERWEAPON), ("buildings", KindOfType::KINDOF_STRUCTURE)];
/// "Limit 2 defences: Middle" is an area in which each player may have two, and no other name says anything here.
pub fn limitOf(area: &AsciiString) -> Option<(usize, KindOfType)> {
    let name = text::shown(area);
    let (most, kind) = name.split(':').next()?.strip_prefix("Limit ")?.split_once(' ')?;
    let isNumber = (1..=2).contains(&most.len()) && most.bytes().all(|c| c.is_ascii_digit());
    let (_, kind) = LIMITED.iter().find(|(name, _)| isNumber && *name == kind)?;
    Some((most.parse().ok()?, *kind))
}
/// The rule `placedDefences`: he has as many of such a thing in this place as the map lets him have there. What stands on the edge belongs to where its middle is.
pub fn isPlaceFull(w: &W, player: Idx<Player>, what: ThingTemplateRef, pos: &Coord3D) -> bool {
    if !proRules(w).has(ProRule::placedDefences) {
        return false;
    }
    let ground = w.the::<TerrainLogic>();
    ground.areasAt(REAL_TO_INT(pos.x), REAL_TO_INT(pos.y)).any(|area| {
        let Some((most, kind)) = ground.trigger(area).and_then(|it| limitOf(&it.m_triggerName)) else { return false };
        let is = |thing: ThingTemplateRef| thing.is_some() && rules(w).thing(thing).isKindOf(kind);
        let counts = |it: &Obj| !w[*it].isEffectivelyDead() && is(thingOf(w, *it)) && ground.pointInTrigger(area, w[*it].getPosition());
        is(what) && Player::objects(w, player).filter(counts).count() >= most
    })
}
