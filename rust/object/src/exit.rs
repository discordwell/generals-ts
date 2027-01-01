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

//! Translated to Rust and changed: ExitInterface of UpdateModule.h: how somebody comes out of a building that has made him, or in which he was.

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use world::{Idx, Now, W};

fn exitClass(w: &W, this: Idx<BehaviorModule>) -> &'static ExitInterface {
    moduleClass(w, this).exit.unwrap_or_else(|| panic!("{this:?} lets nobody out"))
}
virtuals! {
    /// What a module says that has a door: production, parking places, houses. A class has it in `ModuleClass::exit`.
    pub struct ExitInterface by exitClass;
    fn isExitBusy(w: &Now, this: Idx<BehaviorModule>) -> bool;
    /// DOOR_NONE_AVAILABLE when there is none now. `specificObject`: somebody who is there already
    fn reserveDoorForExit(w: &mut Now, this: Idx<BehaviorModule>, objType: ThingTemplateRef, specificObject: Option<Obj>) -> ExitDoorType;
    fn exitObjectViaDoor(w: &mut Now, this: Idx<BehaviorModule>, newObj: Obj, exitDoor: ExitDoorType);
    fn exitObjectByBudding(w: &mut Now, this: Idx<BehaviorModule>, newObj: Obj, budHost: Option<Obj>);
    /// if you get permission to exit, but then don't/can't call exitObjectViaDoor, you should call this to "give up" your permission
    fn unreserveDoorForExit(w: &mut Now, this: Idx<BehaviorModule>, exitDoor: ExitDoorType);
    /// Where whoever comes out goes to
    fn setRallyPoint(w: &mut Now, this: Idx<BehaviorModule>, pos: &Coord3D);
    fn getRallyPoint(w: &Now, this: Idx<BehaviorModule>) -> Option<Coord3D>;
    /// The place in front of the door
    fn getNaturalRallyPoint(w: &Now, this: Idx<BehaviorModule>, offset: bool) -> Option<Coord3D>;
    fn getExitPosition(w: &Now, this: Idx<BehaviorModule>) -> Option<Coord3D>;
}
impl ExitInterface {
    /// Of one that has a single door that is always free, and no rally point
    pub const ALWAYS: ExitInterface = ExitInterface {
        isExitBusy: |_, _| false,
        reserveDoorForExit: |_, _, _, _| ExitDoorType::DOOR_1,
        exitObjectViaDoor: |_, _, _, _| notYet("ExitInterface.exitObjectViaDoor"),
        exitObjectByBudding: |_, _, _, _| notYet("ExitInterface.exitObjectByBudding"),
        unreserveDoorForExit: |_, _, _| {},
        setRallyPoint: |_, _, _| {},
        getRallyPoint: |_, _| None,
        getNaturalRallyPoint: |_, _, _| None,
        getExitPosition: |_, _| None,
    };
}
impl Object {
    /// If you don't have a fancy one, you may have one from your contain module, since if you can contain something, they will need to get out.
    pub fn getObjectExitInterface(w: &W, this: Obj) -> Option<Idx<BehaviorModule>> {
        let contain: Option<Idx<BehaviorModule>> = w[this].m_contain.map(|contain| contain.up());
        let hasExit = |module: &Idx<BehaviorModule>| moduleClass(w, *module).exit.is_some();
        w[this].m_behaviors.iter().copied().find(|module| Some(*module) != contain && hasExit(module)).or(contain.filter(hasExit))
    }
}
