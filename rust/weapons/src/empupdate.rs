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

//! Translated to Rust and changed: EMPUpdate.cpp: a sphere that grows and disables vehicles and buildings, and leaflets that disable whoever reads them.

use enums::*;
use fields::fields;
use math::basetype::{Coord3D, PI, REAL_TO_INT_CEIL, RTS};
use math::real::toInt;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct EMPUpdate : UpdateModule, state {
        /// frame we die on
        m_dieFrame: u32, state;
        /// param for tint envelope
        m_tintEnvFadeFrames: u32, state;
        /// which frame to trigger the tint envelope
        m_tintEnvPlayFrame: u32, state;
        /// How big will I get
        m_targetScale: Real, state;
        /// how big I am drawing this frame
        m_currentScale: Real, state;
    }
}
impl Snapshot for EMPUpdate {
    /// Without its base, in the C++ too, and nothing of its own: one that is loaded begins anew.
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1).map(|_| ())
    }
}
class!(EMPUpdate = classes::EMP_UPDATE, private, is UpdateModule BehaviorModule);

impl EMPUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<EMPUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let now = w.getFrame();
            let (scale, angle) = (w.real(data.m_targetScaleMin, data.m_targetScaleMax), w.real(-PI, PI));
            let it = &mut w[me];
            it.m_currentScale = data.m_startScale;
            it.m_dieFrame = now.wrapping_add(data.m_lifeFrames);
            it.m_tintEnvPlayFrame = now.wrapping_add(data.m_startFadeFrame);
            it.m_tintEnvFadeFrames = it.m_dieFrame.wrapping_sub(it.m_tintEnvPlayFrame);
            it.m_targetScale = scale;
            if let Some(owner) = w.owner::<_, Object>(this) {
                setOrientation(&mut w.be(owner), angle)
            }
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (me, now) = (w.me().idx(), w.getFrame());
        let grows = if stepsPerFrame(w) == 1.0 { 0.05 } else { 1.0 - eachStep(w, 0.95) };
        let it = &mut w[this];
        it.m_currentScale += (it.m_targetScale - it.m_currentScale) * grows;
        // How large it is and its color the picture works out from the same numbers.
        if now == it.m_tintEnvPlayFrame {
            let this = this.idx();
            w.then(rank::DAMAGE, me, move |w| Self::doDisableAttack(w, me, data(w, this)))
        }
        if now >= w[this].m_dieFrame {
            w.then(rank::DAMAGE, me, move |w| Object_kill(w, me))
        }
        UPDATE_SLEEP_NONE
    }

    fn doDisableAttack(w: &mut Now, me: Obj, d: &EMPUpdateModuleData) {
        let (radius, pos, until) = (d.m_effectRadius, *w[me].getPosition(), w.getFrame().wrapping_add(d.m_disabledDuration));
        // If the EMP hits an airborne target, then don't allow the EMP blast to effect anything on the ground.
        let producer = w.findObjectByID(w[me].m_producerID).filter(|_| !RTS::GENERALS());
        let intendedVictim = producer.and_then(|it| w[it].m_ai).and_then(|ai| w.findObjectByID(w[ai].m_currentVictimID));
        let onlyEffectAirborne = intendedVictim.is_some_and(|it| w[it].isAirborneTarget());
        let mut intendedVictimProcessed = false;
        let near = if radius > 0.0 {
            iterateObjectsInRange(w, Around::Pos(pos), radius, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D, |it| it != me)
        } else {
            vec![]
        };
        for (curVictim, _) in near {
            let is = |kind: KindOfType| Object::isKindOf(w, curVictim, kind);
            let (isFlying, isBuilding) = (w[curVictim].isAirborneTarget(), is(KindOfType::KINDOF_STRUCTURE));
            let isOfMine = Object::getPlayerIndex(w, curVictim) == Object::getPlayerIndex(w, me);
            let isAlly = Object::getRelationship(w, curVictim, me) == Relationship::ALLIES;
            // Some EMP attacks don't affect our own buildings. DONT DISABLE PEOPLE, EXCEPT FOR STINGER SOLDIERS
            if onlyEffectAirborne && !isFlying
                || isTruce(w, me, curVictim)
                || d.m_doesNotAffectMyOwnBuildings && isBuilding && isOfMine
                || !is(KindOfType::KINDOF_VEHICLE) && !isBuilding && !is(KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS)
            {
                continue;
            }
            if is(KindOfType::KINDOF_AIRCRAFT) && isFlying {
                // is in the sky
                let isSafe = if RTS::GENERALS() { is(KindOfType::KINDOF_TRANSPORT) && isAlly } else { is(KindOfType::KINDOF_EMP_HARDENED) };
                if !isSafe {
                    Object_kill(w, curVictim)
                }
                continue;
            }
            let isSpared = if isBuilding {
                !Object::isFactionStructure(w, curVictim)
            } else {
                d.m_rejectMask & WeaponAffectsMaskType::WEAPON_AFFECTS_ALLIES.0 as u32 != 0 && isAlly
            };
            if isSpared {
                continue;
            }
            // Disable the target for a specified amount of time.
            Object_setDisabledUntil(w, curVictim, DisabledType::DISABLED_EMP, until);
            // We know the intended victim was in range. This will catch an edge case where the intended target is hit, but the range is off enough to not effect it.
            intendedVictimProcessed |= intendedVictim == Some(curVictim);
            if d.m_disableFXParticleSystem.is_some() {
                Self::spark(w, curVictim, d)
            }
        }
        // Handle edge case when the EMP explodes, but "misses" the intended target.
        if let Some(victim) = intendedVictim.filter(|_| !intendedVictimProcessed)
            && Object::isKindOf(w, victim, KindOfType::KINDOF_AIRCRAFT)
            && !Object::isKindOf(w, victim, KindOfType::KINDOF_EMP_HARDENED)
        {
            // distance from missile to victim's previous position
            let lengthSqr = (*w[victim].getPosition() - pos).lengthSqr();
            if lengthSqr <= radius * 2.0 || lengthSqr <= 40.0 * 40.0 {
                Object_setDisabledUntil(w, victim, DisabledType::DISABLED_EMP, until)
            }
        }
    }
    /// Sparks all over it, for as long as it is disabled. Numbers of the simulation, although only the drawing uses them.
    fn spark(w: &mut Now, victim: Obj, d: &EMPUpdateModuleData) {
        let shape = w[victim].m_geometryInfo.clone();
        let height = shape.getMaxHeightAbovePosition();
        let volume = shape.getFootprintArea() * if height < 10.0 { height } else { 10.0 };
        // The end is not in the C++. The largest thing of the game gets 38,000.
        let emitterCount = REAL_TO_INT_CEIL(d.m_sparksPerCubicFoot * volume).clamp(15, 100_000);
        let system = rules(w).TheParticleSystemManager.keyOf(d.m_disableFXParticleSystem);
        // MAX(0, ...) of an unsigned number: less than a second is almost for ever
        let lasts = d.m_disabledDuration.wrapping_sub(frames(w, 30));
        for _ in 0..emitterCount {
            let mut offset = makeRandomOffsetWithinFootprint(w, &shape);
            offset.z = w.int(3, toInt(height)) as Real;
            let _initialDelay = w.int(1, 100);
            // This puts all the sparks within a quadrahemicycloid (rectangular dome) volume. The same shape as a four cornered camping dome tent, for those with less Greek
            if offset.length() > height {
                let mut up = offset;
                up.normalize();
                offset.z = up.z * height
            }
            let who = w.getID(victim);
            show(&mut w.be(victim), Audience::Thing, Seen::Particles { system, who, offset, frames: lasts })
        }
    }
}

