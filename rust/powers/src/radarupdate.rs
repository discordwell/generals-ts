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

//! Translated to Rust and changed: of RadarUpdate.cpp and RadarUpdate.h what a module has and what the original saves of it.

use bitflags::ModelConditionFlags;
use enums::ModelConditionFlagType as Condition;
use fields::fields;
use object::*;
use world::{Idx, Mine, Now, W};

fields! {
    #[derive(Clone)]
    pub struct RadarUpdate : UpdateModule, version 1 {
        /// radar will be done extending on this frame
        m_extendDoneFrame: u32, save;
        /// true when extend is all done
        m_extendComplete: bool, save;
        /// true when radar is actually online and generating radar information.
        m_radarActive: bool, save;
    }
}
class!(RadarUpdate = classes::RADAR_UPDATE, private, is UpdateModule BehaviorModule);

impl RadarUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), ..ModuleClass::of::<Self>() };
    fn update(w: &mut W, this: Mine<RadarUpdate>) -> SleepTime {
        let (me, now) = (w.me(), w.getFrame());
        let radar = &mut w[this];
        if radar.m_extendDoneFrame != 0 && !radar.m_extendComplete && now > radar.m_extendDoneFrame {
            (radar.m_extendComplete, radar.m_extendDoneFrame) = (true, 0);
            let [extending, upgraded] =
                [Condition::MODELCONDITION_RADAR_EXTENDING, Condition::MODELCONDITION_RADAR_UPGRADED].map(|it| ModelConditionFlags::of([it]));
            w[me].m_modelCondition.clearAndSet(extending, upgraded)
        }
        UPDATE_SLEEP_NONE
    }
    pub fn extendRadar(w: &mut Now, this: Idx<RadarUpdate>) {
        let (me, now) = (w.me().idx(), w.getFrame());
        let time = data::<RadarUpdateModuleData>(w, this).m_radarExtendTime;
        w[me].m_modelCondition.set(Condition::MODELCONDITION_RADAR_EXTENDING, true);
        // mark the frame that the extension will be done on
        w[this].m_extendDoneFrame = (now as Real + time) as u32;
        w[this].m_radarActive = true
    }
}
