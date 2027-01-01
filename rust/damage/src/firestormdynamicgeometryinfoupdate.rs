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

//! Translated to Rust and changed: FirestormDynamicGeometryInfoUpdate.cpp: a firestorm grows and shrinks, and burns whoever is in it every so often.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FirestormDynamicGeometryInfoUpdate : DynamicGeometryInfoUpdate, version 1 {
        m_myParticleSystemID: [ParticleSystemID; MAX_FIRESTORM_SYSTEMS as usize], save;
        /// TRUE once the effects have been fired off
        m_effectsFired: bool, save;
        /// TRUE once we have placed the scorch mark
        m_scorchPlaced: bool, save;
        /// frame we last did damage on
        m_lastDamageFrame: u32, save;
    }
}
class!(FirestormDynamicGeometryInfoUpdate = classes::FIRESTORM_DYNAMIC_GEOMETRY_INFO_UPDATE, private, is DynamicGeometryInfoUpdate UpdateModule BehaviorModule);

impl FirestormDynamicGeometryInfoUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), ..ModuleClass::of::<Self>() };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        DynamicGeometryInfoUpdate::update(w, this.up());
        // get out of here if we haven't fired yet
        if w[this].m_startingDelayCountdown > 0 {
            return UPDATE_SLEEP_NONE;
        }
        let (d, now, me) = (data::<FirestormDynamicGeometryInfoUpdateModuleData>(w, this.idx()), w.getFrame(), w.me());
        let pos = *w[me].getPosition();
        // start effects for the first time. How wide the particles rise follows from the size of the thing.
        if !w[this].m_effectsFired {
            Self::burns(w, d);
            // In the original nobody ever hears it: it has just been given another size, so it stands in no cell of the map until the frame is over, and who stands in none counts as out of sight.
            if w.isOptimized() {
                effectOn(w, d.m_fxList, me.idx())
            }
            w[this].m_effectsFired = true;
            w.then(rank::SHOWN, me.idx(), |w| academyOf(w, w.me().idx(), |it| it.m_firestormsCreated += 1))
        }
        // when we first start running backward ... make a scorch mark
        if w[this].m_switchedDirections && !w[this].m_scorchPlaced {
            seen::scorch(w, &pos, d.m_scorchSize);
            w[this].m_scorchPlaced = true
        }
        // scan and do some damage every once in a while
        if now.wrapping_sub(w[this].m_lastDamageFrame) >= wholeFrames(w, d.m_delayBetweenDamageFrames, false) {
            Self::doDamageScan(w, d);
            w[this].m_lastDamageFrame = now
        }
        UPDATE_SLEEP_NONE
    }

    fn burns(w: &mut W, d: &FirestormDynamicGeometryInfoUpdateModuleData) {
        let pos = *w[w.me()].getPosition();
        // On the ground, but note that we add a small amount to it to avoid particles from the system (especially flat XY particles) from popping up through the terrain
        let z = d.m_particleOffsetZ + TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND);
        for (i, system) in d.m_particleSystem.iter().enumerate() {
            seen::smoke(w, *system, &Coord3D { x: 0.0, y: 0.0, z: z - pos.z }, i as u32)
        }
    }
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(w, |it: &Self| it.m_effectsFired, |w, this| Self::burns(w, data::<FirestormDynamicGeometryInfoUpdateModuleData>(w, this.idx())))
    }

    fn doDamageScan(w: &mut W, d: &FirestormDynamicGeometryInfoUpdateModuleData) {
        let me = w.me().idx();
        let damage = DamageInfoInput {
            m_damageType: DamageType::DAMAGE_FLAME,
            m_deathType: DeathType::DEATH_BURNED,
            m_sourceID: w.getID(me),
            m_amount: d.m_damageAmount,
            ..Default::default()
        };
        let (pos, range) = (*w[me].getPosition(), w[me].m_geometryInfo.getBoundingCircleRadius());
        if range == 0.0 {
            return;
        }
        // it's too high above us. skip it.
        let isLow = |it: Obj| w[it].getPosition().z <= pos.z + d.m_maxHeightForDamage;
        let all = iterateObjectsInRange(w, Around::Pos(pos), range, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, isLow);
        // One DamageInfo for all, as in the original: that it did nothing to a house stands there still for the soldier behind it.
        w.then(rank::DAMAGE, me, move |w| {
            let mut damageInfo = DamageInfo { in_: damage, ..Default::default() };
            all.iter().for_each(|(other, _)| Object::attemptDamage(w, *other, &mut damageInfo))
        })
    }
}
