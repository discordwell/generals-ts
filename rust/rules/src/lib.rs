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

//! The rules of the game as they stand in its INI files, a file for each of the original's: things and the data of all their modules, weapons, armor, locomotors, sciences, upgrades, special powers, global data. `Rules::load` reads the player's files as GameEngine::init does.
//!
//! What is declared with `fields!` is read by it. A parse function that looks a name up gets `&mut Rules`.

mod aidata;
mod armor;
mod armorset;
mod audioeventinfo;
mod bones;
mod bridgemodel;
mod changes;
pub mod classes;
mod controlbar;
mod cratesystem;
mod damagefx;
mod deeds;
mod ends;
mod events;
mod filerepairs;
mod finish;
mod geometry;
mod globaldata;
mod handicap;
mod load;
mod locomotor;
mod modules;
mod multiplayersettings;
mod names;
mod objectcreationlist;
mod playertemplate;
mod productionprerequisite;
mod rankinfo;
mod science;
mod specialpower;
mod store;
mod terrainroads;
mod thingtemplate;
mod upgrade;
mod weapon;
mod weaponset;
pub use aidata::*;
pub use armor::*;
pub use armorset::*;
pub use audioeventinfo::*;
pub use bones::*;
pub use changes::*;
pub use controlbar::*;
pub use cratesystem::*;
pub use damagefx::*;
pub use events::*;
pub use filerepairs::REPAIRS;
pub use geometry::*;
pub use globaldata::*;
pub use handicap::*;
pub use load::theTypeTable;
pub use locomotor::*;
pub use modules::*;
pub use multiplayersettings::*;
pub use names::*;
pub use objectcreationlist::*;
pub use playertemplate::*;
pub use productionprerequisite::*;
pub use rankinfo::*;
pub use science::*;
pub use specialpower::*;
pub use store::*;
pub use terrainroads::*;
pub use thingtemplate::*;
pub use upgrade::*;
pub use weapon::*;
pub use weaponset::*;

pub use ini::{ConvertDurationFromMsecsToFrames, INI, INIBlockParse, INILoadType, MOST_AT_ONCE, Result, error};
pub type Real = f32;

use enums::ScienceType;
pub use formats::gametext::GameText;
use ini::Parse;
pub use text::NameKeyType;
use text::{AsciiString, NameKeyGenerator, UnicodeString, equalNoCase, isNone};

