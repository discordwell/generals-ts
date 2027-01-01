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

//! Translated to Rust and changed: of ControlBar.h and ControlBar.cpp the buttons and the sets of them, which say what a player can order somebody to do. The bar itself is the client's.

use crate::*;
use enums::*;
use fields::fields;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct CommandButton {
        m_name: AsciiString;
        m_command: GUICommandType = GUICommandType::GUI_COMMAND_NONE, "Command": INI::parseIndexList(TheGuiCommandNames);
        m_options: u32, "Options": INI::parseBitString32(TheCommandOptionNames);
        m_thingTemplate: ThingTemplateRef, "Object": parseThingTemplate;
        m_upgradeTemplate: UpgradeTemplateRef, "Upgrade": parseUpgradeTemplate;
        m_specialPower: SpecialPowerTemplateRef, "SpecialPower": parseSpecialPowerTemplate;
        m_radiusCursor: RadiusCursorType = RadiusCursorType::RADIUSCURSOR_NONE, "RadiusCursorType": INI::parseIndexList(TheRadiusCursorNames);
        m_cursorName: AsciiString, "CursorName": INI::parseAsciiString;
        m_invalidCursorName: AsciiString, "InvalidCursorName": INI::parseAsciiString;
        m_textLabel: AsciiString, "TextLabel": INI::parseAsciiString;
        m_descriptionLabel: AsciiString, "DescriptLabel": INI::parseAsciiString;
        m_purchasedLabel: AsciiString, "PurchasedLabel": INI::parseAsciiString;
        m_conflictingLabel: AsciiString, "ConflictingLabel": INI::parseAsciiString;
        m_weaponSlot: WeaponSlotType = WeaponSlotType::PRIMARY_WEAPON, "WeaponSlot": INI::parseLookupList(TheWeaponSlotTypeNamesLookupList);
        /// huge number
        m_maxShotsToFire: i32 = 0x7fffffff, "MaxShotsToFire": INI::parseInt;
        m_science: Vec<ScienceType>, "Science": parseScienceVector;
        m_commandButtonBorder: CommandButtonMappedBorderType = CommandButtonMappedBorderType::COMMAND_BUTTON_BORDER_NONE, "ButtonBorderType": INI::parseLookupList(CommandButtonMappedBorderTypeNames);
        m_buttonImageName: AsciiString, "ButtonImage": INI::parseAsciiString;
        m_unitSpecificSound: AsciiString, "UnitSpecificSound": parseAudioEventRTS;
    }
}
const BUTTONS: usize = MAX_COMMANDS_PER_SET as usize;
fields! {
    in Rules;
    #[derive(Clone)]
    pub struct CommandSet {
        m_name: AsciiString;
        m_command: [CommandButtonRef; BUTTONS], "1": place(0, parseCommandButton), "2": place(1, parseCommandButton), "3": place(2, parseCommandButton), "4": place(3, parseCommandButton), "5": place(4, parseCommandButton), "6": place(5, parseCommandButton), "7": place(6, parseCommandButton), "8": place(7, parseCommandButton), "9": place(8, parseCommandButton), "10": place(9, parseCommandButton), "11": place(10, parseCommandButton), "12": place(11, parseCommandButton), "13": place(12, parseCommandButton), "14": place(13, parseCommandButton), "15": place(14, parseCommandButton), "16": place(15, parseCommandButton), "17": place(16, parseCommandButton), "18": place(17, parseCommandButton);
    }
}
pub type CommandButtonRef = Ref<CommandButton>;
pub type CommandSetRef = Ref<CommandSet>;

/// Of the control bar what the logic asks.
#[derive(Default)]
pub struct ControlBar {
    pub m_commandButtons: Overridables<CommandButton>,
    pub m_commandSets: Overridables<CommandSet>,
}

impl CommandButton {
    /// determines if this is a context sensitive command.
    pub fn isContextCommand(&self) -> bool {
        self.m_options & CommandOption::CONTEXTMODE_COMMAND.0 as u32 != 0
    }
    pub fn isValidRelationshipTarget(&self, r: Relationship) -> bool {
        let mask = match r {
            Relationship::ENEMIES => CommandOption::NEED_TARGET_ENEMY_OBJECT,
            Relationship::ALLIES => CommandOption::NEED_TARGET_ALLY_OBJECT,
            _ => CommandOption::NEED_TARGET_NEUTRAL_OBJECT,
        };
        self.m_options & mask.0 as u32 != 0
    }
}

impl Rules {
    /// The last override of a button and of a set
    pub fn commandButton(&self, at: CommandButtonRef) -> &CommandButton {
        let all = &self.TheControlBar.m_commandButtons;
        &all[all.getFinalOverride(at)]
    }
    pub fn commandSet(&self, at: CommandSetRef) -> &CommandSet {
        let all = &self.TheControlBar.m_commandSets;
        &all[all.getFinalOverride(at)]
    }
    pub fn findCommandButton(&mut self, name: &[u8]) -> CommandButtonRef {
        self.TheControlBar.m_commandButtons.find(self.TheNameKeyGenerator.nameToKey(name))
    }
    pub fn findCommandSet(&mut self, name: &[u8]) -> CommandSetRef {
        self.TheControlBar.m_commandSets.find(self.TheNameKeyGenerator.nameToKey(name))
    }
    /// ControlBar::parseCommandButtonDefinition
    pub fn parseCommandButtonDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let known = rules.findCommandButton(name);
        let mut button = if known.is_some() { rules.commandButton(known).clone() } else { CommandButton { m_name: name.into(), ..Default::default() } };
        ini.initFromINI(&mut button, rules)?;
        let isOverride = ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES;
        rules.TheControlBar.m_commandButtons.put(rules.TheNameKeyGenerator.nameToKey(name), button, isOverride);
        Ok(())
    }
    /// ControlBar::parseCommandSetDefinition
    pub fn parseCommandSetDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let isOverride = ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES;
        let known = rules.findCommandSet(name);
        if known.is_some() && !isOverride {
            return error("INI_INVALID_DATA", format!("duplicate command set {}", text::shown(name)));
        }
        let mut set = if known.is_some() { rules.commandSet(known).clone() } else { CommandSet { m_name: name.into(), ..Default::default() } };
        ini.initFromINI(&mut set, rules)?;
        rules.TheControlBar.m_commandSets.put(rules.TheNameKeyGenerator.nameToKey(name), set, isOverride);
        Ok(())
    }
}
fn parseCommandButton(ini: &mut INI, rules: &mut Rules) -> Result<CommandButtonRef> {
    let token = ini.getNextToken()?;
    let commandButton = rules.findCommandButton(token);
    if commandButton.is_none() { error("INI_INVALID_DATA", format!("no button {}", text::shown(token))) } else { Ok(commandButton) }
}
