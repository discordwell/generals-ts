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

//! Translated to Rust and changed: of GameEngine.cpp and INI.cpp which files are read, and in which order.

use crate::*;
use files::FileSystem;
use std::sync::Arc;

const FILES: INILoadType = INILoadType::INI_LOAD_OVERWRITE;
const NOTHING: INIBlockParse<Rules> = |_, _| Ok(());

/// Within the block of something else that is gone over line by line such a word has a = behind it.
macro_rules! unless {
    ($parse:expr) => {
        |ini, rules| if ini.getLine().contains(&b'=') { Ok(()) } else { $parse(ini, rules) }
    };
}
/// INI.cpp's theTypeTable: what we keep. All other blocks are gone over, line by line.
pub fn theTypeTable(token: &[u8]) -> Option<INIBlockParse<Rules>> {
    Some(match token {
        b"AIData" => unless!(TAiData::parseAiDataDefinition),
        b"Armor" => unless!(ArmorStore::parseArmorDefinition),
        b"AudioEvent" => unless!(AudioEventInfo::parseAudioEventDefinition),
        b"Bridge" => unless!(Rules::parseTerrainBridgeDefinition),
        b"CommandButton" => unless!(Rules::parseCommandButtonDefinition),
        b"CommandSet" => unless!(Rules::parseCommandSetDefinition),
        b"CrateData" => unless!(Rules::parseCrateTemplateDefinition),
        b"DamageFX" => unless!(DamageFXStore::parseDamageFXDefinition),
        b"FXList" => unless!(Overridables::<FXList>::nameOf),
        b"GameData" => unless!(Rules::parseGameDataDefinition),
        b"Locomotor" => unless!(LocomotorStore::parseLocomotorTemplateDefinition),
        b"Object" => unless!(Rules::parseObjectDefinition),
        b"MultiplayerColor" => unless!(Rules::parseMultiplayerColorDefinition),
        b"MultiplayerSettings" => unless!(Rules::parseMultiplayerSettingsDefinition),
        b"ObjectCreationList" => unless!(ObjectCreationListStore::parseObjectCreationListDefinition),
        b"ObjectReskin" => unless!(Rules::parseObjectReskinDefinition),
        b"ParticleSystem" => unless!(Overridables::<ParticleSystemTemplate>::parseParticleSystemDefinition),
        b"PlayerTemplate" => unless!(Rules::parsePlayerTemplateDefinition),
        b"Rank" => unless!(RankInfoStore::friend_parseRankDefinition),
        b"Science" => unless!(ScienceStore::friend_parseScienceDefinition),
        b"Sound" => unless!(Overridables::<FXList>::hasSound),
        b"SpecialPower" => unless!(Rules::parseSpecialPowerDefinition),
        b"Upgrade" => unless!(Rules::parseUpgradeDefinition),
        b"Weapon" => unless!(WeaponStore::parseWeaponTemplateDefinition),
        _ => NOTHING,
    })
}

impl Rules {
    /// INI::load
    pub fn loadFile(&mut self, files: &FileSystem, name: &[u8], loadType: INILoadType) -> Result<()> {
        let Some(mut bytes) = files.readFile(name) else { return error("INI_CANT_OPEN_FILE", text::shown(name)) };
        INI::ready(&mut bytes);
        INI::new(&bytes, name, loadType, None).load(self, theTypeTable)
    }
    /// All rules of a player's folder, in the order of GameEngine::init. A file of which nothing is kept yet is not read.
    /// Models are read from the same files later, when somebody asks for their bones.
    pub fn load(files: &Arc<FileSystem>) -> Result<Rules> {
        let mut rules = Rules { theBones: Bones::of(files), ..Rules::default() };
        let file = |name: &str| files.readFile(name.as_bytes());
        let texts = files.readFile(&[b"data\\", files.GetRegistryLanguage(), b"\\Generals.csf"].concat());
        rules.TheGameText = GameText::new(file("data\\Generals.str").as_deref(), texts.as_deref(), file("data\\patch.str").as_deref());
        for name in [
            "Default\\GameData.ini",
            "GameData.ini",
            "Default\\SoundEffects.ini",
            "SoundEffects.ini",
            "Default\\Voice.ini",
            "Voice.ini",
            "Default\\Science.ini",
            "Science.ini",
            "Default\\Multiplayer.ini",
            "Multiplayer.ini",
            "Default\\Roads.ini",
            "Roads.ini",
            "Rank.ini",
            "Default\\PlayerTemplate.ini",
            "PlayerTemplate.ini",
            "ParticleSystem.ini",
            "Default\\FXList.ini",
            "FXList.ini",
            "Weapon.ini",
            "Default\\ObjectCreationList.ini",
            "ObjectCreationList.ini",
            "Locomotor.ini",
            "Default\\SpecialPower.ini",
            "SpecialPower.ini",
            "DamageFX.ini",
            "Armor.ini",
            "Default\\Object.ini",
        ] {
            rules.loadFile(files, format!("Data\\INI\\{name}").as_bytes(), FILES)?
        }
        // INI::loadDirectory: first what lies in the folder itself, then what lies in others below it
        let folder = b"Data\\INI\\Object\\";
        let isBelow = |name: &AsciiString| name[folder.len()..].iter().any(|c| matches!(c, b'\\' | b'/'));
        let (below, own): (Vec<_>, Vec<_>) = files.getFileListInDirectory(folder, b"*.ini", true).into_iter().partition(isBelow);
        for name in own.iter().chain(&below) {
            rules.loadFile(files, name, FILES)?
        }
        rules.initUpgradeCenter();
        // The crates that lie around are objects too.
        for name in [
            "Default\\Upgrade.ini",
            "Upgrade.ini",
            "Default\\CommandButton.ini",
            "CommandButton.ini",
            "CommandSet.ini",
            "Default\\AIData.ini",
            "AIData.ini",
            "Default\\Crate.ini",
            "Crate.ini",
        ] {
            rules.loadFile(files, format!("Data\\INI\\{name}").as_bytes(), FILES)?
        }
        // postProcessLoadAll
        rules.resolveAllNames();
        WeaponStore::postProcessLoad(&mut rules);
        ObjectCreationListStore::postProcessLoad(&mut rules);
        rules.isLoaded = true;
        Ok(rules)
    }
    /// The rules of a map on top: until `reset`.
    pub fn loadMap(&mut self, files: &FileSystem, name: &[u8]) -> Result<()> {
        let Some(bytes) = files.readFile(name) else { return error("INI_CANT_OPEN_FILE", text::shown(name)) };
        self.loadMapText(name, bytes)
    }
    /// The same for who has the text and not the file.
    pub fn loadMapText(&mut self, name: &[u8], mut bytes: Vec<u8>) -> Result<()> {
        INI::ready(&mut bytes);
        INI::new(&bytes, name, INILoadType::INI_LOAD_CREATE_OVERRIDES, None).load(self, theTypeTable)?;
        ObjectCreationListStore::postProcessLoad(self);
        Ok(())
    }
    /// SubsystemInterfaceList::resetAll: what a map has changed is as the files have it.
    pub fn reset(&mut self) {
        self.TheThingFactory.reset();
        self.TheSpecialPowerStore.reset();
        self.TheLocomotorStore.reset();
        self.TheScienceStore.reset();
        self.TheRankInfoStore.reset();
        self.TheCrateSystem.reset();
        self.TheControlBar.m_commandButtons.reset();
        self.TheControlBar.m_commandSets.reset();
        self.resetAIData();
        self.resetGlobalData();
        self.forgetBones()
    }
}
