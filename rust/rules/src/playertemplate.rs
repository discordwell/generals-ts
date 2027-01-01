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

//! Translated to Rust and changed: PlayerTemplate.h and PlayerTemplate.cpp: a side, and with what its players begin.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::RGBColor;

const MAX_MP_STARTING_UNITS: usize = 10;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct PlayerTemplate {
        m_nameKey: NameKeyType;
        m_displayName: UnicodeString, "DisplayName": parseAndTranslateLabel;
        m_side: AsciiString, "Side": INI::parseAsciiString;
        m_baseSide: AsciiString, "BaseSide": INI::parseAsciiString;
        /// initial baseline for Player capabilities
        m_handicap: Handicap;
        /// starting credits, if any
        m_money: u32, "StartMoney": unsigned(INI::parseInt);
        m_preferredColor: RGBColor, "PreferredColor": INI::parseRGBColor;
        /// template name of our multiplayer start building (con yard, i'd expect)
        m_startingBuilding: AsciiString, "StartingBuilding": INI::parseAsciiString;
        /// template names of our multiplayer start units
        m_startingUnits: [AsciiString; MAX_MP_STARTING_UNITS], "StartingUnit0": place(0, INI::parseAsciiString), "StartingUnit1": place(1, INI::parseAsciiString), "StartingUnit2": place(2, INI::parseAsciiString), "StartingUnit3": place(3, INI::parseAsciiString), "StartingUnit4": place(4, INI::parseAsciiString), "StartingUnit5": place(5, INI::parseAsciiString), "StartingUnit6": place(6, INI::parseAsciiString), "StartingUnit7": place(7, INI::parseAsciiString), "StartingUnit8": place(8, INI::parseAsciiString), "StartingUnit9": place(9, INI::parseAsciiString);
        m_productionCostChanges: Vec<(NameKeyType, Real)>, "ProductionCostChange": parseChange;
        m_productionTimeChanges: Vec<(NameKeyType, Real)>, "ProductionTimeChange": parseChange;
        m_productionVeterancyLevels: Vec<(NameKeyType, VeterancyLevel)>, "ProductionVeterancyLevel": parseVeterancy;
        /// sciences that this Player will always know
        m_intrinsicSciences: Vec<ScienceType>, "IntrinsicSciences": parseScienceVector;
        m_purchaseScienceCommandSetRank1: AsciiString, "PurchaseScienceCommandSetRank1": INI::parseAsciiString;
        m_purchaseScienceCommandSetRank3: AsciiString, "PurchaseScienceCommandSetRank3": INI::parseAsciiString;
        m_purchaseScienceCommandSetRank8: AsciiString, "PurchaseScienceCommandSetRank8": INI::parseAsciiString;
        m_specialPowerShortcutCommandSet: AsciiString, "SpecialPowerShortcutCommandSet": INI::parseAsciiString;
        m_specialPowerShortcutWinName: AsciiString, "SpecialPowerShortcutWinName": INI::parseAsciiString;
        m_specialPowerShortcutButtonCount: i32, "SpecialPowerShortcutButtonCount": INI::parseInt;
        m_loadScreenMusic: AsciiString, "LoadScreenMusic": INI::parseAsciiString;
        m_scoreScreenMusic: AsciiString, "ScoreScreenMusic": INI::parseAsciiString;
        m_tooltip: AsciiString, "ArmyTooltip": INI::parseAsciiString;
        m_observer: bool, "IsObserver": INI::parseBool;
        m_playableSide: bool, "PlayableSide": INI::parseBool;
        /// Faction existed in the original Generals
        m_oldFaction: bool, "OldFaction": INI::parseBool;
        m_intrinsicSPP: i32, "IntrinsicSciencePurchasePoints": INI::parseInt;
        m_scoreScreenImage: AsciiString, "ScoreScreenImage": INI::parseAsciiString;
        m_loadScreenImage: AsciiString, "LoadScreenImage": INI::parseAsciiString;
        m_headWaterMark: AsciiString, "HeadWaterMark": INI::parseAsciiString;
        m_flagWaterMark: AsciiString, "FlagWaterMark": INI::parseAsciiString;
        m_enabledImage: AsciiString, "EnabledImage": INI::parseAsciiString;
        m_sideIconImage: AsciiString, "SideIconImage": INI::parseAsciiString;
        m_generalImage: AsciiString, "GeneralImage": INI::parseAsciiString;
        m_beaconTemplate: AsciiString, "BeaconName": INI::parseAsciiString;
        m_strGeneralFeatures: AsciiString, "Features": INI::parseAsciiString;
        m_strMedallionNormal: AsciiString, "MedallionRegular": INI::parseAsciiString;
        m_strMedallionHilite: AsciiString, "MedallionHilite": INI::parseAsciiString;
        m_strMedallionSelected: AsciiString, "MedallionSelect": INI::parseAsciiString;
    }
}
/// By the name of a template. The last line of one name counts.
fn setOne<T>(all: &mut Vec<(NameKeyType, T)>, key: NameKeyType, value: T) {
    match all.iter_mut().find(|(it, _)| *it == key) {
        Some(known) => known.1 = value,
        None => all.push((key, value)),
    }
}
/// This is is a Template, and a percent change to the cost of producing it.
fn parseChange(ini: &mut INI, all: &mut Vec<(NameKeyType, Real)>, rules: &mut Rules) -> Result<()> {
    let key = rules.TheNameKeyGenerator.nameToKey(ini.getNextToken()?);
    setOne(all, key, INI::scanPercentToReal(ini.getNextToken()?)?);
    Ok(())
}
/// Format is ThingTemplatename VeterancyName
fn parseVeterancy(ini: &mut INI, all: &mut Vec<(NameKeyType, VeterancyLevel)>, rules: &mut Rules) -> Result<()> {
    let key = rules.TheNameKeyGenerator.nameToKey(ini.getNextToken()?);
    setOne(all, key, VeterancyLevel(INI::scanIndexList(ini.getNextToken()?, TheVeterancyNames)?));
    Ok(())
}

