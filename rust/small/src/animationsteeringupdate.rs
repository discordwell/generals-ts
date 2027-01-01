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

//! Translated to Rust and changed: AnimationSteeringUpdate.cpp and AnimationSteeringUpdate.h: uses animation states to handle steering: a bike leans into its curve.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct AnimationSteeringUpdate : UpdateModule, version 1 {
        m_currentTurnAnim: ModelConditionFlagType = ModelConditionFlagType::MODELCONDITION_INVALID, state;
        m_nextTransitionFrame: u32, state;
    }
}
class!(AnimationSteeringUpdate = classes::ANIMATION_STEERING_UPDATE, private, is UpdateModule BehaviorModule);

impl AnimationSteeringUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| {
            Self::update(w, this.cast());
            UPDATE_SLEEP_NONE
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) {
        use ModelConditionFlagType as M;
        let (me, now) = (w.me(), w.getFrame());
        let Some(physics) = w[me].m_physics.map(|physics| w.mine(physics)).filter(|_| now >= w[this].m_nextTransitionFrame) else { return };
        let turn = w[physics].m_turning;
        let is = w[this].m_currentTurnAnim;
        let (right, left, straight) = (PhysicsTurningType::TURN_NEGATIVE, PhysicsTurningType::TURN_POSITIVE, PhysicsTurningType::TURN_NONE);
        let next = match is {
            // We're currently going straight. Check if we want to turn.
            M::MODELCONDITION_INVALID if turn == right => M::MODELCONDITION_CENTER_TO_RIGHT,
            M::MODELCONDITION_INVALID if turn == left => M::MODELCONDITION_CENTER_TO_LEFT,
            // We're currently initiating a turn. The only thing we can do go back to center or maintain the turn.
            M::MODELCONDITION_CENTER_TO_RIGHT if turn != right => M::MODELCONDITION_RIGHT_TO_CENTER,
            M::MODELCONDITION_CENTER_TO_LEFT if turn != left => M::MODELCONDITION_LEFT_TO_CENTER,
            // Finish the turn
            M::MODELCONDITION_LEFT_TO_CENTER | M::MODELCONDITION_RIGHT_TO_CENTER if turn == straight => M::MODELCONDITION_INVALID,
            _ => return,
        };
        if is != M::MODELCONDITION_INVALID {
            w[me].m_modelCondition.set(is, false)
        }
        let mut until = now;
        if next != M::MODELCONDITION_INVALID {
            w[me].m_modelCondition.set(next, true);
            until = now.wrapping_add(data::<AnimationSteeringUpdateModuleData>(w, this.idx()).m_transitionFrames)
        }
        (w[this].m_currentTurnAnim, w[this].m_nextTransitionFrame) = (next, until)
    }
}
