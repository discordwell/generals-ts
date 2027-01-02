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

//! Translated to Rust and changed: SupplyWarehouseDockUpdate.cpp, SupplyCenterDockUpdate.cpp, ResourceGatheringManager.cpp and of ActionManager.cpp canTransferSuppliesAt: boxes, where they are fetched, and what they are worth.

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use math::real::toInt;
use object::*;
use players::*;
use world::{Idx, Now, W};

impl SupplyWarehouseDockUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let boxes = data::<SupplyWarehouseDockUpdateModuleData>(w, this).m_startingBoxesData;
            w[own::<Self>(this)].m_boxesStored = boxes
        }),
        onObjectCreated: Some(|w, this| Self::show(w, own(this))),
        update: Some(|w, this| updateDock(w, this.cast())),
        loadPostProcess: Some(|w, this| {
            loadPostProcessDock(w, this);
            Self::show(w, own(this))
        }),
        dock: Some(&DockInterface { action: |w, this, docker, _| Self::action(w, this.cast(), docker), setDockCrippled: Self::setDockCrippled, ..DOCK }),
        ..ModuleClass::of::<Self>()
    };

    pub fn of(w: &W, object: Obj) -> Option<Idx<SupplyWarehouseDockUpdate>> {
        w[object].m_behaviors.iter().find_map(|module| module.down())
    }
    fn action(w: &mut Now, this: Idx<SupplyWarehouseDockUpdate>, docker: Obj) -> bool {
        if w[this].m_boxesStored == 0 {
            return false;
        }
        let us = buildingOf(w, this.up());
        // Make sure that the docker is at least reasonably close to the dock. Basically, one bounding diameter of space or less between us.
        let diameter = w[docker].m_geometryInfo.m_boundingCircleRadius * 2.0;
        if getDistanceSquared(w, docker, us, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D) > diameter * diameter {
            // Make it twitch a little.
            let range = (0.4 * PATHFIND_CELL_SIZE_F) as i32;
            let at = *w[docker].getPosition();
            let newPos = Coord3D { x: at.x + w.int(-range, range) as Real, y: at.y + w.int(-range, range) as Real, z: at.z };
            setPosition(&mut w.be(docker), &newPos);
            return false; // not close enough.
        }
        // so the docker sees that I am shy by one box (or empty) from within his gainOneBox()
        w[this].m_boxesStored -= 1;
        let left = w[this].m_boxesStored;
        if !Object::getSupplyTruckAI(w, docker).is_some_and(|truck| SupplyTruckInterface::gainOneBox(w, truck, left)) {
            w[this].m_boxesStored += 1; // take it back, since there was noone to gain the box
            return false;
        }
        if left == 0 && data::<SupplyWarehouseDockUpdateModuleData>(w, this).m_deleteWhenEmpty {
            TheGameLogic_destroyObject(w, us);
            return false; // Yer done.  And so am I.
        }
        Self::show(w, this);
        true
    }
    fn show(w: &mut Now, this: Idx<Self>) {
        let (us, boxes) = (buildingOf(w, this.up()), w[this].m_boxesStored);
        showLoad(w, us, boxes > 0)
    }
    fn setDockCrippled(w: &mut Now, this: Idx<DockUpdate>, setting: bool) {
        // At this level, Crippling means I kill any activeDocker between enter and exit.
        if let Some(victim) = w.findObjectByID(w[this].m_activeDocker).filter(|_| setting) {
            if !w[this].m_dockerInside {
                // he was between Approach and Enter.  Lucky guy.  Tell him to stop, but then remind him that he wants to try again later
                AIUpdateInterface_aiIdle(w, victim, CommandSourceType::CMD_FROM_AI);
                if let Some(truck) = Object::getSupplyTruckAI(w, victim) {
                    SupplyTruckInterface::setForceWantingState(w, truck, true)
                }
            } else if !isUsingAirborneLocomotor(&w.be(victim)) {
                Object_kill(w, victim)
            }
        }
        w[this].m_dockCrippled = setting
    }
    /// A script can tell us our set value, and we need to figure out the boxes needed to provide that.
    pub fn setCashValue(w: &mut Now, this: Idx<SupplyWarehouseDockUpdate>, cashValue: i32) {
        let each = rules(w).TheGlobalData.m_baseValuePerSupplyBox;
        w[this].m_boxesStored = toInt((cashValue as Real / each as Real).ceil());
        Self::show(w, this)
    }
}

