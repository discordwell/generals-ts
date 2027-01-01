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

//! Translated to Rust and changed: NeutronMissileSlowDeathUpdate.cpp: where a nuclear missile comes down blasts go out one after the other, each farther than the one before, throw trees over, hurt everybody and leave all burnt.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

const MAX_NEUTRON_BLASTS: usize = NeutronBlast::MAX_NEUTRON_BLASTS.0 as usize;

fields! {
    #[derive(Clone)]
    pub struct NeutronMissileSlowDeathBehavior : SlowDeathBehavior, state {
        /// frame we were activated on
        m_activationFrame: u32, state;
        m_scorchPlaced: bool, state;
        m_completedBlasts: [bool; MAX_NEUTRON_BLASTS], state;
        m_completedScorchBlasts: [bool; MAX_NEUTRON_BLASTS], state;
    }
}
impl Snapshot for NeutronMissileSlowDeathBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        self.m_activationFrame.xfer(xfer)?;
        xfer::fixed::<u8, _, _>(&mut self.m_completedBlasts, xfer)?;
        xfer::each(&mut self.m_completedScorchBlasts, xfer)?;
        self.m_scorchPlaced.xfer(xfer)
    }
}
class!(NeutronMissileSlowDeathBehavior = classes::NEUTRON_MISSILE_SLOW_DEATH_BEHAVIOR, private, is SlowDeathBehavior UpdateModule BehaviorModule);

impl NeutronMissileSlowDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), ..ModuleClass::of::<Self>() };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        // call the base class cause we're extending functionality
        SlowDeathBehavior::update(w, this.up());
        // get out of here if we're not activated yet
        if !w[this].isSlowDeathActivated() {
            return UPDATE_SLEEP_NONE;
        }
        let (d, now, missile) = (data::<NeutronMissileSlowDeathBehaviorModuleData>(w, this.idx()), w.getFrame(), w.me().idx());
        // when we become activated we want to do a few things
        if w[this].m_activationFrame == 0 {
            // the position to play the effect at on the ground
            let pos = *w[missile].getPosition();
            let z = TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND);
            w[this].m_activationFrame = now;
            effectAt(w, d.m_fxList, &Coord3D { z, ..pos })
        }
        // see if it's time for any explosions
        let since = now.wrapping_sub(w[this].m_activationFrame) as Real;
        for (i, blast) in d.m_blastInfo.iter().enumerate().filter(|(_, blast)| blast.enabled) {
            if !w[this].m_completedBlasts[i] && since > blast.delay {
                w.then(rank::DAMAGE, missile, move |w| Self::doBlast(w, missile, this.idx(), i));
                w[this].m_completedBlasts[i] = true
            }
            if !w[this].m_completedScorchBlasts[i] && since > blast.scorchDelay {
                w.then(rank::DAMAGE, missile, move |w| Self::doScorchBlast(w, missile, this.idx(), i));
                w[this].m_completedScorchBlasts[i] = true
            }
        }
        UPDATE_SLEEP_NONE
    }

    /// Do a single blast for the bomb
    fn doBlast(w: &mut Now, missile: Obj, this: Idx<Self>, which: usize) {
        let blast = &data::<NeutronMissileSlowDeathBehaviorModuleData>(w, this).m_blastInfo[which];
        let (missilePos, m_sourceID) = (*w[missile].getPosition(), w.getID(missile));
        let by = if w.isOptimized() { DistanceCalculationType::FROM_BOUNDINGSPHERE_3D } else { DistanceCalculationType::FROM_CENTER_2D };
        // One DamageInfo for all, as in the original: what came of it for one stands there still for the next one.
        let in_ = DamageInfoInput { m_damageType: DamageType::DAMAGE_EXPLOSION, m_deathType: DeathType::DEATH_EXPLODED, m_sourceID, ..Default::default() };
        let mut damageInfo = DamageInfo { in_, ..Default::default() };
        for other in reached(w, missile, blast, by) {
            // compute vector from the missile to other object, and try to topple it
            let pos = *w[other].getPosition();
            let mut forceVector = Coord3D { x: pos.x - missilePos.x, y: pos.y - missilePos.y, z: pos.z - missilePos.z };
            if w.isOptimized() {
                // A closed fault: a large building into which the blast reaches takes nothing, or little, since only its middle counts. Now it is the point half way from there to its edge.
                let toMissile = getVectorToPos(w, other, &missilePos, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D);
                forceVector = Coord3D { x: (forceVector.x - toMissile.x) * 0.5, y: (forceVector.y - toMissile.y) * 0.5, z: (forceVector.z - toMissile.z) * 0.5 }
            }
            Object::topple(w, other, &forceVector, blast.toppleSpeed, (TOPPLE_OPTIONS_NO_BOUNCE | TOPPLE_OPTIONS_NO_FX) as u32);
            // compute how much damage we're going to do to this object ... if the object is inside the inner radius we do the full damage.  Outside of the inner radius we do a percentage based on how far away from the inner
            // radius it is, but we will always do at least blastInfo->minDamage amount of damage
            let dist = forceVector.length();
            let m_amount = if dist <= blast.innerRadius {
                blast.maxDamage
            } else {
                let amount = blast.maxDamage * (1.0 - (dist - blast.innerRadius) / (blast.outerRadius - blast.innerRadius + 0.01));
                if amount < blast.minDamage { blast.minDamage } else { amount }
            };
            if m_amount != 0.0 {
                damageInfo.in_.m_amount = m_amount;
                Object::attemptDamage(w, other, &mut damageInfo);
                // place a scorch mark if we haven't already
                if !w[this].m_scorchPlaced {
                    let size = data::<NeutronMissileSlowDeathBehaviorModuleData>(w, this).m_scorchSize;
                    seen::scorch(&mut w.be(missile), &missilePos, size);
                    w[this].m_scorchPlaced = true
                }
            }
        }
    }
    /// Do a scorch blast event ... this doesn't do actual damage, but it "scorches" things
    fn doScorchBlast(w: &mut Now, missile: Obj, this: Idx<Self>, which: usize) {
        let blast = &data::<NeutronMissileSlowDeathBehaviorModuleData>(w, this).m_blastInfo[which];
        for other in reached(w, missile, blast, DistanceCalculationType::FROM_CENTER_2D) {
            w[other].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_BURNED, true)
        }
    }
}
fn reached(w: &Now, missile: Obj, blast: &BlastInfo, by: DistanceCalculationType) -> Vec<Obj> {
    if blast.outerRadius == 0.0 {
        return Vec::new();
    }
    let around = Around::Pos(*w[missile].getPosition());
    iterateObjectsInRange(w, around, blast.outerRadius, by, |_| true).into_iter().map(|(it, _)| it).collect()
}
