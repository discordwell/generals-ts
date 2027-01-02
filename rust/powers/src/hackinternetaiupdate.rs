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

//! Translated to Rust and changed: HackInternetAIUpdate.cpp and HackInternetAIUpdate.h: a hacker unpacks, earns money for as long as he sits there, and packs up before he goes anywhere.

use crate::*;
use ai::*;
use damage::*;
use enums::*;
use fields::fields;
use object::INVALID_STATE_ID;
use object::*;
use players::{MoneyMembers, ScoreKeeperMembers};
use world::PHASE_INITIAL;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct HackInternetAIUpdate : AIUpdateInterface, state {
        m_hasPendingCommand: bool, state;
        m_pendingCommand: AICommandParmsStorage, state;
    }
}
impl Snapshot for HackInternetAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        self.m_hasPendingCommand.xfer(xfer)?;
        if self.m_hasPendingCommand { self.m_pendingCommand.xfer(xfer) } else { Ok(()) }
    }
}
class!(HackInternetAIUpdate = classes::HACK_INTERNET_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

type Ai = Mine<AIUpdateInterface>;
const UNPACKS: u32 = UNPACKING as u32;
const HACKS: u32 = HACK_INTERNET as u32;
const PACKS: u32 = PACKING as u32;

/// Those of every AI, and three of his own: unpack, hack, pack.
static HACK_INTERNET_STATES: [State<AIUpdateInterface>; AI_STATES.len() + 3] = {
    const IDLE: u32 = AIStateType::AI_IDLE.0 as u32;
    let mut all = [State::waits(IDLE, IDLE, IDLE); AI_STATES.len() + 3];
    let mut at = 0;
    while at < AI_STATES.len() {
        all[at] = AI_STATES[at];
        at += 1
    }
    all[at] = State {
        id: UNPACKS,
        onEnter: unpacking::onEnter,
        update: unpacking::update,
        onExit: unpacking::onExit,
        success: HACKS,
        failure: HACKS,
        conditions: &[],
    };
    all[at + 1] =
        State { id: HACKS, onEnter: hacking::onEnter, update: hacking::update, onExit: hacking::onExit, success: PACKS, failure: PACKS, conditions: &[] };
    all[at + 2] =
        State { id: PACKS, onEnter: packing::onEnter, update: packing::update, onExit: packing::onExit, success: IDLE, failure: IDLE, conditions: &[] };
    all
};
static MACHINE: Machine<AIUpdateInterface> =
    Machine { machine: |ai| &ai.m_stateMachine, machine_mut: |ai| &mut ai.m_stateMachine, states: &HACK_INTERNET_STATES };

impl HackInternetAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            if let Some(states) = w[own::<Self>(this)].m_states {
                w[states].m_class = aiMachine::HACK_INTERNET
            }
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        onTurnsEnd: Some(|w, this| Self::onTurnsEnd(w, own(this))),
        ai: Some(&AIInterface {
            getMachine: |_, _| &MACHINE,
            // scripting relies on us never claiming to be "idle" while an order waits.
            isIdle: |w, this| !w[this.cast::<Self>()].m_hasPendingCommand && (AIUpdateInterface::AI.isIdle)(w, this),
            aiDoCommand: |w, this, parms| Self::aiDoCommand(w, this.cast(), parms),
            ..AIUpdateInterface::AI
        }),
        ..ModuleClass::of::<Self>()
    };

    pub fn isHackingPackingOrUnpacking(&self) -> bool {
        matches!(self.getCurrentStateID(), HACKS | PACKS | UNPACKS)
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        // have to call our parent's isIdle, because we override it to never return true when we have a pending command...
        if w[this].m_hasPendingCommand && (AIUpdateInterface::AI.isIdle)(w, this.idx().up()) {
            let parms = std::mem::take(&mut w[this].m_pendingCommand).reconstitute(w);
            w[this].m_hasPendingCommand = false;
            AIInterface::aiDoCommand(w, this.up(), &parms)
        }
        if w[AIStateMachine::states(w, this.up())].m_temporaryState != INVALID_STATE_ID {
            // While he goes out of somebody's way he neither unpacks nor hacks.
            Self::stopsCounting(w, this, w.getFrame());
        }
        let lay = AIUpdateInterface::liesStill(w, this.up());
        let sleep = AIUpdateInterface::update(w, this.up());
        if lay && AIUpdateInterface::liesStill(w, this.up()) {
            return w.dozes(UPDATE_SLEEP_FOREVER);
        }
        // Whom something pushes just after his last step brakes in each turn until he stands: so he wakes as long as he moves.
        // Who is idle has all his turns: with each he puts off when he would brake on a short way (m_donutTimer), and he may have to let somebody pass.
        if w[this].isHackingPackingOrUnpacking() { w.dozesBeside(sleep) } else { UPDATE_SLEEP_NONE }
    }
    /// What he counts stands still from the turn in frame `next` on. Whoever dozes knows when he is done and not how many are left: here he learns it. Whether he has dozed until now
    fn stopsCounting(w: &mut W, this: Mine<Self>, next: u32) -> bool {
        let till = w[this].m_stateMachine.m_sleepTill;
        let hasDozed = w[this].isHackingPackingOrUnpacking() && till != 0;
        if hasDozed {
            *left(w, this.up()) = till.saturating_sub(next);
            w[this].m_stateMachine.m_sleepTill = 0
        }
        hasDozed
    }
    fn onTurnsEnd(w: &mut Now, this: Idx<Self>) {
        let (next, this) = (w.nextTurn(PHASE_INITIAL), w.mine(this));
        if Self::stopsCounting(w, this, next) {
            AIUpdateInterface::wakeUpNow(w, this.up())
        }
    }

    fn aiDoCommand(w: &mut W, this: Mine<Self>, parms: &AICommandParms) {
        let ai: Ai = this.up();
        if !AIInterface::isAllowedToRespondToAiCommands(w, ai.idx(), parms) {
            return;
        }
        // If our hacker is currently packing up his gear, we need to prevent him from moving until completed.
        let state = w[this].getCurrentStateID();
        // A closed fault: whoever is told again to hack, or to stop where he sits in a building, packs his things first and begins anew.
        if w.isOptimized() && (state == HACKS || state == UNPACKS) {
            let isStop = parms.m_cmd == AICommandType::AICMD_IDLE && parms.m_cmdSource == CommandSourceType::CMD_FROM_PLAYER;
            if parms.m_cmd == AICommandType::AICMD_HACK_INTERNET || isStop && w[w.me()].m_containedBy.is_some() {
                return;
            }
        }
        if state == HACKS || state == PACKS {
            // nuke any existing pending cmd
            w[this].m_pendingCommand = AICommandParmsStorage::store(w, parms);
            w[this].m_hasPendingCommand = true;
            if state == HACKS {
                AIStateMachine::clear(w, ai);
                w[ai].m_lastCommandSource = CommandSourceType::CMD_FROM_AI;
                MACHINE.setState(w, ai, PACKS);
            }
            return;
        }
        w[this].m_hasPendingCommand = false;
        if parms.m_cmd == AICommandType::AICMD_HACK_INTERNET {
            // privateHackInternet. We need to be able to hack in containers, so nobody asks isMobile() here.
            AIStateMachine::clear(w, ai);
            w[ai].m_lastCommandSource = parms.m_cmdSource;
            MACHINE.setState(w, ai, UNPACKS);
            return;
        }
        (AIUpdateInterface::AI.aiDoCommand)(w, ai, parms)
    }
}