impl SupplyCenterDockUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| updateDock(w, this.cast())),
        loadPostProcess: Some(loadPostProcessDock),
        dock: Some(&DockInterface { action: |w, this, docker, _| Self::action(w, this.cast(), docker), ..DOCK }),
        ..ModuleClass::of::<Self>()
    };

    pub fn of(w: &W, object: Obj) -> Option<Idx<SupplyCenterDockUpdate>> {
        w[object].m_behaviors.iter().find_map(|module| module.down())
    }
    /// All boxes at once
    fn action(w: &mut Now, this: Idx<SupplyCenterDockUpdate>, docker: Obj) -> bool {
        let us = buildingOf(w, this.up());
        let (Some(truck), Some(player)) = (Object::getSupplyTruckAI(w, docker), Object::getControllingPlayer(w, us)) else { return false };
        // A closed fault: whoever captures the centre is paid by the trucks that stand at it.
        if w.isOptimized() && Object::getControllingPlayer(w, docker) != Some(player) {
            return false;
        }
        let mut value = 0;
        while SupplyTruckInterface::loseOneBox(w, truck) {
            value += rules(w).TheGlobalData.m_baseValuePerSupplyBox; // getSupplyBoxValue
        }
        // Add money boost from upgrades that give extra money
        let boost = SupplyTruckInterface::getUpgradedSupplyBoost(w, truck);
        value += boost;
        if value > 0 {
            Money::deposit(w, player, value as u32);
            ScoreKeeper::addMoneyEarned(w, player, value);
            showDone(w, Done::Paid, docker, Some(us), value);
            if data::<SupplyCenterDockUpdateModuleData>(w, this).m_grantTemporaryStealthFrames > 0
                && w[us].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
            {
                let frames = data::<SupplyCenterDockUpdateModuleData>(w, this).m_grantTemporaryStealthFrames;
                hideForAWhile(w, docker, frames)
            }
        }
        false
    }
}

/// ActionManager::canTransferSuppliesAt. Unlike the other commands, this one is allowed in the fog, but not where his player has never been.
pub fn canTransferSuppliesAt(w: &W, obj: Obj, transferDest: Obj) -> bool {
    let isFinished = |it: Obj| !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
    let Some(truck) = Object::getSupplyTruckAI(w, obj) else { return false };
    if w[transferDest].isEffectivelyDead() || !isFinished(obj) || !isFinished(transferDest) || w[transferDest].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD)
    {
        return false;
    }
    let (warehouse, center) = (SupplyWarehouseDockUpdate::of(w, transferDest), SupplyCenterDockUpdate::of(w, transferDest));
    let isEmpty = warehouse.is_some_and(|it| w[it].m_boxesStored == 0 || Object::getRelationship(w, transferDest, obj) == Relationship::ENEMIES);
    let isForeign =
        center.is_some() && (SupplyTruckInterface::getNumberBoxes(w, truck) == 0 || Object::getPlayerIndex(w, transferDest) != Object::getPlayerIndex(w, obj));
    let isUnknown = || {
        Object::getControllingPlayer(w, obj).map(|player| &w[player]).is_some_and(|player| {
            player.m_playerType == PlayerType::PLAYER_HUMAN
                && Object_getShroudedStatus(w, transferDest, player.m_playerIndex) == ObjectShroudStatus::OBJECTSHROUD_SHROUDED
        })
    };
    (warehouse.is_some() || center.is_some()) && !isEmpty && !isForeign && SupplyTruckInterface::isAvailableForSupplying(w, truck) && !isUnknown()
}

