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

//! Translated to Rust and changed: WeaponBonusUpdate.cpp and WeaponBonusUpdate.h: like healing in that it can affect just me or people around, except this gives a Weapon Bonus instead of health.

use damage::TempWeaponBonusHelper;
use enums::*;
use fields::fields;
use object::*;
use weapons::isKindOfMulti;

fields! {
    #[derive(Clone)]
    pub struct WeaponBonusUpdate : UpdateModule, version 1 {

    }
}
class!(WeaponBonusUpdate = classes::WEAPON_BONUS_UPDATE, private, is UpdateModule BehaviorModule);

impl WeaponBonusUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_NONE)),
        update: Some(|w, this| {
            let (me, d) = (w.me().idx(), data::<WeaponBonusUpdateModuleData>(w, this.idx()));
            // The KindOf is no filter here, since I need to reach valid contents of invalid transports. So these checks are on an individual basis, not in the Partition query
            let isFriend =
                |it: Obj| Object::getRelationship(w, me, it) == Relationship::ALLIES && !w[it].isEffectivelyDead() && w[it].isOffMap() == w[me].isOffMap();
            let center = Around::Pos(*w[me].getPosition());
            for (it, _) in iterateObjectsInRange(w, center, d.m_bonusRange, DistanceCalculationType::FROM_CENTER_2D, isFriend) {
                let riders = w[it].m_contain.map_or(Vec::new(), |contain| ContainModuleInterface::getContainedItemsList(w, contain));
                for who in std::iter::once(it).chain(riders) {
                    if isKindOfMulti(w, who, d.m_requiredAffectKindOf, d.m_forbiddenAffectKindOf) {
                        let (bonus, duration) = (d.m_bonusConditionType, d.m_bonusDuration);
                        w.then(rank::ORDER, who, move |w| TempWeaponBonusHelper::doTempWeaponBonus(w, who, bonus, duration))
                    }
                }
            }
            d.m_bonusDelay
        }),
        ..ModuleClass::of::<Self>()
    };
}
