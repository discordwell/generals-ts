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

//! Translated to Rust and changed: StructureToppleUpdate.cpp: a building whose health is gone stands for a moment, falls over away from who shot at it, and crushes what it falls on.

use crate::*;
use bitflags::DamageTypeFlags;
use enums::*;
use fields::fields;
use math::basetype::{Coord2D, Coord3D, PI};
use math::trig::{Cos, Sin};
use object::*;

/// Of the sine of its angle, in each frame, squared
const TOPPLE_ACCELERATION_FACTOR: Real = 0.02;
/// The crushing weapon won't do any damage until the angle to the ground is less than this value.
const THETA_CEILING: Real = PI / 6.0;
/// The spacing between weapon firing locations, perpendicular to the direction the building is falling in.
const WEAPON_SPACING_PERPENDICULAR: Real = 25.0;
/// The same, parallel to that direction.
const WEAPON_SPACING_PARALLEL: Real = 25.0;

fields! {
    #[derive(Clone)]
    pub struct StructureToppleUpdate : UpdateModule, version 1 {
        m_toppleFrame: u32, save;
        m_toppleDirection: Coord2D, save;
        m_toppleState: StructureToppleUpdate_StructureToppleStateType = StructureToppleUpdate_StructureToppleStateType::TOPPLESTATE_STANDING, save;
        m_toppleVelocity: Real, save;
        /// Need to give it a little nudge in the right direction
        m_accumulatedAngle: Real = 0.001, save;
        m_structuralIntegrity: Real, save;
        m_lastCrushedLocation: Real, save;
        /// An Int in the C++, which is compared with the frame as an UnsignedInt.
        m_nextBurstFrame: i32 = -1, save;
        m_delayBurstLocation: Coord3D, save;
        m_buildingHeight: Real, state;
    }
}
class!(StructureToppleUpdate = classes::STRUCTURE_TOPPLE_UPDATE, private, is UpdateModule BehaviorModule);
type State = StructureToppleUpdate_StructureToppleStateType;

