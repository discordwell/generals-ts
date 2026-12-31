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

//! The rules of the game as they stand in its INI files: weapons, armor, locomotors, sciences and, of the modules, PhysicsBehavior. The rest joins them here, each file of the C++ in one of its own.
//!
//! What is declared with `fields!` is read by it. A parse function that looks a name up gets `&mut Rules`.

mod armor;
mod armorset;
mod locomotor;
mod names;
mod physicsupdate;
mod science;
mod store;
mod thingtemplate;
mod weapon;
mod weaponset;
pub use armor::*;
pub use armorset::*;
pub use locomotor::*;
pub use names::*;
pub use physicsupdate::*;
pub use science::*;
pub use store::*;
pub use thingtemplate::*;
pub use weapon::*;
pub use weaponset::*;

pub use ini::{ConvertDurationFromMsecsToFrames, INI, INIBlockParse, INILoadType, Result, error};
pub type Real = f32;

use enums::ScienceType;
use formats::gametext::GameText;
use text::{AsciiString, NameKeyGenerator, NameKeyType, UnicodeString, equalNoCase, isNone};

/// All stores of templates.
#[derive(Default)]
pub struct Rules {
    pub TheNameKeyGenerator: NameKeyGenerator,
    pub TheScienceStore: ScienceStore,
    pub TheArmorStore: ArmorStore,
    pub TheLocomotorStore: LocomotorStore,
    pub TheWeaponStore: WeaponStore,
    pub TheThingFactory: ThingFactory,
    pub moduleDatas: ModuleDatas,
    // These have only their names yet.
    pub TheFXListStore: Known,
    pub TheParticleSystemManager: Known,
    /// GlobalData's
    pub m_gravity: Real,
    /// AIData's: whether civilians run from who scares them
    pub m_enableRepulsors: bool,
    pub m_groundStiffness: Real,
    pub m_unitDamagedThresh: Real,
    pub m_unitReallyDamagedThresh: Real,
    pub m_historicDamageLimit: u32,
    pub m_healthBonus: [Real; 4],
    pub m_weaponBonusSet: WeaponBonusSet,
    pub TheGameText: GameText,
}

/// The names of a store that is not here yet.
#[derive(Default)]
pub struct Known(std::collections::BTreeSet<NameKeyType>);
impl Known {
    pub fn add(&mut self, key: NameKeyType) {
        self.0.insert(key);
    }
    /// NAMEKEY_INVALID when there is none of the name.
    pub fn find(&self, key: NameKeyType) -> NameKeyType {
        if self.0.contains(&key) { key } else { text::NAMEKEY_INVALID }
    }
}

/// INI.cpp's theTypeTable
pub fn theTypeTable(token: &[u8]) -> Option<INIBlockParse<Rules>> {
    Some(match token {
        b"Armor" => ArmorStore::parseArmorDefinition,
        b"Locomotor" => LocomotorStore::parseLocomotorTemplateDefinition,
        b"Science" => ScienceStore::friend_parseScienceDefinition,
        b"Weapon" => WeaponStore::parseWeaponTemplateDefinition,
        _ => return None,
    })
}

// The parse functions of INI.cpp that look something up.

pub fn parseScience(ini: &mut INI, rules: &mut Rules) -> Result<ScienceType> {
    rules.scanScience(ini.getNextToken()?)
}
pub fn parseScienceVector(ini: &mut INI, rules: &mut Rules) -> Result<Vec<ScienceType>> {
    let mut asv = Vec::new();
    while let Some(token) = ini.getNextTokenOrNull() {
        if isNone(token) {
            return Ok(Vec::new());
        }
        asv.push(rules.scanScience(token)?);
    }
    Ok(asv)
}
/// The text of the label, in the language of the player.
pub fn parseAndTranslateLabel(ini: &mut INI, rules: &mut Rules) -> Result<UnicodeString> {
    let translated = rules.TheGameText.fetch(ini.getNextToken()?);
    if translated.is_empty() { error("INI_INVALID_DATA", "") } else { Ok(translated) }
}
pub fn parseWeaponTemplate(ini: &mut INI, rules: &mut Rules) -> Result<WeaponTemplateRef> {
    Ok(rules.findWeaponTemplate(ini.getNextToken()?))
}
pub fn parseFXList(ini: &mut INI, rules: &mut Rules) -> Result<NameKeyType> {
    let name = ini.getNextToken()?;
    if isNone(name) {
        return Ok(text::NAMEKEY_INVALID);
    }
    let key = rules.TheNameKeyGenerator.nameToKey(name);
    Ok(rules.TheFXListStore.find(key))
}

pub fn parseParticleSystemTemplate(ini: &mut INI, rules: &mut Rules) -> Result<NameKeyType> {
    let key = rules.TheNameKeyGenerator.nameToKey(ini.getNextToken()?);
    Ok(rules.TheParticleSystemManager.find(key))
}
/// Of an AudioEventRTS only the name yet.
pub fn parseAudioEventRTS(ini: &mut INI, name: &mut AsciiString) -> Result<()> {
    let token = ini.getNextToken()?;
    if !equalNoCase(token, b"NoSound") {
        *name = token.into()
    }
    Ok(())
}
/// For an Int whose table has a function for an UnsignedInt.
pub fn signed(parse: fn(&mut INI) -> Result<u32>) -> impl Fn(&mut INI) -> Result<i32> {
    move |ini| parse(ini).map(|n| n as i32)
}
/// x
pub fn zz() {}
