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

//! Translated to Rust and changed: of AIPlayer.cpp the supplies: who gathers where, which warehouse comes next, what is built beside it, and whether it is safe there.

use crate::*;
use economy::{BuildAssistant, SupplyCenterDockUpdate, SupplyWarehouseDockUpdate};
use enums::BuildAssistant_LocalLegalToBuildOptions as Options;
use math::basetype::RTS;
use members::members;
use rules::PATHFIND_CELL_SIZE_F;
use text::AsciiString;

pub(crate) const SUPPLY_CENTER_CLOSE_DIST: Real = 20.0 * PATHFIND_CELL_SIZE_F;

/// Somebody who carries supplies, and his AI
type Truck = (Obj, Idx<AIUpdateInterface>);
fn trucksOf(w: &W, player: Idx<Player>) -> Vec<Truck> {
    let harvesters = Player::objects(w, player).filter(|obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_HARVESTER));
    harvesters.filter_map(|obj| Some((obj, Object::getSupplyTruckAI(w, obj)?))).collect()
}
/// He goes to and fro with supplies, or has been told to.
pub(crate) fn isGathering(w: &W, truck: Idx<AIUpdateInterface>) -> bool {
    SupplyTruckInterface::isCurrentlyFerryingSupplies(w, truck) || SupplyTruckInterface::isForcedIntoWantingState(w, truck)
}
/// Note - although this is the ai, we are sending in CMD_FROM_PLAYER. This causes the dock object to stick in the docking interface.
/// The supply truck ai issues dock commands, and they become confused. Thus, player.  jba.  ;(
pub(crate) fn sendTo(w: &mut Now, truck: Obj, dock: Obj) {
    orderTo(w, truck, AICommandType::AICMD_DOCK, dock, CommandSourceType::CMD_FROM_PLAYER)
}
/// The money that lies in a warehouse. None: it is none.
pub(crate) fn cashIn(w: &W, source: Obj) -> Option<i32> {
    SupplyWarehouseDockUpdate::of(w, source).map(|warehouse| w[warehouse].m_boxesStored.wrapping_mul(rules(w).TheGlobalData.m_baseValuePerSupplyBox))
}
/// What of this kind stands close to it, in the sense of supplies
pub(crate) fn findCloseBy(w: &W, it: Obj, kind: KindOfType, isWanted: impl Fn(Obj) -> bool) -> Option<Obj> {
    let radius = SUPPLY_CENTER_CLOSE_DIST + w[it].m_geometryInfo.getBoundingCircleRadius();
    let allow = |obj: Obj| Object::isKindOf(w, obj, kind) && isWanted(obj) && !isOffMap(w, obj);
    getClosestObject(w, Around::Pos(*w[it].getPosition()), radius, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, allow).map(|(obj, _)| obj)
}

#[members(Supplies)]
impl AIPlayer {
    /// See if the building is a supply center, and see how many supply trucks we want.
    pub fn checkForSupplyCenter(w: &mut Now, this: Idx<AIPlayer>, i: usize, bldg: Obj) {
        // if it is a supply center, I must have boxes
        if SupplyCenterDockUpdate::of(w, bldg).is_none() {
            return;
        }
        let (player, difficulty) = (w[this].m_player, w[this].m_difficulty);
        let side = rules(w).TheAIData.m_sideInfo.iter().find(|it| it.m_side == w[player].m_side);
        let desiredGatherers = side.map_or(0, |side| match difficulty {
            GameDifficulty::DIFFICULTY_EASY => side.m_easy,
            GameDifficulty::DIFFICULTY_NORMAL => side.m_normal,
            GameDifficulty::DIFFICULTY_HARD | GameDifficulty::DIFFICULTY_BRUTAL => side.m_hard,
            _ => 0,
        });
        let info = &mut w[player].m_pBuildList[i];
        // get a freebie with the supply depots.
        (info.m_isSupplyBuilding, info.m_currentGatherers, info.m_desiredGatherers) = (true, -1, desiredGatherers + 1)
    }

