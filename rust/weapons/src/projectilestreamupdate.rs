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

//! Translated to Rust and changed: ProjectileStreamUpdate.cpp: a stream of fire, poison or water. The drops fly as projectiles, and this thing knows which of them hang together.

use enums::*;
use fields::fields;
use math::basetype::{Coord3D, RTS};
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ProjectileStreamUpdate : UpdateModule, version 2 (generals 1) {
        /// The C++'s constructor sets a local array of this name instead, but new memory is 0 there, which is INVALID_ID.
        m_projectileIDs: [ObjectID; MAX_PROJECTILE_STREAM as usize], save;
        m_nextFreeIndex: i32, save;
        m_firstValidIndex: i32, save;
        m_owningObject: ObjectID = ObjectID::INVALID_ID, save;
        /// Need to insert a hole if target changes, so track target ID and target position
        m_targetObject: ObjectID = ObjectID::INVALID_ID, save(since 2);
        m_targetPosition: Coord3D, save(since 2);
    }
}
class!(ProjectileStreamUpdate = classes::PROJECTILE_STREAM_UPDATE, private, is UpdateModule BehaviorModule);

impl ProjectileStreamUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), ..ModuleClass::of::<Self>() };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        // cullFrontOfList: Chew off the front if they are gone.  Don't chew on the middle, as bad ones there are just a break in the chain
        while w[this].m_firstValidIndex != w[this].m_nextFreeIndex && w.findObjectByID(w[this].m_projectileIDs[w[this].m_firstValidIndex as usize]).is_none() {
            w[this].m_firstValidIndex = (w[this].m_firstValidIndex + 1) % MAX_PROJECTILE_STREAM
        }
        // considerDying: If I have no projectiles to watch, and my master is dead, then yes, I want to die
        let it = &w[this];
        if it.m_firstValidIndex == it.m_nextFreeIndex && it.m_owningObject != ObjectID::INVALID_ID && w.findObjectByID(it.m_owningObject).is_none() {
            damage::destroyMyself(w)
        }
        UPDATE_SLEEP_NONE
    }
    /// This projectile was just shot, so keep track of it.
    pub fn addProjectile(w: &mut Now, stream: Obj, source: Obj, projectile: Obj, victim: Option<Obj>, victimPos: &Coord3D) {
        let Some(this) = w[stream].m_behaviors.iter().find_map(|module| w.down::<_, Self>(*module)) else { return };
        let (sourceID, newID, victimID) = (w.getID(source), w.getID(projectile), victim.map_or(ObjectID::INVALID_ID, |it| w.getID(it)));
        let it = &mut w[this];
        if it.m_owningObject == ObjectID::INVALID_ID {
            it.m_owningObject = sourceID
        }
        // Keep track of target, and insert a hole if the target has changed. The stream of Generals has no holes.
        if !RTS::GENERALS() {
            let isObject = victimID != ObjectID::INVALID_ID;
            if if isObject { victimID != it.m_targetObject } else { *victimPos != it.m_targetPosition } {
                it.put(ObjectID::INVALID_ID)
            }
            (it.m_targetObject, it.m_targetPosition) = (victimID, if isObject { Coord3D::default() } else { *victimPos })
        }
        it.put(newID);
        let seen = Seen::Stream { stream: w.getID(stream), source: sourceID, projectile: newID, victim: victimID, pos: *victimPos };
        show(&mut w.be(stream), Audience::Thing, seen)
    }
    /// Keep track of the id in a circular array
    fn put(&mut self, id: ObjectID) {
        self.m_projectileIDs[self.m_nextFreeIndex as usize] = id;
        self.m_nextFreeIndex = (self.m_nextFreeIndex + 1) % MAX_PROJECTILE_STREAM
    }
}
