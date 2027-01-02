//! For tests: what the engine itself says of who sees what, and of what a letter tells. It knows nothing of `World::see`.

use crate::Door;
use enums::*;
use object::*;
use partition::PartitionManager;
use seen::{F, Row};
use world::{W, World};

/// Of a row about somebody who is not on his side: does it say more than he sees, or something else? Asked of the engine, and not of the World.
pub fn lie(w: &World, door: &Door, i: usize, player: u8, row: &Row) -> Option<&'static str> {
    let it = w.find::<Object>(door.world.things[i].id)?;
    let (me, rules, list) = (&w[it], w.rules::<Rules>(), w.the::<PlayerList>());
    let owner = me.m_team.map(|team| w[team].m_player);
    if owner.is_some_and(|owner| owner == player || list.m_allies[player as usize].has(owner)) {
        return None;
    }
    let template = rules.thing(me.m_template);
    let look = if row[F::LOOK] == template.m_templateID as i32 {
        template
    } else {
        rules.TheThingFactory.iter().map(|(_, it)| it).find(|it| it.m_templateID as i32 == row[F::LOOK])?
    };
    let disguise = me.m_stealth.map(|stealth| &w[stealth]).filter(|stealth| stealth.m_disguised);
    if let Some(disguise) = disguise {
        // Who takes it off has forgotten what it was, and is seen in it for a moment yet.
        let isTold = disguise.m_disguiseAsTemplate.is_some()
            && (rules.thing(disguise.m_disguiseAsTemplate).m_templateID != look.m_templateID || row[F::OWNER] != disguise.m_disguiseAsPlayerIndex);
        if isTold {
            return Some("a disguise is told");
        }
    } else if look.m_kindof.test(KindOfType::KINDOF_FS_FAKE) || look.m_displayName != template.m_displayName {
        return Some("it is not what it seems to be");
    }
    if row[F::LEVEL] & 3 != me.m_experienceTracker.m_currentLevel.0 {
        return Some("its rank is another");
    }
    let body = me.m_body.and_then(|body| w.down::<BodyModule, ActiveBody>(body)).map(|body| &w[body]).filter(|body| body.m_maxHealth > 0.0);
    let bar = body.map_or(0, |body| (body.m_currentHealth / body.m_maxHealth * 32.0).ceil() as i32);
    if (row[F::HEALTH] - bar.clamp(0, 32)).abs() > 1 {
        return Some("its health is another, or told too exactly");
    }
    (F::TASK..=F::HOLDER).any(|field| row[field] != 0).then_some("what it is at is told")
}

/// What the original's client asks before it draws a thing (W3DView, W3DScene and StealthUpdate), for this player in the place of the one at the machine: for each row whether he sees it.
pub fn shownTo(w: &mut World, door: &Door, player: u8) -> Vec<bool> {
    let isFirst = door.world.frame <= 0;
    w.ask(|w| {
        let things = door.world.things.iter();
        things.map(|it| w.find::<Object>(it.id).is_some_and(|object| isShown(w, object, player, isFirst, door.isHidden(it.id)))).collect()
    })
}
fn isShown(w: &W, it: Obj, player: u8, isFirst: bool, isHidden: bool) -> bool {
    let (me, list) = (&w[it], w.the::<PlayerList>());
    let owner = Object::getPlayerIndex(w, it);
    let isAlly = owner.is_some_and(|owner| owner == player || list.getRelationship(player, owner) == Relationship::ALLIES);
    if isAlly {
        return true;
    }
    let template = rules(w).thing(me.m_template);
    // GameLogicDispatch hides a beacon from whoever is no ally (hideBeacon).
    let isBeacon = rules(w).ThePlayerTemplateStore.iter().any(|(_, side)| side.m_beaconTemplate == *template.getName());
    if isHidden || isBeacon || template.drawsNothing() {
        return false;
    }
    let holder = me.m_containedBy;
    if holder.and_then(|holder| w[holder].m_contain).is_some_and(|contain| ContainModuleInterface::isEnclosingContainerFor(w, contain, it)) {
        return false;
    }
    let isDisguised = me.m_stealth.is_some_and(|stealth| w[stealth].m_disguised);
    let isInvisible = !me.isEffectivelyDead()
        && me.testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
        && !me.testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED)
        && !isDisguised;
    if isInvisible {
        return false;
    }
    if let Some(holder) = holder {
        return isShown(w, holder, player, isFirst, false);
    }
    // It begins with the whole map beneath the fog, so all see its houses once.
    let isHouse = isFirst
        && Object::isKindOf(w, it, KindOfType::KINDOF_IMMOBILE)
        && owner.is_none_or(|owner| list.getRelationship(player, owner) == Relationship::NEUTRAL);
    if isHouse {
        return true;
    }
    let status = w.the::<PartitionManager>().getShroudedStatus(w, it, player);
    matches!(status, ObjectShroudStatus::OBJECTSHROUD_CLEAR | ObjectShroudStatus::OBJECTSHROUD_PARTIAL_CLEAR)
}