pub type PlayerTemplateRef = Ref<PlayerTemplate>;
/// In the order of the files, which gives each side its number.
pub type PlayerTemplateStore = Overridables<PlayerTemplate>;

/// Factions of old maps. The first of each line stands for the others.
const OLD_FACTIONS: [[&str; 5]; 3] = [
    ["FactionAmerica", "FactionAmericaChooseAGeneral", "FactionAmericaTankCommand", "FactionAmericaSpecialForces", "FactionAmericaAirForce"],
    ["FactionChina", "FactionChinaChooseAGeneral", "FactionChinaRedArmy", "FactionChinaSpecialWeapons", "FactionChinaSecretPolice"],
    ["FactionGLA", "FactionGLAChooseAGeneral", "FactionGLATerrorCell", "FactionGLABiowarCommand", "FactionGLAWarlordCommand"],
];
fn todaysFaction(name: &[u8]) -> &[u8] {
    OLD_FACTIONS.iter().find(|names| names.iter().any(|it| it.as_bytes() == name)).map_or(name, |names| names[0].as_bytes())
}

impl Rules {
    pub fn findPlayerTemplate(&mut self, name: &[u8]) -> PlayerTemplateRef {
        self.ThePlayerTemplateStore.find(self.TheNameKeyGenerator.nameToKey(todaysFaction(name)))
    }
    /// The same when all files are read: the side of this name, also by the name that an old map has for it. Whoever looks in the store himself does not find those.
    pub fn playerTemplateNamed(&self, name: &[u8]) -> PlayerTemplateRef {
        self.TheNameKeyGenerator.findKey(todaysFaction(name)).map_or(PlayerTemplateRef::NONE, |key| self.ThePlayerTemplateStore.find(key))
    }
    /// PlayerTemplateStore::parsePlayerTemplateDefinition
    pub fn parsePlayerTemplateDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let known = rules.findPlayerTemplate(name);
        let mut pt = if known.is_some() { rules.ThePlayerTemplateStore[known].clone() } else { PlayerTemplate::default() };
        ini.initFromINI(&mut pt, rules)?;
        let key = rules.TheNameKeyGenerator.nameToKey(name);
        pt.m_nameKey = key;
        if known.is_some() {
            rules.ThePlayerTemplateStore[known] = pt
        } else {
            rules.ThePlayerTemplateStore.put(key, pt, false);
        }
        Ok(())
    }
}
