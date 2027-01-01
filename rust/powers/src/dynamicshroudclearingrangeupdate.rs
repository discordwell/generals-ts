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

//! Translated to Rust and changed: of DynamicShroudClearingRangeUpdate.cpp and DynamicShroudClearingRangeUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

pub const GRID_FX_DECAL_COUNT: usize = 30;

fields! {
    #[derive(Clone)]
    pub struct DynamicShroudClearingRangeUpdate : UpdateModule, version 1 {
        m_stateCountDown: i32, save;
        m_totalFrames: i32, save;
        m_growStartDeadline: u32, save;
        m_sustainDeadline: u32, save;
        m_shrinkStartDeadline: u32, save;
        /// Just in case interval and state timing goes awry. This supersedes and makes us quit
        m_doneForeverFrame: u32, save;
        /// How long till I change my vision range again
        m_changeIntervalCountdown: u32, save;
        m_decalsCreated: bool, save;
        m_visionChangePerInterval: Real, save;
        /// What is my objects native vision range?
        m_nativeClearingRange: Real, save;
        m_currentClearingRange: Real, save;
        m_state: DynamicShroudClearingRangeUpdate_DSCRU_STATE, state;
        m_gridDecal: [RadiusDecal; GRID_FX_DECAL_COUNT], state;
    }
}
class!(DynamicShroudClearingRangeUpdate = classes::DYNAMIC_SHROUD_CLEARING_RANGE_UPDATE, private, is UpdateModule BehaviorModule);

impl DynamicShroudClearingRangeUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<DynamicShroudClearingRangeUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let (now, range) = (w.getFrame(), w[w.me()].m_shroudClearingRange);
            let it = &mut w[me];
            it.m_stateCountDown = (data.m_shrinkDelay + data.m_shrinkTime) as i32;
            it.m_totalFrames = it.m_stateCountDown.max(1);
            it.m_shrinkStartDeadline = it.m_stateCountDown as u32 - data.m_shrinkDelay;
            it.m_growStartDeadline = (it.m_stateCountDown as u32).wrapping_sub(data.m_growDelay);
            it.m_sustainDeadline = it.m_growStartDeadline.wrapping_sub(data.m_growTime);
            it.m_doneForeverFrame = now + it.m_stateCountDown as u32;
            it.m_nativeClearingRange = range
        }),
        update: Some(|_, _| later("DynamicShroudClearingRangeUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
