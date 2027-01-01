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

//! Translated to Rust and changed: of FireWeaponWhenDamagedBehavior.cpp and FireWeaponWhenDamagedBehavior.h what a module has and what the original saves of it.

use fields::fields;
use object::*;
use xfer::{Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct FireWeaponWhenDamagedBehavior : UpdateModule, state {
        m_upgradeMux: UpgradeMux, state;
        m_reactionWeaponPristine: Option<Idx<Weapon>>, state;
        m_reactionWeaponDamaged: Option<Idx<Weapon>>, state;
        m_reactionWeaponReallyDamaged: Option<Idx<Weapon>>, state;
        m_reactionWeaponRubble: Option<Idx<Weapon>>, state;
        m_continuousWeaponPristine: Option<Idx<Weapon>>, state;
        m_continuousWeaponDamaged: Option<Idx<Weapon>>, state;
        m_continuousWeaponReallyDamaged: Option<Idx<Weapon>>, state;
        m_continuousWeaponRubble: Option<Idx<Weapon>>, state;
        /// Its weapons themselves, only while it is saved or loaded
        m_rows: Vec<Option<Weapon>>, derived;
    }
}
impl Snapshot for FireWeaponWhenDamagedBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        self.m_upgradeMux.xfer(xfer)?;
        self.m_rows.iter_mut().try_for_each(|weapon| xfer::present(weapon, xfer))
    }
}
class!(FireWeaponWhenDamagedBehavior = classes::FIRE_WEAPON_WHEN_DAMAGED_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl FireWeaponWhenDamagedBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<FireWeaponWhenDamagedBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            let templates = [
                data.m_reactionWeaponPristine,
                data.m_reactionWeaponDamaged,
                data.m_reactionWeaponReallyDamaged,
                data.m_reactionWeaponRubble,
                data.m_continuousWeaponPristine,
                data.m_continuousWeaponDamaged,
                data.m_continuousWeaponReallyDamaged,
                data.m_continuousWeaponRubble,
            ];
            let owner = w.me().idx();
            let weapons = templates.map(|template| TheWeaponStore_newLoadedWeapon(w, template, owner));
            w[me].weapons().into_iter().zip(weapons).for_each(|(at, weapon)| *at = weapon);
            if data.m_initiallyActive {
                giveSelfUpgrade(w, this);
                w[me].m_upgradeMux.m_upgradeExecuted = true
            }
            let isContinuous = data.m_initiallyActive && templates[4..].iter().any(|template| template.is_some());
            constructAsleep(w, this, if isContinuous { UPDATE_SLEEP_NONE } else { UPDATE_SLEEP_FOREVER })
        }),
        update: Some(|_, _| later("FireWeaponWhenDamagedBehavior.update")),
        onDamage: Some(|_, _, _| notYet("FireWeaponWhenDamagedBehavior.onDamage")),
        upgradeImplementation: Some(|_, _| notYet("FireWeaponWhenDamagedBehavior.upgradeImplementation")),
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
    fn weapons(&mut self) -> [&mut Option<Idx<Weapon>>; 8] {
        [
            &mut self.m_reactionWeaponPristine,
            &mut self.m_reactionWeaponDamaged,
            &mut self.m_reactionWeaponReallyDamaged,
            &mut self.m_reactionWeaponRubble,
            &mut self.m_continuousWeaponPristine,
            &mut self.m_continuousWeaponDamaged,
            &mut self.m_continuousWeaponReallyDamaged,
            &mut self.m_continuousWeaponRubble,
        ]
    }
}