/// What a state has left to wait
fn left<'a>(w: &'a mut W, ai: Ai) -> &'a mut u32 {
    let states = w.mine(w[ai].m_states.expect("an AI has its states"));
    &mut w[states].m_framesRemaining
}
/// For so long, a little more or less, and the animation with it
fn takes(w: &mut W, ai: Ai, time: u32) -> StateReturn {
    let factor = data::<HackInternetAIUpdateModuleData>(w, ai.idx()).m_packUnpackVariationFactor;
    let variation = w.real(1.0 - factor, 1.0 + factor);
    let frames = (time as Real * variation) as u32;
    *left(w, ai) = frames;
    animationTakes(w, frames, true);
    Continue
}
/// One turn less. Whoever dozes has the one in which none is left, and is asleep until then.
fn countsDown(w: &mut W, ai: Ai) -> StateReturn {
    let dozes = !w.hasEachTurn();
    let left = left(w, ai);
    match *left {
        0 => Success,
        count if dozes => {
            *left = 0;
            Sleep(count)
        }
        _ => {
            *left -= 1;
            Continue
        }
    }
}
fn conditions(w: &mut W, packing: bool, hacking: bool, unpacking: bool) {
    condition(w, ModelConditionFlagType::MODELCONDITION_PACKING, packing);
    condition(w, ModelConditionFlagType::MODELCONDITION_FIRING_A, hacking);
    condition(w, ModelConditionFlagType::MODELCONDITION_UNPACKING, unpacking)
}

