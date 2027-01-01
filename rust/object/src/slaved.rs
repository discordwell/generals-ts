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

//! Translated to Rust and changed: SlavedUpdateInterface of BehaviorModule.h: what somebody says who belongs to a building or a vehicle that has made him: drones, the soldiers of a Stinger Site, a mob.

use crate::*;
use world::{Idx, Now, W};

fn slavedClass(w: &W, this: Idx<BehaviorModule>) -> &'static SlavedUpdateInterface {
    moduleClass(w, this).slaved.unwrap_or_else(|| panic!("{this:?} is nobody's slave"))
}
virtuals! {
    /// A class has it in `ModuleClass::slaved`.
    pub struct SlavedUpdateInterface by slavedClass;
    /// From now on he belongs to this one.
    fn onEnslave(w: &mut Now, this: Idx<BehaviorModule>, slaver: Obj);
    fn onSlaverDie(w: &mut Now, this: Idx<BehaviorModule>, info: &DamageInfo);
    fn onSlaverDamage(w: &mut Now, this: Idx<BehaviorModule>, info: &DamageInfo);
    /// He does what he likes, and not what he was told.
    fn isSelfTasking(w: &W, this: Idx<BehaviorModule>) -> bool;
}
impl Object {
    /// The first of its modules that is one
    pub fn getSlavedUpdate(w: &W, this: Obj) -> Option<Idx<BehaviorModule>> {
        w[this].m_behaviors.iter().copied().find(|module| moduleClass(w, *module).slaved.is_some())
    }
}
