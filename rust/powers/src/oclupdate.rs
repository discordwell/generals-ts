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

//! Translated to Rust and changed: OCLUpdate.cpp and OCLUpdate.h: makes something every so often: a supply drop zone, an oil derrick in a mission.

use crate::*;
use bitflags::DisabledMaskType;
use damage::createAtPosition;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct OCLUpdate : UpdateModule, version 1 {
        m_nextCreationFrame: u32, save;
        m_timerStartedFrame: u32, save;
        m_isFactionNeutral: bool = true, save(zero hour);
        m_currentPlayerColor: i32, save(zero hour);
    }
}
class!(OCLUpdate = classes::OCL_UPDATE, private, is UpdateModule BehaviorModule);

impl OCLUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        // While it is disabled its time is put off.
        disabledTypesToProcess: Some(|_, _| if RTS::GENERALS() { DisabledMaskType::NONE } else { DisabledMaskType::ALL }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let me = w.me();
        if !RTS::GENERALS() && w[me].isDisabled() {
            // 0 says that its time has not begun. A closed fault: whatever is disabled while it is finished counts up from there.
            if w[this].m_nextCreationFrame != 0 || !w.isOptimized() {
                w[this].m_nextCreationFrame = w[this].m_nextCreationFrame.wrapping_add(1)
            }
            return UPDATE_SLEEP_NONE;
        }
        let data = data::<OCLUpdateModuleData>(w, this.idx());
        // Its player, if it is one who plays and not the neutral one or the civilians
        let owner = Object::getControllingPlayer(w, me.idx());
        if data.m_isFactionTriggered {
            let color = owner.map(|player| &w[player]).filter(|player| player.m_isPlayableSide).map(|player| player.m_color);
            match color {
                // If this is no longer under player control, then we set the faction to neutral
                None => w[this].m_isFactionNeutral = true,
                // A player captures the building, or another one: reset the timer
                Some(color) if w[this].m_isFactionNeutral || w[this].m_currentPlayerColor != color => {
                    (w[this].m_currentPlayerColor, w[this].m_isFactionNeutral) = (color, false);
                    Self::setNextCreationFrame(w, this)
                }
                _ => {}
            }
            if w[this].m_isFactionNeutral {
                return w.dozesBeside(UPDATE_SLEEP_FOREVER);
            }
        }
        // too soon, or not built yet
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return w.dozesBeside(UPDATE_SLEEP_FOREVER);
        }
        if w.getFrame() < w[this].m_nextCreationFrame {
            return w.dozesBeside(w[this].m_nextCreationFrame - w.getFrame());
        }
        // You don't get to actually spread the first try, you start on a timer, then go
        let isFirst = w[this].m_nextCreationFrame == 0;
        Self::setNextCreationFrame(w, this);
        if isFirst {
            return UPDATE_SLEEP_NONE;
        }
        let ocl = if data.m_isFactionTriggered {
            let side = owner.map(|player| &w[player].m_side);
            data.m_factionOCL.iter().find(|info| Some(&info.m_factionName) == side).map_or(ObjectCreationListRef::NONE, |info| info.m_ocl)
        } else {
            data.m_ocl
        };
        if ocl.is_some() {
            let (me, pos, angle) = (me.idx(), *w[me].getPosition(), if RTS::GENERALS() { INVALID_ANGLE } else { w[me].getOrientation() });
            let from = if data.m_isCreateAtEdge { findClosestEdgePoint(w, &pos) } else { pos };
            w.then(rank::MAKE, me, move |w| {
                createAtPosition(w, ocl, Some(me), &from, Some(pos), angle, 0);
            })
        }
        UPDATE_SLEEP_NONE
    }
    pub fn setNextCreationFrame(w: &mut W, this: Mine<Self>) {
        let data = data::<OCLUpdateModuleData>(w, this.idx());
        let delay = w.int(data.m_minDelay as i32, data.m_maxDelay as i32) as u32;
        let now = w.getFrame();
        (w[this].m_timerStartedFrame, w[this].m_nextCreationFrame) = (now, now.wrapping_add(delay))
    }
}
