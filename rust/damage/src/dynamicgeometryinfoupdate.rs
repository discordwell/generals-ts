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

//! Translated to Rust and changed: DynamicGeometryInfoUpdate.cpp: a thing grows or shrinks from one size to another in so much time, and back again if that is said.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DynamicGeometryInfoUpdate : UpdateModule, version 1 {
        m_startingDelayCountdown: u32, save;
        m_timeActive: u32, save;
        m_started: bool, save;
        m_finished: bool, save;
        /// do a reverse at transition time
        m_reverseAtTransitionTime: bool, save;
        /// direction we're growing/shrinking. The C++ never sets it and only saves it.
        m_direction: DynamicGeometryInfoUpdate_DynamicGeometryDirection, save;
        /// TRUE once we've switched directions
        m_switchedDirections: bool, save;
        m_initialHeight: Real, save;
        m_initialMajorRadius: Real, save;
        m_initialMinorRadius: Real, save;
        m_finalHeight: Real, save;
        m_finalMajorRadius: Real, save;
        m_finalMinorRadius: Real, save;
    }
}
class!(DynamicGeometryInfoUpdate = classes::DYNAMIC_GEOMETRY_INFO_UPDATE, private, open, is UpdateModule BehaviorModule);

impl DynamicGeometryInfoUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<DynamicGeometryInfoUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let it = &mut w[me];
            it.m_startingDelayCountdown = data.m_initialDelay.max(1);
            it.m_reverseAtTransitionTime = data.m_reverseAtTransitionTime;
            it.m_initialHeight = data.m_initialHeight;
            it.m_initialMajorRadius = data.m_initialMajorRadius;
            it.m_initialMinorRadius = data.m_initialMinorRadius;
            it.m_finalHeight = data.m_finalHeight;
            it.m_finalMajorRadius = data.m_finalMajorRadius;
            it.m_finalMinorRadius = data.m_finalMinorRadius
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    /// I will go from initial to final in transitionTime frames, smoothly. I won't change type until that is actually needed as a task.
    pub fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        if w[this].m_finished {
            return UPDATE_SLEEP_NONE;
        }
        if !w[this].m_started {
            w[this].m_startingDelayCountdown = w[this].m_startingDelayCountdown.wrapping_sub(1);
            if w[this].m_startingDelayCountdown > 0 {
                return UPDATE_SLEEP_NONE;
            }
            w[this].m_started = true
        }
        // Either we've been running, or we just started right now.  Doesn't matter.
        let (d, me) = (data::<DynamicGeometryInfoUpdateModuleData>(w, this.idx()), w.me());
        let it = &w[this];
        // Without a transition time the original divides 0 by 0. The reference takes the final geometry then.
        let ratio = if d.m_transitionTime > 0 { it.m_timeActive as Real / d.m_transitionTime as Real } else { 1.0 };
        let between = |from: Real, to: Real| from + ratio * (to - from);
        let (height, major, minor) = (
            between(it.m_initialHeight, it.m_finalHeight),
            between(it.m_initialMajorRadius, it.m_finalMajorRadius),
            between(it.m_initialMinorRadius, it.m_finalMinorRadius),
        );
        let old = &w[me].m_geometryInfo;
        let geometry = GeometryInfo::new(old.m_type, old.m_isSmall, height, major, minor);
        setGeometryInfo(w, geometry);

        // we've not been active another frame .. increment out counter
        let it = &mut w[this];
        it.m_timeActive += 1;
        // greater, so an update that is exactly right will be done
        if it.m_timeActive > d.m_transitionTime {
            // if we're supposed to reverse at transition time do so now if we haven't already
            if it.m_reverseAtTransitionTime {
                // switch directions, reset time active, and turn off the switch at transition time
                (it.m_switchedDirections, it.m_timeActive, it.m_reverseAtTransitionTime) = (true, 0, false);
                // swap the initial and final values
                (it.m_initialHeight, it.m_initialMajorRadius, it.m_initialMinorRadius) = (d.m_finalHeight, d.m_finalMajorRadius, d.m_finalMinorRadius);
                (it.m_finalHeight, it.m_finalMajorRadius, it.m_finalMinorRadius) = (d.m_initialHeight, d.m_initialMajorRadius, d.m_initialMinorRadius)
            } else {
                // no switch needed ... we're all done
                it.m_finished = true
            }
        }
        UPDATE_SLEEP_NONE
    }
}
/// Object::setGeometryInfo of whose turn it is: who looks for it or touches it learns of its new size when the batch is over.
pub fn setGeometryInfo(w: &mut W, geometry: GeometryInfo) {
    let me = w.me();
    w[me].m_geometryInfo = geometry;
    let me = me.idx();
    w.then(rank::PLACE, me, move |w| {
        PartitionManager_unRegisterObject(w, me);
        PartitionManager_registerObject(w, me)
    })
}
