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

//! Translated to Rust and changed: CollideModule.h and CrateCollide.h: who does something by touching, and is gone then: crates, pilots, hijackers, terrorists who get into a car, saboteurs. What each does stands in the crate `small`.

use crate::*;
use world::{BehaviorModule, Idx, Now, W};

/// What somebody does by touching, for those who ask whether he may: ActionManager
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum CrateKind {
    /// Whatever it is
    ANY,
    CAR_BOMB,
    HIJACK,
    SABOTAGE,
    SALVAGE,
}
fn crateClass(w: &W, crate_: Idx<BehaviorModule>) -> &'static CrateCollideInterface {
    w.the::<ModuleClasses>().get(crate_.class()).collide.unwrap_or_else(|| panic!("{crate_:?} is no crate"))
}
virtuals! {
    /// What the classes below CrateCollide differ in.
    pub struct CrateCollideInterface by crateClass;
    /// This allows specific vetoes to certain types of crates and their data. It is wouldLikeToCollideWith too.
    fn isValidToExecute(w: &W, this: Idx<BehaviorModule>, other: Obj) -> bool;
    /// This is the game logic execution function that all real CrateCollides will implement. Whether the crate is used up by it.
    fn executeCrateBehavior(w: &mut Now, this: Idx<BehaviorModule>, other: Obj) -> bool;
    /// isCarBombCrateCollide, isHijackedVehicleCrateCollide, isSabotageBuildingCrateCollide, isSalvageCrateCollide
    fn kind(w: &W, this: Idx<BehaviorModule>) -> CrateKind;
}
impl Object {
    /// CollideModuleInterface::wouldLikeToCollideWith of all its modules: can it do this to the other one, by touching him?
    pub fn wouldLikeToCollideWith(w: &W, this: Obj, other: Obj, kind: CrateKind) -> bool {
        w[this].m_behaviors.iter().any(|module| {
            moduleClass(w, *module).collide.is_some()
                && (kind == CrateKind::ANY || CrateCollideInterface::kind(w, *module) == kind)
                && CrateCollideInterface::isValidToExecute(w, *module, other)
        })
    }
    pub fn isSalvageCrate(w: &W, this: Obj) -> bool {
        w[this].m_behaviors.iter().any(|module| moduleClass(w, *module).collide.is_some() && CrateCollideInterface::kind(w, *module) == CrateKind::SALVAGE)
    }
}
