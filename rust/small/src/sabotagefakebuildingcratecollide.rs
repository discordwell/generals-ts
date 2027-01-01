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

//! Translated to Rust and changed: SabotageFakeBuildingCrateCollide.cpp and SabotageFakeBuildingCrateCollide.h: a saboteur gets into a building that is none, and it falls.

use crate::*;
use damage::ObjectDamage;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SabotageFakeBuildingCrateCollide : CrateCollide, version 1 {

    }
}
class!(SabotageFakeBuildingCrateCollide = classes::SABOTAGE_FAKE_BUILDING_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl SabotageFakeBuildingCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: |w, this, other| CrateCollide::mayBeSabotaged(w, this, other, &[KindOfType::KINDOF_FS_FAKE]),
        executeCrateBehavior: |w, _, other| {
            if !CrateCollide::beginSabotage(w, other, None) {
                return false;
            }
            CrateCollide::saySabotaged(w, other);
            if let Some(body) = Object::getActiveBody(w, other).filter(|_| w[other].m_team.is_some()) {
                let m_sourceID = w.getID(w.me().idx());
                let in_ = DamageInfoInput {
                    m_damageType: DamageType::DAMAGE_UNRESISTABLE,
                    m_deathType: DeathType::DEATH_DETONATED,
                    m_sourceID,
                    m_amount: w[body].m_maxHealth,
                    ..Default::default()
                };
                Object::attemptDamage(w, other, &mut DamageInfo { in_, ..Default::default() })
            }
            true
        },
        kind: |_, _| CrateKind::SABOTAGE,
    };
}
