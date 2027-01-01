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

//! Translated to Rust and changed: UndeadBody.cpp: first death is intercepted and sets flags and setMaxHealth. Second death is handled normally.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct UndeadBody : ActiveBody, version 1 {
        /// false until I detect death the first time, then I change my Max, Initial, and Current health and stop intercepting anything
        m_isSecondLife: bool, save;
    }
}
class!(UndeadBody = classes::UNDEAD_BODY, shared, is ActiveBody BodyModule BehaviorModule);

impl UndeadBody {
    pub const MODULE: ModuleClass = ModuleClass { ..ModuleClass::of::<Self>() };

    pub fn attemptDamage(w: &mut Now, obj: Obj, this: Idx<UndeadBody>, damageInfo: &mut DamageInfo) {
        // If we are on our first life, see if this damage will kill us. If it will, bind it to one hitpoint remaining, then go ahead and take it.
        // A closed fault: the amount is compared before armor, so damage that would not have killed starts the second life too.
        let hit = damageInfo.in_;
        let amount = if w.isOptimized() { ActiveBody::estimateDamage(w, obj, this.up(), &hit) } else { hit.m_amount };
        let shouldStartSecondLife = hit.m_damageType != DamageType::DAMAGE_UNRESISTABLE
            && !w[this].m_isSecondLife
            && amount >= w[this].m_currentHealth
            && IsHealthDamagingDamage(hit.m_damageType)
            // A closed fault: his suicide takes him out of the world without a bang, as the beginning of his second life.
            && !(w.isOptimized() && hit.m_deathType == DeathType::DEATH_SUICIDED && hit.m_sourceID == w.getID(obj));
        if shouldStartSecondLife {
            damageInfo.in_.m_amount = atMostAllButOne(w, this.up(), hit.m_amount)
        }
        ActiveBody::attemptDamage(w, obj, this.up(), damageInfo);
        // After we take it (which allows for damaging special effects), we will do our modifications to the body module
        if shouldStartSecondLife {
            Self::startSecondLife(w, obj, this, damageInfo)
        }
    }
    fn startSecondLife(w: &mut Now, obj: Obj, this: Idx<UndeadBody>, damageInfo: &mut DamageInfo) {
        // Flag module as no longer intercepting damage
        w[this].m_isSecondLife = true;
        // Modify ActiveBody's max health and initial health
        let health = data::<UndeadBodyModuleData>(w, this).m_secondLifeMaxHealth;
        ActiveBody::setMaxHealth(w, obj, this.up(), health, MaxHealthChangeType::FULLY_HEAL);
        // Set Armor set flag to use second life armor
        ActiveBody::setArmorSetFlag(w, obj, this.up(), ArmorSetType::ARMORSET_SECOND_LIFE, true);
        // A closed fault: so does a suicide of somebody else beside him.
        if w.isOptimized() && damageInfo.in_.m_deathType == DeathType::DEATH_SUICIDED {
            damageInfo.in_.m_deathType = DeathType::DEATH_EXPLODED
        }
        // Fire the Slow Death module. The fact that this is not the result of an onDie will cause the special behavior
        SlowDeathBehavior::beginOneOfThem(w, obj, damageInfo)
    }
}