impl StructureToppleUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            // Get the extent height here, rather than after it dies -- when it switches to dead state the rubble state has a tiny height.
            let me = own::<Self>(this);
            w[me].m_buildingHeight = w[w.me()].m_geometryInfo.getMaxHeightAbovePosition();
            constructAsleep(w, this, UPDATE_SLEEP_FOREVER)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        onDie: Some(|w, this, damageInfo| Self::onDie(w, own(this), damageInfo)),
        ..ModuleClass::of::<Self>()
    };

    fn onDie(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        let d = data::<StructureToppleUpdateModuleData>(w, this);
        let Some(building) = w.owner::<_, Object>(this).filter(|obj| isDieApplicable(w, &d.m_dieMuxData, *obj, damageInfo)) else { return };
        if let Some(ai) = w[building].m_ai {
            markAsDead(w, building, ai)
        }
        // Deselect the object for all players.
        GameLogic_deselectObject(w, building);
        Self::beginStructureTopple(w, building, this, d, damageInfo)
    }
    fn beginStructureTopple(w: &mut Now, building: Obj, this: Idx<Self>, d: &StructureToppleUpdateModuleData, damageInfo: &DamageInfo) {
        let now = w.getFrame();
        w[this].m_toppleFrame = now.wrapping_add(w.int(d.m_minToppleDelay, d.m_maxToppleDelay) as u32);
        let pos = *w[building].getPosition();
        let toppleAngle = match w.findObjectByID(damageInfo.in_.m_sourceID) {
            None => w.real(0.0, 2.0 * PI),
            Some(attacker) => {
                // Calculate the topple direction to be the opposite of the direction fired from, and give it a little randomness...
                let from = *w[attacker].getPosition();
                let away = Coord2D { x: pos.x - from.x, y: pos.y - from.y };
                away.toAngle() + w.real(-PI / 8.0, PI / 8.0)
            }
        };
        let mut direction = Coord3D { x: Cos(toppleAngle), y: Sin(toppleAngle), z: 0.0 };
        ScriptEngine_adjustToppleDirection(w, building, &mut direction);
        w[this].m_toppleDirection = Coord2D { x: direction.x, y: direction.y };

        let geometry = &w[building].m_geometryInfo;
        let averageRadius = (geometry.getMajorRadius() + geometry.getMinorRadius()) / 2.0;
        // The factor is a double in the C++.
        let explosionRadius = (averageRadius as f64 * 0.9) as Real;
        let (x, y) = (pos.x + explosionRadius * Cos(toppleAngle), pos.y + explosionRadius * Sin(toppleAngle));
        w[this].m_delayBurstLocation = Coord3D { x, y, z: groundHeight(w, x, y) };

        if playsFor(w, building, d.m_damageFXTypes) {
            effectAt(&mut w.be(building), d.m_toppleStartFXList, &pos)
        }
        Self::doPhaseStuff(w, building, d, StructureTopplePhaseType::STPHASE_INITIAL, &pos);
        w[this].m_nextBurstFrame = nextBurst(w, building, d);
        w[this].m_toppleState = State::TOPPLESTATE_WAITINGFORTOPPLESTART;
        sleepOf(w, building, this, UPDATE_SLEEP_NONE)
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        // What it does concerns whoever stands under it, and what it throws about: so it is one deed.
        if w[this].m_toppleState != State::TOPPLESTATE_STANDING && w[this].m_toppleState != State::TOPPLESTATE_DONE {
            let me = w.me().idx();
            w.then(rank::DAMAGE, me, move |w| Self::fall(w, me, this.idx()))
        }
        if w[this].m_toppleState == State::TOPPLESTATE_STANDING || w[this].m_toppleState == State::TOPPLESTATE_DONE {
            UPDATE_SLEEP_FOREVER
        } else {
            UPDATE_SLEEP_NONE
        }
    }
    fn fall(w: &mut Now, building: Obj, this: Idx<Self>) {
        let (d, now) = (data::<StructureToppleUpdateModuleData>(w, this), w.getFrame());
        // We are in the dramatic pause between when the building has lost all its hit points and when it starts toppling over.
        if w[this].m_toppleState == State::TOPPLESTATE_WAITINGFORTOPPLESTART {
            if now >= w[this].m_nextBurstFrame as u32 {
                Self::doToppleDelayBurstFX(w, building, this, d)
            }
            if now >= w[this].m_toppleFrame {
                (w[this].m_toppleState, w[this].m_structuralIntegrity) = (State::TOPPLESTATE_TOPPLING, d.m_structuralIntegrity)
            }
        }
        // The building is in the process of falling over.
        if w[this].m_toppleState == State::TOPPLESTATE_TOPPLING {
            // The products are doubles in the C++.
            let (sin, integrity) = (Sin(w[this].m_accumulatedAngle) as f64, w[this].m_structuralIntegrity as f64);
            let acceleration = (TOPPLE_ACCELERATION_FACTOR as f64 * (sin * (1.0 - integrity))) as Real;
            let (acceleration, decay) = (perStep(w, perStep(w, acceleration)), eachStep(w, d.m_structuralDecay));
            let it = &mut w[this];
            it.m_toppleVelocity += acceleration;
            // doesn't make sense to have a structural integrity less than zero.
            if it.m_structuralIntegrity > 0.0 {
                it.m_structuralIntegrity *= decay;
                if it.m_structuralIntegrity < 0.0 {
                    it.m_structuralIntegrity = 0.0
                }
            }
            let (from, to) = (it.m_accumulatedAngle, it.m_accumulatedAngle + it.m_toppleVelocity);
            it.m_accumulatedAngle = to;
            for it in d.angleFX.iter().filter(|it| it.angle > from && it.angle <= to) {
                if playsFor(w, building, d.m_damageFXTypes) {
                    effectOn(&mut w.be(building), it.fxList, building)
                }
            }
            Self::applyCrushingDamage(w, building, this, d, PI / 2.0 - to);
            if to >= PI / 2.0 {
                w[this].m_toppleVelocity -= to - PI / 2.0;
                (w[this].m_accumulatedAngle, w[this].m_toppleState) = (PI / 2.0, State::TOPPLESTATE_WAITINGFORDONE);
                Self::applyCrushingDamage(w, building, this, d, 0.0);
                let pos = *w[building].getPosition();
                Self::doPhaseStuff(w, building, d, StructureTopplePhaseType::STPHASE_FINAL, &pos);
                if playsFor(w, building, d.m_damageFXTypes) {
                    effectOn(&mut w.be(building), d.m_toppleDoneFXList, building)
                }
                w[this].m_toppleFrame = now
            }
            if now >= w[this].m_nextBurstFrame as u32 {
                Self::doToppleDelayBurstFX(w, building, this, d)
            }
            let (turn, direction) = (w[this].m_toppleVelocity, w[this].m_toppleDirection);
            let mut xfrm = *w[building].getTransformMatrix();
            xfrm.In_Place_Pre_Rotate_X(-turn * direction.y);
            xfrm.In_Place_Pre_Rotate_Y(turn * direction.x);
            setTransformMatrix(&mut w.be(building), &xfrm)
        }
        // The building is now flat on the ground and done with all the crushing and all that.
        if w[this].m_toppleState == State::TOPPLESTATE_WAITINGFORDONE && w[this].m_toppleFrame <= now {
            w[building].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_RUBBLE, false);
            w[building].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_POST_COLLAPSE, true);
            // doToppleDoneStuff
            BoneFXUpdate::stopAllBoneFX(w, building);
            let (angle, direction) = (w[building].getOrientation(), w[this].m_toppleDirection);
            let mut me = w.be(building);
            setOrientation(&mut me, angle);
            let mut xfrm = *me[building].getTransformMatrix();
            xfrm.In_Place_Pre_Rotate_Z(direction.toAngle() - angle);
            setTransformMatrix(&mut me, &xfrm);
            w[this].m_toppleState = State::TOPPLESTATE_DONE
        }
    }

    /// theta is the angle of the building with respect to the ground.
    fn applyCrushingDamage(w: &mut Now, building: Obj, this: Idx<Self>, d: &StructureToppleUpdateModuleData, theta: Real) {
        let weapon = weaponNamed(w, &d.m_crushingWeaponName);
        if theta > THETA_CEILING || weapon.is_none() {
            return;
        }
        let toppleAngle = w[this].m_toppleDirection.toAngle();
        // Figure out the width of the projection of the boundary of the building along the topple direction. Do this because the amount of ground that is affected will be different if the building falls in different orientations.
        let (angle, geometry) = (w[building].getOrientation() - toppleAngle, &w[building].m_geometryInfo);
        let (minor, major) = (geometry.getMinorRadius() * Cos(angle), geometry.getMajorRadius() * Sin(angle));
        let facingWidth = Coord3D { x: major, y: minor, z: 0.0 }.length() / 2.0;
        // The furthest away from the base of the building to explode on.
        let maxDistance = (w[this].m_buildingHeight as f64 * (1.0 - Sin(theta) as f64)) as Real;
        // Fire explosions at regular intervals across the area that the building is currently crushing.  The explosions occur across the face and along the length of the building.
        let line = |w: &mut Now, j: Real| {
            let (jcos, jsin) = (j * Cos(toppleAngle), j * Sin(toppleAngle));
            Self::doDamageLine(w, building, d, weapon, jcos, jsin, facingWidth, toppleAngle)
        };
        let mut j = w[this].m_lastCrushedLocation;
        while j < maxDistance {
            line(w, j);
            j += WEAPON_SPACING_PERPENDICULAR
        }
        line(w, maxDistance);
        w[this].m_lastCrushedLocation = j
    }
    #[allow(clippy::too_many_arguments)]
    fn doDamageLine(
        w: &mut Now,
        building: Obj,
        d: &StructureToppleUpdateModuleData,
        weapon: WeaponTemplateRef,
        jcos: Real,
        jsin: Real,
        facingWidth: Real,
        toppleAngle: Real,
    ) {
        let at = |w: &Now, i: Real| {
            let pos = w[building].getPosition();
            let (x, y) = (pos.x + jcos + i * Sin(toppleAngle), pos.y + jsin + i * Cos(toppleAngle));
            Coord3D { x, y, z: groundHeight(w, x, y) }
        };
        let crush = |w: &mut Now, i: Real| {
            let target = at(w, i);
            TheWeaponStore_createAndFireTempWeapon(w, weapon, Some(building), &target);
            // do the crushing particle effects
            if playsFor(w, building, d.m_damageFXTypes) {
                effectAt(&mut w.be(building), d.m_crushingFXList, &target)
            }
        };
        let mut i = -facingWidth;
        while i < facingWidth {
            crush(w, i);
            i += WEAPON_SPACING_PARALLEL
        }
        // Make sure there are weapons fired and FX done on the edge of the building.
        crush(w, facingWidth);
        // Do the flying debris for this line.
        let pos = w[building].getPosition();
        let (x, y) = (pos.x + jcos, pos.y + jsin);
        let target = Coord3D { x, y, z: groundHeight(w, x, y) };
        Self::doPhaseStuff(w, building, d, StructureTopplePhaseType::STPHASE_FINAL, &target)
    }

    fn doToppleDelayBurstFX(w: &mut Now, building: Obj, this: Idx<Self>, d: &StructureToppleUpdateModuleData) {
        let pos = w[this].m_delayBurstLocation;
        if playsFor(w, building, d.m_damageFXTypes) {
            effectAt(&mut w.be(building), d.m_toppleDelayFXList, &pos)
        }
        Self::doPhaseStuff(w, building, d, StructureTopplePhaseType::STPHASE_DELAY, &pos);
        w[this].m_nextBurstFrame = nextBurst(w, building, d)
    }
    /// So many of its wrecks for this part of the fall, none of them twice
    fn doPhaseStuff(w: &mut Now, building: Obj, d: &StructureToppleUpdateModuleData, stphase: StructureTopplePhaseType, target: &Coord3D) {
        let phase = stphase.0 as usize;
        for i in buildNonDupRandomIndexList(w, d.m_ocls[phase].len(), d.m_oclCount[phase]) {
            createAtPosition(w, d.m_ocls[phase][i], Some(building), target, None, INVALID_ANGLE, 0);
        }
    }
}
fn groundHeight(w: &W, x: Real, y: Real) -> Real {
    TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND)
}
/// When it bursts next. The original takes a number of the picture's, which on each machine is another one: here it is the same on all, and the logic's own numbers stay as they are.
fn nextBurst(w: &W, building: Obj, d: &StructureToppleUpdateModuleData) -> i32 {
    (w.getFrame() as i32).wrapping_add(seen::chance(w, building, d.m_minToppleBurstDelay, d.m_maxToppleBurstDelay))
}
/// Whether effects are to be seen for what has hurt it last
pub(crate) fn playsFor(w: &W, obj: Obj, types: DamageTypeFlags) -> bool {
    Object::getActiveBody(w, obj).is_none_or(|body| types.test(w[body].m_lastDamageInfo.in_.m_damageType))
}
