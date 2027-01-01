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

//! Translated to Rust and changed: of DynamicShroudClearingRangeUpdate.cpp and DynamicShroudClearingRangeUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DynamicShroudClearingRangeUpdateModuleData : UpdateModuleData {
        /// wait until
        m_shrinkDelay: u32, "ShrinkDelay": INI::parseDurationUnsignedInt;
        /// then shrink this fast
        m_shrinkTime: u32, "ShrinkTime": INI::parseDurationUnsignedInt;
        /// wait until
        m_growDelay: u32, "GrowDelay": INI::parseDurationUnsignedInt;
        /// then grow this fast
        m_growTime: u32, "GrowTime": INI::parseDurationUnsignedInt;
        /// Then change to this
        m_finalVision: Real, "FinalVision": INI::parseReal;
        /// And update my Object every this long
        m_changeInterval: u32, "ChangeInterval": INI::parseDurationUnsignedInt;
        /// Update every this long while growing
        m_growInterval: u32, "GrowInterval": INI::parseDurationUnsignedInt;
        /// For the pseudo-wireframe decal effect
        m_gridDecalTemplate: RadiusDecalTemplate, "GridDecalTemplate": parseRadiusDecalTemplate;
    }
}
module_data!(DynamicShroudClearingRangeUpdateModuleData: UpdateModuleData);
