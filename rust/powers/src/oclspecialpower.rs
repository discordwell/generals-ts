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

//! Translated to Rust and changed: OCLSpecialPower.cpp and OCLSpecialPower.h: a power that makes something: a bomber that comes in over the edge of the map, soldiers out of nowhere, a scan.

use crate::*;
use damage::{createAtPosition, createByCarrier};
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, RTS};
use object::*;

fields! {
    #[derive(Clone)]
    pub struct OCLSpecialPower : SpecialPowerModule, version 1 {

    }
}
class!(OCLSpecialPower = classes::OCL_SPECIAL_POWER, shared, is SpecialPowerModule BehaviorModule);

const CREATE_ABOVE_LOCATION_HEIGHT: Real = 300.0;
/// Nobody has said which way it looks.
const MAX_ADJUST_RADIUS: Real = 500.0;

impl OCLSpecialPower {
    pub const MODULE: ModuleClass = ModuleClass { specialPower: Some(&Self::SPECIAL_POWER), ..ModuleClass::of::<Self>() };
    const SPECIAL_POWER: SpecialPowerModuleInterface = SpecialPowerModuleInterface {
        doSpecialPower: Self::doSpecialPower,
        doSpecialPowerAtLocation: Self::doSpecialPowerAtLocation,
        // convert to a location
        doSpecialPowerAtObject: |w, this, obj, commandOptions| {
            let pos = *w[obj].getPosition();
            Self::doSpecialPowerAtLocation(w, this, &pos, INVALID_ANGLE, commandOptions)
        },
        getReferenceThingTemplate: |w, this| {
            let rules = rules(w);
            let name = rules.TheNameKeyGenerator.findKey(&data::<OCLSpecialPowerModuleData>(w, this).m_referenceThingName);
            name.map_or(ThingTemplateRef::NONE, |name| rules.TheThingFactory.find(name))
        },
        ..SpecialPowerModule::SPECIAL_POWER
    };

    /// The list of the highest science that its player has for it
    fn findOCL(w: &W, this: Idx<SpecialPowerModule>) -> ObjectCreationListRef {
        let data = data::<OCLSpecialPowerModuleData>(w, this);
        let player = SpecialPowerModule::who(w, this).map(|(_, player)| &w[player]);
        let better = player.and_then(|player| data.m_upgradeOCL.iter().find(|it| player.hasScience(it.m_science)));
        better.map_or(data.m_defaultOCL, |it| it.m_ocl)
    }

    fn doSpecialPowerAtLocation(w: &mut Now, this: Idx<SpecialPowerModule>, loc: &Coord3D, angle: Real, commandOptions: u32) {
        if SpecialPowerModule::isLocked(w, this) {
            return;
        }
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let data = data::<OCLSpecialPowerModuleData>(w, this);
        let mut target = *loc;
        if data.m_isOCLAdjustPositionToPassable {
            let options = FindPositionOptions { flags: FindPositionFlags::FPF_CLEAR_CELLS_ONLY.0 as u32, maxRadius: MAX_ADJUST_RADIUS, ..Default::default() };
            // if findPosition() fails, then don't monkey with target Coord!
            target = PartitionManager_findPositionAround(w, &target, &options).unwrap_or(target)
        }
        // call the base class action cause we are *EXTENDING* functionality
        SpecialPowerModule::doSpecialPowerAtLocation(w, this, &target, angle, commandOptions);
        if w[this].m_availableOnFrame == FRAME_OF_REFUSED_LAUNCH {
            return;
        }
        let above = |pos: Coord3D| Coord3D { z: pos.z + CREATE_ABOVE_LOCATION_HEIGHT, ..pos };
        // at what point will the "deliverer" come in
        use OCLCreateLocType as L;
        let creation = match data.m_createLoc {
            L::CREATE_AT_EDGE_NEAR_SOURCE => findClosestEdgePoint(w, w[me].getPosition()),
            L::CREATE_AT_EDGE_NEAR_TARGET => findClosestEdgePoint(w, &target),
            L::CREATE_AT_EDGE_FARTHEST_FROM_TARGET => above(findFarthestEdgePoint(w, &target)),
            L::CREATE_ABOVE_LOCATION => above(target),
            // the special power stuff originates at the location of the mouse click
            _ => target,
        };
        let ocl = Self::findOCL(w, this);
        // A plane that carries the load itself. In Zero Hour the compiler takes another function than Electronic Arts mean, and another plane comes.
        if RTS::GENERALS() && data.m_createLoc == L::USE_OWNER_OBJECT {
            createByCarrier(w, ocl, me, &creation, target);
            return;
        }
        createAtPosition(w, ocl, Some(me), &creation, Some(target), angle, 0);
    }
    fn doSpecialPower(w: &mut Now, this: Idx<SpecialPowerModule>, commandOptions: u32) {
        if SpecialPowerModule::isLocked(w, this) {
            return;
        }
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let pos = *w[me].getPosition();
        SpecialPowerModule::doSpecialPowerAtLocation(w, this, &pos, INVALID_ANGLE, commandOptions);
        if w[this].m_availableOnFrame != FRAME_OF_REFUSED_LAUNCH {
            let ocl = Self::findOCL(w, this);
            createByCarrier(w, ocl, me, &pos, pos);
        }
    }
}

/// TerrainLogic::findClosestEdgePoint
pub fn findClosestEdgePoint(w: &W, closestTo: &Coord3D) -> Coord3D {
    edgePoint(w, closestTo, false)
}
/// TerrainLogic::findFarthestEdgePoint
pub fn findFarthestEdgePoint(w: &W, farthestFrom: &Coord3D) -> Coord3D {
    edgePoint(w, farthestFrom, true)
}
