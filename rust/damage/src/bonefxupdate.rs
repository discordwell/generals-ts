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

//! Translated to Rust and changed: BoneFXUpdate.cpp: effects, wrecks and particles at the bones of a building, at times by chance, others for each state of its body.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, REAL_TO_INT};
use math::matrix3d::Matrix3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

const BODYDAMAGETYPE_COUNT: usize = BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize;
const MAX_BONES: usize = BONE_FX_MAX_BONES as usize;
/// Nothing more comes there.
const NEVER: i32 = -1;

fields! {
    #[derive(Clone)]
    pub struct BoneFXUpdate : UpdateModule, state {
        m_curBodyState: BodyDamageType = BodyDamageType::BODY_PRISTINE, state;
        /// Of each state, 0 or 1.
        m_bonesResolved: [bool; BODYDAMAGETYPE_COUNT], state;
        m_active: bool, state;
        /// we keep a record of attached particle system so we can detach and kill them when we want to
        m_particleSystemIDs: Vec<ParticleSystemID>, state;
        m_nextFXFrame: [[i32; MAX_BONES]; BODYDAMAGETYPE_COUNT] = [[NEVER; MAX_BONES]; BODYDAMAGETYPE_COUNT], state;
        m_nextOCLFrame: [[i32; MAX_BONES]; BODYDAMAGETYPE_COUNT] = [[NEVER; MAX_BONES]; BODYDAMAGETYPE_COUNT], state;
        m_nextParticleSystemFrame: [[i32; MAX_BONES]; BODYDAMAGETYPE_COUNT] = [[NEVER; MAX_BONES]; BODYDAMAGETYPE_COUNT], state;
        m_FXBonePositions: [[Coord3D; MAX_BONES]; BODYDAMAGETYPE_COUNT], state;
        m_OCLBonePositions: [[Coord3D; MAX_BONES]; BODYDAMAGETYPE_COUNT], state;
        m_PSBonePositions: [[Coord3D; MAX_BONES]; BODYDAMAGETYPE_COUNT], state;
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
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), ..ModuleClass::of::<Self>() };

    // An effect can hurt the building itself, and m_curBodyState changes with that. So it is read anew each time, as in the C++.
    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, now) = (data::<BoneFXUpdateModuleData>(w, this.idx()), w.getFrame() as i32);
        if !w[this].m_active {
            Self::initTimes(w, this);
            w[this].m_active = true
        }
        let isDue = |next: i32| next != NEVER && next <= now;
        let state = |w: &W| w[this].m_curBodyState.0 as usize;
        for i in 0..MAX_BONES {
            let s = state(w);
            if isDue(w[this].m_nextFXFrame[s][i]) {
                Self::resolveBoneLocations(w, this);
                if playsFor(w, w.me().idx(), d.m_damageFXTypes) {
                    let pos = inWorld(w, &w[this].m_FXBonePositions[s][i]);
                    effectAt(w, d.m_fxList[s][i].fx, &pos)
                }
                let s = state(w);
                w[this].m_nextFXFrame[s][i] = Self::computeNextLogicFXTime(w, &d.m_fxList[s][i])
            }
            let s = state(w);
            if isDue(w[this].m_nextOCLFrame[s][i]) {
                Self::resolveBoneLocations(w, this);
                let me = w.me().idx();
                if playsFor(w, me, d.m_damageOCLTypes) {
                    let (ocl, pos) = (d.m_OCL[s][i].ocl, inWorld(w, &w[this].m_OCLBonePositions[s][i]));
                    w.then(rank::MAKE, me, move |w| {
                        createAtPosition(w, ocl, Some(me), &pos, None, INVALID_ANGLE, 0);
                    })
                }
                let s = state(w);
                w[this].m_nextOCLFrame[s][i] = Self::computeNextLogicFXTime(w, &d.m_OCL[s][i])
            }
            let s = state(w);
            if isDue(w[this].m_nextParticleSystemFrame[s][i]) {
                Self::resolveBoneLocations(w, this);
                if playsFor(w, w.me().idx(), d.m_damageParticleTypes) {
                    let pos = w[this].m_PSBonePositions[s][i];
                    seen::smoke(w, d.m_particleSystem[s][i].particleSysTemplate, &pos, seen::BONES.start + i as u32)
                }
                let info = &d.m_particleSystem[s][i];
                w[this].m_nextParticleSystemFrame[s][i] = if info.onlyOnce { NEVER } else { now.wrapping_add(seenDelay(w, info)) }
            }
        }
        UPDATE_SLEEP_NONE
    }

    fn initTimes(w: &mut W, this: Mine<Self>) {
        let (d, now, s) = (data::<BoneFXUpdateModuleData>(w, this.idx()), w.getFrame() as i32, w[this].m_curBodyState.0 as usize);
        for i in 0..MAX_BONES {
            let (fx, ocl, particles) = (&d.m_fxList[s][i], &d.m_OCL[s][i], &d.m_particleSystem[s][i]);
            w[this].m_nextFXFrame[s][i] = if fx.locInfo.boneName.is_empty() { NEVER } else { now.wrapping_add(logicDelay(w, fx)) };
            w[this].m_nextOCLFrame[s][i] = if ocl.locInfo.boneName.is_empty() { NEVER } else { now.wrapping_add(logicDelay(w, ocl)) };
            w[this].m_nextParticleSystemFrame[s][i] = if particles.locInfo.boneName.is_empty() { NEVER } else { now.wrapping_add(seenDelay(w, particles)) }
        }
    }
    fn computeNextLogicFXTime(w: &mut W, info: &BaseBoneListInfo) -> i32 {
        if info.onlyOnce { NEVER } else { (w.getFrame() as i32).wrapping_add(logicDelay(w, info)) }
    }

    /// BoneFXDamage tells it that the building looks otherwise now.
    pub fn changeBodyDamageState(w: &mut Now, me: Obj, newState: BodyDamageType) {
        let Some(this) = Object::findModule::<Self>(w, me) else { return };
        w[this].m_curBodyState = newState;
        let mut w = w.be(me);
        let this = w.mine(this);
        // killRunningParticleSystems
        seen::endSmoke(&mut w, seen::BONES);
        Self::initTimes(&mut w, this)
    }
    /// What comes once from a bone and stays. All else comes again when it is due.
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |it: &Self| it.m_active,
            |w, this| {
                let (d, s) = (data::<BoneFXUpdateModuleData>(w, this.idx()), w[this].m_curBodyState.0 as usize);
                for (i, particles) in d.m_particleSystem[s].iter().enumerate() {
                    let hasCome = particles.onlyOnce && !particles.locInfo.boneName.is_empty() && w[this].m_nextParticleSystemFrame[s][i] == NEVER;
                    if hasCome && seen::isEndless(w, particles.particleSysTemplate) && playsFor(w, w.me().idx(), d.m_damageParticleTypes) {
                        let pos = w[this].m_PSBonePositions[s][i];
                        seen::smoke(w, particles.particleSysTemplate, &pos, seen::BONES.start + i as u32)
                    }
                }
            },
        )
    }
    /// Of a building that has them
    pub fn stopAllBoneFX(w: &mut Now, me: Obj) {
        let Some(this) = Object::findModule::<Self>(w, me) else { return };
        let it = &mut w[this];
        for next in [&mut it.m_nextFXFrame, &mut it.m_nextOCLFrame, &mut it.m_nextParticleSystemFrame] {
            *next = [[NEVER; MAX_BONES]; BODYDAMAGETYPE_COUNT]
        }
        seen::endSmoke(&mut w.be(me), seen::BONES)
    }

    /// Once for each state of the body, when they are asked first
    fn resolveBoneLocations(w: &mut W, this: Mine<Self>) {
        let (d, s, me) = (data::<BoneFXUpdateModuleData>(w, this.idx()), w[this].m_curBodyState.0 as usize, w.me().idx());
        if w[this].m_bonesResolved[s] {
            return;
        }
        for i in 0..MAX_BONES {
            if let Some(pos) = pristineBone(w, me, &d.m_fxList[s][i].locInfo.boneName) {
                w[this].m_FXBonePositions[s][i] = pos
            }
            if let Some(pos) = pristineBone(w, me, &d.m_OCL[s][i].locInfo.boneName) {
                w[this].m_OCLBonePositions[s][i] = pos
            }
            if let Some(pos) = pristineBone(w, me, &d.m_particleSystem[s][i].locInfo.boneName) {
                w[this].m_PSBonePositions[s][i] = pos
            }
        }
        w[this].m_bonesResolved[s] = true
    }
}
/// Convert the bone's position relative to the origin of the building to the current bone position in the world.
pub(crate) fn inWorld(w: &W, bone: &Coord3D) -> Coord3D {
    let at = Matrix3D::Transform_Vector(w[w.me()].getTransformMatrix(), &vector(bone));
    Coord3D { x: at.X, y: at.Y, z: at.Z }
}
fn logicDelay(w: &mut W, info: &BaseBoneListInfo) -> i32 {
    REAL_TO_INT(w.real(info.gameLogicDelay.m_low, info.gameLogicDelay.m_high))
}
fn seenDelay(w: &W, info: &BaseBoneListInfo) -> i32 {
    seen::chance(w, w.me().idx(), info.gameClientDelay.m_low as i32, info.gameClientDelay.m_high as i32)
}
