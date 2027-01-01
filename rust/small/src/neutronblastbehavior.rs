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

//! Translated to Rust and changed: NeutonBlastBehavior.cpp (the original's spelling) and NeutronBlastBehavior.h: when it dies, soldiers around it die too, and vehicles stand there without a driver.

use crate::defaultTeam;
use damage::ObjectDamage;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct NeutronBlastBehavior : UpdateModule, version 1 {

    }
}
class!(NeutronBlastBehavior = classes::NEUTRON_BLAST_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl NeutronBlastBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|_, _| UPDATE_SLEEP_FOREVER),
        // On death, perform the Neutron Blast!!
        onDie: Some(|w, this, _| {
            let (Some(me), d) = (w.owner::<_, Object>(this), data::<NeutronBlastBehaviorModuleData>(w, this)) else { return };
            let isHit = |it: Obj| {
                it != me
                    && !w[it].isEffectivelyDead()
                    && w[it].isOffMap() == w[me].isOffMap()
                    && (d.m_isAffectAirborne || !Object::isKindOf(w, it, KindOfType::KINDOF_AIRCRAFT) && !w[it].isAirborneTarget())
                    // Check for allies and quick exit if we are not suppose to hurt our own.
                    && (d.m_affectAllies || Object::getRelationship(w, me, it) != Relationship::ALLIES)
                    && !isTruce(w, me, it)
            };
            let center = Around::Pos(*w[me].getPosition());
            for (it, _) in iterateObjectsInRange(w, center, d.m_blastRadius, DistanceCalculationType::FROM_CENTER_2D, isHit) {
                Self::neutronBlastToObject(w, it)
            }
        }),
        ..ModuleClass::of::<Self>()
    };

    fn neutronBlastToObject(w: &mut Now, obj: Obj) {
        // Kill if object is infantry
        if Object::isKindOf(w, obj, KindOfType::KINDOF_INFANTRY) {
            Object::kill(w, obj)
        }
        // Kill all contained if it is a container
        if let Some(contain) = w[obj].m_contain {
            ContainModuleInterface::killAllContained(w, contain)
        }
        // Kill pilots of vehicles
        if !Object::isKindOf(w, obj, KindOfType::KINDOF_VEHICLE) || Object::isKindOf(w, obj, KindOfType::KINDOF_DRONE) {
            return;
        }
        // If the vehicle is a combat bike, kill the whole thing
        if Object::isKindOf(w, obj, KindOfType::KINDOF_CLIFF_JUMPER) {
            return Object::kill(w, obj);
        }
        // Just kill the pilot of the vehicle. Make it unmanned, so units can easily check the ability to "take control of it"
        Object_setDisabledUntil(w, obj, DisabledType::DISABLED_UNMANNED, object::FOREVER);
        AIUpdateInterface_aiIdle(w, obj, CommandSourceType::CMD_FROM_AI);
        GameLogic_deselectObject(w, obj);
        // Convert it to the neutral team so it renders gray giving visual representation that it is unmanned.
        let team = defaultTeam(w, NEUTRAL_PLAYER);
        Object_setTeam(w, obj, team)
    }
}
