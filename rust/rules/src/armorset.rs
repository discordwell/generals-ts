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

//! Translated to Rust and changed: ArmorSet.h.

use crate::*;
use bitflags::ArmorSetFlags;
use fields::fields;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct ArmorTemplateSet {
        m_types: ArmorSetFlags, "Conditions": ArmorSetFlags::parseFromINI;
        m_template: ArmorTemplateRef, "Armor": parseArmorTemplate;
        /// What is seen and heard of damage. Its store is not here yet.
        m_fx: DamageFXRef;
        "DamageFX": |ini: &mut INI, _: &mut ArmorTemplateSet| ini.getNextToken().map(|_| ());
    }
}
pub fn parseArmorTemplate(ini: &mut INI, rules: &mut Rules) -> Result<ArmorTemplateRef> {
    let name = ini.getNextToken()?;
    if isNone(name) {
        return Ok(Ref::NONE);
    }
    let key = rules.TheNameKeyGenerator.nameToKey(name);
    Ok(rules.TheArmorStore.find(key))
}