mod unpacking {
    use super::*;
    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        conditions(w, false, false, true);
        unitSound(w, "UnitUnpack");
        takes(w, ai, data::<HackInternetAIUpdateModuleData>(w, ai.idx()).m_unpackTime)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        // The unpacking modelconditionflag gets cleared by specialability::cleanup() after my onEnter() sets it!
        condition(w, ModelConditionFlagType::MODELCONDITION_UNPACKING, true);
        countsDown(w, ai)
    }
    pub fn onExit(w: &mut W, _: Ai, _: StateExitType) {
        condition(w, ModelConditionFlagType::MODELCONDITION_UNPACKING, false)
    }
}
mod packing {
    use super::*;
    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        condition(w, ModelConditionFlagType::MODELCONDITION_FIRING_A, false);
        condition(w, ModelConditionFlagType::MODELCONDITION_PACKING, true);
        unitSound(w, "UnitPack");
        // We don't need to pack if exiting a building
        let isInside = w[w.me()].m_containedBy.is_some();
        takes(w, ai, if isInside { 0 } else { data::<HackInternetAIUpdateModuleData>(w, ai.idx()).m_packTime })
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        countsDown(w, ai)
    }
    pub fn onExit(w: &mut W, _: Ai, _: StateExitType) {
        condition(w, ModelConditionFlagType::MODELCONDITION_PACKING, false)
    }
}
mod hacking {
    use super::*;
    /// He is faster in a building.
    fn cashUpdateDelay(w: &W, ai: Ai) -> u32 {
        let data = data::<HackInternetAIUpdateModuleData>(w, ai.idx());
        if w[w.me()].m_containedBy.is_some() { data.m_cashUpdateDelayFast } else { data.m_cashUpdateDelay }
    }
    /// Go into the hack internet stance.
    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        condition(w, ModelConditionFlagType::MODELCONDITION_UNPACKING, false);
        condition(w, ModelConditionFlagType::MODELCONDITION_FIRING_A, true);
        *left(w, ai) = cashUpdateDelay(w, ai);
        Continue
    }
    /// This is a persistent state until told otherwise.
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let me = w.me();
        // Don't hack while hacked, hehe.
        if w[me].isDisabledByType(DisabledType::DISABLED_HACKED) {
            return Continue;
        }
        let waits = countsDown(w, ai);
        if waits != Success {
            return waits;
        }
        // We have waited the full amount of the delay, so hack some cash from the heavens! Reset timer and start a new cycle.
        *left(w, ai) = andOneFrame(w, cashUpdateDelay(w, ai));
        let data = data::<HackInternetAIUpdateModuleData>(w, ai.idx());
        // If entry missing, fall through!
        let amounts = [data.m_heroicCashAmount, data.m_eliteCashAmount, data.m_veteranCashAmount, data.m_regularCashAmount];
        let level = w[me].m_experienceTracker.m_currentLevel.0 as usize;
        let amount = amounts[3 - level.min(3)..].iter().copied().find(|amount| *amount != 0).unwrap_or(1);
        let (me, xp) = (me.idx(), data.m_xpPerCashUpdate as i32);
        w.then(rank::MONEY, me, move |w| {
            let Some(player) = Object::getControllingPlayer(w, me) else { return };
            Money::deposit(w, player, amount);
            ScoreKeeper::addMoneyEarned(w, player, amount as i32);
            // Grant the unit some experience for a successful hack.
            ExperienceTracker::addExperiencePoints(w, me, xp, true);
            // Display cash income floating over the hacker: only to his own player as long as he is hidden, or who he sits in.
            let isHidden =
                |it: Obj| w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED);
            let whom = if isHidden(me) || w[me].m_containedBy.is_some_and(isHidden) { Audience::Player(w[player].m_playerIndex) } else { Audience::Place };
            let mut pos = *w[me].getPosition();
            pos.z += 20.0; // add a little z to make it show up above the unit.
            show(&mut w.be(me), whom, Seen::Floating { label: b"GUI:AddCash"[..].into(), amount: amount as i32, pos, color: GREEN });
            unitSound(&mut w.be(me), "UnitCashPing")
        });
        Continue
    }
    pub fn onExit(w: &mut W, _: Ai, _: StateExitType) {
        condition(w, ModelConditionFlagType::MODELCONDITION_FIRING_A, false)
    }
}
