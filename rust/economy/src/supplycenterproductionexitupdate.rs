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

//! Translated to Rust and changed: of SupplyCenterProductionExitUpdate.cpp and SupplyCenterProductionExitUpdate.h what a module has and what the original saves of it.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SupplyCenterProductionExitUpdate : UpdateModule, version 1 {
        /// Where units should move to after they have reached the "natural" rally point. The C++'s constructor forgets it, but new memory is 0 there.
        m_rallyPoint: Coord3D, save;
        /// Only move to the rally point if this is true
        m_rallyPointExists: bool, save;
    }
}
class!(SupplyCenterProductionExitUpdate = classes::SUPPLY_CENTER_PRODUCTION_EXIT_UPDATE, private, is UpdateModule BehaviorModule);

impl SupplyCenterProductionExitUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|_, _| UPDATE_SLEEP_FOREVER),
        exit: Some(&Self::EXIT),
        ..ModuleClass::of::<Self>()
    };
    const EXIT: ExitInterface = ExitInterface {
        exitObjectViaDoor: |w, this, newObj, _| Self::exitObjectViaDoor(w, own(this), newObj),
        setRallyPoint: |w, this, pos| {
            let this = &mut w[own::<Self>(this)];
            (this.m_rallyPoint, this.m_rallyPointExists) = (*pos, true)
        },
        getRallyPoint: |w, this| w[own::<Self>(this)].m_rallyPointExists.then_some(w[own::<Self>(this)].m_rallyPoint),
        getNaturalRallyPoint: |w, this, offset| {
            Some(naturalRallyPoint(w, buildingOf(w, this), &data::<SupplyCenterProductionExitUpdateModuleData>(w, this).m_naturalRallyPoint, offset))
        },
        getExitPosition: |w, this| Some(placeOf(w, buildingOf(w, this), &data::<SupplyCenterProductionExitUpdateModuleData>(w, this).m_unitCreatePoint)),
        ..ExitInterface::ALWAYS
    };

    fn exitObjectViaDoor(w: &mut Now, this: Idx<SupplyCenterProductionExitUpdate>, newObj: Obj) {
        let (md, building) = (data::<SupplyCenterProductionExitUpdateModuleData>(w, this), buildingOf(w, this.up()));
        let angle = w[building].getOrientation();
        let mut at = placeOf(w, building, &md.m_unitCreatePoint);
        // make sure the point is on the terrain
        at.z = getGroundHeight(w, at.x, at.y);
        putInto(w, newObj, &at, angle);

        let mut exitPath = vec![placeOf(w, building, &md.m_naturalRallyPoint)];
        exitPath.extend(w[this].m_rallyPointExists.then_some(w[this].m_rallyPoint));
        sendOut(w, newObj, exitPath, building);
        // Here is the special bit for this exit style, force wanting on SupplyTruck types
        if let Some(truck) = Object::getSupplyTruckAI(w, newObj) {
            SupplyTruckInterface::setForceWantingState(w, truck, true)
        }
        if md.m_grantTemporaryStealthFrames != 0 && w[building].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) {
            StealthUpdate_receiveGrant(w, newObj, true, md.m_grantTemporaryStealthFrames)
        }
    }
}