    /// Queue up a supply truck to be built, where one is missing, and send those who have nothing to do.
    pub fn queueSupplyTruck(w: &mut Now, this: Idx<AIPlayer>) {
        // GLA dozers (workers) are also resource gatherers, so make sure it isn't a worker. jba.
        if Self::growth(w, this).is_some() {
            Self::forgetWhoHasCome(w, this)
        }
        if w[this].m_teamBuildQueue.iter().any(|team| team.m_workOrders.iter().any(|order| order.m_isResourceGatherer)) {
            return; // already building a supply truck.
        }
        let player = w[this].m_player;
        let totalHarvesters = trucksOf(w, player).len() as i32;
        for i in 0..w[player].m_pBuildList.len() {
            let info = &w[player].m_pBuildList[i];
            if !info.m_isSupplyBuilding {
                continue;
            }
            let (desiredGatherers, center) = (info.m_desiredGatherers, w.findObjectByID(info.m_objectID));
            if info.m_currentGatherers >= desiredGatherers {
                // Check & see if any have died. don't consider rebuild holes.
                if let Some(center) = center.filter(|center| !Object::isKindOf(w, *center, KindOfType::KINDOF_REBUILD_HOLE)) {
                    Self::countGatherers(w, this, i, center)
                }
                continue;
            }
            // See if we have any "loose" harvesters (cause my supply center got nuked.)
            // This thinks he is a gatherer, but doesn't have a preferred dock id.
            let isLoose = |(_, truck): &Truck| w.findObjectByID(SupplyTruckInterface::getPreferredDockID(w, *truck)).is_none() && isGathering(w, *truck);
            if let Some(center) = center
                && let Some((truck, _)) = trucksOf(w, player).into_iter().find(isLoose)
            {
                w[player].m_pBuildList[i].m_currentGatherers += 1;
                return sendTo(w, truck, center);
            }
            // Not in the C++: who grows has more than three places.
            let places = if Self::growth(w, this).is_some() { w[player].m_pBuildList.iter().filter(|it| it.m_isSupplyBuilding).count() as i32 } else { 0 };
            if totalHarvesters >= desiredGatherers.wrapping_mul(places.max(3)) {
                continue; // we got lotsa gatherers.
            }
            // If we need a supply truck thingy, turn on unit building for a moment.
            let canBuildUnits = std::mem::replace(&mut w[player].m_canBuildUnits, true);
            if let Some((thing, factory)) = Self::findMaker(w, this, KindOfType::KINDOF_HARVESTER, false) {
                // we can build one.
                let order = WorkOrder { m_thing: thing, m_required: true, m_isResourceGatherer: true, ..Default::default() };
                Self::queueOne(w, this, order);
                if w[player].m_pBuildList[i].m_currentGatherers == -1 {
                    // First one is automatic. jba.
                    w[this].m_teamBuildQueue[0].m_workOrders[0].m_factoryID = w.getID(factory);
                    w[player].m_pBuildList[i].m_currentGatherers = 0
                } else {
                    Self::startTraining(w, this, 0, 0)
                }
            }
            w[player].m_canBuildUnits = canBuildUnits
        }
    }
    /// Not in the C++. The first gatherer comes with the supply center, and an order waits for him. When he has come out before it was written down it waits for ever, and as long as it waits no other one is ordered: a base of one whole game
    /// had two gatherers in place of twelve. So one that waits for a factory which makes nobody goes after half a minute.
    pub(crate) fn forgetWhoHasCome(w: &mut Now, this: Idx<AIPlayer>) {
        let now = w.getFrame();
        let isVain = |team: &TeamInQueue| {
            let order = team.m_workOrders.iter().find(|order| order.m_isResourceGatherer && order.m_numCompleted < order.m_numRequired);
            let factory = order.and_then(|order| w.findObjectByID(order.m_factoryID));
            let makesNobody = factory.and_then(|it| economy::ProductionUpdate::of(w, it)).is_some_and(|it| w[it].m_productionCount == 0);
            makesNobody && team.m_frameStarted + (seconds(w, 30) as u32) < now
        };
        if let Some(at) = w[this].m_teamBuildQueue.iter().position(isVain) {
            let vain = w[this].m_teamBuildQueue.remove(at);
            Self::drop(w, vain)
        }
    }
    /// Not in the C++, for Brutal: each who gathers belongs to one of its supply centers that still have something to fetch, and goes to the one that has the fewest when his own is gone or empty. How many each wants and has is counted
    /// anew each time.
    pub fn lookAfterGatherers(w: &mut Now, this: Idx<AIPlayer>) {
        let player = w[this].m_player;
        let hasSupplies = |center: Obj| {
            let isFull = |source| cashIn(w, source).is_some_and(|cash| cash > 0) && getRelationship(w, player, source) != Relationship::ENEMIES;
            findCloseBy(w, center, KindOfType::KINDOF_SUPPLY_SOURCE, isFull).is_some()
        };
        let centers: Vec<(usize, Obj)> = (0..w[player].m_pBuildList.len())
            .filter_map(|i| Some((i, w.findObjectByID(w[player].m_pBuildList[i].m_objectID).filter(|it| SupplyCenterDockUpdate::of(w, *it).is_some())?)))
            .filter(|(_, center)| !hasStatus(w, *center, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && hasSupplies(*center))
            .collect();
        let side = rules(w).TheAIData.m_sideInfo.iter().find(|it| it.m_side == w[player].m_side);
        // One more at each center has to wait for his turn: that pays only where he costs little.
        let price = Self::findMaker(w, this, KindOfType::KINDOF_HARVESTER, true).map_or(0, |(thing, _)| rules(w).thing(thing).m_buildCost);
        let wanted = side.map_or(3, |side| side.m_hard) + if f32::from(price) <= ways::CHEAP() { ways::TRUCKS() as i32 } else { 0 };
        for info in &mut w[player].m_pBuildList {
            (info.m_isSupplyBuilding, info.m_desiredGatherers, info.m_currentGatherers) = (false, 0, 0)
        }
        for (i, _) in &centers {
            let info = &mut w[player].m_pBuildList[*i];
            (info.m_isSupplyBuilding, info.m_desiredGatherers) = (true, wanted)
        }
        let mut loose = Vec::new();
        for (obj, truck) in trucksOf(w, player) {
            // A worker who builds is no gatherer.
            if Object::isKindOf(w, obj, KindOfType::KINDOF_DOZER) && !isGathering(w, truck) {
                continue;
            }
            let his = SupplyTruckInterface::getPreferredDockID(w, truck);
            match centers.iter().find(|(_, center)| w.getID(*center) == his) {
                Some((i, _)) => w[player].m_pBuildList[*i].m_currentGatherers += 1,
                None => loose.push(obj),
            }
        }
        for truck in loose {
            let Some(&(i, center)) = centers.iter().min_by_key(|(i, _)| (w[player].m_pBuildList[*i].m_currentGatherers, *i)) else { return };
            w[player].m_pBuildList[i].m_currentGatherers += 1;
            sendTo(w, truck, center)
        }
    }
    /// One more who gathers, where he can be trained now
    pub fn queueGatherer(w: &mut Now, this: Idx<AIPlayer>) {
        if let Some((thing, _)) = Self::findMaker(w, this, KindOfType::KINDOF_HARVESTER, false) {
            let order = WorkOrder { m_thing: thing, m_required: true, m_isResourceGatherer: true, ..Default::default() };
            Self::queueOne(w, this, order);
            Self::startTraining(w, this, 0, 0)
        }
    }
    /// See how many harvesters we have servicing this supply src, as long as there are supplies near it.
    fn countGatherers(w: &mut Now, this: Idx<AIPlayer>, i: usize, center: Obj) {
        let player = w[this].m_player;
        let isOthers = |obj| Object::getControllingPlayer(w, obj) != Some(player);
        let Some(source) = findCloseBy(w, center, KindOfType::KINDOF_SUPPLY_SOURCE, isOthers) else { return }; // No supplies.
        if cashIn(w, source).is_some_and(|cash| cash <= 0 || getRelationship(w, player, source) == Relationship::ENEMIES) {
            return;
        }
        // Ok, it has supplies available near it.
        Self::checkForSupplyCenter(w, this, i, center);
        let mut curGatherers = 0;
        for (obj, truck) in trucksOf(w, player) {
            if SupplyTruckInterface::getPreferredDockID(w, truck) == w.getID(center) {
                curGatherers += 1;
                if !SupplyTruckInterface::isCurrentlyFerryingSupplies(w, truck) {
                    sendTo(w, obj, center)
                }
            }
        }
        w[player].m_pBuildList[i].m_currentGatherers = curGatherers
    }
    /// Of onUnitProduced: assign to a supply depot.
    pub fn assignGatherer(w: &mut Now, this: Idx<AIPlayer>, truck: Obj) {
        let player = w[this].m_player;
        for i in 0..w[player].m_pBuildList.len() {
            let info = &w[player].m_pBuildList[i];
            if info.m_isSupplyBuilding
                && info.m_desiredGatherers > 0
                && info.m_desiredGatherers > info.m_currentGatherers
                && let Some(center) = w.findObjectByID(info.m_objectID)
            {
                w[player].m_pBuildList[i].m_currentGatherers += 1;
                sendTo(w, truck, center)
            }
        }
    }

    // ---- where there are supplies

    /// Find a supply center we haven't built a supply depot near yet.
    pub fn findSupplyCenter(w: &mut Now, this: Idx<AIPlayer>, mut minimumCash: i32) -> Option<Obj> {
        let (player, base) = (w[this].m_player, w[this].m_baseCenter);
        let enemyCenter = Self::getAiEnemy(w, this).map(|enemy| middle(&getPlayerStructureBounds(w, enemy)));
        let isWarehouse = |obj: &Obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_STRUCTURE) && Object::isKindOf(w, *obj, KindOfType::KINDOF_SUPPLY_SOURCE);
        // Among many the next free one is mostly the second one of a neighbour, where it is never safe, and the original would look at no other. So what lies nearer to the base of anybody who lives is his.
        let others = if isManyPlayers(w) { Self::basesOfOthers(w, player) } else { Vec::new() };
        let isFree = |obj: &Obj| {
            let pos = w[*obj].getPosition();
            others.iter().all(|other| distSqr(pos, other) >= distSqr(pos, &base))
                && (others.is_empty() || Self::isLocationSafe(w, this, pos, w[*obj].m_template))
        };
        let all: Vec<(Obj, i32)> = allObjects(w).filter(isWarehouse).filter(isFree).filter_map(|obj| Some((obj, cashIn(w, obj)?))).collect();
        loop {
            let mut best = None::<(Obj, Real)>;
            for &(obj, availableCash) in &all {
                if availableCash < minimumCash || getRelationship(w, player, obj) == Relationship::ENEMIES {
                    continue;
                }
                // Make sure we don't have a supply center near it. Only find your own units.
                let isMine = |it| Object::getControllingPlayer(w, it) == Some(player);
                if findCloseBy(w, obj, KindOfType::KINDOF_CASH_GENERATOR, isMine).is_some() {
                    continue; // We already have a supply center.
                }
                let pos = w[obj].getPosition();
                let fromBase = distSqr(pos, &base);
                // make sure this isn't closer to our enemy than us.
                // closer than 60/40 to enemy than to us, probably not a good candidate for expansion.
                if enemyCenter.is_some_and(|enemy| fromBase as f64 * 0.4 > (distSqr(pos, &enemy) * 0.6) as f64) {
                    continue;
                }
                if best.is_none_or(|(_, dist)| dist > fromBase) {
                    best = Some((obj, fromBase))
                }
            }
            minimumCash /= 2;
            if best.is_some() || minimumCash <= 100 {
                return best.map(|(obj, _)| obj);
            }
        }
    }
    /// Where all others live who still have something: a computer where it began, a person as the original counts it, in the middle of his buildings.
    pub(crate) fn basesOfOthers(w: &W, me: Idx<Player>) -> Vec<Coord3D> {
        let others =
            w.the::<PlayerList>().m_players.iter().copied().filter(|player| *player != me && w[*player].m_isPlayableSide && Player::hasAnyObjects(w, *player));
        others.map(|player| w[player].m_ai.map_or_else(|| middle(&getPlayerStructureBounds(w, player)), |ai| w[ai].m_baseCenter)).collect()
    }
    /// Build a supply center near a supply source with minimumCash or more resources. Or what defends it, if it makes no money.
    pub fn buildBySupplies(w: &mut Now, this: Idx<AIPlayer>, minimumCash: i32, thingName: &AsciiString) {
        let Some(thing) = findTemplate(w, thingName) else { return };
        let template = rules(w).thing(thing);
        let makesMoney = template.isKindOf(KindOfType::KINDOF_CASH_GENERATOR);
        let best = Self::findSupplyCenter(w, this, minimumCash);
        // Build by the current warehouse.
        let current = w.findObjectByID(w[this].m_curWarehouseID).filter(|_| !makesMoney);
        let Some(warehouse) = current.or(best) else { return };
        let (player, at) = (w[this].m_player, *w[warehouse].getPosition());
        // offset back towards the base. Or it's probably a defensive structure - build towards the enemy.
        let (away, radius) = if makesMoney {
            (w[this].m_baseCenter, 3.0 * PATHFIND_CELL_SIZE_F)
        } else {
            let Some(enemy) = ScriptEngine_getSkirmishEnemyPlayer(w) else { return };
            (middle(&getPlayerStructureBounds(w, enemy)), w[warehouse].m_geometryInfo.getBoundingCircleRadius())
        };
        let mut location = towards(&at, &away, radius);
        let angle = template.m_placementViewAngle;
        if !Self::isFree(w, this, thing, &location, angle) {
            let isGood = |w: &W, pos: &Coord3D| isLegal(w, player, thing, pos, angle, FREE_AND_REACHABLE);
            if let Some(better) = wiggle(w, &location, 2.0 * SUPPLY_CENTER_CLOSE_DIST, false, !RTS::GENERALS(), isGood) {
                location = better
            }
        }
        location.z = 0.0; // All build list locations are ground relative.
        Self::addToPriorityBuildList(w, this, thingName, &location, angle);
        w[this].m_curWarehouseID = w.getID(warehouse)
    }
    /// A place for it near this one. A fault of the C++: where the place itself is good it finds none.
    pub fn calcClosestConstructionZoneLocation(w: &Now, this: Idx<AIPlayer>, thing: ThingTemplateRef, location: &Coord3D) -> Option<Coord3D> {
        let (player, angle) = (w[this].m_player, rules(w).thing(thing).m_placementViewAngle);
        if Self::isFree(w, this, thing, location, angle) {
            return None;
        }
        wiggle(w, location, 2.0 * SUPPLY_CENTER_CLOSE_DIST, false, false, |w, pos| isLegal(w, player, thing, pos, angle, FREE_AND_REACHABLE))
    }
    fn isFree(w: &W, this: Idx<AIPlayer>, thing: ThingTemplateRef, pos: &Coord3D, angle: Real) -> bool {
        isLegal(w, w[this].m_player, thing, pos, angle, Options::NO_OBJECT_OVERLAP.0)
    }
    /// Build a specific building nearest specified team.
    pub fn buildSpecificBuildingNearestTeam(w: &mut Now, this: Idx<AIPlayer>, thingName: &AsciiString, team: Idx<Team>) {
        let Some(thing) = findTemplate(w, thingName) else { return };
        // From the team's location, find the most valid build location.
        let Some(location) = Team::getEstimateTeamPosition(w, team) else { return };
        if let Some(pos) = Self::calcClosestConstructionZoneLocation(w, this, thing, &location) {
            let angle = rules(w).thing(thing).m_placementViewAngle;
            Self::addToPriorityBuildList(w, this, thingName, &Coord3D { z: 0.0, ..pos }, angle)
        }
    }
    /// Player::addToPriorityBuildList
    pub fn addToPriorityBuildList(w: &mut Now, this: Idx<AIPlayer>, templateName: &AsciiString, pos: &Coord3D, angle: Real) {
        // Build once.
        let info = BuildListInfo {
            m_templateName: templateName.clone(),
            m_location: *pos,
            m_angle: angle,
            m_priorityBuild: true,
            m_numRebuilds: 1,
            m_isExtra: true,
            ..Default::default()
        };
        let player = w[this].m_player;
        w[player].m_pBuildList.insert(0, info)
    }

