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

//! Translated to Rust and changed: SupplyTruckAIUpdate.cpp: whoever carries boxes goes to and fro by himself, a truck as well as a worker. The original has it twice, here a class says where it keeps what (`Truck`).
//!
//! The machine beside his AI: busy with something else, idle, wants a dock, waits at home since there is none, docks.

use crate::*;
use ai::AIUpdateInterfaceMembers;
use bitflags::KindOfMaskType;
use enums::*;
use math::basetype::{Coord3D, RTS};
use object::*;
use players::*;
use world::{Is, Mine, W};

/// What he carries, and what he has been told
pub struct Load<'a> {
    pub boxes: &'a mut i32,
    /// Instead of searching, try this one first
    pub preferredDock: &'a mut ObjectID,
    /// To prevent a function from doing a setState, forceWanting will latch into here until serviced.
    pub wants: &'a mut bool,
    /// A supply truck can't tell the difference between Idle since I'm between docking states, or a Stop command without help.
    pub isToldToStop: &'a mut bool,
}
pub struct Delays {
    pub maxBoxes: i32,
    /// In frames, for each box
    pub center: u32,
    pub warehouse: u32,
    /// How far he looks for a warehouse
    pub scan: Real,
}
pub trait Truck: world::Shared + Is<AIUpdateInterface> + Is<UpdateModule> + Is<BehaviorModule> {
    const MACHINE: Machine<Self>;
    type Data: ModuleData;
    fn load(&mut self) -> Load<'_>;
    // The same for who only looks
    fn boxes(this: &Self) -> i32;
    fn preferredDock(this: &Self) -> ObjectID;
    fn wants(this: &Self) -> bool;
    fn isToldToStop(this: &Self) -> bool;
    fn delays(data: &Self::Data) -> Delays;
    fn enterIdle(_: &mut W, _: Mine<Self>) {}
}

const BUSY: u32 = ST_BUSY as u32;
const IDLE: u32 = ST_IDLE as u32;
const WANTING: u32 = ST_WANTING as u32;
const REGROUPING: u32 = ST_REGROUPING as u32;
const DOCKING: u32 = ST_DOCKING as u32;

type Condition<T> = (fn(&W, Mine<T>) -> bool, u32);

fn ownerIdle<T: Truck>(w: &W, this: Mine<T>) -> bool {
    AIInterface::isIdle(w, this.idx().up())
}
fn ownerDocking<T: Truck>(w: &W, this: Mine<T>) -> bool {
    w[this.up::<AIUpdateInterface>()].isInState(AIStateType::AI_DOCK)
}
fn ownerNotDockingOrIdle<T: Truck>(w: &W, this: Mine<T>) -> bool {
    !ownerIdle(w, this) && !ownerDocking(w, this)
}
fn ownerPlayerCommanded<T: Truck>(w: &W, this: Mine<T>) -> bool {
    w[this.up::<AIUpdateInterface>()].m_lastCommandSource == CommandSourceType::CMD_FROM_PLAYER
}
/// The first game goes by who is idle or docks, and a player's order is none of it.
fn ownerBusyAgain<T: Truck>(w: &W, this: Mine<T>) -> bool {
    !RTS::GENERALS() && ownerPlayerCommanded(w, this)
}
fn ownerIdleOfOld<T: Truck>(w: &W, this: Mine<T>) -> bool {
    RTS::GENERALS() && ownerIdle(w, this)
}
fn ownerDockingOfOld<T: Truck>(w: &W, this: Mine<T>) -> bool {
    RTS::GENERALS() && ownerDocking(w, this)
}
fn ownerAvailableForSupplying<T: Truck>(w: &W, this: Mine<T>) -> bool {
    SupplyTruckInterface::isAvailableForSupplying(w, this.idx().up()) && ownerIdle(w, this)
}
fn isForcedIntoBusyState<T: Truck>(w: &W, this: Mine<T>) -> bool {
    T::isToldToStop(&w[this])
}
fn isForcedIntoWantingState<T: Truck>(w: &W, this: Mine<T>) -> bool {
    T::wants(&w[this])
}

