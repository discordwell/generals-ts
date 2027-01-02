/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: of AIPlayer.cpp how a computer player builds: what comes next, with which dozer, where there is room, and who does it again when it is lost.

use crate::*;
use damage::*;
use economy::{BuildAssistant, RebuildHoleBehavior, workOf};
use enums::BuildAssistant_LocalLegalToBuildOptions as Options;
use math::basetype::{REAL_TO_INT, RTS};
use math::trig::Sqrt;
use members::members;
use rules::PATHFIND_CELL_SIZE_F;

pub(crate) const FREE_AND_REACHABLE: i32 = Options::CLEAR_PATH.0 | Options::TERRAIN_RESTRICTIONS.0 | Options::NO_OBJECT_OVERLAP.0;

/// The hole that has come out of this building, if it has left one. KINDOF_REBUILD_HOLE
fn holeOf(w: &Now, building: ObjectID) -> Option<Obj> {
    let isIt = |obj: &Obj| holeModule(w, *obj).is_some_and(|hole| w[hole].m_spawnerObjectID == building);
    // Of several the last one counts.
    allLike(w, |it| it.isKindOf(KindOfType::KINDOF_REBUILD_HOLE)).into_iter().rfind(isIt)
}
fn holeModule(w: &W, hole: Obj) -> Option<Idx<RebuildHoleBehavior>> {
    Object::findModule(w, hole)
}
/// Wiggle it a little :) Places around `from`, on the edges of squares that grow until `limit`, two at a time: on the one edge and across from it. `isCoarse`: with twice the steps. A fault of the C++: where it does not stop
/// at both, a good place on the second edge is lost unless it is the last of its row.
pub(crate) fn wiggle(w: &Now, from: &Coord3D, limit: Real, isCoarse: bool, stopsAtBoth: bool, isGood: impl Fn(&W, &Coord3D) -> bool + Sync) -> Option<Coord3D> {
    const CELL: Real = PATHFIND_CELL_SIZE_F;
    /// Near a base that is full it looks at hundreds of places, and each takes a while: so many pairs at a time, on all threads.
    const PAIRS: usize = 16;
    let atOnce = if w.isExact() { 1 } else { PAIRS };
    let more = if isCoarse { CELL } else { 0.0 };
    let mut posOffset: Real = 0.0;
    while posOffset < limit {
        posOffset += 2.0 * more;
        let offset = posOffset / 2.0;
        for isAlongX in [true, false] {
            let (along, across) = if isAlongX { (from.x, from.y) } else { (from.y, from.x) };
            let place = |along, across| if isAlongX { Coord3D { x: along, y: across, z: from.z } } else { Coord3D { x: across, y: along, z: from.z } };
            let edge = across - offset;
            let (mut at, mut pairs) = (along - offset, Vec::new());
            while at <= along + offset {
                at += more;
                pairs.push([place(at, edge), place(at, edge + posOffset)]);
                at += CELL
            }
            let mut last = None;
            for pairs in pairs.chunks(atOnce) {
                let good = w.ask_each(pairs.len(), |w, i| pairs[i].map(|pos| isGood(w, &pos)));
                for ([one, other], [isOneGood, isOtherGood]) in pairs.iter().zip(good) {
                    if isOneGood {
                        return Some(*one);
                    }
                    last = isOtherGood.then_some(*other);
                    if stopsAtBoth && last.is_some() {
                        return last;
                    }
                }
            }
            if last.is_some() {
                return last;
            }
        }
        posOffset += 2.0 * CELL
    }
    None
}

/// adjustToPossibleDestination
fn possibleDestination(w: &mut Now, unit: Obj, mut pos: Coord3D) -> Coord3D {
    if let Some(ai) = w[unit].m_ai {
        let mut w = w.be(unit);
        let set = AIUpdateInterface::getLocomotorSet(&w, w.mine(ai));
        Pathfinder_adjustToPossibleDestination(&mut w, set, &mut pos);
    }
    pos
}

