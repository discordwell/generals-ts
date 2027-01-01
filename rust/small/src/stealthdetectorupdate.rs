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

//! Translated to Rust and changed: StealthDetectorUpdate.cpp and StealthDetectorUpdate.h: reveals the stealthed units around its object.

use crate::{StealthUpdateMembers, wake};
use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;
use weapons::isKindOfMulti;

fields! {
    #[derive(Clone)]
    pub struct StealthDetectorUpdate : UpdateModule, version 1 {
        m_enabled: bool, save;
    }
}
class!(StealthDetectorUpdate = classes::STEALTH_DETECTOR_UPDATE, private, is UpdateModule BehaviorModule);

impl StealthDetectorUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<StealthDetectorUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_enabled = !data.m_initiallyDisabled;
            let sleep = if data.m_initiallyDisabled { UPDATE_SLEEP_FOREVER } else { w.int(1, data.m_updateRate as i32) as u32 };
            constructAsleep(w, this, sleep)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        ..ModuleClass::of::<Self>()
    };

    pub fn setSDEnabled(w: &mut Now, this: Obj, enabled: bool) {
        if let Some(detector) = Object::findModule::<Self>(w, this) {
            w[detector].m_enabled = enabled;
            wake(w, detector, if enabled { UPDATE_SLEEP_NONE } else { UPDATE_SLEEP_FOREVER })
        }
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (me, d) = (w.me().idx(), data::<StealthDetectorUpdateModuleData>(w, this.idx()));
        if w[me].isEffectivelyDead() {
            return UPDATE_SLEEP_FOREVER;
        }
        // We have to wait until we are fully constructed, but we will detect the moment we finish
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return UPDATE_SLEEP_NONE;
        }
        // We turn off forever the moment we are sold.
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD) {
            return UPDATE_SLEEP_FOREVER;
        }
        // Are we eligible to detect stealth while in a container?
        if let Some(contain) = w[me].m_containedBy.and_then(|container| w[container].m_contain) {
            let may = if ContainModuleInterface::isGarrisonable(w, contain) { d.m_canDetectWhileGarrisoned } else { d.m_canDetectWhileTransported };
            if !may {
                return d.m_updateRate;
            }
        }
        let range = if d.m_detectionRange > 0.0 { d.m_detectionRange } else { w[me].m_visionRange };
        // only consider items that are currently stealthed.
        let hides = |it: Obj| {
            (w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) || hidesSomebody(w, it))
                && Object::getRelationship(w, me, it) != Relationship::ALLIES
                && isKindOfMulti(w, it, d.m_extraDetectKindof, d.m_extraDetectKindofNot)
                && w[it].isOffMap() == w[me].isOffMap()
                && !w[it].isEffectivelyDead()
        };
        let all = iterateObjectsInRange(w, Around::Thing(me), range, DistanceCalculationType::FROM_CENTER_2D, hides);
        // updateRate PLUS 1 is necessary to ensure it stays detected 'till we are called again...
        let (until, mut found) = (d.m_updateRate + frames(w, 1), Vec::new());
        for (them, _) in all {
            if let Some(stealth) = w[them].m_stealth {
                let id = w.getID(them);
                found.push(id);
                // if this object was not previously detected it is now being revealed and we want to do some UI feedback, for the player revealing the stealth unit and for the unit being revealed
                if !w[them].testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED) {
                    for (whose, isMine) in [(me, false), (them, true)] {
                        if let Some(player) = Object::getPlayerIndex(w, whose) {
                            show(w, Audience::Player(player), Seen::Detected { who: id, isMine })
                        }
                    }
                }
                w.tell(rank::ORDER, them, move |w| {
                    let stealth = w.mine(stealth);
                    StealthUpdate::markAsDetected(w, stealth, until)
                })
            } else if let Some(contain) = w[them].m_contain.filter(|_| hidesSomebody(w, them)) {
                // perhaps they are garrisoning something stealthy, eh?
                for rider in ContainModuleInterface::getContainedItemsList(w, contain) {
                    let Some(stealth) = w[rider].m_stealth else { continue };
                    found.push(w.getID(them));
                    if Object::getControllingPlayer(w, me) != Object::getControllingPlayer(w, rider)
                        && Object::getRelationship(w, me, rider) != Relationship::ALLIES
                    {
                        let until = d.m_updateRate + frames(w, 2);
                        w.tell(rank::ORDER, rider, move |w| {
                            let stealth = w.mine(stealth);
                            StealthUpdate::markAsDetected(w, stealth, until)
                        })
                    }
                }
            }
        }
        let who = w.getID(me);
        show(w, Audience::Thing, Seen::Ping { who, found });
        d.m_updateRate
    }
}
/// A house in which somebody sits who is not seen
fn hidesSomebody(w: &W, it: Obj) -> bool {
    w[it].m_contain.is_some_and(|contain| w[contain].m_stealthUnitsContained != 0 && ContainModuleInterface::isGarrisonable(w, contain))
}
