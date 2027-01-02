//! Not in the original: what a computer player of the level Brutal knows of his enemies. He has only seen it: each second he notes whoever of them one of his own sees now, and where a place is in sight and nobody stands there any more, he forgets.
//! Whatever else he decides, he asks here and never the world. Who sees what is what a player at a screen would see (Object_getShroudedStatus).

use crate::brutal::costOf;
use crate::worth::isSoldierKind;
use crate::*;
use members::members;

/// So long he reckons with a soldier whom he has lost from sight.
const SECONDS_TO_REMEMBER: i32 = 150;

/// Does he see this now? Who hides, or goes in disguise, is seen when he has been detected.
pub(crate) fn isSeen(w: &W, player: u8, it: Obj) -> bool {
    let status = Object_getShroudedStatus(w, it, player);
    let isHidden = hasStatus(w, it, ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && !hasStatus(w, it, ObjectStatusTypes::OBJECT_STATUS_DETECTED);
    !isHidden && (status == ObjectShroudStatus::OBJECTSHROUD_CLEAR || status == ObjectShroudStatus::OBJECTSHROUD_PARTIAL_CLEAR)
}
fn isInSight(w: &W, player: u8, at: &Coord3D) -> bool {
    PartitionManager_getShroudStatusForPlayer(w, player, at) == CellShroudStatus::CELLSHROUD_CLEAR
}

#[members(Knows)]
impl AISkirmishPlayer {
    /// What its own see now
    pub fn lookAround(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (now, me, own) = (w.getFrame(), w[this].m_playerIndex, w[this].m_player);
        let isOne = |w: &W, it: &Obj| {
            let nothing = bitflags::KindOfMaskType::of([
                KindOfType::KINDOF_PROJECTILE,
                KindOfType::KINDOF_MINE,
                KindOfType::KINDOF_REBUILD_HOLE,
                KindOfType::KINDOF_INERT,
            ]);
            // Scripts may say of a team what its player does not say of himself, so each is asked and not only whose he is.
            !w[*it].isEffectivelyDead() && !Object::isAnyKindOf(w, *it, nothing) && isSeen(w, me, *it) && getRelationship(w, own, *it) == Relationship::ENEMIES
        };
        let note = |w: &W, player: Idx<Player>, it: Obj| {
            let health = Object::getActiveBody(w, it).map_or(1.0, |body| w[body].m_currentHealth / w[body].m_maxHealth);
            Sighting {
                m_id: w.getID(it),
                m_thing: w[it].m_template,
                m_player: w[player].m_playerIndex,
                m_pos: *w[it].getPosition(),
                m_frame: now,
                m_health: health,
                ..Default::default()
            }
        };
        // Among sixty-four that is to look at ten thousand things whether one of its own sees them.
        let others = w.the::<PlayerList>().m_players.iter().copied().filter(|player| *player != own && w[*player].m_isPlayableSide).collect::<Vec<_>>();
        let seen =
            askEach(w, others.len(), |w, i| Player::objects(w, others[i]).filter(|it| isOne(w, it)).map(|it| note(w, others[i], it)).collect::<Vec<_>>());
        let mut known: Vec<Sighting> = seen.into_iter().flatten().collect();
        known.sort_by_key(|it| it.m_id);
        let isSeenNow = |id: ObjectID| known.binary_search_by_key(&id, |it| it.m_id).is_ok();
        let long = seconds(w, SECONDS_TO_REMEMBER) as u32;
        // Where somebody is who is not seen now: a building stands where it stood, until one sees that it does not.
        let mut others: Vec<Sighting> = std::mem::take(&mut w[this].m_brutal.m_known);
        others.retain_mut(|it| {
            let isBuilding = rules(w).thing(it.m_thing).isKindOf(KindOfType::KINDOF_STRUCTURE);
            if isSeenNow(it.m_id) {
                return false;
            }
            if isInSight(w, me, &it.m_pos) {
                return Self::mayHide(w, it);
            }
            isBuilding || it.m_frame + long > now
        });
        known.append(&mut others);
        known.sort_by_key(|it| it.m_id);
        // Somebody who begins there would be seen.
        let mut places = std::mem::take(&mut w[this].m_brutal.m_unseenPlaces);
        places.retain(|at| !isInSight(w, me, at));
        // When all these are seen and it still knows no building, the whole map is looked through, piece by piece, and then once more.
        let mut pieces = std::mem::take(&mut w[this].m_brutal.m_unsearched);
        if !places.is_empty() || known.iter().any(|it| isKnownAs(w, it, KindOfType::KINDOF_STRUCTURE)) {
            pieces.clear()
        } else {
            if pieces.is_empty() {
                pieces = piecesOfMap(w)
            }
            // Who looks for somebody who hides has seen nothing by looking at a place from afar.
            if !Self::isSweeping(w, this) {
                pieces.retain(|at| !isInSight(w, me, at))
            }
            w[this].m_brutal.m_isSearched |= pieces.is_empty()
        }
        // Whose shot has hit one of its buildings just now, and nobody is to be seen near it
        let player = w[this].m_player;
        let isHitByHidden = |it: Obj| {
            let Some(body) = Object::getActiveBody(w, it) else { return false };
            let at = w[body].m_lastDamageTimestamp;
            let isNew = at != u32::MAX && at + stepsPerSecond(w) >= now && !w[body].m_lastDamageInfo.out.m_noEffect;
            let isNobodyNear =
                |far: Real| !known.iter().any(|other| other.m_frame + seconds(w, 3) as u32 > now && distSqr(&other.m_pos, w[it].getPosition()) < far * far);
            isNew && Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) && isNobodyNear(450.0)
        };
        let isHit = w[this].m_brutal.m_isHitByHidden || Player::objects(w, player).any(isHitByHidden);
        let brutal = &mut w[this].m_brutal;
        (brutal.m_known, brutal.m_unseenPlaces, brutal.m_unsearched, brutal.m_isHitByHidden) = (known, places, pieces, isHit)
    }
    /// Who has taken what from it in the last second. A player sees by whom his soldiers are shot, if the other one can be seen.
    pub fn mourn(w: &mut Now, this: Idx<AISkirmishPlayer>) {
        let (player, me) = (w[this].m_player, w[this].m_playerIndex);
        let before = std::mem::take(&mut w[this].m_brutal.m_own);
        let isOne = |it: &Obj| isSoldierKind(Object::getTemplate(w, *it)) || Object::isKindOf(w, *it, KindOfType::KINDOF_FS_BASE_DEFENSE);
        let own = |it: Obj| {
            let body = Object::getActiveBody(w, it)?;
            let (by, health) = (&w[body].m_lastDamageInfo.in_, w[body].m_currentHealth / w[body].m_maxHealth);
            let isOfEnemy = w.findObjectByID(by.m_sourceID).is_some_and(|by| getRelationship(w, player, by) == Relationship::ENEMIES && isSeen(w, me, by));
            Some(Own { m_id: w.getID(it), m_left: costOf(w, it) * health, m_by: if isOfEnemy { by.m_sourceTemplate } else { ThingTemplateRef::NONE } })
        };
        let mut all: Vec<Own> = Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()).filter(isOne).filter_map(own).collect();
        all.sort_by_key(|it| it.m_id);
        let mut griefs = std::mem::take(&mut w[this].m_brutal.m_griefs);
        griefs.iter_mut().for_each(|it| it.m_taken *= 1.0 - 1.0 / ways::MOURNS());
        griefs.retain(|it| it.m_taken > 10.0);
        // And by what sort of damage: that is what an armor is bought for.
        let mut hurts = std::mem::take(&mut w[this].m_brutal.m_hurts);
        hurts.iter_mut().for_each(|it| it.m_taken *= 1.0 - 1.0 / ways::MOURNS());
        hurts.retain(|it| it.m_taken > 10.0);
        for it in &before {
            let left = all.binary_search_by_key(&it.m_id, |own| own.m_id).map_or(0.0, |i| all[i].m_left);
            let body = w.findObjectByID(it.m_id).and_then(|it| Some((w[it].m_template, Object::getActiveBody(w, it)?)));
            let Some((m_thing, body)) = body.filter(|_| left < it.m_left) else { continue };
            let m_sort = w[body].m_lastDamageInfo.in_.m_damageType.0;
            match hurts.iter_mut().find(|hurt| hurt.m_thing == m_thing && hurt.m_sort == m_sort) {
                Some(hurt) => hurt.m_taken += it.m_left - left,
                None => hurts.push(Hurt { m_thing, m_sort, m_taken: it.m_left - left }),
            }
        }
        for it in &before {
            let now = all.binary_search_by_key(&it.m_id, |own| own.m_id).ok().map(|i| &all[i]);
            let (left, by) = now.map_or((0.0, it.m_by), |now| (now.m_left, now.m_by));
            if left >= it.m_left || by.is_none() || !isSoldierKind(rules(w).thing(by)) {
                continue;
            }
            match griefs.iter_mut().find(|grief| grief.m_thing == by) {
                Some(grief) => grief.m_taken += it.m_left - left,
                None => griefs.push(Grief { m_thing: by, m_taken: it.m_left - left }),
            }
        }
        (w[this].m_brutal.m_own, w[this].m_brutal.m_griefs, w[this].m_brutal.m_hurts) = (all, griefs, hurts)
    }
    /// What is left of supplies, if one of its own sees them. Of those in the dark it knows only that they were there when the game began.
    pub(crate) fn suppliesAt(w: &W, this: Idx<AISkirmishPlayer>, source: Obj) -> Option<i32> {
        let cash = cashIn(w, source)?;
        Some(if isInSight(w, w[this].m_playerIndex, w[source].getPosition()) { cash } else { i32::MAX })
    }
    /// Does this belong to nobody, as far as it knows? Whose it is in the dark it learns when one of its own gets there.
    pub fn seemsNobodys(w: &W, this: Idx<AISkirmishPlayer>, it: Obj) -> bool {
        if isInSight(w, w[this].m_playerIndex, w[it].getPosition()) {
            return getRelationship(w, w[this].m_player, it) == Relationship::NEUTRAL;
        }
        let isOwn = Object::getControllingPlayer(w, it) == Some(w[this].m_player);
        !isOwn && w[this].m_brutal.m_known.binary_search_by_key(&w.getID(it), |known| known.m_id).is_err()
    }
    /// Where the others may begin: a map shows its places to everybody who plays on it.
    pub(crate) fn placesOfOthers(w: &W, this: Idx<AISkirmishPlayer>) -> Vec<Coord3D> {
        let ways = &w.the::<ground::TerrainLogic>().m_waypoints;
        let places = (1..=MOST_PLAYERS).map_while(|i| ways.getWaypointByName(format!("Player_{i}_Start").as_bytes())).map(|i| ways.0[i].m_location);
        let base = w[this].m_baseCenter;
        places.filter(|at| distSqr(at, &base) > 400.0 * 400.0).collect()
    }
}
/// The middles of squares that cover the map, so large that somebody in the middle sees most of one
fn piecesOfMap(w: &W) -> Vec<Coord3D> {
    const SIZE: Real = 300.0;
    let whole = TerrainLogic_getMaximumPathfindExtent(w);
    let middles = |lo: Real, hi: Real| {
        let many = (((hi - lo) / SIZE) as i32 + 1).max(1);
        (0..many).map(move |i| lo + (i as Real + 0.5) * (hi - lo) / many as Real)
    };
    middles(whole.lo.y, whole.hi.y).flat_map(|y| middles(whole.lo.x, whole.hi.x).map(move |x| Coord3D { x, y, z: 0.0 })).collect()
}
/// A thing that one has seen: what its template says it is
pub(crate) fn isKnownAs(w: &W, it: &Sighting, kind: KindOfType) -> bool {
    rules(w).thing(it.m_thing).isKindOf(kind)
}
