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

//! Translated to Rust and changed: Weapon.h: what a weapon in somebody's hands has. What it does is in the crate `weapons`.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;

fields! {
    #[derive(Clone)]
    pub struct Weapon, version 3 {
        m_template: WeaponTemplateRef, save(since 2);
        m_wslot: WeaponSlotType, save;
        m_status: WeaponStatus = WeaponStatus::OUT_OF_AMMO, save;
        m_ammoInClip: u32, save;
        m_whenWeCanFireAgain: u32, save;
        m_whenPreAttackFinished: u32, save;
        m_whenLastReloadStarted: u32, save;
        m_lastFireFrame: u32, save;
        /// this affects client only
        m_suspendFXFrame: u32, save(since 3);
        m_projectileStreamID: ObjectID, save;
        /// Of a laser that no weapon has any more: it only stands in the file.
        m_bogusID: ObjectID, save;
        m_maxShotCount: i32 = 0x7fffffff, save;
        m_curBarrel: i32, save;
        m_numShotsForCurBarrel: i32, save;
        m_scatterTargetsUnused: Vec<i32>, save(with xfer::counted::<u16, _>);
        m_pitchLimited: bool, save;
        m_leechWeaponRangeActive: bool, save;
        /// Macro mode: from when on it can shoot again, in the original's frames. It may lie in the middle of a step.
        m_macroReady: Real, state;
    }
}
class!(Weapon = classes::WEAPON, shared);

impl Weapon {
    /// getStatus, of a weapon that may be nobody's
    pub fn statusAt(&self, now: u32) -> WeaponStatus {
        if now < self.m_whenPreAttackFinished {
            WeaponStatus::PRE_ATTACK
        } else if now < self.m_whenWeCanFireAgain {
            self.m_status
        } else if self.m_ammoInClip > 0 {
            WeaponStatus::READY_TO_FIRE
        } else {
            WeaponStatus::OUT_OF_AMMO
        }
    }
}

/// For a module that has weapons of its own beside those of its object: the rows of its `weapons` into `rows` before it is saved or loaded, and back. A weapon that only the file has gets a row.
pub fn weaponRows<const N: usize>(
    w: &mut Now,
    owner: Obj,
    weapons: [Option<Idx<Weapon>>; N],
    rows: &mut Vec<Option<Weapon>>,
    isIn: bool,
) -> [Option<Idx<Weapon>>; N] {
    if isIn {
        *rows = weapons.iter().map(|at| at.map(|at| std::mem::take(&mut w[at]))).collect();
        return weapons;
    }
    let mut rows = rows.drain(..);
    weapons.map(|at| match (at, rows.next().flatten()) {
        (Some(at), Some(row)) => {
            w[at] = row;
            Some(at)
        }
        (None, Some(row)) => Some(w.add(row, owner)),
        (at, None) => at,
    })
}

/// What it is shot at: a thing, or a place.
#[derive(Clone, Copy)]
pub enum Target {
    Object(Obj),
    Pos(Coord3D),
}
impl Target {
    pub fn object(self) -> Option<Obj> {
        match self {
            Target::Object(it) => Some(it),
            Target::Pos(_) => None,
        }
    }
    pub fn pos(self, w: &W) -> Coord3D {
        match self {
            Target::Object(it) => *w[it].getPosition(),
            Target::Pos(pos) => pos,
        }
    }
}
