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

//! Translated to Rust and changed: of SpectreGunshipUpdate.cpp and SpectreGunshipUpdate.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SpectreGunshipUpdate : SpecialPowerUpdateModule, version 2 {
        m_initialTargetPosition: Coord3D, save;
        m_overrideTargetDestination: Coord3D, save;
        m_satellitePosition: Coord3D, save;
        m_status: GunshipStatus = GunshipStatus::GUNSHIP_STATUS_IDLE, save;
        m_orbitEscapeFrame: u32, save;
        m_gattlingTargetPosition: Coord3D, save(since 2);
        m_positionToShootAt: Coord3D, save(since 2);
        m_okToFireHowitzerCounter: u32, save(since 2);
        m_gattlingID: ObjectID = ObjectID::INVALID_ID, save(since 2);
        m_specialPowerModule: Option<Idx<SpecialPowerModule>>, state;
        m_attackAreaDecal: RadiusDecal, state;
        m_targetingReticleDecal: RadiusDecal, state;
    }
}
class!(SpectreGunshipUpdate = classes::SPECTRE_GUNSHIP_UPDATE, private, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

impl SpectreGunshipUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("SpectreGunshipUpdate.SpectreGunshipUpdate")),
        update: Some(|_, _| later("SpectreGunshipUpdate.update")),
        disabledTypesToProcess: Some(|_, _| {
            DisabledMaskType::of([
                DisabledType::DISABLED_SUBDUED,
                DisabledType::DISABLED_UNDERPOWERED,
                DisabledType::DISABLED_EMP,
                DisabledType::DISABLED_HACKED,
            ])
        }),
        onObjectCreated: Some(|_, _| notYet("SpectreGunshipUpdate.onObjectCreated")),
        loadPostProcess: Some(|_, _| notYet("SpectreGunshipUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
