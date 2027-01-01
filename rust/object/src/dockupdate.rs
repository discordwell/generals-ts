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

//! Translated to Rust and changed: of DockUpdate.cpp and DockUpdate.h what a module has and what the original saves of it.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use world::{Idx, Now, W};

fields! {
    #[derive(Clone)]
    pub struct DockUpdate : UpdateModule, version 1 {
        m_enterPosition: Coord3D, save;
        m_dockPosition: Coord3D, save;
        m_exitPosition: Coord3D, save;
        m_numberApproachPositions: i32, save;
        /// false until we have loaded all the docking positions
        m_positionsLoaded: bool, save;
        m_approachPositions: Vec<Coord3D>, save(with xfer::counted::<i32, _>);
        /// Who is in or at least reserved each spot
        m_approachPositionOwners: Vec<ObjectID>, save(with xfer::counted::<i32, _>);
        /// Which positions have actually been reached
        m_approachPositionReached: Vec<bool>, save(with xfer::counted::<i32, _>);
        m_activeDocker: ObjectID = ObjectID::INVALID_ID, save;
        /// true while our active docker is between Enter and Exit
        m_dockerInside: bool, save;
        /// Has game logic set me as crippled?
        m_dockCrippled: bool, save;
        /// Is the dock open for dockers
        m_dockOpen: bool = true, save;
        m_numberApproachPositionBones: i32 = -1, state;
    }
}
class!(DockUpdate = classes::DOCK_UPDATE, shared, open, is UpdateModule BehaviorModule);

