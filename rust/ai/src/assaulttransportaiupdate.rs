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

//! Translated to Rust and changed: AssaultTransportAIUpdate.cpp: a vehicle that attacks with the soldiers inside. They get out where it reaches the victim, follow it, and come back when they are hurt or when it is done.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, RTS};
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

pub const MAX_TRANSPORT_SLOTS: usize = 10;
const CMD_FROM_AI: CommandSourceType = CommandSourceType::CMD_FROM_AI;

fields! {
    #[derive(Clone)]
    pub struct AssaultTransportAIUpdate : AIUpdateInterface, state {
        m_currentMembers: i32, state;
        m_attackMoveGoalPos: Coord3D, state;
        m_designatedTarget: ObjectID = ObjectID::INVALID_ID, state;
        m_framesRemaining: u32, state;
        m_isAttackMove: bool, state;
        m_isAttackObject: bool, state;
        m_memberIDs: [ObjectID; MAX_TRANSPORT_SLOTS], state;
        m_memberHealing: [bool; MAX_TRANSPORT_SLOTS], state;
        m_newMember: [bool; MAX_TRANSPORT_SLOTS], state;
        m_state: AssaultStateTypes = AssaultStateTypes::IDLE, state;
        m_newOccupantsAreNewMembers: bool, state;
    }
}
impl Snapshot for AssaultTransportAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        self.m_currentMembers.xfer(xfer)?;
        for i in 0..self.m_currentMembers as usize {
            self.m_memberIDs.get_mut(i).ok_or(xfer::Error("SC_INVALID_DATA"))?.xfer(xfer)?;
            self.m_memberHealing[i].xfer(xfer)?
        }
        self.m_attackMoveGoalPos.xfer(xfer)?;
        self.m_designatedTarget.xfer(xfer)?;
        self.m_state.xfer(xfer)?;
        self.m_framesRemaining.xfer(xfer)?;
        self.m_isAttackMove.xfer(xfer)?;
        self.m_isAttackObject.xfer(xfer)
    }
}
class!(AssaultTransportAIUpdate = classes::ASSAULT_TRANSPORT_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

type Assault = Mine<AssaultTransportAIUpdate>;

impl AssaultTransportAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        ai: Some(&AIInterface { aiDoCommand: |w, this, parms| Self::aiDoCommand(w, this.cast(), parms), ..AIUpdateInterface::AI }),
        ..ModuleClass::of::<Self>()
    };

    fn reset(w: &mut W, this: Assault) {
        // A fault of the original: what somebody has left behind in a place beyond the last one stays, and whoever gets that place next does not get out to fight.
        let many = if w.isExact() { w[this].m_currentMembers as usize } else { MAX_TRANSPORT_SLOTS };
        let it = &mut w[this];
        it.m_memberIDs[..many].fill(ObjectID::INVALID_ID);
        it.m_memberHealing[..many].fill(false);
        it.m_newMember[..many].fill(false);
        (it.m_currentMembers, it.m_framesRemaining) = (0, 0);
        (it.m_attackMoveGoalPos, it.m_designatedTarget, it.m_state) = (Coord3D::default(), ObjectID::INVALID_ID, AssaultStateTypes::IDLE);
        (it.m_isAttackMove, it.m_isAttackObject, it.m_newOccupantsAreNewMembers) = (false, false, false)
    }
    /// Inspect the command and reset everything when necessary. In both cases, the transport will fire a dummy DEPLOY weapon that will trigger the evacuation of the troops.
    fn aiDoCommand(w: &mut W, this: Assault, parms: &AICommandParms) {
        if parms.m_cmdSource != CMD_FROM_AI {
            if parms.m_cmd == AICommandType::AICMD_IDLE {
                w[this].m_designatedTarget = ObjectID::INVALID_ID;
                Self::retrieveMembers(w, this)
            }
            Self::reset(w, this);
            // Now the only time we care about anything is if we were ordered to attack something or attack move.
            w[this].m_isAttackObject = parms.m_cmd == AICommandType::AICMD_ATTACK_OBJECT;
            if parms.m_cmd == AICommandType::AICMD_ATTACKMOVE_TO_POSITION {
                (w[this].m_attackMoveGoalPos, w[this].m_isAttackMove) = (parms.m_pos, true)
            }
        }
        AIUpdateInterface::aiDoCommand(w, this.up(), parms)
    }
    /// The transport has determined it is in range to begin the assault (via weapon system). Now order the evacuation of healthy troops, and let the update handle moving them.
    pub fn beginAssault(w: &mut W, designatedTarget: Option<Obj>) {
        let this = w[w.me()].m_ai.and_then(|ai| w.down::<_, Self>(ai));
        if let (Some(this), Some(target)) = (this, designatedTarget) {
            let this = w.mine(this);
            w[this].m_designatedTarget = w.getID(target)
        }
    }

    fn members(w: &W, this: Assault) -> Vec<(usize, Obj)> {
        let it = &w[this];
        it.m_memberIDs[..it.m_currentMembers as usize]
            .iter()
            .enumerate()
            .filter_map(|(i, id)| Some((i, w.findObjectByID(*id).filter(|it| w[*it].m_ai.is_some())?)))
            .collect()
    }
    fn isEntering(w: &W, member: Obj) -> bool {
        w[member].m_ai.is_some_and(|ai| w[ai].isInState(AIStateType::AI_ENTER))
    }

    fn update(w: &mut W, this: Assault) -> SleepTime {
        let transport = w.me().idx();
        if w[transport].isEffectivelyDead() {
            Self::giveFinalOrders(w, this);
            return UPDATE_SLEEP_FOREVER;
        }
        // Who shoots from inside by order of the player is no longer one of its own. That is noticed of one in a frame, and with the second one it calls its attack off: with 60 steps too not before it has fired once.
        if beginsFrame(w, w[attackOf(w, this.up())].m_beganIn) {
            Self::forgetWhoIsGone(w, this);
            Self::takeWhoIsNew(w, this);
            if Self::isAttackPointless(w, this) {
                AIUpdateInterface::aiIdle(w, this.up(), CMD_FROM_AI);
                return UPDATE_SLEEP_NONE;
            }
        }
        // If we're already in the process, reacquire the designated target again... see if it's still alive.
        let designatedTarget = w.findObjectByID(w[this].m_designatedTarget).filter(|it| !w[*it].isEffectivelyDead());
        if let Some(target) = designatedTarget {
            // Look for members not currently attacking this target.
            for (i, member) in Self::members(w, this) {
                let (contained, wounded) = (w[member].m_containedBy.is_some(), Self::isMemberWounded(w, this, member));
                if contained && Self::isMemberHealthy(w, member) && !w[this].m_newMember[i] {
                    // This contained member is healthy so order him to exit to start fighting! New members are exempt!
                    // He may have got out in this very step. Told once more he would forget his way out, and wait for two seconds for one to his victim.
                    tellAI(w, member, move |w, ai| {
                        if w[w.me()].m_containedBy.is_some() {
                            AIUpdateInterface::aiExit(w, ai, Some(transport), CMD_FROM_AI)
                        }
                    })
                }
                if contained {
                    continue;
                }
                let ai = w[member].m_ai;
                if wounded {
                    // Order wounded members back to get healed.
                    if !Self::isEntering(w, member) {
                        tellAI(w, member, move |w, ai| AIUpdateInterface::aiEnter(w, ai, transport, CMD_FROM_AI))
                    }
                } else if ai.is_some_and(|ai| !AIUpdateInterface::isMoving(w, ai) && AIStateMachine::getGoalObject(w, ai) != Some(target)) {
                    // Okay, this dude is outside and waiting... order him to attack the designated target
                    tellAI(w, member, move |w, ai| AIUpdateInterface::aiAttackObject(w, ai, target, NO_MAX_SHOTS_LIMIT, CMD_FROM_AI))
                }
            }
        } else if w[this].m_isAttackMove && !w[this].isInState(AIStateType::AI_ATTACK_MOVE_TO) {
            // Continue to move towards the attackmove area.
            let to = w[this].m_attackMoveGoalPos;
            AIUpdateInterface::aiAttackMoveToPosition(w, this.up(), &to, NO_MAX_SHOTS_LIMIT, CMD_FROM_AI)
        } else if w[this].m_isAttackObject {
            Self::retrieveMembers(w, this)
        }
        AIUpdateInterface::update(w, this.up());
        UPDATE_SLEEP_NONE
    }

    /// Dead members or members that have been ordered to do something outside of this AI. The member that moves into the gap is not looked at before the next frame: so in the original.
    fn forgetWhoIsGone(w: &mut W, this: Assault) {
        let mut i = 0;
        while i < w[this].m_currentMembers as usize {
            let member = w.findObjectByID(w[this].m_memberIDs[i]);
            let isLost = member.is_none_or(|it| w[it].isEffectivelyDead() || w[it].m_ai.is_none_or(|ai| w[ai].m_lastCommandSource != CMD_FROM_AI));
            if isLost {
                // Move the last slot to this slot to keep array contiguous.
                let it = &mut w[this];
                let last = it.m_currentMembers as usize - 1;
                (it.m_memberIDs[i], it.m_memberHealing[i], it.m_newMember[i]) = (it.m_memberIDs[last], it.m_memberHealing[last], it.m_newMember[last]);
                if i == last {
                    (it.m_memberIDs[i], it.m_memberHealing[i], it.m_newMember[i]) = Default::default()
                }
                it.m_currentMembers -= 1;
                if let Some(member) = member {
                    Self::allowToChase(w, member, false)
                }
            }
            i += 1
        }
    }
    /// Important! Members of our assault transport must be allowed to chase down designated enemies. Generally only player commands allow this, so this flag allows AI commands to do the same.
    fn allowToChase(w: &mut W, member: Obj, allow: bool) {
        tellAI(w, member, move |w, ai| w[ai].m_allowedToChase = allow)
    }
    /// Add any potentially new members to the group.
    fn takeWhoIsNew(w: &mut W, this: Assault) {
        let Some(contain) = w[w.me()].m_contain else { return };
        for passenger in ContainModuleInterface::getContainedItemsList(w, contain).to_vec() {
            let (id, count) = (w.getID(passenger), w[this].m_currentMembers as usize);
            // It's possible to add members manually -- but if we already have 10 members, then wait!
            if w[this].m_memberIDs[..count].contains(&id) || count == MAX_TRANSPORT_SLOTS {
                continue;
            }
            Self::allowToChase(w, passenger, true);
            // Check if the passenger is wounded below threshold (if so make sure we heal him before ordering him to fight!)
            let isWounded = Self::isMemberWounded(w, this, passenger);
            let it = &mut w[this];
            it.m_memberIDs[count] = id;
            it.m_memberHealing[count] |= isWounded;
            // New members won't eject out until a new attack order is issued.
            it.m_newMember[count] |= it.m_newOccupantsAreNewMembers;
            it.m_currentMembers += 1
        }
        w[this].m_newOccupantsAreNewMembers = true
    }
    /// If all members are new members (thus can't attack), and the transport itself is still attacking, stop!
    fn isAttackPointless(w: &W, this: Assault) -> bool {
        let it = &w[this];
        w[w.me()].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING) && it.m_newMember[..it.m_currentMembers as usize].iter().all(|isNew| *isNew)
    }
    /// Member requires medical attention?
    fn isMemberWounded(w: &W, this: Assault, member: Obj) -> bool {
        let least = data::<AssaultTransportAIUpdateModuleData>(w, this.idx()).m_membersGetHealedAtLifeRatio;
        Object::getActiveBody(w, member).is_some_and(|body| w[body].m_currentHealth / w[body].m_maxHealth < least)
    }
    /// Member has full health?
    fn isMemberHealthy(w: &W, member: Obj) -> bool {
        Object::getActiveBody(w, member).is_some_and(|body| w[body].m_currentHealth == w[body].m_maxHealth)
    }
    /// Order all outside members back inside!
    fn retrieveMembers(w: &mut W, this: Assault) {
        let transport = w.me().idx();
        for (_, member) in Self::members(w, this) {
            if w[member].m_containedBy.is_none() && (RTS::GENERALS() || !Self::isEntering(w, member)) {
                tellAI(w, member, move |w, ai| AIUpdateInterface::aiEnter(w, ai, transport, CMD_FROM_AI))
            }
        }
    }
    /// All members have been ejected outside already -- transfer the original order to the troops
    fn giveFinalOrders(w: &mut W, this: Assault) {
        let it = &w[this];
        let (isAttackObject, isAttackMove, to) = (it.m_isAttackObject, it.m_isAttackMove, it.m_attackMoveGoalPos);
        let target = w.findObjectByID(it.m_designatedTarget).filter(|_| isAttackObject);
        for (_, member) in Self::members(w, this) {
            tellAI(w, member, move |w, ai| {
                if let Some(target) = target {
                    AIUpdateInterface::aiAttackObject(w, ai, target, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_PLAYER)
                } else if isAttackMove {
                    AIUpdateInterface::aiAttackMoveToPosition(w, ai, &to, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_PLAYER)
                }
                w[ai].m_allowedToChase = false
            })
        }
    }
}
