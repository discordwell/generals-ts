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

//! Translated to Rust and changed: FireWeaponUpdate.cpp and FireWeaponUpdate.h: fires a weapon at its own feet as quickly as the weapon allows: a pool of poison, a burning field.

use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;
use weapons::{ObjectWeapons, WeaponMembers};
use xfer::{Saved, Snapshot, Xfer, ofGame, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct FireWeaponUpdate : UpdateModule, state {
        m_weapon: Option<Idx<Weapon>>, state;
        m_initialDelayFrame: u32, state;
        /// Its weapons themselves, only while it is saved or loaded
        m_rows: Vec<Option<Weapon>>, derived;
    }
}
impl Snapshot for FireWeaponUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, ofGame(2, 1))?;
        self.base.xfer(xfer)?;
        self.m_rows.iter_mut().try_for_each(|weapon| weapon.get_or_insert_default().xfer(xfer))?;
        if version >= 2 { self.m_initialDelayFrame.xfer(xfer) } else { Ok(()) }
    }
}
class!(FireWeaponUpdate = classes::FIRE_WEAPON_UPDATE, private, is UpdateModule BehaviorModule);

impl FireWeaponUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<FireWeaponUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let owner = w.me().idx();
            w[me].m_weapon = TheWeaponStore_newLoadedWeapon(w, data.m_weaponTemplate, owner);
            w[me].m_initialDelayFrame = w.getFrame().wrapping_add(data.m_initialDelayFrames)
        }),
        update: Some(|w, this| {
            let this: Mine<Self> = this.cast();
            // If my weapon is ready, shoot it.
            if w.getFrame() >= w[this].m_initialDelayFrame
                && let Some(weapon) = w[this].m_weapon.map(|weapon| w.mine(weapon)).filter(|weapon| Self::isOkayToFire(w, this.idx(), *weapon))
            {
                let pos = *w[w.me()].getPosition();
                Weapon::forceFireWeapon(w, weapon, pos)
            }
            UPDATE_SLEEP_NONE
        }),
        rows: Some(|w, this, isIn| {
            let this = own::<Self>(this);
            let mut rows = std::mem::take(&mut w[this].m_rows);
            let (weapons, owner) = (w[this].weapons().map(|at| *at), w.me().idx());
            let weapons = weaponRows(w, owner, weapons, &mut rows, isIn);
            w[this].weapons().into_iter().zip(weapons).for_each(|(at, weapon)| *at = weapon);
            w[this].m_rows = rows
        }),
        destructor: Some(|w, this| {
            for weapon in w[own::<Self>(this)].weapons().map(Option::take).into_iter().flatten() {
                w.give_back(weapon)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
    /// Those that belong to it, in the order of the file
    fn weapons(&mut self) -> [&mut Option<Idx<Weapon>>; 1] {
        [&mut self.m_weapon]
    }

    fn isOkayToFire(w: &W, this: Idx<Self>, weapon: Mine<Weapon>) -> bool {
        let (me, delay) = (w.me().idx(), data::<FireWeaponUpdateModuleData>(w, this).m_exclusiveWeaponDelay);
        Weapon::getStatus(w, weapon.idx()) == WeaponStatus::READY_TO_FIRE
            && (RTS::GENERALS() || !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION))
            // Firing a real weapon suppresses this module
            && !(delay > 0 && w.getFrame() < Object::getLastShotFiredFrame(w, me).wrapping_add(delay))
    }
}
