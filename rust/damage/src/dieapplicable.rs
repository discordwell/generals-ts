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

//! Translated to Rust and changed: DieModule.cpp: whether a module of dying is meant for this death.

use object::*;

/// DieMuxData::isDieApplicable
pub fn isDieApplicable(w: &W, d: &DieMuxData, obj: Obj, damageInfo: &DamageInfo) -> bool {
    let (status, level) = (w[obj].m_status, w[obj].m_experienceTracker.m_currentLevel);
    // The original shifts by one less than the number, and for 0 its processor takes 31.
    let has = |mask: u32, number: i32| mask & 1u32.wrapping_shl(number.wrapping_sub(1) as u32) != 0;
    // wrong death type? punt. wrong vet level? punt
    has(d.m_deathTypes, damageInfo.in_.m_deathType.0)
        && has(d.m_veterancyLevels, level.0)
        // all 'exempt' bits must be clear for us to run.
        && status.testForNone(d.m_exemptStatus)
        // all 'required' bits must be set for us to run.
        && status.testForAll(d.m_requiredStatus)
}
/// DieModule::isDieApplicable: whose module it is, if it is meant for this death
pub fn whoDies(w: &W, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) -> Option<Obj> {
    w.owner::<_, Object>(this).filter(|obj| isDieApplicable(w, &data::<DieModuleData>(w, this).m_dieMuxData, *obj, damageInfo))
}
