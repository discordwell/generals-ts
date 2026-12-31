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

//! Translated to Rust and changed: WeaponTemplateSet of WeaponSet.cpp and WeaponSet.h: which weapons a thing has while such conditions hold.

use crate::*;
use bitflags::{BitFlags, KindOfMaskType, Names, WeaponSetFlags};
use enums::*;
use fields::fields;

pub const WEAPONSLOT_COUNT: usize = WeaponSlotType::WEAPONSLOT_COUNT.0 as usize;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct WeaponTemplateSet {
        /// Whose set it is: a template that begins as a copy of another one has the other's until it reads its own. A saved game has its name.
        m_thingTemplate: ThingTemplateRef;
        m_types: WeaponSetFlags, "Conditions": WeaponSetFlags::parseFromINI;
        m_template: [WeaponTemplateRef; WEAPONSLOT_COUNT];
        /// by default, allow autochoosing from any CommandSource
        m_autoChooseMask: [u32; WEAPONSLOT_COUNT] = [0xffffffff; WEAPONSLOT_COUNT];
        /// by default, weapon isn't preferred against anything in particular
        m_preferredAgainst: [KindOfMaskType; WEAPONSLOT_COUNT];
        m_isReloadTimeShared: bool, "ShareWeaponReloadTime": INI::parseBool;
        /// A weapon set so similar that it is safe to hold locks across
        m_isWeaponLockSharedAcrossSets: bool, "WeaponLockSharedAcrossSets": INI::parseBool;
        "Weapon": WeaponTemplateSet::parseWeapon;
        "AutoChooseSources": WeaponTemplateSet::parseAutoChoose;
        "PreferredAgainst": WeaponTemplateSet::parsePreferredAgainst;
    }
}

impl WeaponTemplateSet {
    fn slot(ini: &mut INI) -> Result<usize> {
        INI::scanIndexList(ini.getNextToken()?, TheWeaponSlotTypeNames).map(|slot| slot as usize)
    }
    fn parseWeapon(ini: &mut INI, set: &mut WeaponTemplateSet, rules: &mut Rules) -> Result<()> {
        let wslot = Self::slot(ini)?;
        set.m_template[wslot] = parseWeaponTemplate(ini, rules)?;
        Ok(())
    }
    fn parseAutoChoose(ini: &mut INI, set: &mut WeaponTemplateSet) -> Result<()> {
        let wslot = Self::slot(ini)?;
        INI::parseBitString32(TheCommandSourceMaskNames)(ini, &mut set.m_autoChooseMask[wslot])
    }
    fn parsePreferredAgainst(ini: &mut INI, set: &mut WeaponTemplateSet) -> Result<()> {
        let wslot = Self::slot(ini)?;
        KindOfMaskType::parseFromINI(ini, &mut set.m_preferredAgainst[wslot])
    }
    pub fn hasAnyWeapons(&self) -> bool {
        self.m_template.iter().any(|it| it.is_some())
    }
}

/// SparseMatchFinder::findBestInfo: which entry of a list has conditions that fit best. The original remembers what it has found, here nobody asks so often.
pub fn findBestInfo<T: Names>(conditions: impl Iterator<Item = BitFlags<T>>, bits: BitFlags<T>) -> Option<usize> {
    let mut result = None;
    let mut bestYesMatch = 0; // want to maximize this
    let mut bestYesExtraneousBits = 999; // want to minimize this
    for (i, yesFlags) in conditions.enumerate() {
        let (yesMatch, yesExtraneousBits) = (bits.countIntersection(yesFlags), bits.countInverseIntersection(yesFlags));
        if yesMatch > bestYesMatch || (yesMatch >= bestYesMatch && yesExtraneousBits < bestYesExtraneousBits) {
            (result, bestYesMatch, bestYesExtraneousBits) = (Some(i), yesMatch, yesExtraneousBits)
        }
    }
    result
}
impl ThingTemplate {
    /// Which one of m_weaponTemplateSets
    pub fn findWeaponTemplateSet(&self, t: WeaponSetFlags) -> Option<u8> {
        findBestInfo(self.m_weaponTemplateSets.iter().map(|set| set.m_types), t).map(|i| i as u8)
    }
    /// Which one of m_armorTemplateSets
    pub fn findArmorTemplateSet(&self, t: bitflags::ArmorSetFlags) -> Option<u8> {
        findBestInfo(self.m_armorTemplateSets.iter().map(|set| set.m_types), t).map(|i| i as u8)
    }
}
