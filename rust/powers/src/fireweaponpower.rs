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

//! Translated to Rust and changed: FireWeaponPower.cpp and FireWeaponPower.h: its object fires its weapons, with full magazines.

use crate::*;
use ai::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use weapons::ObjectWeapons;

fields! {
    #[derive(Clone)]
    pub struct FireWeaponPower : SpecialPowerModule, version 1 {

    }
}
class!(FireWeaponPower = classes::FIRE_WEAPON_POWER, shared, is SpecialPowerModule BehaviorModule);

impl FireWeaponPower {
    pub const MODULE: ModuleClass = ModuleClass { specialPower: Some(&Self::SPECIAL_POWER), ..ModuleClass::of::<Self>() };
    const SPECIAL_POWER: SpecialPowerModuleInterface = SpecialPowerModuleInterface {
        doSpecialPower: |w, this, commandOptions| Self::fire(w, this, None, None, |w| SpecialPowerModule::doSpecialPower(w, this, commandOptions)),
        doSpecialPowerAtLocation: |w, this, loc, angle, commandOptions| {
            Self::fire(w, this, Some(*loc), None, |w| SpecialPowerModule::doSpecialPowerAtLocation(w, this, loc, angle, commandOptions))
        },
        doSpecialPowerAtObject: |w, this, obj, commandOptions| {
            Self::fire(w, this, None, Some(obj), |w| SpecialPowerModule::doSpecialPowerAtObject(w, this, obj, commandOptions))
        },
        ..SpecialPowerModule::SPECIAL_POWER
    };
    /// At somebody, at a place, or where it stands itself: its weapon, and all turrets that it has.
    fn fire(w: &mut Now, this: Idx<SpecialPowerModule>, at: Option<Coord3D>, victim: Option<Obj>, base: impl FnOnce(&mut Now)) {
        let Some(me) = w.owner::<_, Object>(this).filter(|me| !w[*me].isDisabled()) else { return };
        let maxShots = data::<FireWeaponPowerModuleData>(w, this).m_maxShotsToFire as i32;
        base(w);
        Object::reloadAllAmmo(&mut w.be(me), true);
        let Some(ai) = w[me].m_ai else { return };
        let pos = at.unwrap_or(*w[me].getPosition());
        let mut w = w.be(me);
        let ai = w.mine(ai);
        match victim {
            Some(victim) => AIUpdateInterface::aiAttackObject(&mut w, ai, victim, maxShots, CommandSourceType::CMD_FROM_AI),
            None => AIUpdateInterface::aiAttackPosition(&mut w, ai, &pos, maxShots, CommandSourceType::CMD_FROM_AI),
        }
        for turret in 0..WhichTurretType::MAX_TURRETS.0 {
            AIUpdateInterface::setTurretTarget(&mut w, ai, WhichTurretType(turret), Some(victim.map_or(Target::Pos(pos), Target::Object)), false)
        }
    }
}
