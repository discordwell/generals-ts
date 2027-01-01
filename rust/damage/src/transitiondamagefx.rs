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

//! Translated to Rust and changed: TransitionDamageFX.cpp: when the body of a thing gets into a worse state something bursts, pieces fly off, and smoke rises as long as it is in that state.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::unitrandom::mix;
use object::*;

const BODYDAMAGETYPE_COUNT: usize = BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize;
const MAX_BONES: usize = 32;

fields! {
    #[derive(Clone)]
    pub struct TransitionDamageFX : DamageModule, version 1 {
        m_particleSystemID: [[ParticleSystemID; DAMAGE_MODULE_MAX_FX as usize]; BODYDAMAGETYPE_COUNT], save(with xfer::pieces);
    }
}
class!(TransitionDamageFX = classes::TRANSITION_DAMAGE_FX, private, is DamageModule BehaviorModule);

impl TransitionDamageFX {
    pub const MODULE: ModuleClass = ModuleClass { onBodyDamageStateChange: Some(Self::onBodyDamageStateChange), ..ModuleClass::of::<Self>() };

    /// Switching damage states
    fn onBodyDamageStateChange(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo, oldState: BodyDamageType, newState: BodyDamageType) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let d = data::<TransitionDamageFXModuleData>(w, this);
        let secondary = w.findObjectByID(damageInfo.in_.m_sourceID).map(|source| *w[source].getPosition());
        // remove any particle systems that might be emitting from our old state
        seen::endSmoke(&mut w.be(me), seen::TRANSITION);
        // when we are transitioning to a "worse" state we will play a set of effects for that new state to make the transition
        if newState.0 <= oldState.0 {
            return;
        }
        let state = newState.0 as usize;
        for i in 0..DAMAGE_MODULE_MAX_FX as usize {
            let (fx, ocl, particles) = (&d.m_fxList[state][i], &d.m_OCL[state][i], &d.m_particleSystem[state][i]);
            if fx.fx.is_some() && playsFor(w, me, d.m_damageFXTypes) {
                let pos = getLocalEffectPos(w, me, &fx.locInfo, byLot);
                let pos = inWorld(&w.be(me), &pos);
                effectAt(&mut w.be(me), fx.fx, &pos)
            }
            if ocl.ocl.is_some() && playsFor(w, me, d.m_damageOCLTypes) {
                let pos = getLocalEffectPos(w, me, &ocl.locInfo, byLot);
                let pos = inWorld(&w.be(me), &pos);
                createAtPosition(w, ocl.ocl, Some(me), &pos, secondary, INVALID_ANGLE, 0);
            }
            if particles.particleSysTemplate.is_some() && playsFor(w, me, d.m_damageParticleTypes) {
                // This may draw one of the logic's numbers. The bone position is local to the object and that's what we want for the particle system
                let pos = getLocalEffectPos(w, me, &particles.locInfo, byLot);
                seen::smoke(&mut w.be(me), particles.particleSysTemplate, &pos, seen::TRANSITION.start + i as u32)
            }
        }
    }
    /// The smoke of whoever has been hurt. Where the files leave it to chance at which of his bones it rises, that is another one now: the state does not say which.
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |_| true,
            |w, this: Mine<Self>| {
                let me = w.me().idx();
                // A house that is a ruin from the beginning of the map has never begun to smoke.
                let hurt = Object::getActiveBody(w, me).filter(|body| w[*body].m_lastDamageTimestamp != u32::MAX).map_or(0, |body| w[body].m_curDamageState.0);
                let d = data::<TransitionDamageFXModuleData>(w, this.idx());
                for (i, particles) in d.m_particleSystem[hurt as usize].iter().enumerate() {
                    if seen::isEndless(w, particles.particleSysTemplate) && playsFor(w, me, d.m_damageParticleTypes) {
                        let pos = getLocalEffectPos(w, me, &particles.locInfo, |w, bones| mix(w.number(me) ^ i as u32) as usize % bones);
                        seen::smoke(w, particles.particleSysTemplate, &pos, seen::TRANSITION.start + i as u32)
                    }
                }
            },
        )
    }
}

/// Which of so many bones it is
fn byLot(w: &mut W, bones: usize) -> usize {
    w.int(0, bones as i32 - 1) as usize
}
fn getLocalEffectPos(w: &mut W, me: Obj, locInfo: &FXLocInfo, pick: impl FnOnce(&mut W, usize) -> usize) -> Coord3D {
    if locInfo.locType != FX_DAMAGE_LOC_TYPE_BONE {
        return locInfo.loc;
    }
    // sanity, if bone not found revert back to location defined in struct (which is 0,0,0)
    if !locInfo.randomBone {
        return pristineBone(w, me, &locInfo.boneName).unwrap_or(locInfo.loc);
    }
    let bones = Object::getPristineBonePositions(w, me, locInfo.boneName.as_bytes(), 1, MAX_BONES);
    if bones.is_empty() {
        return locInfo.loc;
    }
    // pick one of the bone positions
    let at = bones[pick(w, bones.len())].Get_Translation();
    Coord3D { x: at.X, y: at.Y, z: at.Z }
}
