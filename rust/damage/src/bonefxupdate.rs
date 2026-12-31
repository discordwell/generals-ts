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

//! Translated to Rust and changed: of BoneFXUpdate.cpp and BoneFXUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

const BODYDAMAGETYPE_COUNT: usize = BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize;

fields! {
    #[derive(Clone)]
    pub struct BoneFXUpdate : UpdateModule, state {
        m_curBodyState: BodyDamageType = BodyDamageType::BODY_PRISTINE, state;
        /// Of each state, 0 or 1.
        m_bonesResolved: [bool; BODYDAMAGETYPE_COUNT], state;
        m_active: bool, state;
        /// we keep a record of attached particle system so we can detach and kill them when we want to
        m_particleSystemIDs: Vec<ParticleSystemID>, state;
        m_nextFXFrame: [[i32; BONE_FX_MAX_BONES as usize]; BODYDAMAGETYPE_COUNT], state;
        m_nextOCLFrame: [[i32; BONE_FX_MAX_BONES as usize]; BODYDAMAGETYPE_COUNT], state;
        m_nextParticleSystemFrame: [[i32; BONE_FX_MAX_BONES as usize]; BODYDAMAGETYPE_COUNT], state;
        m_FXBonePositions: [[Coord3D; BONE_FX_MAX_BONES as usize]; BODYDAMAGETYPE_COUNT], state;
        m_OCLBonePositions: [[Coord3D; BONE_FX_MAX_BONES as usize]; BODYDAMAGETYPE_COUNT], state;
        m_PSBonePositions: [[Coord3D; BONE_FX_MAX_BONES as usize]; BODYDAMAGETYPE_COUNT], state;
    }
}
impl Snapshot for BoneFXUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        xfer::counted::<u16, _>(&mut self.m_particleSystemIDs, xfer)?;
        xfer::pieces(&mut self.m_nextFXFrame, xfer)?;
        xfer::pieces(&mut self.m_nextOCLFrame, xfer)?;
        xfer::pieces(&mut self.m_nextParticleSystemFrame, xfer)?;
        xfer::pieceOf(self.m_FXBonePositions.as_flattened_mut(), xfer)?;
        xfer::pieceOf(self.m_OCLBonePositions.as_flattened_mut(), xfer)?;
        xfer::pieceOf(self.m_PSBonePositions.as_flattened_mut(), xfer)?;
        self.m_curBodyState.xfer(xfer)?;
        self.m_bonesResolved.xfer(xfer)?;
        self.m_active.xfer(xfer)
    }
}
class!(BoneFXUpdate = classes::BONE_FX_UPDATE, private, is UpdateModule BehaviorModule);

impl BoneFXUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("BoneFXUpdate.update")),
        onObjectCreated: Some(|_, _| notYet("BoneFXUpdate.onObjectCreated")),
        ..ModuleClass::of::<Self>()
    };
}
