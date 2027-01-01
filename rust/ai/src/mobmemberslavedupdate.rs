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

//! Translated to Rust and changed: MobMemberSlavedUpdate.cpp: whoever belongs to an angry mob remains close to it, or dies trying.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::RGBColor;
use object::*;
use rules::PATHFIND_CELL_SIZE_F;
use world::{Mine, Now, W};

fields! {
    #[derive(Clone)]
    pub struct MobMemberSlavedUpdate : UpdateModule, version 1 {
        /// To whom we are enslaved
        m_slaver: ObjectID = ObjectID::INVALID_ID, save;
        m_framesToWait: i32, save;
        m_mobState: MobStates = MobStates::MOB_STATE_NONE, save;
        m_personalColor: RGBColor, save;
        m_primaryVictimID: ObjectID = ObjectID::INVALID_ID, save;
        m_squirrellinessRatio: Real, save;
        m_isSelfTasking: bool, save;
        ///  how many consecutive times have I remained far outside the catchup radius. This is a failsafe to make sure that an individual mobmember does not get isolated from his buddies, thus causing the mob to become invincible, since they will continue to bud around the nexus

        m_catchUpCrisisTimer: u32, save;
    }
}
class!(MobMemberSlavedUpdate = classes::MOB_MEMBER_SLAVED_UPDATE, shared, is UpdateModule BehaviorModule);

/// So many frames of the original's 30 a second from one thought to the next
const THINKS: i32 = 16;
const NO_LIMIT: i32 = 999;
const MAX_SQUIRRELLINESS: Real = 1.0;

fn howFar(w: &mut Now, it: Obj) -> Real {
    let Some(ai) = w[it].m_ai else { return 0.0 };
    let mut w = w.be(it);
    let ai = w.mine(ai);
    AIUpdateInterface::getLocomotorDistanceToGoal(&mut w, ai)
}

