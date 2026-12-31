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

//! Armor.cpp and Armor.h.

use crate::*;
use enums::{DamageType, DamageTypeFlags_s_bitNameList};
use fields::fields;
use text::equalNoCase;

const DAMAGE_NUM_TYPES: usize = DamageType::DAMAGE_NUM_TYPES.0 as usize;

fields! {
    /// An Armor encapsulates a particular type of actual modifier to damage taken, in order to simulate different materials, and to help make game balance easier to adjust.
    #[derive(Clone)]
    pub struct ArmorTemplate {
        /// modifiers to damage
        m_damageCoefficient: [Real; DAMAGE_NUM_TYPES] = [1.0; DAMAGE_NUM_TYPES];
        "Armor": ArmorTemplate::parseArmorCoefficients;
    }
}

impl ArmorTemplate {
    /// This is the real "meat" of the class: given a damage type and amount, adjust the damage and return the amount that should be dealt.
    pub fn adjustDamage(&self, t: DamageType, damage: Real) -> Real {
        if t == DamageType::DAMAGE_UNRESISTABLE || t == DamageType::DAMAGE_SUBDUAL_UNRESISTABLE {
            return damage;
        }
        let damage = damage * self.m_damageCoefficient[t.0 as usize];
        if damage < 0.0 { 0.0 } else { damage }
    }

    fn parseArmorCoefficients(ini: &mut INI, armor: &mut ArmorTemplate) -> Result<()> {
        let damageName = ini.getNextToken()?;
        let pct = INI::scanPercentToReal(ini.getNextToken()?)?;
        if equalNoCase(damageName, b"Default") {
            armor.m_damageCoefficient = [pct; DAMAGE_NUM_TYPES];
        } else {
            // For an unknown name the original writes in front of the array. The reference stops, and so does this.
            armor.m_damageCoefficient[INI::scanIndexList(damageName, DamageTypeFlags_s_bitNameList)? as usize] = pct;
        }
        Ok(())
    }
}

pub type ArmorTemplateRef = Ref<ArmorTemplate>;
/// It has no overrides: what a map changes stays.
pub type ArmorStore = Overridables<ArmorTemplate>;

impl ArmorStore {
    pub fn parseArmorDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let key = rules.TheNameKeyGenerator.nameToKey(ini.getNextToken()?);
        let mut armor = ArmorTemplate::default();
        ini.initFromINI(&mut armor, rules)?;
        rules.TheArmorStore.put(key, armor, false);
        Ok(())
    }
}
