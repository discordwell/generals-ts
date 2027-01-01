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

//! Translated to Rust and changed: HijackerUpdate.cpp and HijackerUpdate.h: allows hijacker to keep with his hijacked vehicle (though hidden) until it dies, then to become a hijacker once more.

use crate::{RIDING, findTemplate};
use ai::AIUpdateInterfaceMembers;
use bitflags::ObjectStatusMaskType;
use damage::ExperienceTrackerMembers;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct HijackerUpdate : UpdateModule, version 1 {
        m_targetID: ObjectID = ObjectID::INVALID_ID, save;
        m_ejectPos: Coord3D, save;
        m_update: bool, save;
        m_isInVehicle: bool, save;
        m_wasTargetAirborne: bool, save;
    }
}
class!(HijackerUpdate = classes::HIJACKER_UPDATE, private, is UpdateModule BehaviorModule);

impl HijackerUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), ..ModuleClass::of::<Self>() };

    pub fn getInto(w: &mut Now, this: Idx<Self>, target: Obj) {
        let m_targetID = w.getID(target);
        let it = &mut w[this];
        (it.m_targetID, it.m_isInVehicle, it.m_update) = (m_targetID, true, true)
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        if !w[this].m_update {
            return UPDATE_SLEEP_NONE;
        }
        if !w[this].m_isInVehicle {
            w[this].m_wasTargetAirborne = false;
            return UPDATE_SLEEP_NONE;
        }
        let me = w.me().idx();
        // If hijacker has hijacked a vehicle, he needs to move along with it... Continually reset position of hijacker to match the position of the target.
        if let Some(target) = w.findObjectByID(w[this].m_targetID) {
            let pos = *w[target].getPosition();
            setPosition(w, &pos);
            w[this].m_wasTargetAirborne = Object::isSignificantlyAboveTerrain(w, target);
            w[this].m_ejectPos = pos;
            // So, if while I am driving this American war vehicle, I gain skill points, I get to keep them when I wreck the vehicle
            let [jacker, his] = [me, target].map(|it| w[it].m_experienceTracker.m_currentLevel);
            if jacker != his {
                let highestLevel = if his.0 > jacker.0 { his } else { jacker };
                let who = if jacker == highestLevel { target } else { me };
                w.then(rank::ORDER, who, move |w| ExperienceTracker::setVeterancyLevel(w, who, highestLevel))
            }
            return UPDATE_SLEEP_NONE;
        }
        // the car we have been "driving" is dead now, and has safely ejected us. We won't come back here until and unless we have hijacked another vehicle
        let (wasAirborne, ejectPos) = (w[this].m_wasTargetAirborne, w[this].m_ejectPos);
        let parachute = findTemplate(w, &data::<HijackerUpdateModuleData>(w, this.idx()).m_parachuteName);
        let it = &mut w[this];
        (it.m_targetID, it.m_isInVehicle, it.m_update, it.m_wasTargetAirborne) = (ObjectID::INVALID_ID, false, false, false);
        let mine = w.me();
        w[mine].m_status.clear_BitFlags(ObjectStatusMaskType::of(RIDING));
        w.then(rank::MAKE, me, move |w| {
            // so it is time to unhide ourselves and be a pedestrian hijacker again
            PartitionManager_registerObject(w, me);
            if let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)) {
                AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI)
            }
            if !wasAirborne || parachute.is_none() {
                return;
            }
            let team = w[me].m_team;
            let container = TheThingFactory_newObject(w, parachute, team);
            setPosition(&mut w.be(container), &ejectPos);
            if let Some(contain) = w[container].m_contain.filter(|contain| ContainModuleInterface::isValidContainerFor(w, *contain, me, true)) {
                ContainModuleInterface::addToContain(w, contain, me)
            }
        });
        UPDATE_SLEEP_NONE
    }
}
