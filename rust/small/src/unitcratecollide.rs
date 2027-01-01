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

//! Translated to Rust and changed: UnitCrateCollide.cpp and UnitCrateCollide.h: a crate that gives n units of type m to the pickerupper.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct UnitCrateCollide : CrateCollide, version 1 {

    }
}
class!(UnitCrateCollide = classes::UNIT_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl UnitCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: CrateCollide::isValidToExecute,
        executeCrateBehavior: Self::executeCrateBehavior,
        kind: |_, _| CrateKind::ANY,
    };

    fn executeCrateBehavior(w: &mut Now, this: Idx<BehaviorModule>, other: Obj) -> bool {
        let md = data::<UnitCrateCollideModuleData>(w, this);
        let (unitType, player) = (findTemplate(w, &md.m_unitType), Object::getPlayerIndex(w, other));
        let Some(player) = player.filter(|_| unitType.is_some()) else { return false };
        if isOutOfReach(w, w.the::<PlayerList>().getNthPlayer(player), unitType) {
            return false;
        }
        for _ in 0..md.m_unitCount {
            let team = defaultTeam(w, player);
            let newObj = TheThingFactory_newObject(w, unitType, team);
            // I just want a non colliding point.
            let (center, angle) = (*w[other].getPosition(), w[other].getOrientation());
            let creationPoint =
                PartitionManager_findPositionAround(w, &center, &FindPositionOptions { maxRadius: 20.0, ..Default::default() }).unwrap_or(center);
            let mut w = w.be(newObj);
            setOrientation(&mut w, angle);
            setPosition(&mut w, &creationPoint)
        }
        miscSound(w, "m_crateFreeUnit", other);
        true
    }
}
