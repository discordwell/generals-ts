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

//! Translated to Rust and changed: DeployStyleAIUpdate.cpp: who has to unfold before he shoots and to fold up before he drives.

use crate::deploystyleaiupdate_generals::{self as generals, Outside};
use crate::*;
use DeployStateTypes as State;
use ModelConditionFlagType as Seen;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;
use weapons::WeaponMembers;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct DeployStyleAIUpdate : AIUpdateInterface, state {
        m_state: DeployStateTypes = DeployStateTypes::READY_TO_MOVE, state;
        m_frameToWaitForDeploy: u32, state;
        m_outside: Outside, state;
    }
}
impl Snapshot for DeployStyleAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        if RTS::GENERALS() {
            return generals::xfer(self, xfer);
        }
        if xferVersion(xfer, 4)? < 4 {
            return Err(xfer::Error("a saved game of an old version of the original"));
        }
        self.base.xfer(xfer)?;
        self.m_state.xfer(xfer)?;
        self.m_frameToWaitForDeploy.xfer(xfer)
    }
}
class!(DeployStyleAIUpdate = classes::DEPLOY_STYLE_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

type Deploying = Mine<DeployStyleAIUpdate>;

impl DeployStyleAIUpdate {
    /// The first game has another class of this name.
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| if RTS::GENERALS() { generals::update(w, this.cast()) } else { Self::update(w, this.cast()) }),
        ai: Some(&AIInterface {
            aiDoCommand: |w, this, parms| {
                if RTS::GENERALS() { generals::aiDoCommand(w, this.cast(), parms) } else { AIUpdateInterface::aiDoCommand(w, this, parms) }
            },
            // He enters an idle state while he unfolds, but scripting relies on him never claiming to be "idle" then.
            isIdle: |w, this| !w[this.cast::<Self>()].m_outside.m_hasOutsideCommand && (AIUpdateInterface::AI.isIdle)(w, this),
            ..AIUpdateInterface::AI
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Deploying) -> SleepTime {
        let (ai, me, now): (Ai, _, _) = (this.up(), w.me(), w.getFrame());
        // Are we attempting to move? If so we can't do it unless we are undeployed.
        let isTryingToMove = w[ai].m_waitingForPath || w[ai].m_hasPath;
        // Are we trying to attack something. If so, we need to be in range before we can do so.
        let weapon = w[me].getCurrentWeapon().filter(|_| AIUpdateInterface::isAttacking(w, ai));
        let target = AIUpdateInterface::getCurrentTarget(w, ai);
        let isInRange = weapon.zip(target).is_some_and(|(weapon, target)| Weapon::isTargetWithinAttackRange(w, weapon, me.idx(), target));
        // Are we in guard mode? If so, are we idle... idle guarders deploy for fastest response against attackers.
        let isInGuardIdleState = AIStateMachine::isInGuardIdleState(w, ai);

        let waits = w[this].m_frameToWaitForDeploy != 0;
        if waits && now >= w[this].m_frameToWaitForDeploy {
            match w[this].m_state {
                State::DEPLOY => Self::setMyState(w, this, State::READY_TO_ATTACK, false),
                State::UNDEPLOY => Self::setMyState(w, this, State::READY_TO_MOVE, false),
                _ => {}
            }
        }
        let waits = w[this].m_frameToWaitForDeploy != 0;
        // A repair: they stop where their goal comes into reach, and deploy there, whatever they have been told.
        if (isInRange || isInGuardIdleState) && !(w.isOptimized() && isTryingToMove) {
            match w[this].m_state {
                // We're need to deploy before we can attack.
                State::READY_TO_MOVE => Self::setMyState(w, this, State::DEPLOY, false),
                // Reverse the undeploy at it's current frame!
                State::UNDEPLOY if waits => Self::setMyState(w, this, State::DEPLOY, true),
                // If turrets are aligning, we are able to attack right now.
                State::ALIGNING_TURRETS => Self::setMyState(w, this, State::READY_TO_ATTACK, false),
                _ => {}
            }
        } else if isTryingToMove {
            let tur = AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx());
            let isCentering = data::<DeployStyleAIUpdateModuleData>(w, this.idx()).m_turretsMustCenterBeforePacking;
            match w[this].m_state {
                // Turrets need to center before we can undeploy.
                State::READY_TO_ATTACK if tur.is_some() && isCentering => Self::setMyState(w, this, State::ALIGNING_TURRETS, false),
                // Start undeploying.
                State::READY_TO_ATTACK => Self::setMyState(w, this, State::UNDEPLOY, false),
                // Reverse the deploy at it's current frame!
                State::DEPLOY if waits => Self::setMyState(w, this, State::UNDEPLOY, true),
                // Turrets are centers, so now we can undeploy.
                State::ALIGNING_TURRETS if tur.is_some_and(|tur| AIUpdateInterface::isTurretInNaturalPosition(w, ai, tur)) => {
                    Self::setMyState(w, this, State::UNDEPLOY, false)
                }
                _ => {}
            }
        }

        match w[this].m_state {
            State::READY_TO_MOVE if isTryingToMove => w[me].m_modelCondition.set(Seen::MODELCONDITION_MOVING, true),
            state @ (State::DEPLOY | State::UNDEPLOY | State::ALIGNING_TURRETS) => {
                let d = data::<DeployStyleAIUpdateModuleData>(w, this.idx());
                if d.m_manualDeployAnimations && state != State::ALIGNING_TURRETS {
                    let framesLeft = w[this].m_frameToWaitForDeploy.wrapping_sub(now);
                    // The time to pack, although this unpacks: so in the original.
                    let frame = if state == State::DEPLOY { d.m_packTime.saturating_sub(framesLeft) } else { framesLeft };
                    let who = w.getID(me.idx());
                    object::show(w, Audience::Thing, object::Seen::AnimationAt { who, frame })
                }
                AIStateMachine::setTemporaryState(w, ai, AIStateType::AI_BUSY, UPDATE_SLEEP_NONE);
                w[ai].setLocomotorGoalNone()
            }
            _ => {}
        }
        AIUpdateInterface::update(w, ai);
        // We can't sleep the deploy AI because any new commands need to be caught and sent into busy state during the update.
        UPDATE_SLEEP_NONE
    }

    fn setMyState(w: &mut W, this: Deploying, stateID: State, reverseDeploy: bool) {
        let (ai, me, now, d): (Ai, _, _, _) = (this.up(), w.me(), w.getFrame(), data::<DeployStyleAIUpdateModuleData>(w, this.idx()));
        let show = |w: &mut W, goes: &[Seen], comes: Option<Seen>| {
            goes.iter().for_each(|it| w[me].m_modelCondition.set(*it, false));
            comes.into_iter().for_each(|it| w[me].m_modelCondition.set(it, true))
        };
        w[this].m_state = stateID;
        // From the middle of the other movement it takes as long as that has lasted.
        let framesLeft = w[this].m_frameToWaitForDeploy.wrapping_sub(now);
        let until = |whole: u32| now.wrapping_add(if reverseDeploy { d.m_unpackTime.wrapping_sub(framesLeft) } else { whole });
        let tur = AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx());
        let itsTurret = tur.filter(|_| d.m_turretsFunctionOnlyWhenDeployed);
        w[this].m_frameToWaitForDeploy = match stateID {
            State::DEPLOY => until(d.m_unpackTime),
            State::UNDEPLOY => until(d.m_packTime),
            _ => 0,
        };
        match stateID {
            State::DEPLOY => {
                // Tell our object to deploy (so it can continue the same attack later).
                show(w, &[Seen::MODELCONDITION_PACKING], Some(Seen::MODELCONDITION_UNPACKING));
                unitSound(w, "Deploy")
            }
            State::UNDEPLOY => {
                w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_DEPLOYED, false);
                // Tell our object to pack up (so it can continue the same move later).
                show(w, &[Seen::MODELCONDITION_UNPACKING, Seen::MODELCONDITION_DEPLOYED], Some(Seen::MODELCONDITION_PACKING));
                if let Some(tur) = itsTurret {
                    AIUpdateInterface::setTurretEnabled(w, ai, tur, false)
                }
                unitSound(w, "Undeploy")
            }
            State::READY_TO_MOVE => show(w, &[Seen::MODELCONDITION_PACKING], None),
            State::READY_TO_ATTACK => {
                // This status will tell the approach AI state to succeed automatically. This prevents twitching on deploy.
                w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_DEPLOYED, true);
                show(w, &[Seen::MODELCONDITION_UNPACKING], Some(Seen::MODELCONDITION_DEPLOYED));
                if let Some(tur) = itsTurret {
                    AIUpdateInterface::setTurretEnabled(w, ai, tur, true)
                }
            }
            State::ALIGNING_TURRETS => {
                if let Some(tur) = tur {
                    AIUpdateInterface::recenterTurret(w, ai, tur)
                }
            }
            _ => {}
        }
    }
}
