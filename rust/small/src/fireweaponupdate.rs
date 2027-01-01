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

//! Translated to Rust and changed: of FireWeaponUpdate.cpp and FireWeaponUpdate.h what a module has and what the original saves of it.

use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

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
        let version = xferVersion(xfer, 2)?;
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
        update: Some(|_, _| later("FireWeaponUpdate.update")),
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
}
