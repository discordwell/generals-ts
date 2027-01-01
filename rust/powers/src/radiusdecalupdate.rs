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

//! Translated to Rust and changed: of RadiusDecalUpdate.cpp and RadiusDecalUpdate.h a circle on the ground around the place at which somebody shoots by a special power.

use enums::ObjectStatusTypes;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use rules::RadiusDecalTemplate;

fields! {
    #[derive(Clone)]
    pub struct RadiusDecalUpdate : UpdateModule, version 1 {
        m_deliveryDecal: RadiusDecal, save(snapshot);
        m_killWhenNoLongerAttacking: bool, save;
    }
}
class!(RadiusDecalUpdate = classes::RADIUS_DECAL_UPDATE, private, is UpdateModule BehaviorModule);

/// It has one.
const DECAL: u8 = 0;

impl RadiusDecalUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| {
            let this: Mine<Self> = this.cast();
            if w[this].m_killWhenNoLongerAttacking && !w[w.me()].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING) {
                let mut decal = std::mem::take(&mut w[this].m_deliveryDecal);
                decal.clear(w, DECAL);
                return UPDATE_SLEEP_FOREVER;
            }
            UPDATE_SLEEP_NONE
        }),
        onDelete: Some(|w, this| {
            let mut decal = std::mem::take(&mut w[own::<Self>(this)].m_deliveryDecal);
            decal.clear(w, DECAL)
        }),
        ..ModuleClass::of::<Self>()
    };

    /// createRadiusDecal and killWhenNoLongerAttacking
    pub fn createRadiusDecal(w: &mut Now, obj: Obj, template: &RadiusDecalTemplate, radius: Real, pos: &Coord3D) {
        let Some(this) = Object::findModule::<Self>(w, obj) else { return };
        let (player, mut decal) = (Object::getPlayerIndex(w, obj), std::mem::take(&mut w[this].m_deliveryDecal));
        let mut w = w.be(obj);
        decal.createRadiusDecal(&mut w, DECAL, template, pos, radius, player);
        let this = w.mine(this);
        setWakeFrame(&mut w, this, if decal.m_empty { UPDATE_SLEEP_FOREVER } else { UPDATE_SLEEP_NONE });
        (w[this].m_deliveryDecal, w[this].m_killWhenNoLongerAttacking) = (decal, true)
    }
}