/// The states of SupplyTruckStateMachine. order matters: first state is the default state.
pub const fn truckStates<T: Truck>() -> [State<T>; 5] {
    struct Of<T>(T);
    impl<T: Truck> Of<T> {
        const BUSY: &'static [Condition<T>] = &[(ownerIdle, IDLE), (ownerDocking, DOCKING)];
        const IDLE: &'static [Condition<T>] =
            &[(isForcedIntoBusyState, BUSY), (isForcedIntoWantingState, WANTING), (ownerDocking, DOCKING), (ownerNotDockingOrIdle, BUSY)];
        const WANTING: &'static [Condition<T>] = &[(ownerDocking, DOCKING), (ownerNotDockingOrIdle, BUSY)];
        const REGROUPING: &'static [Condition<T>] = &[(ownerBusyAgain, BUSY), (ownerIdleOfOld, IDLE), (ownerDockingOfOld, DOCKING)];
        const DOCKING: &'static [Condition<T>] = &[(isForcedIntoBusyState, BUSY), (ownerAvailableForSupplying, WANTING), (ownerNotDockingOrIdle, BUSY)];
    }
    [
        State {
            onEnter: |w, this| {
                // Turn off the Busy latch when we make it to Busy
                *w[this].load().isToldToStop = false;
                Continue
            },
            conditions: Of::<T>::BUSY,
            ..State::waits(BUSY, BUSY, BUSY)
        },
        State {
            onEnter: |w, this| {
                T::enterIdle(w, this);
                Continue
            },
            conditions: Of::<T>::IDLE,
            ..State::waits(IDLE, BUSY, BUSY)
        },
        State {
            onEnter: |w, this| if RTS::GENERALS() { Continue } else { forcedOnce(w, this) },
            update: wantDock,
            conditions: Of::<T>::WANTING,
            ..State::waits(WANTING, BUSY, REGROUPING)
        },
        State {
            onEnter: goHome,
            // Once we have regrouped, chill with the regrouping.  We will succeed to Wanting, which can handle Busy.
            update: |w, this| if !RTS::GENERALS() && ownerIdle(w, this) { Success } else { Continue },
            conditions: Of::<T>::REGROUPING,
            ..State::waits(REGROUPING, WANTING, BUSY)
        },
        // after we dock the first time, we clear this, and then follow our normal state machine path
        State { onEnter: forcedOnce, conditions: Of::<T>::DOCKING, ..State::waits(DOCKING, BUSY, BUSY) },
    ]
}
/// We can only force Wanting for one go at Wanting.  It could fail and we would be stuck forever.
fn forcedOnce<T: Truck>(w: &mut W, this: Mine<T>) -> StateReturn {
    *w[this].load().wants = false;
    Continue
}
/// SupplyTruckWantsToPickUpOrDeliverBoxesState::update: with boxes to a center, without them to a warehouse
fn wantDock<T: Truck>(w: &mut W, this: Mine<T>) -> StateReturn {
    let (me, ai) = (w.me().idx(), this.up::<AIUpdateInterface>());
    if !SupplyTruckInterface::isAvailableForSupplying(w, ai.idx()) {
        return Failure;
    }
    let isEmpty = SupplyTruckInterface::getNumberBoxes(w, ai.idx()) == 0;
    // we aren't going to wait right here, we will go back to base and wait for wanting to succeed some place safe.
    forgetGoneDocks(w, me, isEmpty);
    let Some(dock) = findBestDock(w, me, isEmpty) else { return Failure };
    AIInterface::aiDoCommand(w, ai, &AICommandParms { m_obj: Some(dock), ..AICommandParms::new(AICommandType::AICMD_DOCK, CommandSourceType::CMD_FROM_AI) });
    Success
}
/// RegroupingState::onEnter. I have failed to find a dock, so my first choice is to go hang out at a Supply Center (I may have failed to find a Warehouse).  My second choices is to go to a ConYard.  My last choice is just
/// to go to a friendly building.
fn goHome<T: Truck>(w: &mut W, this: Mine<T>) -> StateReturn {
    const REGROUP_SUCCESS_DISTANCE_SQUARED: Real = 225.0;
    let (me, ai) = (w.me().idx(), this.up::<AIUpdateInterface>());
    let Some(player) = Object::getControllingPlayer(w, me) else { return Failure };
    w[ai].m_ignoreObstacleID = ObjectID::INVALID_ID;
    // If we are forced to regroup, and we have boxes, we want to wait for the player to rebuild a supply center & go to it.
    if RTS::GENERALS() {
        let isLoaded = SupplyTruckInterface::getNumberBoxes(w, ai.idx()) > 0;
        *w[this].load().wants = isLoaded
    }
    let homes = [KindOfType::KINDOF_CASH_GENERATOR, KindOfType::KINDOF_COMMANDCENTER, KindOfType::KINDOF_STRUCTURE];
    let Some(home) = homes.into_iter().find_map(|kind| Player::findClosestByKindOf(w, player, me, KindOfMaskType::of([kind]))) else { return Failure };
    if !RTS::GENERALS() && getDistanceSquared(w, me, home, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D) < REGROUP_SUCCESS_DISTANCE_SQUARED {
        return Continue; // Don't say Success so we don't spin the machine.  After one update we'll go back.
    }
    let options = FindPositionOptions { maxRadius: 100.0, ..Default::default() };
    let at = *w[home].getPosition();
    let Some(destination) = PartitionManager_findPositionAround(w, &at, &options) else { return Failure };
    AIUpdateInterface::aiMoveToPosition(w, ai, &destination, CommandSourceType::CMD_FROM_AI);
    Continue // Remember to say continue when you change ai command inside a state
}

