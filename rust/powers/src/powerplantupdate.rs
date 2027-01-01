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

//! Translated to Rust and changed: of PowerPlantUpdate.cpp and PowerPlantUpdate.h what a module has and what the original saves of it.

use bitflags::ModelConditionFlags;
use enums::ModelConditionFlagType as Condition;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct PowerPlantUpdate : UpdateModule, version 1 {
        /// TRUE when extend is all done
        m_extended: bool, save;
    }
}
class!(PowerPlantUpdate = classes::POWER_PLANT_UPDATE, private, is UpdateModule BehaviorModule);

impl PowerPlantUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| {
            // remove the extending condition and set the extened condition
            let me = w.me();
            let [upgrading, upgraded] =
                [Condition::MODELCONDITION_POWER_PLANT_UPGRADING, Condition::MODELCONDITION_POWER_PLANT_UPGRADED].map(|it| ModelConditionFlags::of([it]));
            w[me].m_modelCondition.clearAndSet(upgrading, upgraded);
            w[this.cast::<Self>()].m_extended = true;
            UPDATE_SLEEP_FOREVER
        }),
        ..ModuleClass::of::<Self>()
    };
    /// Extend, or de-extend instantly
    pub fn extendRods(w: &mut Now, this: Idx<PowerPlantUpdate>, extend: bool) {
        let (me, mine) = (w.me().idx(), w.mine(this));
        let time = data::<PowerPlantUpdateModuleData>(w, this).m_rodsExtendTime;
        if extend && !w[this].m_extended {
            w[me].m_modelCondition.set(Condition::MODELCONDITION_POWER_PLANT_UPGRADING, true);
            w[this].m_extended = true;
            setWakeFrame(w, mine, time)
        } else if !extend {
            w[me]
                .m_modelCondition
                .clear_BitFlags(ModelConditionFlags::of([Condition::MODELCONDITION_POWER_PLANT_UPGRADING, Condition::MODELCONDITION_POWER_PLANT_UPGRADED]));
            w[this].m_extended = false;
            setWakeFrame(w, mine, UPDATE_SLEEP_FOREVER)
        }
    }
}
