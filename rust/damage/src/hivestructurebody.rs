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

//! Translated to Rust and changed: HiveStructureBody.cpp: gives certain damage types to its slaves or riders. If there are none, the structure takes the damage.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct HiveStructureBody : StructureBody, version 1 {

    }
}
class!(HiveStructureBody = classes::HIVE_STRUCTURE_BODY, shared, is StructureBody ActiveBody BodyModule BehaviorModule);

impl HiveStructureBody {
    pub const MODULE: ModuleClass = ModuleClass { ..ModuleClass::of::<Self>() };

    pub fn attemptDamage(w: &mut Now, obj: Obj, this: Idx<HiveStructureBody>, damageInfo: &mut DamageInfo) {
        let data = data::<HiveStructureBodyModuleData>(w, this);
        let kind = damageInfo.in_.m_damageType;
        // We have the right type of damage types incoming to propagate to slaves. Do we have slaves?
        if data.m_damageTypesToPropagateToSlaves.test(kind)
            && !ActiveBody::isHeatOnWalls(w, obj, &damageInfo.in_)
            && let Some(shooter) = w.findObjectByID(damageInfo.in_.m_sourceID)
        {
            let pos = *w[shooter].getPosition();
            let inside = match (SpawnBehavior_getClosestSlave(w, obj, &pos), w[obj].m_contain) {
                (None, None) => None,
                (None, Some(contain)) => Some(ContainModuleInterface::getClosestRider(w, contain, &pos)),
                (slaves, _) => slaves,
            };
            match inside {
                // Propagate damage and return!
                Some(Some(slave)) => return Object::attemptDamage(w, slave, damageInfo),
                // no slave to give to, so eat it
                Some(None) if data.m_damageTypesToSwallow.test(kind) => return damageInfo.out = DamageInfoOutput { m_noEffect: true, ..Default::default() },
                _ => {}
            }
        }
        // Nothing to propagate (either different damage type or no slaves), so damage me instead!
        ActiveBody::attemptDamage(w, obj, this.up(), damageInfo)
    }
}