/// Of privateIdle and privateDock: what a player says switches the autopilot off, or tells him where to go from now on.
pub fn remember<T: Truck>(w: &mut W, this: Mine<T>, parms: &AICommandParms) {
    if parms.m_cmdSource != CommandSourceType::CMD_FROM_PLAYER || !AIInterface::isAllowedToRespondToAiCommands(w, this.idx().up(), parms) {
        return;
    }
    match (parms.m_cmd, parms.m_obj) {
        (AICommandType::AICMD_IDLE, _) => *w[this].load().isToldToStop = true,
        // There is not a separate Warehouse and Center memory by Design: we lack a UI way to click Warehouse and drag to center to set up a specific path.
        // To a repair depot he is sent as to a dock too, and remembers it.
        (cmd @ (AICommandType::AICMD_DOCK | AICommandType::AICMD_GET_REPAIRED), Some(dock))
            if cmd == AICommandType::AICMD_DOCK || ActionManager_canGetRepairedAt(w, w.me().idx(), dock, parms.m_cmdSource) =>
        {
            let dock = w.getID(dock);
            *w[this].load().preferredDock = dock
        }
        _ => {}
    }
}

/// SupplyTruckAIInterface, the same for all who are a `Truck`
pub const fn truckInterface<T: Truck>() -> SupplyTruckInterface {
    SupplyTruckInterface {
        getNumberBoxes: |w, this| T::boxes(&w[this.cast::<T>()]),
        loseOneBox: |w, this| {
            let boxes = w[this.cast::<T>()].load().boxes;
            let has = *boxes > 0;
            *boxes -= has as i32;
            let isLoaded = *boxes > 0;
            showLoad(w, buildingOf(w, this.up()), isLoaded);
            has
        },
        gainOneBox: |w, this, remainingStock| {
            let most = T::delays(data::<T::Data>(w, this)).maxBoxes;
            let boxes = w[this.cast::<T>()].load().boxes;
            let hasRoom = *boxes < most;
            *boxes += hasRoom as i32;
            let isLoaded = *boxes > 0;
            showLoad(w, buildingOf(w, this.up()), isLoaded);
            // if I just took the last box, i will announce that this supply source is now empty, unless the best one is not considerably far from it
            if hasRoom && remainingStock == 0 {
                let me = buildingOf(w, this.up());
                let near = SupplyTruckInterface::getWarehouseScanDistance(w, this) / 4.0;
                let isNear = |it: Obj| {
                    let (a, b) = (w[me].getPosition(), w[it].getPosition());
                    Coord3D { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }.length() <= near
                };
                if !findBestDock(w, me, true).is_some_and(isNear) {
                    showDone(w, Done::NoMoreSupplies, me, None, 0)
                }
            }
            hasRoom
        },
        isAvailableForSupplying: |_, _| true,
        isCurrentlyFerryingSupplies: |w, this| [WANTING, DOCKING].contains(&(T::MACHINE.machine)(&w[this.cast::<T>()]).m_currentState),
        isForcedIntoWantingState: |w, this| T::wants(&w[this.cast::<T>()]),
        getWarehouseScanDistance: |w, this| {
            // Ai players get larger scan range.  jba.
            let scan = T::delays(data::<T::Data>(w, this)).scan;
            let player = w.owner::<_, Object>(this).and_then(|owner| Object::getControllingPlayer(w, owner));
            if player.is_some_and(|player| w[player].m_playerType == PlayerType::PLAYER_COMPUTER) { 2.0 * scan } else { scan }
        },
        setForceWantingState: |w, this, want| *w[this.cast::<T>()].load().wants = want,
        getPreferredDockID: |w, this| T::preferredDock(&w[this.cast::<T>()]),
        getActionDelayForDock: |w, this, dock| {
            let delays = T::delays(data::<T::Data>(w, this));
            if SupplyWarehouseDockUpdate::of(w, dock).is_some() {
                delays.warehouse
            } else if SupplyCenterDockUpdate::of(w, dock).is_some() {
                delays.center
            } else {
                0
            }
        },
        getUpgradedSupplyBoost: |_, _| 0,
        getMaxBoxes: |w, this| T::delays(data::<T::Data>(w, this)).maxBoxes,
    }
}
