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

//! Translated to Rust and changed: FireSpreadUpdate.cpp: what is on fire throws embers, and sets on fire whoever is nearest and can burn.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FireSpreadUpdate : UpdateModule, version 1 {

    }
}
class!(FireSpreadUpdate = classes::FIRE_SPREAD_UPDATE, private, is UpdateModule BehaviorModule);

impl FireSpreadUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, me) = (data::<FireSpreadUpdateModuleData>(w, this.idx()), w.me().idx());
        if !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_AFLAME) {
            return UPDATE_SLEEP_FOREVER; // not on fire -- sleep forever
        }
        burstLater(w, FXListRef::NONE, d.m_oclEmbers);
        if d.m_spreadTryRange != 0.0 {
            // This will spread fire explicitly. It must be burnable in general, and burnable now
            let burns = |it: Obj| Object::findModule::<FlammableUpdate>(w, it).is_some_and(|it| w[it].wouldIgnite());
            if let Some((other, _)) = getClosestObject(w, Around::Thing(me), d.m_spreadTryRange, DistanceCalculationType::FROM_CENTER_3D, burns) {
                w.then(rank::DAMAGE, other, move |w| {
                    if let Some(it) = Object::findModule::<FlammableUpdate>(w, other) {
                        FlammableUpdate::tryToIgnite(w, other, it)
                    }
                })
            }
        }
        Self::calcNextSpreadDelay(w, d)
    }
    /// Of somebody who has just caught fire
    pub fn startFireSpreading(w: &mut Now, me: Obj) {
        if let Some(this) = Object::findModule::<Self>(w, me)
            && w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_AFLAME)
        {
            let d = data::<FireSpreadUpdateModuleData>(w, this);
            let delay = Self::calcNextSpreadDelay(w, d);
            sleepOf(w, me, this, delay)
        }
    }
    fn calcNextSpreadDelay(w: &mut W, d: &FireSpreadUpdateModuleData) -> u32 {
        (w.int(d.m_minSpreadTryDelayData as i32, d.m_maxSpreadTryDelayData as i32) as u32).max(1)
    }
}