/// All stores of templates.
#[derive(Default)]
pub struct Rules {
    /// All files are read: what comes now is a map's.
    pub isLoaded: bool,
    /// Which repairs they have: `repairFiles`. 0: none, as the files say it.
    pub repairs: i32,
    /// A machine plays this match for all. Before the repairs of number 9, and by the rules Original, it is the only one in which people's units go by what their side sees: `goesByWhatItSees` in the crate `object`.
    pub known: bool,
    /// For a game of how many steps a second the numbers are: `finish`. 0: of the files' 30, and more may be read.
    pub rate: u32,
    pub TheNameKeyGenerator: NameKeyGenerator,
    pub TheGameText: GameText,
    pub TheGlobalData: GlobalData,
    /// While a map has changed them
    pub m_globalDataOfTheFiles: Option<Box<GlobalData>>,
    pub TheScienceStore: ScienceStore,
    pub TheArmorStore: ArmorStore,
    pub TheLocomotorStore: LocomotorStore,
    pub TheWeaponStore: WeaponStore,
    pub TheSpecialPowerStore: SpecialPowerStore,
    pub m_nextSpecialPowerID: u32,
    pub TheUpgradeCenter: UpgradeCenter,
    pub TheObjectCreationListStore: ObjectCreationListStore,
    pub ThePlayerTemplateStore: PlayerTemplateStore,
    pub TheRankInfoStore: RankInfoStore,
    pub TheCrateSystem: CrateSystem,
    pub TheControlBar: ControlBar,
    pub TheMultiplayerSettings: MultiplayerSettings,
    /// TheAI->getAiData()
    pub TheAIData: TAiData,
    /// While a map has changed them
    pub m_aiDataOfTheFiles: Option<Box<TAiData>>,
    pub TheThingFactory: ThingFactory,
    pub m_nextTemplateID: u16,
    /// Since the rules are finished
    pub equivalents: Equivalents,
    pub byKind: ByKind,
    pub moduleDatas: ModuleDatas,
    pub theBones: Bones,
    /// Of the files of roads only the bridges
    pub TheTerrainRoads: Overridables<TerrainRoadType>,
    // These have only their names yet.
    pub TheFXListStore: Overridables<FXList>,
    pub TheParticleSystemManager: Overridables<ParticleSystemTemplate>,
    pub TheDamageFXStore: DamageFXStore,
    /// Of sounds what the logic draws random numbers for
    pub TheAudio: AudioEventInfos,
    /// What the players of this game have agreed to go without
    pub TheBans: Bans,
    /// Places, kinds of teams and scripts that a pack brings into the game: events.rs
    pub TheEvents: Vec<EventLine>,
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
/// Of an AudioEventRTS only the name yet.
pub fn parseAudioEventRTS(ini: &mut INI, name: &mut AsciiString) -> Result<()> {
    let token = ini.getNextToken()?;
    if !equalNoCase(token, b"NoSound") {
        *name = token.into()
    }
    Ok(())
}
/// The same for one that is not there where the file says NoSound.
pub fn parseDynamicAudioEventRTS(ini: &mut INI) -> Result<AsciiString> {
    let token = ini.getNextToken()?;
    Ok(if equalNoCase(token, b"NoSound") { AsciiString::default() } else { token.into() })
}
/// For an Int whose table has a function for an UnsignedInt.
pub fn signed(parse: fn(&mut INI) -> Result<u32>) -> impl Fn(&mut INI) -> Result<i32> {
    move |ini| parse(ini).map(|n| n as i32)
}
/// For an UnsignedInt whose table has a function for an Int.
pub fn unsigned(parse: fn(&mut INI) -> Result<i32>) -> impl Fn(&mut INI) -> Result<u32> {
    move |ini| parse(ini).map(|n| n as u32)
}

// What the tables of the C++ say with an offset.

/// One of a row
pub fn place<T, C: ?Sized, How, const N: usize>(at: i32, parse: impl Parse<T, C, How>) -> impl FnOnce(&mut INI, &mut [T; N], &mut C) -> Result<()> {
    move |ini, all, cx| parse.parse(ini, &mut all[at as usize], cx)
}
/// One of a table
pub fn places<T, C: ?Sized, How, const N: usize, const M: usize>(
    row: i32,
    at: i32,
    parse: impl Parse<T, C, How>,
) -> impl FnOnce(&mut INI, &mut [[T; M]; N], &mut C) -> Result<()> {
    move |ini, all, cx| parse.parse(ini, &mut all[row as usize][at as usize], cx)
}
/// A field of one of a row
pub fn part<S, T, C: ?Sized, How, const N: usize>(
    at: i32,
    field: fn(&mut S) -> &mut T,
    parse: impl Parse<T, C, How>,
) -> impl FnOnce(&mut INI, &mut [S; N], &mut C) -> Result<()> {
    move |ini, all, cx| parse.parse(ini, field(&mut all[at as usize]), cx)
}
/// All tokens of the line. There has to be one.
pub fn eachToken(ini: &mut INI, mut does: impl FnMut(&[u8]) -> Result<()>) -> Result<()> {
    let mut next = Some(ini.getNextToken()?);
    while let Some(token) = next {
        does(token)?;
        next = ini.getNextTokenOrNull()
    }
    Ok(())
}
/// A name and how many of it, 1 where no number stands.
pub fn nameAndCount(ini: &mut INI) -> Result<(AsciiString, i32)> {
    let name = ini.getNextToken()?.into();
    let count = ini.getNextTokenOrNull().map_or(Ok(1), INI::scanCount)?;
    Ok((name, count))
}
