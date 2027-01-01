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

//! Translated to Rust and changed: of QueueProductionExitUpdate.cpp and QueueProductionExitUpdate.h what a module has and what the original saves of it.

use crate::*;
use ai::AIUpdateInterfaceMembers;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use moving::PhysicsBehaviorMembers;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct QueueProductionExitUpdate : UpdateModule, version 1 {
        /// When this hits zero, I can exit again
        m_currentDelay: u32, save;
        /// Where units should move to after they have reached the "natural" rally point
        m_rallyPoint: Coord3D, save;
        /// Only move to the rally point if this is true
        m_rallyPointExists: bool, save;
        /// I can think of myself as ready when the previous guy is this far away.
        m_creationClearDistance: Real, save;
        /// how many times must I still override the delay timer
        m_currentBurstCount: u32, save;
    }
}
class!(QueueProductionExitUpdate = classes::QUEUE_PRODUCTION_EXIT_UPDATE, private, is UpdateModule BehaviorModule);

impl QueueProductionExitUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let burst = data::<QueueProductionExitUpdateModuleData>(w, this).m_initialBurst;
            w[own::<Self>(this)].m_currentBurstCount = burst
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        exit: Some(&Self::EXIT),
        ..ModuleClass::of::<Self>()
    };
    const EXIT: ExitInterface = ExitInterface {
        reserveDoorForExit: |w, this, _, _| if w[own::<Self>(this)].isFreeToExit() { ExitDoorType::DOOR_1 } else { ExitDoorType::DOOR_NONE_AVAILABLE },
        exitObjectViaDoor: |w, this, newObj, _| Self::exitObjectViaDoor(w, own(this), newObj),
        exitObjectByBudding: |w, this, newObj, budHost| Self::exitObjectByBudding(w, own(this), newObj, budHost),
        setRallyPoint: |w, this, pos| {
            let this = &mut w[own::<Self>(this)];
            (this.m_rallyPoint, this.m_rallyPointExists) = (*pos, true)
        },
        getRallyPoint: |w, this| w[own::<Self>(this)].m_rallyPointExists.then_some(w[own::<Self>(this)].m_rallyPoint),
        getNaturalRallyPoint: |w, this, offset| {
            Some(naturalRallyPoint(w, buildingOf(w, this), &data::<QueueProductionExitUpdateModuleData>(w, this).m_naturalRallyPoint, offset))
        },
        getExitPosition: |w, this| Some(placeOf(w, buildingOf(w, this), &data::<QueueProductionExitUpdateModuleData>(w, this).m_unitCreatePoint)),
        ..ExitInterface::ALWAYS
    };

    fn isFreeToExit(&self) -> bool {
        self.m_currentBurstCount > 0 || self.m_currentDelay == 0
    }
    /// This update needs to decide when we are again free to exit something
    pub fn update(w: &mut W, this: Mine<QueueProductionExitUpdate>) -> SleepTime {
        let this = &mut w[this];
        this.m_currentDelay = if this.isFreeToExit() { 0 } else { this.m_currentDelay - 1 };
        UPDATE_SLEEP_NONE
    }

    fn exitObjectViaDoor(w: &mut Now, this: Idx<QueueProductionExitUpdate>, newObj: Obj) {
        let (md, building) = (data::<QueueProductionExitUpdateModuleData>(w, this), buildingOf(w, this.up()));
        let mut at = placeOf(w, building, &md.m_unitCreatePoint);
        let ground = getGroundHeight(w, at.x, at.y);
        let creationInAir = at.z != ground;
        // make sure the point is on the terrain
        if creationInAir && !md.m_allowAirborneCreationData {
            at.z = ground
        }
        let angle = w[building].getOrientation();
        putInto(w, newObj, &at, angle);
        // Objects that are created in the air from producers that are in the air get a kick that will make their starting speed equal mine.
        if let (Some(mine), Some(its), true) = (w[building].m_physics, w[newObj].m_physics, creationInAir) {
            const STARTING_PITCH_COEFF: Real = 0.04;
            let velocity = w[mine].m_vel;
            let mut w = w.be(newObj);
            let physics = w.mine(its);
            let mass = PhysicsBehavior::getMass(&w, physics);
            PhysicsBehavior::applyMotiveForce(&mut w, physics, &Coord3D { x: velocity.x * mass, y: velocity.y * mass, z: velocity.z * mass });
            let pitchRate = data::<PhysicsBehaviorModuleData>(&w, its).m_centerOfMassOffset * STARTING_PITCH_COEFF;
            w[physics].setPitchRate(pitchRate)
        }

        let mut to = naturalRallyPoint(w, building, &md.m_naturalRallyPoint, true);
        Pathfinder_snapPosition(&w.be(newObj), &mut to);
        let mut exitPath = vec![to];
        if w[this].m_rallyPointExists {
            let rallyPoint = w[this].m_rallyPoint;
            withRallyPoint(w, newObj, &mut exitPath, rallyPoint)
        } else {
            // Double the destination to keep redguards from stacking.
            exitPath.push(to)
        }
        sendOut(w, newObj, exitPath, building);
        Self::hasLetOut(w, this)
    }
    fn hasLetOut(w: &mut Now, this: Idx<QueueProductionExitUpdate>) {
        let delay = data::<QueueProductionExitUpdateModuleData>(w, this).m_exitDelayData;
        let this = &mut w[this];
        this.m_currentDelay = delay;
        this.m_currentBurstCount = this.m_currentBurstCount.saturating_sub(1) // fewer and fewer units to burst
    }
    fn exitObjectByBudding(w: &mut Now, this: Idx<QueueProductionExitUpdate>, newObj: Obj, budHost: Option<Obj>) {
        // the host that somebody has provided for us, or we need to just copy the host object
        let host = budHost.unwrap_or(buildingOf(w, this.up()));
        let (at, angle, layer) = (*w[host].getPosition(), w[host].getOrientation(), w[host].m_layer);
        let mut him = w.be(newObj);
        setPosition(&mut him, &at);
        setOrientation(&mut him, angle);
        if budHost.is_some() {
            w[newObj].m_layer = layer
        }
        // This causes the formation to break like billard balls: I cant stay here, if somebody else is here
        let mut him = w.be(newObj);
        if let Some(ai) = him[newObj].m_ai.map(|ai| him.mine(ai)) {
            let at = *him[newObj].getPosition();
            AIUpdateInterface::aiMoveToPosition(&mut him, ai, &at, CommandSourceType::CMD_FROM_AI)
        }
        Self::hasLetOut(w, this)
    }
}
