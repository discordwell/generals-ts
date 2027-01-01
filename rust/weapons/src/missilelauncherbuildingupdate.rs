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

//! Translated to Rust and changed: MissileLauncherBuildingUpdate.cpp: the doors of a building out of which a missile comes: they open when it is nearly ready.

use MissileLauncherBuildingUpdate_DoorStateType as Door;
use ModelConditionFlagType as Seen;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct MissileLauncherBuildingUpdate : SpecialPowerUpdateModule, version 1 {
        m_doorState: MissileLauncherBuildingUpdate_DoorStateType, save;
        m_timeoutState: MissileLauncherBuildingUpdate_DoorStateType, save;
        m_timeoutFrame: u32, save;
        m_specialPowerModule: Option<Idx<SpecialPowerModule>>, state;
    }
}
class!(MissileLauncherBuildingUpdate = classes::MISSILE_LAUNCHER_BUILDING_UPDATE, shared, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

impl MissileLauncherBuildingUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        specialPowerUpdate: Some(&SpecialPowerUpdateInterface {
            initiateIntentToDoSpecialPower: |w, this, power, _, _| Self::initiateIntentToDoSpecialPower(w, own(this.up()), power),
            isActive: |w, this| w[own::<Self>(this.up())].m_doorState != w[own::<Self>(this.up())].m_timeoutState,
            ..SpecialPowerUpdateModule::SPECIAL_POWER_UPDATE
        }),
        ..ModuleClass::of::<Self>()
    };

    fn initiateIntentToDoSpecialPower(w: &mut Now, this: Idx<Self>, power: SpecialPowerTemplateRef) -> bool {
        let Some(me) = w.owner::<_, Object>(this) else { return false };
        // Told to launch before the first update: the original crashes here. This is what GeneralsX does.
        let Some(module) = w[this].m_specialPowerModule else {
            if let Some(module) = specialPowerModuleOf(w, me, power) {
                w[module].m_availableOnFrame = u32::MAX
            }
            return false;
        };
        if !RTS::GENERALS() && data::<SpecialPowerModuleData>(w, module).m_specialPowerTemplate != power {
            return false;
        }
        let mut w = w.be(me);
        let this = w.mine(this);
        Self::switchToState(&mut w, this, Door::DOOR_WAITING_TO_CLOSE);
        true
    }

    fn switchToState(w: &mut W, this: Mine<Self>, dst: Door) {
        if w[this].m_doorState == dst {
            return;
        }
        let (d, me, now) = (data::<MissileLauncherBuildingUpdateModuleData>(w, this.idx()), w.me(), w.getFrame());
        let ready = w[this].m_specialPowerModule.map_or(0, |module| SpecialPowerModule::getReadyFrame(w, module));
        // What is seen meanwhile, until when, what comes then, and the effect. For now, this assumes at most one door
        let (seen, until, next, fx) = match dst {
            // we want this to be done BEFORE the power is ready, so end it one frame ahead.
            Door::DOOR_OPENING => (Some(Seen::MODELCONDITION_DOOR_1_OPENING), ready.wrapping_sub(frames(w, 1)), Door::DOOR_OPEN, d.m_openingFX),
            Door::DOOR_OPEN => (Some(Seen::MODELCONDITION_DOOR_1_WAITING_OPEN), 0, Door::DOOR_OPEN, d.m_openFX),
            Door::DOOR_WAITING_TO_CLOSE => {
                (Some(Seen::MODELCONDITION_DOOR_1_WAITING_TO_CLOSE), now + d.m_doorWaitOpenTime, Door::DOOR_CLOSING, d.m_waitingToCloseFX)
            }
            Door::DOOR_CLOSING => {
                let half = now.wrapping_add((ready.wrapping_sub(now) as i32 / 2) as u32);
                (Some(Seen::MODELCONDITION_DOOR_1_CLOSING), (now + d.m_doorClosingTime).min(half), Door::DOOR_CLOSED, d.m_closingFX)
            }
            _ => (None, 0, Door::DOOR_CLOSED, d.m_closedFX),
        };
        (w[this].m_doorState, w[this].m_timeoutFrame, w[this].m_timeoutState) = (dst, until, next);
        let all = [Seen::MODELCONDITION_DOOR_1_OPENING, Seen::MODELCONDITION_DOOR_1_WAITING_OPEN, Seen::MODELCONDITION_DOOR_1_WAITING_TO_CLOSE];
        for condition in all.into_iter().chain([Seen::MODELCONDITION_DOOR_1_CLOSING]) {
            w[me].m_modelCondition.set(condition, seen == Some(condition))
        }
        let pos = *w[me].getPosition();
        effectAt(w, fx, &pos);
        soundLoop(w, &d.m_openIdleAudio, dst == Door::DOOR_OPEN);
        if until > 0 {
            animationTakes(w, until.wrapping_sub(now), true)
        }
    }

    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |it: &Self| it.m_doorState == Door::DOOR_OPEN,
            |w, this| soundLoop(w, &data::<MissileLauncherBuildingUpdateModuleData>(w, this.idx()).m_openIdleAudio, true),
        )
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, me, now) = (data::<MissileLauncherBuildingUpdateModuleData>(w, this.idx()), w.me().idx(), w.getFrame());
        // If we are under construction, any decision we make about door status could be wrong. Our special power module is randomly going to be initialized or not (which would result in him reporting a 0 frame ready, which means we will start open).
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return UPDATE_SLEEP_NONE;
        }
        if w[this].m_specialPowerModule.is_none() {
            w[this].m_specialPowerModule = specialPowerModuleOf(w, me, d.m_specialPowerTemplate)
        }
        let Some(module) = w[this].m_specialPowerModule else { return UPDATE_SLEEP_NONE };
        let whenToStartOpening = SpecialPowerModule::getReadyFrame(w, module).saturating_sub(d.m_doorOpenTime);
        if w[this].m_timeoutFrame != 0 && now > w[this].m_timeoutFrame {
            let next = w[this].m_timeoutState;
            Self::switchToState(w, this, next)
        }
        if w[this].m_doorState != Door::DOOR_OPEN && SpecialPowerModule::isReady(w, module) {
            Self::switchToState(w, this, Door::DOOR_OPEN)
        } else if w[this].m_doorState == Door::DOOR_CLOSED && now >= whenToStartOpening {
            Self::switchToState(w, this, Door::DOOR_OPENING)
        }
        UPDATE_SLEEP_NONE
    }
}

/// Object::getSpecialPowerModule
fn specialPowerModuleOf(w: &W, me: Obj, power: SpecialPowerTemplateRef) -> Option<Idx<SpecialPowerModule>> {
    let is = |module: &Idx<BehaviorModule>| {
        moduleClass(w, *module).specialPower.is_some() && data::<SpecialPowerModuleData>(w, *module).m_specialPowerTemplate == power
    };
    w[me].m_behaviors.iter().copied().find(is).and_then(|module| w.down(module))
}
