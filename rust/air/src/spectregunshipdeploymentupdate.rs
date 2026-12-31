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

//! Translated to Rust and changed: of SpectreGunshipDeploymentUpdate.cpp and SpectreGunshipDeploymentUpdate.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SpectreGunshipDeploymentUpdate : SpecialPowerUpdateModule, version 1 {
        m_gunshipID: ObjectID = ObjectID::INVALID_ID, save;
        m_specialPowerModule: Option<Idx<SpecialPowerModule>>, state;
        m_initialTargetPosition: Coord3D, state;
    }
}
class!(SpectreGunshipDeploymentUpdate = classes::SPECTRE_GUNSHIP_DEPLOYMENT_UPDATE, private, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

impl SpectreGunshipDeploymentUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("SpectreGunshipDeploymentUpdate.update")),
        disabledTypesToProcess: Some(|_, _| {
            DisabledMaskType::of([
                DisabledType::DISABLED_SUBDUED,
                DisabledType::DISABLED_UNDERPOWERED,
                DisabledType::DISABLED_EMP,
                DisabledType::DISABLED_HACKED,
            ])
        }),
        onObjectCreated: Some(|_, _| notYet("SpectreGunshipDeploymentUpdate.onObjectCreated")),
        loadPostProcess: Some(|_, _| notYet("SpectreGunshipDeploymentUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