/// Of `allObjects` those of such kinds, in the same order, but for what flies to hit. Of whom each player has is known, so nobody goes over all things of a large battle for the few that are asked for.
pub(crate) fn allLike(w: &W, isLike: impl Fn(&ThingTemplate) -> bool) -> Vec<Obj> {
    let isOne = |it: &Obj| isLike(Object::getTemplate(w, *it)) && !Object::isKindOf(w, *it, KindOfType::KINDOF_PROJECTILE);
    let mut all: Vec<Obj> = Vec::new();
    for player in w.the::<PlayerList>().m_players.iter().copied() {
        let kinds = belongings(w, player).map(|his| his.kinds.iter().map(|kind| rules(w).thing(kind.template)).filter(|it| isLike(it)));
        // Without a list of his kinds one of them may be anything.
        let (hasOne, areBuildings) = kinds.map_or((true, false), |mut kinds| {
            let first = kinds.next();
            (first.is_some(), first.into_iter().chain(kinds).all(|it| it.isKindOf(KindOfType::KINDOF_STRUCTURE)))
        });
        match (hasOne, areBuildings) {
            (false, _) => {}
            (true, true) => all.extend(Player::structures(w, player).filter(isOne)),
            (true, false) => all.extend(Player::objects(w, player).filter(isOne)),
        }
    }
    let all = newestFirst(w, all.into_iter());
    debug_assert!(allObjects(w).filter(isOne).eq(all.iter().copied()));
    all
}
fn newestFirst(w: &W, all: impl Iterator<Item = Obj>) -> Vec<Obj> {
    let mut all: Vec<Obj> = all.collect();
    all.sort_by_key(|obj| std::cmp::Reverse(w.number(*obj)));
    all
}

#[members(BaseBuilding)]
impl AIPlayer {
    /// See if it's time to build another base building.
    pub fn doBaseBuilding(w: &mut Now, this: Idx<AIPlayer>) {
        if !w[w[this].m_player].m_canBuildBase {
            return;
        }
        let passed = stepsOfATurn(w) as i32;
        // See if we are ready to start trying a structure.
        if !w[this].m_readyToBuildStructure {
            let most = Self::isSkirmishAI(w, this).then(|| seconds(w, 3));
            let ai = &mut w[this];
            ai.m_structureTimer -= passed;
            if ai.m_structureTimer <= 0 {
                ai.m_readyToBuildStructure = true;
                ai.m_buildDelay = 0
            }
            if let Some(most) = most {
                ai.m_structureTimer = ai.m_structureTimer.min(most)
            }
        }
        // This timer is to keep from banging on the logic each frame.  If something interesting happens, like a building is added or a unit finished, the timers are shortcut.
        w[this].m_buildDelay -= passed;
        if w[this].m_buildDelay < 1 {
            if w[this].m_readyToBuildStructure {
                match w.down::<AIPlayer, AISkirmishPlayer>(this) {
                    Some(this) => AISkirmishPlayer::processBaseBuilding(w, this),
                    None => Self::processBaseBuilding(w, this),
                }
            }
            // processBaseBuilding may reset m_buildDelay.
            if w[this].m_buildDelay < 1 {
                w[this].m_buildDelay = seconds(w, 2) // check again in 2 seconds.
            }
        }
    }

