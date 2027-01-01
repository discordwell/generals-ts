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

//! Translated to Rust and changed: CrushDie.cpp: what is driven over is flat in front, behind, or all of it.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, sqr};
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CrushDie : DieModule, version 1 {

    }
}
class!(CrushDie = classes::CRUSH_DIE, private, is DieModule BehaviorModule);

impl CrushDie {
    pub const MODULE: ModuleClass = ModuleClass { onDie: Some(Self::onDie), ..ModuleClass::of::<Self>() };

    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        let Some(me) = whoDies(w, this, damageInfo).filter(|_| damageInfo.in_.m_damageType == DamageType::DAMAGE_CRUSH) else { return };
        let crushType = match w.findObjectByID(damageInfo.in_.m_sourceID) {
            Some(damageDealer) => crushLocationCheck(w, damageDealer, me),
            None => CrushEnum::TOTAL_CRUSH,
        };
        if crushType == CrushEnum::NO_CRUSH {
            return;
        }
        let d = data::<CrushDieModuleData>(w, this);
        let crushSound = &d.m_crushSounds[crushType.0 as usize];
        // be sure that 0==never, 100==always
        if !crushSound.is_empty() && w.int(0, 99) < d.m_crushSoundPercent[crushType.0 as usize] {
            sound(&mut w.be(me), crushSound)
        }
        let isFront = crushType == CrushEnum::TOTAL_CRUSH || crushType == CrushEnum::FRONT_END_CRUSH;
        let isBack = crushType == CrushEnum::TOTAL_CRUSH || crushType == CrushEnum::BACK_END_CRUSH;
        if let Some(body) = Object::getActiveBody(w, me) {
            (w[body].m_frontCrushed, w[body].m_backCrushed) = (isFront, isBack)
        }
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_FRONTCRUSHED, isFront);
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_BACKCRUSHED, isBack)
    }
}

/// Figure out which crush point was hit so the correct crushed object can be swapped in. PhysicsCollide has already done the logic of which point to smoosh and waited until we crossed that point, so at this point we just need to know
/// which crush point is closest.
fn crushLocationCheck(w: &W, crusher: Obj, victim: Obj) -> CrushEnum {
    let (frontCrushed, backCrushed) = Object::getActiveBody(w, victim).map_or((false, false), |body| (w[body].m_frontCrushed, w[body].m_backCrushed));
    let (dir, pos, at) = (w[victim].getUnitDirectionVector2D(), *w[crusher].getPosition(), *w[victim].getPosition());
    let offset = w[victim].m_geometryInfo.getMajorRadius() * 0.5;
    let (dx, dy) = (dir.x * offset, dir.y * offset);
    let distTo = |it: Coord3D| sqr(it.x - pos.x) + sqr(it.y - pos.y);
    let (mut retval, mut bestDist) = (CrushEnum::NO_CRUSH, 99999.0);
    if !frontCrushed && !backCrushed {
        // the middle crush point
        (retval, bestDist) = (CrushEnum::TOTAL_CRUSH, distTo(at))
    }
    if !frontCrushed {
        let dist = distTo(Coord3D { x: at.x + dx, y: at.y + dy, ..at });
        if dist < bestDist {
            (retval, bestDist) = (if backCrushed { CrushEnum::TOTAL_CRUSH } else { CrushEnum::FRONT_END_CRUSH }, dist)
        }
    }
    if !backCrushed && distTo(Coord3D { x: at.x - dx, y: at.y - dy, ..at }) < bestDist {
        retval = if frontCrushed { CrushEnum::TOTAL_CRUSH } else { CrushEnum::BACK_END_CRUSH }
    }
    retval
}