/// computeRelativeCost: how far it is for him, if he can go there at all
fn relativeCost(w: &W, truck: Obj, dock: Obj) -> Option<Real> {
    let isOpen =
        canTransferSuppliesAt(w, truck, dock) && Object::getDockUpdateInterface(w, dock).is_some_and(|it| DockInterface::isClearToApproach(w, it, truck));
    isOpen.then(|| getDistanceSquared(w, truck, dock, DistanceCalculationType::FROM_CENTER_3D))
}
/// ResourceGatheringManager::findBestSupplyWarehouse and findBestSupplyCenter: the dock that a player has told him, or the nearest one
pub fn findBestDock(w: &W, truck: Obj, isWarehouse: bool) -> Option<Obj> {
    let (ai, player) = (Object::getSupplyTruckAI(w, truck)?, Object::getControllingPlayer(w, truck)?);
    let isOne = |dock: Obj| if isWarehouse { SupplyWarehouseDockUpdate::of(w, dock).is_some() } else { SupplyCenterDockUpdate::of(w, dock).is_some() };
    // If remotely okay, let User win.
    let preferred = w.findObjectByID(SupplyTruckInterface::getPreferredDockID(w, ai));
    if let Some(dock) = preferred.filter(|dock| isOne(*dock) && relativeCost(w, truck, *dock).is_some()) {
        return Some(dock);
    }
    // Design wants a harvester to give up and return to base if it is "too far" to the warehouse. There is no distance max on Centers.
    let far = SupplyTruckInterface::getWarehouseScanDistance(w, ai);
    let all = if isWarehouse { &w[player].m_supplyWarehouses } else { &w[player].m_supplyCenters };
    let costs = all.iter().filter_map(|id| w.findObjectByID(*id)).filter_map(|dock| Some((dock, relativeCost(w, truck, dock)?)));
    let nearest = |best: Option<(Obj, Real)>, it: (Obj, Real)| if best.is_none_or(|best| it.1 < best.1) { Some(it) } else { best };
    costs.filter(|(_, cost)| !isWarehouse || *cost < far * far).fold(None, nearest).map(|(dock, _)| dock)
}
/// Of findBestSupplyWarehouse and findBestSupplyCenter: whoever looks for one strikes those off his player's list that are gone.
pub fn forgetGoneDocks(w: &mut W, truck: Obj, isWarehouse: bool) {
    let Some(player) = Object::getControllingPlayer(w, truck) else { return };
    let all = if isWarehouse { &w[player].m_supplyWarehouses } else { &w[player].m_supplyCenters };
    if all.iter().all(|id| w.findObjectByID(*id).is_some()) {
        return;
    }
    w.then(rank::COUNT, player, move |w| {
        let all = if isWarehouse { &w[player].m_supplyWarehouses } else { &w[player].m_supplyCenters };
        let left = all.iter().copied().filter(|id| w.findObjectByID(*id).is_some()).collect();
        *(if isWarehouse { &mut w[player].m_supplyWarehouses } else { &mut w[player].m_supplyCenters }) = left
    })
}
/// Every player hears of every warehouse and every center. SupplyWarehouseCreate and SupplyCenterCreate call it.
pub fn addSupplyDock(w: &mut Now, dock: Obj, isWarehouse: bool) {
    let id = w.getID(dock);
    for player in w.the::<PlayerList>().m_players.clone() {
        let player = &mut w[player];
        if isWarehouse { player.m_supplyWarehouses.push(id) } else { player.m_supplyCenters.push(id) }
    }
}

/// Whoever leaves a hidden supply center is hidden for a while too. Only grant temporary stealth to the default stealth update. It's possible that another type of stealth was granted... like the GPS scrambler. We want that to take precedence.
pub(crate) fn hideForAWhile(w: &mut Now, it: Obj, frames: u32) {
    if let Some(stealth) = w[it].m_stealth
        && (w[stealth].m_framesGranted > 0 || !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_CAN_STEALTH))
    {
        StealthUpdate_receiveGrant(w, it, true, frames)
    }
}

/// Of W3DModelDraw::updateDrawModuleSupplyStatus: with boxes it is another model. How many of a pile are seen is the picture's.
pub(crate) fn showLoad(w: &mut Now, it: Obj, isLoaded: bool) {
    w[it].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_CARRYING, isLoaded)
}
