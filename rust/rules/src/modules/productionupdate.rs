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

//! Translated to Rust and changed: of ProductionUpdate.cpp and ProductionUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct QuantityModifier {
        m_templateName: AsciiString;
        m_quantity: i32;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct ProductionUpdateModuleData : UpdateModuleData {
        /// has a door animation(s) upon unit built and exit
        m_numDoorAnimations: i32, "NumDoorAnimations": INI::parseInt;
        /// in frames, time it takes the door to open
        m_doorOpeningTime: u32, "DoorOpeningTime": INI::parseDurationUnsignedInt;
        /// in frames, time we should leave the door open
        m_doorWaitOpenTime: u32, "DoorWaitOpenTime": INI::parseDurationUnsignedInt;
        /// in frames, time it takes to close the door
        m_doorClosingTime: u32, "DoorCloseTime": INI::parseDurationUnsignedInt;
        /// in frames, how long we state in "construction complete" condition after making something
        m_constructionCompleteDuration: u32, "ConstructionCompleteDuration": INI::parseDurationUnsignedInt;
        /// Quantity modifiers modify the number of specified object to created whenever produced.
        m_quantityModifiers: Vec<QuantityModifier>, "QuantityModifier": parseAppendQuantityModifier;
        /// max things that can be queued at once.
        m_maxQueueEntries: i32 = 9, "MaxQueueEntries": INI::parseInt;
        m_disabledTypesToProcess: DisabledMaskType = DisabledMaskType::of([DisabledType::DISABLED_HELD]), "DisabledTypesToProcess": DisabledMaskType::parseFromINI;
    }
}
module_data!(ProductionUpdateModuleData: UpdateModuleData);

fn parseAppendQuantityModifier(ini: &mut INI, m_quantityModifiers: &mut Vec<QuantityModifier>) -> Result<()> {
    let (m_templateName, m_quantity) = nameAndCount(ini)?;
    m_quantityModifiers.push(QuantityModifier { m_templateName, m_quantity });
    Ok(())
}
