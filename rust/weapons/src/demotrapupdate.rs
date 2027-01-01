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

//! Translated to Rust and changed: DemoTrapUpdate.cpp: a bomb that waits: for an enemy who comes near, or for a button.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DemoTrapUpdate : UpdateModule, version 1 {
        m_nextScanFrames: i32, save;
        m_detonated: bool, save;
    }
}
class!(DemoTrapUpdate = classes::DEMO_TRAP_UPDATE, private, is UpdateModule BehaviorModule);

impl DemoTrapUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        onObjectCreated: Some(|w, this| {
            let (d, Some(me)) = (data::<DemoTrapUpdateModuleData>(w, this), w.owner::<_, Object>(this)) else { return };
            Object::setWeaponSetFlag(w, me, WeaponSetType::WEAPONSET_VETERAN, true);
            // lock it just till the weapon is empty or the attack is "done"
            let slot = if d.m_defaultsToProximityMode { d.m_proximityModeWeaponSlot } else { d.m_manualModeWeaponSlot };
            w[me].m_weaponSet.setWeaponLock(slot, WeaponLockType::LOCKED_TEMPORARILY);
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, me) = (data::<DemoTrapUpdateModuleData>(w, this.idx()), w.me().idx());
        let isBuilt = !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD);
        if w[this].m_detonated || !isBuilt {
            return UPDATE_SLEEP_NONE;
        }
        // Get the current weapon slot -- this determines what mode we're in.
        let slot = w[me].getCurrentWeapon().map(|weapon| w[weapon].m_wslot);
        let isDead = w[me].isEffectivelyDead();
        // We've been externally triggered by the press of a command button, or shot.
        if isDead && d.m_detonateWhenKilled || !isDead && slot == Some(d.m_detonationWeaponSlot) {
            Self::detonate(w, this)
        } else if !isDead && w[this].m_nextScanFrames > 0 {
            // Don't scan every frame for performance reasons.
            w[this].m_nextScanFrames -= 1
        } else if !isDead && slot != Some(d.m_manualModeWeaponSlot) {
            // Reset timer here -- because if we are in manual mode, and switch, we want instant gratification (if possible).
            w[this].m_nextScanFrames = d.m_scanFrames as i32;
            if Self::isEnemyNear(w, me, d) {
                Self::detonate(w, this)
            }
        }
        UPDATE_SLEEP_NONE
    }
    /// Scan for a valid enemy in proximity range. In the original a friend who is there, too, holds it back, unless the files say otherwise.
    fn isEnemyNear(w: &W, me: Obj, d: &DemoTrapUpdateModuleData) -> bool {
        let (mut isEnemy, mut isFriend) = (false, false);
        iterateObjectsInRange(w, Around::Pos(*w[me].getPosition()), d.m_triggerDetonationRange, DistanceCalculationType::FROM_CENTER_2D, |other| {
            // Skip specified types to ignore.
            if Object::isAnyKindOf(w, other, d.m_ignoreKindOf) || w[other].isEffectivelyDead() || Self::isDisarming(w, other) {
                return false;
            }
            // order matters: we want to know if I consider it to be an enemy, not vice versa
            if Object::getRelationship(w, me, other) != Relationship::ENEMIES {
                isFriend = true
            } else if !Object::isAboveTerrain(w, other) {
                isEnemy = true // Don't detonate on anything airborne.
            }
            false
        });
        isEnemy && (d.m_friendlyDetonation || !isFriend)
    }
    /// If we're dealing with a dozer... check if it's trying to disarm me. If so, don't blow up! Also check if it's attacking, because it seems to stay in disarm mode.
    fn isDisarming(w: &W, other: Obj) -> bool {
        !RTS::GENERALS()
            && Object::isKindOf(w, other, KindOfType::KINDOF_DOZER)
            && w[other].getCurrentWeapon().is_some_and(|weapon| Weapon::template(w, weapon).m_damageType == DamageType::DAMAGE_DISARM)
            && w[other].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING)
    }
    fn detonate(w: &mut W, this: Mine<Self>) {
        let (weapon, me) = (data::<DemoTrapUpdateModuleData>(w, this.idx()).m_detonationWeaponTemplate, w.me().idx());
        w[this].m_detonated = true;
        w.then(rank::DAMAGE, me, move |w| {
            let pos = *w[me].getPosition();
            createAndFireTempWeapon(w, weapon, Some(me), &pos);
            Object_kill(w, me)
        })
    }
}