    /// Refresh base buildings. Scan through list, if a building is missing, rebuild it, unless it's rebuild count is zero.
    pub fn processBaseBuilding(w: &mut Now, this: Idx<AIPlayer>) {
        let player = w[this].m_player;
        for i in 0..w[player].m_pBuildList.len() {
            let Some(bldgPlan) = findTemplate(w, &w[player].m_pBuildList[i].m_templateName) else { continue };
            if let Some(bldg) = Self::lookAfter(w, this, i)
                && hasStatus(w, bldg, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
            {
                // make sure dozer is working on him.
                let dozer = w.findObjectByID(w[bldg].m_builderID).or_else(|| Self::findDozer(w, this, &{ *w[bldg].getPosition() }));
                match dozer.filter(|dozer| w[*dozer].m_ai.is_some()) {
                    Some(dozer) => orderTo(w, dozer, AICommandType::AICMD_RESUME_CONSTRUCTION, bldg, CommandSourceType::CMD_FROM_AI),
                    None => continue,
                }
            }
            if Self::isRecentlyLost(w, this, i) {
                continue;
            }
            // check if this building has any "rebuilds" left
            let info = &w[player].m_pBuildList[i];
            if info.isBuildable() && w.findObjectByID(info.m_objectID).is_none() {
                // dozer-construct the building
                if Self::buildStructureWithDozer(w, this, bldgPlan, i).is_some() {
                    return; // only build one building per delay loop
                }
            }
        }
    }
    /// The building that has been built for this entry, if it still stands and is ours. Where it has gone, or belongs to somebody else, its place is free again, or the hole's that it has left.
    pub fn lookAfter(w: &mut Now, this: Idx<AIPlayer>, i: usize) -> Option<Obj> {
        let player = w[this].m_player;
        let id = w[player].m_pBuildList[i].m_objectID;
        if id == ObjectID::INVALID_ID {
            return None;
        }
        let bldg = w.findObjectByID(id);
        if bldg.is_some_and(|bldg| Object::getControllingPlayer(w, bldg) == Some(player)) {
            return bldg;
        }
        // got destroyed, or, oops, got captured.
        let hole = if bldg.is_none() { holeOf(w, id).map(|hole| w.getID(hole)) } else { None };
        let now = w.getFrame();
        let info = &mut w[player].m_pBuildList[i];
        info.m_objectID = hole.unwrap_or(ObjectID::INVALID_ID);
        info.m_objectTimestamp = now + 1;
        None
    }
    /// this object was built at some time, and got destroyed at or near objectTimestamp. Wait a few seconds before initiating a rebuild.
    pub fn isRecentlyLost(w: &mut Now, this: Idx<AIPlayer>, i: usize) -> bool {
        let (player, now) = (w[this].m_player, w.getFrame());
        let delay = seconds(w, rules(w).TheAIData.m_rebuildDelaySeconds) as u32;
        let info = &mut w[player].m_pBuildList[i];
        if info.m_objectID == ObjectID::INVALID_ID && info.m_objectTimestamp > 0 {
            if info.m_objectTimestamp + delay > now {
                return true;
            }
            info.m_objectTimestamp = 0 // ready to build.
        }
        false
    }
    /// A building has been begun: how long until the next one.
    fn beginStructureTimer(w: &mut Now, this: Idx<AIPlayer>) {
        let data = &rules(w).TheAIData;
        let (money, now) = (w[w[this].m_player].m_money.countMoney(), w.getFrame());
        let mut timer = REAL_TO_INT(data.m_structureSeconds * stepsPerSecond(w) as Real);
        if money < data.m_resourcesPoor as u32 {
            timer = REAL_TO_INT(timer as Real / data.m_structuresPoorMod)
        } else if money > data.m_resourcesWealthy as u32 {
            timer = REAL_TO_INT(timer as Real / data.m_structuresWealthyMod)
        }
        let ai = &mut w[this];
        (ai.m_readyToBuildStructure, ai.m_structureTimer, ai.m_frameLastBuildingBuilt) = (false, timer, now)
    }

    /// inst-construct the building
    pub fn buildStructureNow(w: &mut Now, this: Idx<AIPlayer>, bldgPlan: ThingTemplateRef, i: usize) -> Option<Obj> {
        let player = w[this].m_player;
        let info = w[player].m_pBuildList[i].clone();
        let bldg = BuildAssistant::buildObjectNow(w, None, bldgPlan, &info.m_location, info.m_angle, player)?;
        // store the object with the build order
        let (id, now) = (w.getID(bldg), w.getFrame());
        let entry = &mut w[player].m_pBuildList[i];
        (entry.m_objectID, entry.m_objectTimestamp) = (id, now + 1); // has to be non-zero, so just add 1.
        Self::finish(w, this, i, bldg);
        Some(bldg)
    }
    /// It stands: what the list says of it holds now.
    fn finish(w: &mut Now, this: Idx<AIPlayer>, i: usize, bldg: Obj) {
        let info = w[w[this].m_player].m_pBuildList[i].clone();
        // updateObjValuesFromMapProperties with these four
        if let Some(more) = w[bldg].m_more {
            w[more].m_name = info.m_buildingName.clone()
        }
        // A closed fault: a building of the computer that is shot at while it is built is whole when it is finished.
        if let Some(body) = Object::getActiveBody(w, bldg).filter(|_| !w.isOptimized()) {
            ActiveBody::setInitialHealth(w, bldg, body, info.m_health)
        }
        let unsellable = ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_UNSELLABLE.0 as u8;
        if info.m_unsellable {
            w[bldg].m_scriptStatus |= unsellable
        } else {
            w[bldg].m_scriptStatus &= !unsellable
        }
        // clear the under construction status
        Object::endConstruction(w, bldg);
        // UnderConstruction just cleared, so update our upgrades
        if !RTS::GENERALS() {
            Object_updateUpgradeModules(w, bldg)
        }
        ScriptEngine_addObjectToCache(w, bldg);
        ScriptEngine_runObjectScript(w, &info.m_script, Some(bldg));
        Self::checkForSupplyCenter(w, this, i, bldg)
    }

    /// Our dozer goes there and builds it. None: it does not work now.
    pub fn buildStructureWithDozer(w: &mut Now, this: Idx<AIPlayer>, bldgPlan: ThingTemplateRef, i: usize) -> Option<Obj> {
        let player = w[this].m_player;
        let (mut pos, angle) = (w[player].m_pBuildList[i].m_location, w[player].m_pBuildList[i].m_angle);
        let dozer = Self::findDozer(w, this, &pos)?;
        // Check available funds.
        if w[player].m_money.countMoney() < ThingTemplate::calcCostToBuild(w, bldgPlan, Some(player)) as u32 {
            return None;
        }
        pos.z += TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND);
        w[dozer].m_ai?;
        let isLegal = |w: &W, pos: &Coord3D, options: i32| {
            BuildAssistant::isLocationLegalToBuild(w, pos, bldgPlan, angle, options, Some(dozer), Some(player)) == LegalBuildCode::LBC_OK
        };
        // If there's enemy units or structures, don't build/rebuild.
        if !isLegal(w, &pos, Options::NO_ENEMY_OBJECT_OVERLAP.0) {
            return None;
        }
        // validate the the position to build at is valid
        if !isLegal(w, &pos, FREE_AND_REACHABLE) {
            let isSkirmish = Self::isSkirmishAI(w, this);
            let limit = if isSkirmish { 120.0 } else { 10.0 } * PATHFIND_CELL_SIZE_F;
            if let Some(better) = wiggle(w, &pos, limit, isSkirmish, false, |w, pos| isLegal(w, pos, FREE_AND_REACHABLE)) {
                pos = better
            } // or where we meant to: no enemy stands there.
        }
        // A computer's dozer that cannot drive there is there.
        if !Pathfinder_canReach(w, dozer, w[dozer].getPosition(), &pos) {
            setPosition(&mut w.be(dozer), &pos)
        }
        let bldg = BuildAssistant::buildObjectNow(w, Some(dozer), bldgPlan, &pos, angle, player)?;
        // store the object with the build order
        let (id, now) = (w.getID(bldg), w.getFrame());
        let info = &mut w[player].m_pBuildList[i];
        (info.m_objectID, info.m_objectTimestamp, info.m_underConstruction) = (id, now + 1, true); // Has to be non-zero, so add 1.
        info.decrementNumRebuilds();
        Self::beginStructureTimer(w, this);
        Some(bldg)
    }