impl DockUpdate {
    pub fn addPosition(&mut self) {
        self.m_approachPositions.push(Coord3D::default());
        self.m_approachPositionOwners.push(ObjectID::INVALID_ID);
        self.m_approachPositionReached.push(false)
    }
    /// His place in the queue is free.
    pub fn leaveQueue(&mut self, docker: ObjectID) {
        for i in 0..self.m_approachPositionOwners.len() {
            if self.m_approachPositionOwners[i] == docker {
                (self.m_approachPositionOwners[i], self.m_approachPositionReached[i]) = (ObjectID::INVALID_ID, false)
            }
        }
    }
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let positions = data::<DockUpdateModuleData>(w, this).m_numberApproachPositionsData;
            let dock = &mut w[own::<DockUpdate>(this)];
            dock.m_numberApproachPositions = positions;
            // Not dynamic, so make this the size. Otherwise, make a default size, and plan on growing it later
            let size = if positions == DYNAMIC_APPROACH_VECTOR_FLAG { DEFAULT_APPROACH_VECTOR_SIZE } else { positions };
            (0..size).for_each(|_| dock.addPosition())
        }),
        update: Some(|_, _| later("DockUpdate.update")),
        loadPostProcess: Some(|_, _| notYet("DockUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}

fn dockClass(w: &W, dock: Idx<DockUpdate>) -> &'static DockInterface {
    moduleClass(w, dock.up()).dock.unwrap_or_else(|| panic!("{dock:?} is no dock"))
}
virtuals! {
    /// DockUpdateInterface: what whoever docks says to the dock. `DOCK` in the crate `economy` has what all docks do.
    pub struct DockInterface by dockClass;
    /// Whether it is okay for the docker to approach and prepare to dock. Not if the queue is full, for example.
    fn isClearToApproach(w: &W, this: Idx<DockUpdate>, docker: Obj) -> bool;
    /// A place in the queue to drive to, and its number. It is taken from now on.
    fn reserveApproachPosition(w: &mut Now, this: Idx<DockUpdate>, docker: Obj) -> Option<(Coord3D, i32)>;
    /// The next place in the queue
    fn advanceApproachPosition(w: &mut Now, this: Idx<DockUpdate>, docker: Obj, index: i32) -> Option<(Coord3D, i32)>;
    /// The dock will lift the restriction on one particular docker on its own, so you must continually ask.
    fn isClearToEnter(w: &W, this: Idx<DockUpdate>, docker: Obj) -> bool;
    fn isClearToAdvance(w: &W, this: Idx<DockUpdate>, docker: Obj, dockerIndex: i32) -> bool;
    /// The point that is the start of the docking path, the one where `action` happens, and the one to drive to afterwards
    fn getEnterPosition(w: &W, this: Idx<DockUpdate>, docker: Obj) -> Coord3D;
    fn getDockPosition(w: &W, this: Idx<DockUpdate>, docker: Obj) -> Coord3D;
    fn getExitPosition(w: &W, this: Idx<DockUpdate>, docker: Obj) -> Coord3D;
    /// He has reached one of these points.
    fn onApproachReached(w: &mut Now, this: Idx<DockUpdate>, docker: Obj);
    fn onEnterReached(w: &mut Now, this: Idx<DockUpdate>, docker: Obj);
    fn onDockReached(w: &mut Now, this: Idx<DockUpdate>, docker: Obj);
    fn onExitReached(w: &mut Now, this: Idx<DockUpdate>, docker: Obj);
    /// He is not coming any more: his place in the queue is free.
    fn cancelDock(w: &mut Now, this: Idx<DockUpdate>, docker: Obj);
    /// What the dock is there for. It is asked again until it says no. `drone`: one that belongs to the docker
    fn action(w: &mut Now, this: Idx<DockUpdate>, docker: Obj, drone: Option<Obj>) -> bool;
    /// Not all docks allow you to path through them in your AIDock machine
    fn isAllowPassthroughType(w: &W, this: Idx<DockUpdate>) -> bool;
    /// A minority of docks want to give you a final command to their rally point
    fn isRallyPointAfterDockType(w: &W, this: Idx<DockUpdate>) -> bool;
    /// Game Logic can set me as inoperative. I get to decide what that means.
    fn setDockCrippled(w: &mut Now, this: Idx<DockUpdate>, setting: bool);
}

fn truckClass(w: &W, ai: Idx<AIUpdateInterface>) -> &'static SupplyTruckInterface {
    moduleClass(w, ai.up()).truck.unwrap_or_else(|| panic!("{ai:?} carries no supplies"))
}
virtuals! {
    /// SupplyTruckAIInterface: whoever carries boxes, a truck, a helicopter or a worker
    pub struct SupplyTruckInterface by truckClass;
    fn getNumberBoxes(w: &W, this: Idx<AIUpdateInterface>) -> i32;
    fn getMaxBoxes(w: &W, this: Idx<AIUpdateInterface>) -> i32;
    /// Whether there was one
    fn loseOneBox(w: &mut Now, this: Idx<AIUpdateInterface>) -> bool;
    /// Whether there is room for it
    fn gainOneBox(w: &mut Now, this: Idx<AIUpdateInterface>, remainingStock: i32) -> bool;
    /// returns true if we can fetch/deliver supplies. Subclasses might add further restrictions.
    fn isAvailableForSupplying(w: &W, this: Idx<AIUpdateInterface>) -> bool;
    fn isCurrentlyFerryingSupplies(w: &W, this: Idx<AIUpdateInterface>) -> bool;
    /// He has been told to fetch supplies, and has not begun yet.
    fn isForcedIntoWantingState(w: &W, this: Idx<AIUpdateInterface>) -> bool;
    /// How far can I look for a warehouse?
    fn getWarehouseScanDistance(w: &W, this: Idx<AIUpdateInterface>) -> Real;
    /// Hop into autopilot mode with the next turn.
    fn setForceWantingState(w: &mut Now, this: Idx<AIUpdateInterface>, want: bool);
    /// The dock that a player has told him, or none
    fn getPreferredDockID(w: &W, this: Idx<AIUpdateInterface>) -> ObjectID;
    fn getActionDelayForDock(w: &W, this: Idx<AIUpdateInterface>, dock: Obj) -> u32;
    fn getUpgradedSupplyBoost(w: &W, this: Idx<AIUpdateInterface>) -> i32;
}
impl Object {
    /// getDockUpdateInterface
    pub fn getDockUpdateInterface(w: &W, this: Obj) -> Option<Idx<DockUpdate>> {
        w[this].m_behaviors.iter().find_map(|module| w.down(*module))
    }
    /// getSupplyTruckAIInterface: his AI, if he carries supplies
    pub fn getSupplyTruckAI(w: &W, this: Obj) -> Option<Idx<AIUpdateInterface>> {
        w[this].m_ai.filter(|ai| moduleClass(w, ai.up()).truck.is_some())
    }
}
