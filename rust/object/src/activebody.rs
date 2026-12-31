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

//! Translated to Rust and changed: ActiveBody.h: the body of whatever can be hurt. What it does is in the crate `damage`.

use crate::*;
use bitflags::ArmorSetFlags;
use enums::*;
use fields::fields;

fields! {
    #[derive(Clone)]
    pub struct ActiveBodyModuleData : UpdateModuleData {
        m_maxHealth: Real, "MaxHealth": INI::parseReal;
        m_initialHealth: Real, "InitialHealth": INI::parseReal;
        /// Subdual damage will never accumulate past this
        m_subdualDamageCap: Real, "SubdualDamageCap": INI::parseReal;
        /// Every this often, we drop subdual damage...
        m_subdualDamageHealRate: u32, "SubdualDamageHealRate": INI::parseDurationUnsignedInt;
        /// by this much.
        m_subdualDamageHealAmount: Real, "SubdualDamageHealAmount": INI::parseReal;
    }
}
module_data!(ActiveBodyModuleData: UpdateModuleData);
fields! {
    #[derive(Clone)]
    pub struct ActiveBody : BodyModule, version 1 {
        m_currentHealth: Real, save;
        /// Starts at zero and goes up. Inherited modules will do something when "subdued".
        m_currentSubdualDamage: Real, save;
        /// previous health value before current health change op
        m_prevHealth: Real, save;
        m_maxHealth: Real, save;
        m_initialHealth: Real, save;
        m_curDamageState: BodyDamageType, save;
        m_nextDamageFXTime: u32, save;
        m_lastDamageFXDone: DamageType = DamageType(-1), save;
        /// store the last DamageInfo object that we received
        m_lastDamageInfo: DamageInfo, save(snapshot);
        /// So we don't think we just got damaged on the first frame
        m_lastDamageTimestamp: u32 = 0xffffffff, save;
        m_lastHealingTimestamp: u32 = 0xffffffff, save;
        m_frontCrushed: bool, save;
        m_backCrushed: bool, save;
        m_lastDamageCleared: bool, save;
        m_indestructible: bool, save;
        /// particle systems created and attached to this object, the last one first
        m_particleSystems: Vec<ParticleSystemID>, save(with xfer::countedBackwards::<u16, _>);
        m_curArmorSetFlags: ArmorSetFlags, save;
        /// Which one of its template's
        m_curArmorSet: Option<u8>, state;
        m_curArmor: ArmorTemplateRef, state;
        m_curDamageFX: DamageFXRef, state;
    }
}
impl ActiveBody {
    pub fn isSubdued(&self) -> bool {
        self.m_maxHealth <= self.m_currentSubdualDamage
    }
    pub fn getClearableLastAttacker(&self) -> ObjectID {
        if self.m_lastDamageCleared { ObjectID::INVALID_ID } else { self.m_lastDamageInfo.in_.m_sourceID }
    }
}
class!(ActiveBody = classes::ACTIVE_BODY, shared, open, is BodyModule BehaviorModule);
