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

//! Translated to Rust and changed: ObjectDefectionHelper.cpp and ObjectDefectionHelper.h: who has changed sides is not seen as an enemy by his old comrades for a while.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use members::members;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ObjectDefectionHelper : ObjectHelper, version 1 {
        /// The timer: absolute frames, not counters
        m_defectionDetectionStart: u32, save;
        m_defectionDetectionEnd: u32, save;
        /// Keeps track of the flashing rate
        m_defectionDetectionFlashPhase: Real, save;
        /// AmericaInfPilot uses defect to become temporarily "invulnerable"
        m_doDefectorFX: bool, save;
    }
}
class!(ObjectDefectionHelper = classes::OBJECT_DEFECTION_HELPER, private, is ObjectHelper UpdateModule BehaviorModule);

/// How long the longest such time is, in the original's frames
const DEFECTION_DETECTION_TIME_MAX: i32 = 30 * 10;
const UNDETECTED_DEFECTOR: u8 = Object_ObjectPrivateStatusBits::UNDETECTED_DEFECTOR.0 as u8;

impl ObjectDefectionHelper {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let me = w.me();
        // if we are here, we should be an undetected defector, but just in case someone has changed us behind our backs...
        if w[me].m_privateStatus & UNDETECTED_DEFECTOR == 0 {
            return UPDATE_SLEEP_FOREVER;
        }
        let now = w.getFrame();
        let isOver = now >= w[this].m_defectionDetectionEnd;
        // dead or attacking... our cover is blown. This only handles attacks with weapons. The groupDoSpecialPower...() functions clear the flag too.
        if isOver || w[me].isEffectivelyDead() || w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON) {
            w[me].m_privateStatus &= !UNDETECTED_DEFECTOR;
            // timer has reached zero, so we flash white once
            if isOver && w[this].m_doDefectorFX {
                let who = w.getID(me.idx());
                show(w, Audience::Thing, Seen::Flash { who, by: ObjectID::INVALID_ID })
            }
            return UPDATE_SLEEP_FOREVER; // hey, we're done.
        }
        // skip fx if merely 'invulnerable'
        if w[this].m_doDefectorFX {
            // were we in a flashy phase last frame? It flashes more and more often.
            let wasOn = w[this].m_defectionDetectionFlashPhase as i32 & 1 != 0;
            let timeLeft = w[this].m_defectionDetectionEnd - now;
            let longest = frames(w, DEFECTION_DETECTION_TIME_MAX) as Real;
            let each = 30.0 / stepsPerSecond(w) as Real;
            w[this].m_defectionDetectionFlashPhase += 0.5 * (1.0 - timeLeft as Real / longest) * each;
            if wasOn && w[this].m_defectionDetectionFlashPhase as i32 & 1 == 0 {
                let who = w.getID(me.idx());
                show(w, Audience::Thing, Seen::Flash { who, by: who })
            }
        }
        UPDATE_SLEEP_NONE
    }
    pub fn startDefectionTimer(w: &mut Now, whose: Obj, numFrames: u32, withDefectorFX: bool) {
        let Some(this) = Object::findModule::<Self>(w, whose) else { return };
        let isDefector = w[whose].m_privateStatus & UNDETECTED_DEFECTOR != 0;
        let now = w.getFrame();
        if isDefector {
            let it = &mut w[this];
            (it.m_defectionDetectionStart, it.m_defectionDetectionEnd) = (now, now.wrapping_add(numFrames));
            (it.m_defectionDetectionFlashPhase, it.m_doDefectorFX) = (0.0, withDefectorFX)
        }
        let mut w = w.be(whose);
        let this = w.mine(this);
        setWakeFrame(&mut w, this, if isDefector { UPDATE_SLEEP_NONE } else { UPDATE_SLEEP_FOREVER })
    }
}

#[members(Defection)]
impl Object {
    /// For so many frames nobody attacks it, and nothing of that is seen: a pilot who has just got out.
    pub fn goInvulnerable(w: &mut Now, this: Obj, time: u32) {
        w[this].setUndetectedDefector(time > 0);
        ObjectDefectionHelper::startDefectionTimer(w, this, time, false)
    }
}
