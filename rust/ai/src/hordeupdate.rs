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

//! Translated to Rust and changed: HordeUpdate.cpp and HordeUpdate.h, and AIUpdateInterface::evaluateMoraleBonus: many of a kind side by side shoot faster.
//!
//! Every unit that can be in a horde looks again after so many frames. The original has vehicles do the rest of it in each frame, for the mark below them: that is the picture's here.

use enums::*;
use fields::fields;
use math::basetype::sqr;
use object::*;
use weapons::{ObjectWeapons, isKindOfMulti};

fields! {
    #[derive(Clone)]
    pub struct HordeUpdate : UpdateModule, version 1 {
        /// I may be a trueMember, or I may merely inherit hordehood from a neighbor who is
        m_inHorde: bool, save;
        m_hasFlag: bool, save;
        m_lastHordeRefreshFrame: u32, state;
        /// meaning, I have enough hordesman near me to qualify
        m_trueHordeMember: bool, state;
    }
}
class!(HordeUpdate = classes::HORDE_UPDATE, shared, is UpdateModule BehaviorModule);

impl HordeUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<HordeUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_lastHordeRefreshFrame = w.getFrame();
            let delay = w.int(1, data.m_updateRate as i32);
            constructAsleep(w, this, delay as u32)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    fn of(w: &W, it: Obj) -> Option<Idx<Self>> {
        w[it].m_behaviors.iter().find_map(|module| module.down())
    }
    /// PartitionFilterHordeMember: must be exact same type as us (well, maybe), can only horde with other horde-able things, must be our ally (well, maybe). A known fault, repaired: the dead count until they have sunk into the ground.
    fn isHordeMember(w: &W, me: Obj, md: &HordeUpdateModuleData, it: Obj) -> bool {
        (!md.m_exactMatch || w[me].m_template == w[it].m_template)
            && Self::of(w, it).is_some()
            && isKindOfMulti(w, it, md.m_kindof, Default::default())
            && (!md.m_alliesOnly || Object::getRelationship(w, me, it) == Relationship::ALLIES)
            && w[me].isOffMap() == w[it].isOffMap()
            && !(w.isOptimized() && w[it].isEffectivelyDead())
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (me, md, now) = (w.me().idx(), data::<HordeUpdateModuleData>(w, this.idx()), w.getFrame());
        // Vehicles ask in each frame whether it is time, as the original does.
        let sleeps = w.isOptimized() || Object::isKindOf(w, me, KindOfType::KINDOF_INFANTRY);
        if sleeps || now > w[this].m_lastHordeRefreshFrame.wrapping_add(md.m_updateRate) {
            w[this].m_lastHordeRefreshFrame = now;
            let all = iterateObjectsInRange(w, Around::Thing(me), md.m_minDist, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D, |it| {
                Self::isHordeMember(w, me, md, it)
            });
            // we really are in the thick part of the horde
            let isTrue = all.len() as i32 >= md.m_minCount - 1;
            let rubsOff = |it: Obj| {
                Self::of(w, it).is_some_and(|other| w[other].m_trueHordeMember && w[other].m_inHorde)
                    && getDistanceSquared(w, me, it, DistanceCalculationType::FROM_CENTER_2D) <= sqr(md.m_rubOffRadius)
            };
            let isIn = isTrue || all.iter().any(|(it, _)| rubsOff(*it));
            (w[this].m_inHorde, w[this].m_trueHordeMember) = (isIn, isTrue);
            if w[me].m_ai.is_some() {
                evaluateMoraleBonus(w)
            }
        }
        if sleeps { md.m_updateRate } else { UPDATE_SLEEP_NONE }
    }
}

/// AIUpdateInterface::evaluateMoraleBonus: what a horde brings, and what two upgrades of its player add to it
pub fn evaluateMoraleBonus(w: &mut W) {
    let me = w.me().idx();
    let has = |name: &[u8]| {
        let upgrade = rules(w).TheNameKeyGenerator.findKey(name).map_or(UpgradeTemplateRef::NONE, |key| rules(w).findUpgradeByKey(key));
        let player = Object::getControllingPlayer(w, me).filter(|_| upgrade.is_some());
        player.is_some_and(|player| w[player].hasUpgradeComplete(rules(w).TheUpgradeCenter[upgrade].m_upgradeMask))
    };
    let (mut nationalism, mut fanaticism, mut isIn) = (has(b"Upgrade_Nationalism"), has(b"Upgrade_Fanaticism"), false);
    for horde in w[me].m_behaviors.iter().filter_map(|module| module.down::<HordeUpdate>()) {
        if w[horde].m_inHorde {
            isIn = true;
            // Outside of a horde the upgrades also count for a unit to which its data does not allow them.
            if !data::<HordeUpdateModuleData>(w, horde).m_allowedNationalism {
                (nationalism, fanaticism) = (false, false)
            }
        }
    }
    Object::changeWeaponBonusCondition(w, WeaponBonusConditionType::WEAPONBONUSCONDITION_HORDE, isIn);
    Object::changeWeaponBonusCondition(w, WeaponBonusConditionType::WEAPONBONUSCONDITION_NATIONALISM, nationalism);
    if nationalism {
        Object::changeWeaponBonusCondition(w, WeaponBonusConditionType::WEAPONBONUSCONDITION_FANATICISM, fanaticism)
    }
}
