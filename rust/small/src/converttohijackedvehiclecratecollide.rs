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

//! Translated to Rust and changed: ConvertToHijackedVehicleCrateCollide.cpp and its head: a hijacker gets into an enemy's vehicle, and it is his. Out of a vehicle that lets its driver out he comes again when it dies (HijackerUpdate).

use crate::*;
use ai::AIUpdateInterfaceMembers;
use bitflags::ObjectStatusMaskType;
use damage::{EjectPilotDie, ExperienceTrackerMembers};
use economy::{WorkerAIUpdate, cancelTask};
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ConvertToHijackedVehicleCrateCollide : CrateCollide, version 1 {

    }
}
class!(ConvertToHijackedVehicleCrateCollide = classes::CONVERT_TO_HIJACKED_VEHICLE_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

/// What he is while he sits in it: nobody can choose or touch him.
pub const RIDING: [ObjectStatusTypes; 3] =
    [ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS, ObjectStatusTypes::OBJECT_STATUS_MASKED, ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE];

impl ConvertToHijackedVehicleCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface =
        CrateCollideInterface { isValidToExecute: Self::isValidToExecute, executeCrateBehavior: Self::executeCrateBehavior, kind: |_, _| CrateKind::HIJACK };

    fn isValidToExecute(w: &W, this: Idx<BehaviorModule>, other: Obj) -> bool {
        let is = |kind| Object::isKindOf(w, other, kind);
        // can't hijack a dead vehicle, planes and boats. Patch 1.03 -- Prevent hijackers from being able to hijack battle buses, and drones.
        if !CrateCollide::isValidToExecute(w, this, other)
            || w[other].isEffectivelyDead()
            || is(KindOfType::KINDOF_AIRCRAFT)
            || is(KindOfType::KINDOF_BOAT)
            || !RTS::GENERALS() && (is(KindOfType::KINDOF_IMMUNE_TO_CAPTURE) || is(KindOfType::KINDOF_DRONE))
            // oops, sorry, I'll jack the next one.
            || w[other].testStatus(ObjectStatusTypes::OBJECT_STATUS_HIJACKED)
            // Only hijack enemy objects
            || w.owner(this).is_none_or(|me| Object::getRelationship(w, me, other) != Relationship::ENEMIES)
        {
            return false;
        }
        // Allow empty transports to be hijacked. dustin sez: do not jack vehicles that may carry hostile passengers
        !is(KindOfType::KINDOF_TRANSPORT) || w[other].m_contain.is_none_or(|contain| ContainModuleInterface::getContainCount(w, contain) == 0)
    }

    fn executeCrateBehavior(w: &mut Now, _: Idx<BehaviorModule>, other: Obj) -> bool {
        let me = w.me().idx();
        if !CrateCollide::isGoalOf(w, me, other) {
            return false;
        }
        infiltration(w, other);
        // Before the actual defection takes place, play the "vehicle stolen" EVA event if the local player is the victim!
        evaTo(w, other, EvaMessage::EVA_VehicleStolen);
        if let Some(player) = Object::getPlayerIndex(w, me) {
            let team = defaultTeam(w, player);
            Object_setTeam(w, other, team)
        }
        w[other].setStatus(ObjectStatusTypes::OBJECT_STATUS_HIJACKED, true); // I claim this car in the name of the GLA
        {
            let mut w = w.be(other);
            if let Some(targetAI) = w[other].m_ai.map(|ai| w.mine(ai)) {
                let pos = *w[other].getPosition();
                AIUpdateInterface::aiMoveToPosition(&mut w, targetAI, &pos, CommandSourceType::CMD_FROM_AI);
                AIUpdateInterface::aiIdle(&mut w, targetAI, CommandSourceType::CMD_FROM_AI);
                // Just in case this target is a dozer, lets make him stop al his dozer tasks, like building and repairing, so the previous owner does not benefit from these tasks
                for task in (0..DozerTask::DOZER_NUM_TASKS.0).map(DozerTask) {
                    if let Some(dozer) = targetAI.idx().down::<economy::DozerAIUpdate>() {
                        let dozer = w.mine(dozer);
                        cancelTask(&mut w, dozer, task)
                    } else if let Some(worker) = targetAI.idx().down::<WorkerAIUpdate>() {
                        let worker = w.mine(worker);
                        cancelTask(&mut w, worker, task)
                    }
                }
            }
        }
        sound(w, &"HijackDriver".as_bytes().into());
        // In order to make things easier for the designers, we are going to transfer the hijacker's name to the car... so the designer can control the car with their scripts.
        ScriptEngine_transferObjectName(w, me, other);
        let [jacker, target] = [me, other].map(|it| w[it].m_experienceTracker.m_currentLevel);
        let highestLevel = if target.0 > jacker.0 { target } else { jacker };
        // Only Generals shows it and plays the sound.
        let set = if RTS::GENERALS() { ExperienceTracker::setVeterancyLevel } else { ExperienceTracker::setVeterancyLevelUnseen };
        set(w, me, highestLevel);
        set(w, other, highestLevel);

        let targetCanEject = w[other].m_behaviors.iter().any(|module| module.down::<EjectPilotDie>().is_some());
        if !targetCanEject {
            return true;
        }
        // I we have made it this far, we are going to ride in this vehicle for a while
        if let Some(hijackerUpdate) = Object::findModule::<HijackerUpdate>(w, me) {
            HijackerUpdate::getInto(w, hijackerUpdate, other);
            w[me].m_status.set_BitFlags(ObjectStatusMaskType::of(RIDING))
        }
        // By setting him to idle, we will prevent him from entering the target after this gets called.
        AIUpdateInterface_aiIdle(w, me, CommandSourceType::CMD_FROM_AI);
        // This is kinda special... we will endow our new ride with our vision and shroud range, since we are driving
        CrateCollide::lendSight(w, other);
        // remove rider from partition manager. Whoever is masked is not seen either.
        PartitionManager_unRegisterObject(w, me);
        // By returning false, we will not remove the object (Hijacker)
        false
    }
}
