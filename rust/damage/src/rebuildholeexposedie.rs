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

//! Translated to Rust and changed: RebuildHoleExposeDie.cpp: a building of the GLA leaves a hole when it dies.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct RebuildHoleExposeDie : DieModule, version 1 {

    }
}
class!(RebuildHoleExposeDie = classes::REBUILD_HOLE_EXPOSE_DIE, private, is DieModule BehaviorModule);

impl RebuildHoleExposeDie {
    pub const MODULE: ModuleClass = ModuleClass { onDie: Some(Self::onDie), ..ModuleClass::of::<Self>() };
    /// A building dies and leaves a hole, out of which somebody comes who builds it again.
    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        let Some(us) = whoDies(w, this, damageInfo) else { return };
        let data = data::<RebuildHoleExposeDieModuleData>(w, this);
        // if we are being constructed from either the first time or from a hole reconstruction we do not "spawn" a hole object
        let isSomebodys = Object::getControllingPlayer(w, us).is_some_and(|player| w[player].m_playerIndex != 0 && w[player].isPlayerActive());
        let Some(key) = rules(w).TheNameKeyGenerator.findKey(&data.m_holeName).filter(|_| isSomebodys) else { return };
        if w[us].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return;
        }
        // create the hole
        let team = w[us].m_team;
        let hole = TheThingFactory_newObject(w, rules(w).TheThingFactory.find(key), team);
        // put the hole at our position and angle
        let (pos, angle) = (*w[us].getPosition(), w[us].getOrientation());
        setPosition(&mut w.be(hole), &pos);
        setOrientation(&mut w.be(hole), angle);
        // modify the hole extents to be the same as ours because we need to preserve the same amount of space for the rebuilding process
        PartitionManager_unRegisterObject(w, hole);
        w[hole].m_geometryInfo = w[us].m_geometryInfo.clone();
        PartitionManager_registerObject(w, hole);
        // Transfer the building's name to the hole
        ScriptEngine_transferObjectName(w, us, hole);
        // add to pathfind map
        Pathfinder_addObjectToPathfindMap(w, hole);
        // set the health of the hole to that defined by our data
        if let Some(body) = Object::getActiveBody(w, hole) {
            ActiveBody::setMaxHealth(w, hole, body, data.m_holeMaxHealth, MaxHealthChangeType::SAME_CURRENTHEALTH)
        }
        // start the rebuild process
        let id = w.getID(us);
        RebuildHoleBehavior_startRebuildProcess(w, hole, w[us].m_template, id);
        if data.m_transferAttackers {
            AIUpdateInterface_transferAttacks(w, id, hole)
        }
    }
}