    /// Invoked when a structure I am building is finished building.
    pub fn onStructureProduced(w: &mut Now, this: Idx<AIPlayer>, bldg: Obj) {
        // Cause the update queues & selection to happen immediately.
        (w[this].m_teamDelay, w[this].m_buildDelay) = (0, 0);
        let (player, id) = (w[this].m_player, w.getID(bldg));
        // Find the info building this.
        if let Some(i) = w[player].m_pBuildList.iter().position(|info| info.m_objectID == id) {
            w[player].m_pBuildList[i].m_underConstruction = false;
            return Self::finish(w, this, i, bldg);
        }
        // Look in build list & see if this is spawned from a hole.
        let isFromHole = |info: &BuildListInfo| {
            let isSame = findTemplate(w, &info.m_templateName).is_some_and(|plan| rules(w).isEquivalentTo(plan, w[bldg].m_template));
            let hole = w.findObjectByID(info.m_objectID).filter(|it| isSame && Object::isKindOf(w, *it, KindOfType::KINDOF_REBUILD_HOLE));
            hole.and_then(|hole| holeModule(w, hole)).is_some_and(|hole| w[hole].m_reconstructingID == id)
        };
        if let Some(i) = w[player].m_pBuildList.iter().position(isFromHole) {
            w[player].m_pBuildList[i].m_objectID = id
        }
    }

