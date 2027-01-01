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

//! Translated to Rust and changed: FireWeaponWhenDamagedBehavior.cpp: a thing that fires a weapon where it stands when it is hurt, or all the time, another one for each state of its body.

use crate::*;
use enums::*;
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
            // None of them is ready before the time for a clip is over.
            let weapons = templates.map(|template| newWeapon(w, template, owner, false));
            w[me].weapons().into_iter().zip(weapons).for_each(|(at, weapon)| *at = weapon);
            if data.m_initiallyActive {
                giveSelfUpgrade(w, this);
                w[me].m_upgradeMux.m_upgradeExecuted = true
            }
            let isContinuous = data.m_initiallyActive && templates[4..].iter().any(|template| template.is_some());
            constructAsleep(w, this, if isContinuous { UPDATE_SLEEP_NONE } else { UPDATE_SLEEP_FOREVER })
        }),
        upgradeMux: Some(upgradeMux!(FireWeaponWhenDamagedBehavior, FireWeaponWhenDamagedBehaviorModuleData)),
        update: Some(|w, this| Self::update(w, this.cast())),
        onDamage: Some(|w, this, damageInfo| Self::onDamage(w, own(this), damageInfo)),
        upgradeImplementation: Some(|w, this| {
            let Some(obj) = w.owner::<_, Object>(this) else { return };
            let mut me = w.be(obj);
            let mine = me.mine(own::<Self>(this));
            setWakeFrame(&mut me, mine, UPDATE_SLEEP_NONE)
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
    /// Damage has been dealt, this is an opportunity to react to that damage
    fn onDamage(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        let d = data::<FireWeaponWhenDamagedBehaviorModuleData>(w, this);
        // right type? right amount? (use actual [post-armor] damage dealt)
        if !w[this].m_upgradeMux.m_upgradeExecuted
            || !d.m_damageTypes.test(damageInfo.in_.m_damageType)
            || damageInfo.out.m_actualDamageDealt < d.m_damageAmount
        {
            return;
        }
        if let Some(obj) = w.owner::<_, Object>(this) {
            let mut me = w.be(obj);
            let mine = me.mine(this);
            Self::fireIfReady(&mut me, mine, 0)
        }
    }
    /// if object fires weapon constantly, figure out which one and do it
    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        if !w[this].m_upgradeMux.m_upgradeExecuted {
            return UPDATE_SLEEP_FOREVER;
        }
        Self::fireIfReady(w, this, 4);
        UPDATE_SLEEP_NONE
    }
    /// The weapon for the state of its body, of those from here on
    fn fireIfReady(w: &mut W, this: Mine<Self>, from: usize) {
        let me = w.me().idx();
        let state = Object::getActiveBody(w, me).map_or(BodyDamageType::BODY_PRISTINE, |body| w[body].m_curDamageState);
        if let Some(weapon) = *w[this].weapons()[from + state.0 as usize] {
            let weapon = w.mine(weapon);
            if Weapon::askStatus(w, weapon) == WeaponStatus::READY_TO_FIRE {
                let pos = *w[me].getPosition();
                Weapon::forceFireWeapon(w, weapon, pos)
            }
        }
    }
    /// Those that belong to it, in the order of the file: when it is hurt and all the time, each by the state of the body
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
