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

//! Translated to Rust and changed: DynamicShroudClearingRangeUpdate.cpp and DynamicShroudClearingRangeUpdate.h: how far it sees grows, stays and shrinks again: satellites, scans.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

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
        /// The players see its grid, m_gridDecal.
        m_hasGrid: bool, state;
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
        update: Some(|w, this| Self::update(w, this.cast())),
        onDelete: Some(|w, this| {
            let (who, isOn) = (w.getID(w.me().idx()), false);
            if w[own::<Self>(this)].m_hasGrid {
                show(w, Audience::Thing, Seen::Grid { who, isOn, range: 0.0, whole: 0.0, frames: 0 })
            }
        }),
        ..ModuleClass::of::<Self>()
    };

    /// it is important that this gets called every frame without sleeping because it may need to respond to changing vision range from scripts & stuff
    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        use DynamicShroudClearingRangeUpdate_DSCRU_STATE as S;
        let (me, now) = (w.me(), w.getFrame());
        let data = data::<DynamicShroudClearingRangeUpdateModuleData>(w, this.idx());
        let it = &mut w[this];
        if it.m_state == S::DSCRU_SLEEPING {
            return if w.isExact() { UPDATE_SLEEP_NONE } else { UPDATE_SLEEP_FOREVER };
        }
        if !it.m_decalsCreated {
            (it.m_decalsCreated, it.m_hasGrid) = (true, !data.m_gridDecalTemplate.m_name.is_empty())
        }
        // The deadlines are unsigned: one that would lie before 0 is a very large number.
        let left = it.m_stateCountDown as u32;
        if it.m_stateCountDown <= 0 || now > it.m_doneForeverFrame {
            it.m_state = S::DSCRU_DONE_FOREVER
        } else if left <= it.m_shrinkStartDeadline {
            it.m_state = S::DSCRU_SHRINKING
        } else if left <= it.m_sustainDeadline {
            it.m_state = S::DSCRU_SUSTAINING
        } else if left <= it.m_growStartDeadline {
            it.m_state = S::DSCRU_GROWING
        }
        // animateGridDecals, or killGridDecals
        let isSeen = matches!(it.m_state, S::DSCRU_NOT_STARTED_YET | S::DSCRU_GROWING);
        let (range, whole, steps) = (it.m_currentClearingRange, it.m_nativeClearingRange, it.m_totalFrames - it.m_stateCountDown);
        if it.m_hasGrid && (isSeen || it.m_state != S::DSCRU_SHRINKING) {
            it.m_hasGrid = isSeen;
            let (who, frames) = (w.getID(me.idx()), (steps as Real / stepsPerFrame(w)) as u32);
            show(w, Audience::Thing, Seen::Grid { who, isOn: isSeen, range, whole, frames })
        }
        let it = &mut w[this];
        let native = it.m_nativeClearingRange;
        match it.m_state {
            S::DSCRU_GROWING => {
                it.m_currentClearingRange += native / data.m_growTime.max(1) as Real;
                if it.m_currentClearingRange >= native {
                    it.m_state = S::DSCRU_SUSTAINING
                }
            }
            S::DSCRU_SUSTAINING => it.m_currentClearingRange = native,
            S::DSCRU_SHRINKING => it.m_currentClearingRange -= (native - data.m_finalVision) / data.m_shrinkTime.max(1) as Real,
            S::DSCRU_DONE_FOREVER => it.m_currentClearingRange = data.m_finalVision,
            _ => {}
        }
        if it.m_stateCountDown > 0 {
            it.m_stateCountDown -= 1
        }
        if it.m_changeIntervalCountdown > 0 {
            it.m_changeIntervalCountdown -= 1
        } else {
            // reset per change timer
            it.m_changeIntervalCountdown = if it.m_state == S::DSCRU_GROWING { data.m_growInterval } else { data.m_changeInterval };
            // We are done forever, and have done the final update, so sleep.
            if it.m_state == S::DSCRU_DONE_FOREVER {
                it.m_state = S::DSCRU_SLEEPING
            }
            let (range, me) = (it.m_currentClearingRange, me.idx());
            w.then(rank::COUNT, me, move |w| setShroudClearingRange(w, me, range))
        }
        UPDATE_SLEEP_NONE
    }
}
