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

//! Translated to Rust and changed: of DefaultProductionExitUpdate.cpp and DefaultProductionExitUpdate.h what a module has and what the original saves of it.

use crate::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DefaultProductionExitUpdate : UpdateModule, version 1 {
        /// Where units should move to after they have reached the "natural" rally point
        m_rallyPoint: Coord3D, save;
        /// Only move to the rally point if this is true
        m_rallyPointExists: bool, save;
    }
}
class!(DefaultProductionExitUpdate = classes::DEFAULT_PRODUCTION_EXIT_UPDATE, private, is UpdateModule BehaviorModule);

impl DefaultProductionExitUpdate {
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
            Some(naturalRallyPoint(w, buildingOf(w, this), &data::<DefaultProductionExitUpdateModuleData>(w, this).m_naturalRallyPoint, offset))
        },
        getExitPosition: |w, this| Some(placeOf(w, buildingOf(w, this), &data::<DefaultProductionExitUpdateModuleData>(w, this).m_unitCreatePoint)),
        ..ExitInterface::ALWAYS
    };

    fn exitObjectViaDoor(w: &mut Now, this: Idx<DefaultProductionExitUpdate>, newObj: Obj) {
        let (md, building) = (data::<DefaultProductionExitUpdateModuleData>(w, this), buildingOf(w, this.up()));
        let (angle, layer) = (w[building].getOrientation(), w[building].m_layer);
        let mut at = placeOf(w, building, &md.m_unitCreatePoint);
        // make sure the point is on the terrain
        at.z = TerrainLogic_getLayerHeight(w, at.x, at.y, layer);
        w[newObj].m_layer = layer;
        putInto(w, newObj, &at, angle);

        let mut exitPath = vec![naturalRallyPoint(w, building, &md.m_naturalRallyPoint, true)];
        if w[this].m_rallyPointExists {
            let rallyPoint = w[this].m_rallyPoint;
            withRallyPoint(w, newObj, &mut exitPath, rallyPoint)
        }
        sendOut(w, newObj, exitPath, building)
    }
}