    // ---- dozers

    /// Finds a dozer that isn't building or collecting resources: the nearest idle one, or else one that does something else. When we have none at all, one is ordered.
    pub fn findDozer(w: &mut Now, this: Idx<AIPlayer>, pos: &Coord3D) -> Option<Obj> {
        let (player, repairDozer) = (w[this].m_player, w[this].m_repairDozer);
        let (mut dozer, mut closest, mut needDozer) = (None, None::<(Obj, Real)>, true);
        for obj in newestFirst(w, Player::workers(w, player).filter(|obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_DOZER))) {
            let Some(work) = workOf(w, obj) else { continue };
            let isFree = !work.isAnyTaskPending();
            // Since workers can be dozers, hmmm.... If it is gathering supplies, don't steal it. And don't steal the repair dozer.
            if isFree && Object::getSupplyTruckAI(w, obj).is_some_and(|truck| isGathering(w, truck)) || w.getID(obj) == repairDozer {
                continue;
            }
            needDozer = false; // dozer exists, may be busy.
            if work.isTaskPending(DozerTask::DOZER_TASK_BUILD) {
                continue; // already building.
            }
            if !isFree {
                dozer = dozer.or(Some(obj)); // we'll take one doing stuff.
                continue;
            }
            dozer = Some(obj); // prefer an idle dozer
            // Got a good one, track closest.
            let distSqr = distSqr(pos, w[obj].getPosition());
            if closest.is_none_or(|(_, best)| distSqr < best) {
                closest = Some((obj, distSqr))
            }
        }
        if needDozer {
            Self::queueDozer(w, this)
        }
        closest.map(|(obj, _)| obj).or(dozer)
    }
    /// All things of a player in the order of the original's list of all: the newest first
    pub fn allOwn(w: &W, player: Idx<Player>) -> Vec<Obj> {
        newestFirst(w, Player::objects(w, player))
    }
    /// Checks to see if we're building a dozer.
    pub fn dozerInQueue(w: &W, this: Idx<AIPlayer>) -> bool {
        // GLA dozers (workers) are also resource gatherers, so make sure it isn't a gatherer. jba.
        let isDozer = |order: &WorkOrder| !order.m_isResourceGatherer && rules(w).thing(order.m_thing).isKindOf(KindOfType::KINDOF_DOZER);
        w[this].m_teamBuildQueue.iter().any(|team| team.m_workOrders.iter().any(isDozer))
    }
    /// Queues up a dozer, if some building can make one.
    pub fn queueDozer(w: &mut Now, this: Idx<AIPlayer>) {
        if Self::dozerInQueue(w, this) {
            return;
        }
        let player = w[this].m_player;
        // If we need a dozer, turn on unit building for a moment.
        let canBuildUnits = std::mem::replace(&mut w[player].m_canBuildUnits, true);
        if let Some((thing, _)) = Self::findMaker(w, this, KindOfType::KINDOF_DOZER, true) {
            // Put in front of queue.
            let order = WorkOrder { m_thing: thing, m_required: true, ..Default::default() };
            Self::queueOne(w, this, order);
            Self::startTraining(w, this, 0, 0)
        }
        w[player].m_canBuildUnits = canBuildUnits
    }
    /// What of this kind some building of ours can make, and the building. The original goes through all templates, the newest first.
    pub fn findMaker(w: &mut Now, this: Idx<AIPlayer>, kind: KindOfType, busyOK: bool) -> Option<(ThingTemplateRef, Obj)> {
        rules(w).thingsOfKind(kind).iter().rev().find_map(|&thing| Self::findFactory(w, this, thing, busyOK).map(|factory| (thing, factory)))
    }

    // ---- bridges and other buildings that a script wants repaired

    pub fn repairStructure(w: &mut Now, this: Idx<AIPlayer>, structure: ObjectID) {
        let Some(body) = w.findObjectByID(structure).and_then(|it| Object::getActiveBody(w, it)) else { return };
        // If the structure is not noticably damaged, don't bother.
        if w[body].m_curDamageState == BodyDamageType::BODY_PRISTINE {
            return;
        }
        let ai = &mut w[this];
        let count = ai.m_structuresInQueue as usize;
        if ai.m_structuresToRepair[..count].contains(&structure) || count == ai.m_structuresToRepair.len() {
            return;
        }
        ai.m_structuresToRepair[count] = structure;
        ai.m_structuresInQueue += 1
    }
    fn nextToRepair(w: &mut Now, this: Idx<AIPlayer>) {
        let ai = &mut w[this];
        let count = ai.m_structuresInQueue as usize;
        ai.m_structuresToRepair.copy_within(1..count, 0);
        ai.m_structuresInQueue -= 1
    }
    /// Do per frame work (if any) repairing bridges.
    pub fn updateBridgeRepair(w: &mut Now, this: Idx<AIPlayer>) {
        if w[this].m_structuresInQueue == 0 {
            return;
        }
        // Check once a second.
        w[this].m_bridgeTimer -= stepsOfATurn(w) as i32;
        if w[this].m_bridgeTimer > 0 {
            return;
        }
        w[this].m_bridgeTimer = seconds(w, 1);
        let bridge = loop {
            if w[this].m_structuresInQueue == 0 {
                return;
            }
            match w.findObjectByID(w[this].m_structuresToRepair[0]) {
                Some(bridge) => break bridge,
                None => Self::nextToRepair(w, this),
            }
        };
        // Got a bridge to repair.
        let repair = |w: &mut Now, dozer: Obj| {
            orderTo(w, dozer, AICommandType::AICMD_REPAIR, bridge, CommandSourceType::CMD_FROM_AI);
            w[this].m_dozerIsRepairing = true
        };
        if w[this].m_repairDozer == ObjectID::INVALID_ID {
            w[this].m_dozerIsRepairing = false;
            // Need a dozer.
            if w[this].m_dozerQueuedForRepair {
                return; // we're waiting for one.
            }
            let pos = *w[bridge].getPosition();
            let Some(dozer) = Self::findDozer(w, this, &pos) else {
                Self::queueDozer(w, this);
                w[this].m_dozerQueuedForRepair = true;
                return;
            };
            (w[this].m_repairDozer, w[this].m_repairDozerOrigin) = (w.getID(dozer), *w[dozer].getPosition());
            return repair(w, dozer);
        }
        let Some(dozer) = w.findObjectByID(w[this].m_repairDozer) else {
            (w[this].m_repairDozer, w[this].m_bridgeTimer) = (ObjectID::INVALID_ID, 0); // we got killed.
            return; // Just try to find a dozer next frame.
        };
        let Some(work) = workOf(w, dozer) else { return };
        if w[this].m_dozerIsRepairing {
            if work.isAnyTaskPending() {
                return; // dozer should be working on the bridge.
            }
            // should be done repairing.
            if Object::getActiveBody(w, bridge).is_some_and(|body| w[body].m_curDamageState == BodyDamageType::BODY_PRISTINE) {
                // we're done.
                Self::nextToRepair(w, this);
                w[this].m_dozerIsRepairing = false;
                if w[this].m_structuresInQueue == 0 {
                    // Go home.
                    let home = if w[this].m_baseCenterSet { w[this].m_baseCenter } else { w[this].m_repairDozerOrigin };
                    let home = possibleDestination(w, dozer, home);
                    return moveTo(w, dozer, &home);
                }
            }
        }
        repair(w, dozer)
    }

    // ---- where the base lies

    /// Find any things that build stuff & add them to the build list.  Then build any initially built buildings.
    pub fn newMap(w: &mut Now, this: Idx<AIPlayer>) {
        if let Some(this) = w.down::<AIPlayer, AISkirmishPlayer>(this) {
            return AISkirmishPlayer::newMap(w, this);
        }
        let player = w[this].m_player;
        let first = w[player].m_pBuildList.len();
        // Add any factories placed to the build list.
        for obj in Self::allOwn(w, player) {
            if economy::ProductionUpdate::of(w, obj).is_some() {
                let info = BuildListInfo {
                    m_objectID: w.getID(obj),
                    m_templateName: Object::getTemplate(w, obj).getName().clone(),
                    m_location: *w[obj].getPosition(),
                    m_angle: w[obj].getOrientation(),
                    ..Default::default()
                };
                w[player].m_pBuildList.insert(0, info)
            }
        }
        Self::computeCenterAndRadiusOfBase(w, this);
        // The C++ goes on from the entry that was the first before these came.
        let added = w[player].m_pBuildList.len() - first;
        Self::buildInitially(w, this, added)
    }
    /// Build any with the initially built flag.
    pub fn buildInitially(w: &mut Now, this: Idx<AIPlayer>, first: usize) {
        let player = w[this].m_player;
        for i in first..w[player].m_pBuildList.len() {
            let Some(bldgPlan) = findTemplate(w, &w[player].m_pBuildList[i].m_templateName) else { continue };
            if w[player].m_pBuildList[i].m_isInitiallyBuilt {
                Self::buildStructureNow(w, this, bldgPlan, i);
            } else {
                w[player].m_pBuildList[i].incrementNumRebuilds() // the initial build in the normal build list consumes a rebuild, so add one.
            }
        }
    }
    /// Find the center of the base and the radius of buildings.
    pub fn computeCenterAndRadiusOfBase(w: &mut Now, this: Idx<AIPlayer>) {
        let plans = |info: &BuildListInfo| {
            findTemplate(w, &info.m_templateName).map(|plan| (info.m_location, rules(w).thing(plan).m_geometryInfo.getBoundingCircleRadius()))
        };
        let all: Vec<(Coord3D, Real)> = w[w[this].m_player].m_pBuildList.iter().filter_map(plans).collect();
        let (mut x, mut y) = all.iter().fold((0.0, 0.0), |(x, y): (Real, Real), (pos, _)| (x + pos.x, y + pos.y));
        if !all.is_empty() {
            (x, y) = (x / all.len() as Real, y / all.len() as Real)
        }
        let mut maxRadSqr: Real = 0.0;
        for (pos, radius) in &all {
            let (dx, dy) = ((pos.x - x).abs() + radius * 0.4, (pos.y - y).abs() + radius * 0.4);
            let radSqr = dx * dx + dy * dy;
            if radSqr > maxRadSqr {
                maxRadSqr = radSqr
            }
        }
        let ai = &mut w[this];
        (ai.m_baseCenterSet, ai.m_baseCenter.x, ai.m_baseCenter.y) = (!all.is_empty(), x, y);
        ai.m_baseRadius = Sqrt(maxRadSqr)
    }
}