impl MobMemberSlavedUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let wait = frames(w, 1) as i32 * w.int(0, 20);
            let m_personalColor = RGBColor { red: w.real(0.2, 0.4), green: w.real(0.2, 0.4), blue: w.real(0.2, 0.4) };
            let it = &mut w[own::<Self>(this)];
            (it.m_framesToWait, it.m_personalColor) = (wait, m_personalColor)
        }),
        update: Some(|w, this| {
            Self::update(w, this.cast());
            UPDATE_SLEEP_NONE
        }),
        onObjectCreated: Some(|w, this| {
            let ratio = data::<MobMemberSlavedUpdateModuleData>(w, this).m_squirrellinessRatio;
            w[own::<Self>(this)].m_squirrellinessRatio = if ratio < 0.0 {
                0.0
            } else if ratio > MAX_SQUIRRELLINESS {
                MAX_SQUIRRELLINESS
            } else {
                ratio
            }
        }),
        slaved: Some(&SlavedUpdateInterface {
            onEnslave: |w, this, slaver| w[own::<Self>(this)].m_slaver = w.getID(slaver),
            onSlaverDie: |w, this, _| {
                w[own::<Self>(this)].m_slaver = ObjectID::INVALID_ID;
                if let Some(me) = w.owner::<_, Object>(this) {
                    setFree(&mut w.be(me))
                }
            },
            onSlaverDamage: |w, this, info| goProne(w, this, info),
            isSelfTasking: |w, this| w[own::<Self>(this)].m_isSelfTasking,
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<MobMemberSlavedUpdate>) {
        use ModelConditionFlagType as C;
        let (me, data) = (w.me(), data::<MobMemberSlavedUpdateModuleData>(w, this.idx()));
        let Some(master) = w.findObjectByID(w[this].m_slaver) else {
            w[this].m_slaver = ObjectID::INVALID_ID;
            setFree(w);
            return w.then(rank::DAMAGE, me.idx(), move |w| Object_kill(w, me.idx()));
        };
        let (Some(ai), Some(masterAI)) = (w[me].m_ai.map(|ai| w.mine(ai)), w[master].m_ai) else { return };
        if w[me].m_modelCondition.test(C::MODELCONDITION_WEAPONSET_PLAYER_UPGRADE) {
            for seen in [
                C::MODELCONDITION_RELOADING_A,
                C::MODELCONDITION_BETWEEN_FIRING_SHOTS_A,
                C::MODELCONDITION_PREATTACK_A,
                C::MODELCONDITION_FIRING_A,
                C::MODELCONDITION_USING_WEAPON_A,
            ] {
                w[me].m_modelCondition.set(seen, false)
            }
        }
        w[this].m_framesToWait += 1;
        if w[this].m_framesToWait < frames(w, THINKS) as i32 {
            return;
        }
        w[this].m_framesToWait = 0;
        if AIUpdateInterface::getCurLocomotor(w, ai).is_none() {
            return;
        }
        if w.findObjectByID(w[masterAI].m_currentVictimID).is_some() {
            w[this].m_primaryVictimID = w[masterAI].m_currentVictimID
        }
        // I'm too far from the nexus... I need to catch up now!
        let distSqr = getDistanceSquared(w, me.idx(), master, DistanceCalculationType::FROM_CENTER_3D);
        let square = |x: i32| x.wrapping_mul(x) as Real;
        let (isFar, isCritical) = (distSqr > square(data.m_mustCatchUpRadius), distSqr > square(data.m_mustCatchUpRadius.wrapping_mul(3)));
        // How far his way is is known to nobody but him: a deed may ask him. The original asks both each time, and a way counts how often it is asked (Path::m_cpopCountdown).
        if isFar || !w.isOptimized() {
            w.then(rank::ORDER, me.idx(), move |w| {
                let ways = [master, me.idx()].map(|it| howFar(w, it));
                if isFar {
                    Self::catchUp(w, this, master, isCritical, ways)
                }
            });
            if isFar {
                return;
            }
        }
        w[this].m_catchUpCrisisTimer = 0; // I'm not too far from the nexus this frame
        if AIUpdateInterface::isMoving(w, ai.idx()) {
            // we're all on a trip, together
            let set = match w.int(0, 10) {
                1 => LocomotorSetType::LOCOMOTORSET_WANDER,
                2 => LocomotorSetType::LOCOMOTORSET_PANIC,
                3 => LocomotorSetType::LOCOMOTORSET_NORMAL,
                _ => return,
            };
            AIInterface::chooseLocomotorSet(w, ai, set);
            return;
        }
        // give me something to do while I'm standing here... if controlling player has pressed stop, we stop! That's it!
        if AIInterface::isIdle(w, masterAI) {
            AIUpdateInterface::aiIdle(w, ai, CommandSourceType::CMD_FROM_AI);
            w[this].m_primaryVictimID = ObjectID::INVALID_ID;
            return;
        }
        let mut victim = w.findObjectByID(w[ai].m_currentVictimID);
        // if mommy says it is okay. I may have been told to attack directly more recently
        if SpawnBehavior_maySpawnSelfTaskAI(w, master, w[this].m_squirrellinessRatio) && w[ai].m_lastCommandSource != CommandSourceType::CMD_FROM_AI {
            // if there is someone else around to attack go ahead and do it
            let newTarget = AIUpdateInterface_getNextMoodTarget(w, ai, false, false).filter(|it| Some(*it) != victim);
            if let Some(target) = newTarget {
                victim = newTarget;
                AIUpdateInterface::aiAttackObject(w, ai, target, NO_LIMIT, CommandSourceType::CMD_FROM_AI);
                w[this].m_isSelfTasking = true
            }
        }
        // If I still don't have anyone to shoot at, I remember the last target
        if victim.is_none() {
            if let Some(primary) = w.findObjectByID(w[this].m_primaryVictimID) {
                AIUpdateInterface::aiAttackObject(w, ai, primary, NO_LIMIT, CommandSourceType::CMD_FROM_AI)
            }
            w[this].m_isSelfTasking = false
        }
    }
    /// `ways`: how far the master still has to go, and how far he himself
    fn catchUp(w: &mut Now, this: Mine<MobMemberSlavedUpdate>, master: Obj, isCritical: bool, ways: [Real; 2]) {
        let (me, data) = (w.me(), data::<MobMemberSlavedUpdateModuleData>(w, this.idx()));
        let (Some(ai), Some(masterAI)) = (w[me].m_ai.map(|ai| w.mine(ai)), w[master].m_ai) else { return };
        let home = *w[master].getPosition();
        if AIUpdateInterface::isMoving(w, masterAI) {
            // master is on the move. I'm getting ahead of master, need to slow down. Or I'm lagging, so I need to snap to it!
            let isAhead = ways[0] > ways[1];
            AIInterface::chooseLocomotorSet(w, ai, if isAhead { LocomotorSetType::LOCOMOTORSET_WANDER } else { LocomotorSetType::LOCOMOTORSET_PANIC });
            let goal = w[masterAI].m_stateMachine.m_goalPosition;
            if goal.length() < 1.0 {
                // if a nasty error has sent me to map origin: NASTY BEEHIVE EFFECT
                AIUpdateInterface::aiMoveToPosition(w, ai, &home, CommandSourceType::CMD_FROM_AI)
            } else if (w[ai].m_stateMachine.m_goalPosition - goal).length() > 5.0 * PATHFIND_CELL_SIZE_F {
                // only if I am not headed there already. This causes the mob to reconverge on the fly, instead of doubling back to reconverge
                AIUpdateInterface::aiMoveToPosition(w, ai, &goal, CommandSourceType::CMD_FROM_AI)
            }
        } else {
            // master is still, so let's re group in a hurry
            AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_PANIC);
            AIUpdateInterface::aiMoveToPosition(w, ai, &home, CommandSourceType::CMD_FROM_AI)
        }
        // I am critically far, now! I'm way too far from the nexus this frame
        if isCritical {
            w[this].m_catchUpCrisisTimer += 1;
            let times = w[this].m_catchUpCrisisTimer;
            if times > data.m_catchUpCrisisBailTime {
                Object_kill(w, me.idx())
            } else if times > data.m_catchUpCrisisBailTime / 3 {
                AIUpdateInterface::aiMoveToPosition(w, ai, &home, CommandSourceType::CMD_FROM_AI) // NASTY BEEHIVE EFFECT
            }
        }
    }
}
