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

//! Translated to Rust and changed: of InstantDeathBehavior.cpp and InstantDeathBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct InstantDeathBehaviorModuleData : DieModuleData {
        m_fx: Vec<FXListRef>, "FX": parseFX;
        m_ocls: Vec<ObjectCreationListRef>, "OCL": parseOCL;
        m_weapons: Vec<WeaponTemplateRef>, "Weapon": parseWeapon;
    }
}
module_data!(InstantDeathBehaviorModuleData: DieModuleData);

fn parseFX(ini: &mut INI, all: &mut Vec<FXListRef>, rules: &mut Rules) -> Result<()> {
    eachToken(ini, |name| {
        all.push(rules.findFXList(name)); // could be null! this is OK!
        Ok(())
    })
}
fn parseOCL(ini: &mut INI, all: &mut Vec<ObjectCreationListRef>, rules: &mut Rules) -> Result<()> {
    eachToken(ini, |name| {
        all.push(rules.findObjectCreationList(name)); // could be null! this is OK!
        Ok(())
    })
}
fn parseWeapon(ini: &mut INI, all: &mut Vec<WeaponTemplateRef>, rules: &mut Rules) -> Result<()> {
    eachToken(ini, |name| {
        all.push(rules.findWeaponTemplate(name)); // could be null! this is OK!
        Ok(())
    })
}