fields! {
    #[derive(Clone)]
    pub struct LeafletDropBehavior : UpdateModule, state {
        m_startFrame: u32, state;
        /// have we done our fx yet
        m_fxFired: bool, state;
    }
}
impl Snapshot for LeafletDropBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        // Without its base, in the C++ too
        xferVersion(xfer, 1)?;
        self.m_startFrame.xfer(xfer)
    }
}
class!(LeafletDropBehavior = classes::LEAFLET_DROP_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl LeafletDropBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<LeafletDropBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_startFrame = w.getFrame().wrapping_add(data.m_delayFrames)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        onDie: Some(|w, this, _| {
            if let Some(me) = w.owner::<_, Object>(this) {
                Self::doDisableAttack(w, me, data(w, this))
            }
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (me, this_) = (w.me().idx(), this.idx());
        if !w[this].m_fxFired {
            // start shoveling out those leaflets, boys.
            let d = data::<LeafletDropBehaviorModuleData>(w, this_);
            if d.m_leafletFXParticleSystem.is_some() {
                let (system, who) = (rules(w).TheParticleSystemManager.keyOf(d.m_leafletFXParticleSystem), w.getID(me));
                show(w, Audience::Thing, Seen::Particles { system, who, offset: Coord3D::default(), frames: 0 })
            }
            w[this].m_fxFired = true // hey, at least we tried.
        }
        // A fault of the C++: if the delay is not over at the first update, it never wakes again, and only its death disables anybody.
        if w.getFrame() < w[this].m_startFrame {
            return UPDATE_SLEEP_FOREVER;
        }
        w.then(rank::DAMAGE, me, move |w| Self::doDisableAttack(w, me, data(w, this_)));
        UPDATE_SLEEP_NONE
    }
    fn doDisableAttack(w: &mut Now, me: Obj, d: &LeafletDropBehaviorModuleData) {
        let (around, until) = (Around::Pos(*w[me].getPosition()), w.getFrame().wrapping_add(d.m_disabledDuration));
        if d.m_radius <= 0.0 {
            return;
        }
        let readers = iterateObjectsInRange(w, around, d.m_radius, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D, |it| {
            // both commuters and pedestrians, only enemies
            let isReader = Object::isKindOf(w, it, KindOfType::KINDOF_INFANTRY) || Object::isKindOf(w, it, KindOfType::KINDOF_VEHICLE);
            it != me && isReader && Object::getRelationship(w, it, me) == Relationship::ENEMIES
        });
        for (it, _) in readers {
            Object_setDisabledUntil(w, it, DisabledType::DISABLED_EMP, until)
        }
    }
}

/// GeometryInfo::makeRandomOffsetWithinFootprint
fn makeRandomOffsetWithinFootprint(w: &mut Now, shape: &GeometryInfo) -> Coord3D {
    let (major, minor) = (shape.m_majorRadius, shape.m_minorRadius);
    if shape.m_type == GeometryType::GEOMETRY_BOX {
        return Coord3D { x: w.real(-major, major), y: w.real(-minor, minor), z: 0.0 };
    }
    // this is a better technique than the more obvious radius-and-angle one, because the latter tends to clump more towards the center.
    loop {
        let (x, y) = (w.real(-major, major), w.real(-major, major));
        if x * x + y * y <= major * major {
            return Coord3D { x, y, z: 0.0 };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A saved game in which one of them was going off could not be loaded.
    #[test]
    fn they_are_saved_without_their_base() {
        let bytes = |it: &mut dyn Snapshot| {
            let mut to = xfer::XferSave::default();
            it.xfer(&mut to).unwrap();
            to.data
        };
        assert_eq!(bytes(&mut EMPUpdate::default()), [1]);
        assert_eq!(bytes(&mut LeafletDropBehavior { m_startFrame: 5, ..Default::default() }), [1, 5, 0, 0, 0])
    }
}