    // ---- is it safe there?

    /// Guard supply center
    pub fn guardSupplyCenter(w: &mut Now, this: Idx<AIPlayer>, team: Idx<Team>, minSupplies: i32) {
        w[this].m_supplySourceAttackCheckFrame = 0; // force check.
        let attacked = if Self::isSupplySourceAttacked(w, this) { w.findObjectByID(w[this].m_attackedSupplyCenter) } else { None };
        let Some(warehouse) = attacked.or_else(|| Self::findSupplyCenter(w, this, minSupplies)) else { return };
        // It's probably a defensive move - position towards the enemy.
        let Some(enemy) = ScriptEngine_getSkirmishEnemyPlayer(w) else { return };
        let radius = w[warehouse].m_geometryInfo.getBoundingCircleRadius() * 0.8;
        let location = towards(w[warehouse].getPosition(), &middle(&getPlayerStructureBounds(w, enemy)), radius);
        let group: Vec<Obj> = w[team].m_members.iter().rev().copied().collect();
        if !group.is_empty() {
            AIGroup_groupGuardPosition(w, &group, &location, GuardMode::GUARDMODE_NORMAL, CommandSourceType::CMD_FROM_SCRIPT)
        }
    }
    /// Is a supply source attacked?
    pub fn isSupplySourceAttacked(w: &mut Now, this: Idx<AIPlayer>) -> bool {
        // don't scan more often than every 10 seconds. A closed fault: it takes frames for seconds.
        let SCAN_RATE = if w.isOptimized() { frames(w, 300) } else { frames(w, 10) };
        let curFrame = w.getFrame();
        if curFrame == 0 {
            w[this].m_supplySourceAttackCheckFrame = SCAN_RATE;
            return false; // can't be attacked on first frame.
        }
        w[this].m_attackedSupplyCenter = ObjectID::INVALID_ID;
        let player = w[this].m_player;
        // haven't been attacked recently.
        if curFrame < w[this].m_supplySourceAttackCheckFrame || w[player].m_attackedFrame + SCAN_RATE < curFrame {
            return false;
        }
        w[this].m_supplySourceAttackCheckFrame = curFrame + SCAN_RATE;
        let kinds = bitflags::KindOfMaskType::of([KindOfType::KINDOF_CASH_GENERATOR, KindOfType::KINDOF_DOZER, KindOfType::KINDOF_HARVESTER]);
        let isAttacked = |obj: &Obj| {
            // A body that was never damaged has 0xffffffff here, and the sum starts again at 0: in the first frames it counts as attacked.
            let isRecent = |body: Idx<ActiveBody>| !w[body].m_lastDamageInfo.out.m_noEffect && w[body].m_lastDamageTimestamp.wrapping_add(SCAN_RATE) > curFrame;
            Object::isAnyKindOf(w, *obj, kinds) && Object::getActiveBody(w, *obj).is_some_and(isRecent)
        };
        let attacked = Player::objects(w, player).find(isAttacked);
        if let Some(obj) = attacked {
            w[this].m_attackedSupplyCenter = w.getID(obj) // winner.
        }
        attacked.is_some()
    }
    /// Is the nearest supply source safe?
    pub fn isSupplySourceSafe(w: &mut Now, this: Idx<AIPlayer>, minSupplies: i32) -> bool {
        // it's safe cause it doesn't exist.
        Self::findSupplyCenter(w, this, minSupplies).is_none_or(|warehouse| Self::isLocationSafe(w, this, w[warehouse].getPosition(), w[warehouse].m_template))
    }
    /// Is this location safe for building this thing? No enemy is near, but for those who gather and build.
    pub fn isLocationSafe(w: &W, this: Idx<AIPlayer>, pos: &Coord3D, thing: ThingTemplateRef) -> bool {
        if StandInPlayer::buildsAllTheSame(w, this, pos) {
            return true;
        }
        let player = w[this].m_player;
        let radius = rules(w).TheAIData.m_supplyCenterSafeRadius + rules(w).thing(thing).m_geometryInfo.getBoundingCircleRadius();
        let isDanger = |obj: Obj| {
            let isHidden = hasStatus(w, obj, ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
                && !hasStatus(w, obj, ObjectStatusTypes::OBJECT_STATUS_DETECTED)
                && !hasStatus(w, obj, ObjectStatusTypes::OBJECT_STATUS_DISGUISED);
            let worker = bitflags::KindOfMaskType::of([KindOfType::KINDOF_HARVESTER, KindOfType::KINDOF_DOZER]);
            getRelationship(w, player, obj) == Relationship::ENEMIES
                && !w[obj].isEffectivelyDead()
                && !isHidden
                && !Object::isAnyKindOf(w, obj, worker)
                && isSignificant(w, obj)
        };
        getClosestObject(w, Around::Pos(*pos), radius, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, isDanger).is_none()
    }
}
/// PartitionFilterInsignificantBuildings: a building that no side builds counts when somebody is in it.
fn isSignificant(w: &W, obj: Obj) -> bool {
    if !Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE) || Object::isFactionStructure(w, obj) {
        return true;
    }
    let isManned = |contain: Idx<OpenContain>| ContainModuleInterface::isGarrisonable(w, contain.up()) && !w[contain].m_containList.is_empty();
    w[obj].m_contain.is_none_or(isManned)
}
pub(crate) fn isLegal(w: &W, player: Idx<Player>, thing: ThingTemplateRef, pos: &Coord3D, angle: Real, options: i32) -> bool {
    BuildAssistant::isLocationLegalToBuild(w, pos, thing, angle, options, None, Some(player)) == LegalBuildCode::LBC_OK
}
/// So far from `at` in the direction of `there`
pub(crate) fn towards(at: &Coord3D, there: &Coord3D, radius: Real) -> Coord3D {
    let mut offset = math::basetype::Coord2D::new(at.x - there.x, at.y - there.y);
    offset.normalize();
    Coord3D { x: at.x - offset.x * radius, y: at.y - offset.y * radius, z: at.z }
}
