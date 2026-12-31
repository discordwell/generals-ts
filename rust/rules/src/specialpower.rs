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

//! Translated to Rust and changed: of SpecialPower.h and SpecialPower.cpp the template of a special power and the store of all of them.

use crate::*;
use enums::*;
use fields::fields;
use ini::LOGICFRAMES_PER_SECOND;
use text::shown;

const DEFAULT_DEFECTION_DETECTION_PROTECTION_TIME_LIMIT: u32 = LOGICFRAMES_PER_SECOND as u32 * 10;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct SpecialPowerTemplate {
        m_name: AsciiString;
        /// unique identifier
        m_id: u32;
        /// enum allowing for fast type checking for ability processing.
        m_type: SpecialPowerType = SpecialPowerType::SPECIAL_INVALID, "Enum": INI::parseIndexList(SpecialPowerMaskType_s_bitNameList);
        /// (frames) after using special power, how long it takes to use again
        m_reloadTime: u32, "ReloadTime": INI::parseDurationUnsignedInt;
        /// science required (if any) to actually execute this power
        m_requiredScience: ScienceType = ScienceType::SCIENCE_INVALID, "RequiredScience": parseScience;
        /// sound to play when initiated
        m_initiateSound: AsciiString, "InitiateSound": parseAudioEventRTS;
        /// sound to play at target location (if any)
        m_initiateAtLocationSound: AsciiString, "InitiateAtLocationSound": parseAudioEventRTS;
        /// A value used by the academy to evaluate advice based on what players do. The C++'s constructor does not set it.
        m_academyClassificationType: AcademyClassificationType = AcademyClassificationType::ACT_NONE, "AcademyClassify": INI::parseIndexList(TheAcademyClassificationTypeNames);
        /// (frames) after using infiltration power (defection, etc.), how long it takes for ex comrades to realize it on their own
        m_detectionTime: u32 = DEFAULT_DEFECTION_DETECTION_PROTECTION_TIME_LIMIT, "DetectionTime": INI::parseDurationUnsignedInt;
        /// Lifetime of a looking object we slap down so you can watch the effect
        m_viewObjectDuration: u32, "ViewObjectDuration": INI::parseDurationUnsignedInt;
        /// And how far that object can see.
        m_viewObjectRange: Real, "ViewObjectRange": INI::parseReal;
        /// size of radius cursor, if any
        m_radiusCursorRadius: Real, "RadiusCursorRadius": INI::parseReal;
        /// display a countdown timer for this special power for all to see
        m_publicTimer: bool, "PublicTimer": INI::parseBool;
        /// If true, this is a special that is shared between all of a player's command centers
        m_sharedNSync: bool, "SharedSyncedTimer": INI::parseBool;
        /// Is this shortcut power capable of being fired by the side panel?
        m_shortcutPower: bool, "ShortcutPower": INI::parseBool;
    }
}
pub type SpecialPowerTemplateRef = Ref<SpecialPowerTemplate>;
/// Whoever asks something of a template asks its last override (`rules.specialPower(at)`), but for its name.
pub type SpecialPowerStore = Overridables<SpecialPowerTemplate>;

impl Rules {
    /// Its last override, as the functions of the original ask it.
    pub fn specialPower(&self, at: SpecialPowerTemplateRef) -> &SpecialPowerTemplate {
        &self.TheSpecialPowerStore[self.TheSpecialPowerStore.getFinalOverride(at)]
    }
    pub fn findSpecialPowerTemplate(&mut self, name: &[u8]) -> SpecialPowerTemplateRef {
        self.TheSpecialPowerStore.find(self.TheNameKeyGenerator.nameToKey(name))
    }
    /// Find a special power template given unique ID
    pub fn findSpecialPowerTemplateByID(&self, id: u32) -> SpecialPowerTemplateRef {
        self.TheSpecialPowerStore.iter().find(|(_, it)| it.m_id == id).map(|(at, _)| at).unwrap_or_default()
    }
    /// SpecialPowerStore::parseSpecialPowerDefinition
    pub fn parseSpecialPowerDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let isOverride = ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES;
        let known = rules.findSpecialPowerTemplate(name);
        let mut specialPower = if known.is_some() {
            if !isOverride {
                return error("INI_INVALID_DATA", format!("duplicate special power {}", shown(name)));
            }
            rules.specialPower(known).clone()
        } else {
            let standard = rules.findSpecialPowerTemplate(b"DefaultSpecialPower");
            let mut new = if standard.is_some() { rules.TheSpecialPowerStore[standard].clone() } else { SpecialPowerTemplate::default() };
            rules.m_nextSpecialPowerID += 1;
            (new.m_name, new.m_id) = (name.into(), rules.m_nextSpecialPowerID);
            new
        };
        ini.initFromINI(&mut specialPower, rules)?;
        rules.TheSpecialPowerStore.put(rules.TheNameKeyGenerator.nameToKey(name), specialPower, isOverride);
        Ok(())
    }
}

pub fn parseSpecialPowerTemplate(ini: &mut INI, rules: &mut Rules) -> Result<SpecialPowerTemplateRef> {
    Ok(rules.findSpecialPowerTemplate(ini.getNextToken()?))
}
