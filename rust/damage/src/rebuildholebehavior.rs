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

//! Translated to Rust and changed: of RebuildHoleBehavior.cpp and RebuildHoleBehavior.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct RebuildHoleBehavior : UpdateModule, version 2 {
        /// id of the worker that will rebuild us
        m_workerID: ObjectID = ObjectID::INVALID_ID, save;
        /// ID of the object we're reconstructing
        m_reconstructingID: ObjectID = ObjectID::INVALID_ID, save;
        /// Object that was killed and therefore the object that created this hole
        m_spawnerObjectID: ObjectID = ObjectID::INVALID_ID, save(since 2);
        /// when this reaches zero we spawn a worker after death
        m_workerWaitCounter: u32, save;
        /// template of the worker to make
        m_workerTemplate: ThingTemplateRef, save;
        /// what we are rebuilding
        m_rebuildTemplate: ThingTemplateRef, save;
    }
}
class!(RebuildHoleBehavior = classes::REBUILD_HOLE_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl RebuildHoleBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("RebuildHoleBehavior.update")),
        onDie: Some(|_, _, _| notYet("RebuildHoleBehavior.onDie")),
        ..ModuleClass::of::<Self>()
    };
}
