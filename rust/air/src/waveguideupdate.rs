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

//! Translated to Rust and changed: WaveGuideUpdate.cpp and WaveGuideUpdate.h: the great wave behind a broken dam. It rolls along waypoints of the map and floods whatever it goes over, bridges too.
//!
//! The water, the spray and the shore are the picture's: src/rust/air.ts.

use crate::findThing;
use ai::AIUpdateInterfaceMembers;
use damage::ObjectTopple;
use enums::*;
use fields::fields;
use ground::{TerrainLogic, deleteBridge};
use math::basetype::{Coord2D, Coord3D};
use math::matrix3d::Matrix3D;
use math::real::toInt;
use math::trig::{Cos, Sin};
use math::vector3::Vector3;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

const MAX_WAVEGUIDE_SHAPE_POINTS: usize = WaveGuideUpdate_MAX_WAVEGUIDE_SHAPE_POINTS as usize;
const MAX_SHAPE_EFFECTS: usize = WaveGuideUpdate_MAX_SHAPE_EFFECTS as usize;

fields! {
    #[derive(Clone)]
    pub struct WaveGuideUpdate : UpdateModule, state {
        /// frame we became active on
        m_activeFrame: u32, state;
        m_needDisable: bool = true, state;
        /// set to TRUE after we're enabled and in motion
        m_initialized: bool, state;
        m_shapePointCount: i32, state;
        /// frame we last tried to play a splash sound on
        m_splashSoundFrame: u32, state;
        /// the final destination of the waveguide path
        m_finalDestination: Coord3D, state;
        /// array that will be our "shape" of sample points to affect the water
        m_shapePoints: [Coord3D; MAX_WAVEGUIDE_SHAPE_POINTS] = [Coord3D::default(); MAX_WAVEGUIDE_SHAPE_POINTS], state;
        /// m_shapePoints transformed into current world coords
        m_transformedShapePoints: [Coord3D; MAX_WAVEGUIDE_SHAPE_POINTS] = [Coord3D::default(); MAX_WAVEGUIDE_SHAPE_POINTS], state;
        /// particle effects on the wavefront
        m_shapeEffects: [[ParticleSystemID; MAX_SHAPE_EFFECTS]; MAX_WAVEGUIDE_SHAPE_POINTS] = [[ParticleSystemID::INVALID_PARTICLE_SYSTEM_ID; MAX_SHAPE_EFFECTS]; MAX_WAVEGUIDE_SHAPE_POINTS], state;
    }
}
impl Snapshot for WaveGuideUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        self.m_activeFrame.xfer(xfer)?;
        self.m_needDisable.xfer(xfer)?;
        self.m_initialized.xfer(xfer)?;
        xfer::pieceOf(&mut self.m_shapePoints, xfer)?;
        xfer::pieceOf(&mut self.m_transformedShapePoints, xfer)?;
        xfer::pieces(&mut self.m_shapeEffects, xfer)?;
        self.m_shapePointCount.xfer(xfer)?;
        self.m_splashSoundFrame.xfer(xfer)?;
        self.m_finalDestination.xfer(xfer)
    }
}
class!(WaveGuideUpdate = classes::WAVE_GUIDE_UPDATE, private, is UpdateModule BehaviorModule);

const PATH_EXTRA_DISTANCE: Real = 10.0 * PATHFIND_CELL_SIZE_F;
/// The first one of its way
const WAY: &[u8] = b"WaveGuide1";

/// By its name, for the picture
fn particles(w: &W, name: &[u8]) -> Option<NameKeyType> {
    rules(w).TheNameKeyGenerator.findKey(name)
}

impl WaveGuideUpdate {
    /// Whom it goes over suffers it, and two of its points may go over the same one: so its turn is one deed.
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| {
            let (me, this) = (w.me().idx(), this.cast::<Self>().idx());
            w.then(rank::DAMAGE, me, move |w| Self::turn(w, me, this));
            UPDATE_SLEEP_NONE
        }),
        ..ModuleClass::of::<Self>()
    };

    fn turn(w: &mut Now, me: Obj, this: Idx<Self>) {
        // water waves objects are disabled by default when they are created. doh, except that (for now) you can't disable something in its ctor
        if std::mem::take(&mut w[this].m_needDisable) {
            return Object_setDisabledUntil(w, me, DisabledType::DISABLED_DEFAULT, object::FOREVER);
        }
        if w[me].isDisabled() {
            return;
        }
        let (d, now) = (data::<WaveGuideUpdateModuleData>(w, this), w.getFrame());
        // set the frame we became active on if not set
        if w[this].m_activeFrame == 0 {
            w[this].m_activeFrame = now
        }
        // if we're waiting for a delay check it and get out of here
        if (now.wrapping_sub(w[this].m_activeFrame) as Real) < d.m_waveDelay {
            return;
        }
        if !w[this].m_initialized {
            if !Self::startMoving(w, me, this, d) {
                return TheGameLogic_destroyObject(w, me);
            }
            Self::computeWaveShapePoints(&mut w[this], d);
            w[this].m_initialized = true
        }
        // every half second we try to play a random splash sound
        if now.wrapping_sub(w[this].m_splashSoundFrame) > frames(w, LOGICFRAMES_PER_SECOND / 2) {
            w[this].m_splashSoundFrame = now;
            if w.int(1, 100) > d.m_randomSplashSoundFrequency {
                sound(&mut w.be(me), &d.m_randomSplashSound)
            }
        }
        // transform the wave shape points once for the current position. The Z of the transformed point will be on the terrain
        let mtx = *w[me].getTransformMatrix();
        for i in 0..w[this].m_shapePointCount as usize {
            let at = w[this].m_shapePoints[i];
            let at = Matrix3D::Transform_Vector(&mtx, &Vector3::new(at.x, at.y, at.z));
            let z = TerrainLogic_getLayerHeight(w, at.X, at.Y, PathfindLayerEnum::LAYER_GROUND);
            w[this].m_transformedShapePoints[i] = Coord3D { x: at.X, y: at.Y, z }
        }
        // see if we are close enough to the end of our journey on the waypoint path
        let (to, pos, who) = (w[this].m_finalDestination, *w[me].getPosition(), w.getID(me));
        let (dx, dy) = (to.x - pos.x, to.y - pos.y);
        if dx * dx + dy * dy <= PATH_EXTRA_DISTANCE * PATH_EXTRA_DISTANCE {
            if let Some(system) = particles(w, b"WaveSplash01") {
                show(&mut w.be(me), Audience::Place, Seen::ParticlesAt { system, at: mtx })
            }
            show(&mut w.be(me), Audience::All, Seen::Wave { who, isOver: true });
            return TheGameLogic_destroyObject(w, me);
        }
        if beginsFrame(w, 0) {
            show(&mut w.be(me), Audience::All, Seen::Wave { who, isOver: false })
        }
        for i in 0..w[this].m_shapePointCount as usize {
            Self::doDamage(w, me, this, d, i)
        }
    }

    /// Start the waveguide moving along its waypoint path, bringing water destruction and havok upon the land
    fn startMoving(w: &mut Now, me: Obj, this: Idx<Self>, d: &WaveGuideUpdateModuleData) -> bool {
        soundLoop(&mut w.be(me), &d.m_loopingSound, true);
        let (at, way, end) = {
            let all = &w.the::<TerrainLogic>().m_waypoints;
            let Some(first) = all.getWaypointByName(WAY) else { return true };
            // traverse the entire waypoint path, there must be one link in the path, and at any of the links there cannot be multiple choices of where to go next
            let (mut verify, mut steps) = (Some(first), 0);
            let mut end = Coord3D::default();
            while let Some(at) = verify {
                // can't have more than one link. A way that leads back into itself has no end: the original never comes out of it.
                if all.0[at].m_links.len() > 1 || steps > all.0.len() {
                    return false;
                }
                end = all.0[at].m_location;
                verify = all.0[at].getLink(0);
                steps += 1
            }
            // there must be at least one link
            let Some(next) = all.0[first].getLink(0) else { return false };
            (all.0[first].m_location, (WaypointID(all.0[first].m_id), all.0[next].m_location), end)
        };
        w[this].m_finalDestination = end;
        let (m_waypoint, next) = way;
        let z = TerrainLogic_getLayerHeight(w, at.x, at.y, PathfindLayerEnum::LAYER_GROUND);
        let mut w = w.be(me);
        // orient the waveguide the same direction
        setOrientation(&mut w, Coord2D { x: next.x - at.x, y: next.y - at.y }.toAngle());
        if let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)) {
            // instantly move to waypoint location on the terrain, and follow the waypoint path here
            setPosition(&mut w, &Coord3D { z, ..at });
            let order = AICommandParms::new(AICommandType::AICMD_FOLLOW_WAYPOINT_PATH, CommandSourceType::CMD_FROM_AI);
            AIUpdateInterface::aiDoCommand(&mut w, ai, &AICommandParms { m_waypoint, ..order });
            // make sure it doesn't stop or slow down at each waypoint along the path if the path we're following consists of multiple nodes
            w[ai].m_pathExtraDistance = PATH_EXTRA_DISTANCE
        }
        true
    }

    /// Build an array of points that will represent the wavefront. These points are created in local object space and can be put through the transform matrix of the object to get the world position.
    fn computeWaveShapePoints(&mut self, d: &WaveGuideUpdateModuleData) {
        let halfY = toInt(d.m_ySize / 2.0);
        let mut y = -halfY;
        while y < halfY && (self.m_shapePointCount as usize) < MAX_WAVEGUIDE_SHAPE_POINTS {
            // if there is a bend magnitude we will use a form of "y = x^2" to make a parabola that forms the wavefront ... otherwise we just make a straight line
            let x = if d.m_waveBendMagnitude != 0.0 { y.wrapping_mul(y).wrapping_neg() as Real / d.m_waveBendMagnitude } else { 0.0 };
            self.m_shapePoints[self.m_shapePointCount as usize] = Coord3D { x, y: y as Real, z: 0.0 };
            self.m_shapePointCount += 1;
            // y is an Int, also after a spacing with a fraction
            y = toInt(y as Real + d.m_linearWaveSpacing)
        }
    }

    /// Do damage to things that have fallen victim in the path of this enormous wave
    fn doDamage(w: &mut Now, me: Obj, this: Idx<Self>, d: &WaveGuideUpdateModuleData, i: usize) {
        let at = w[this].m_transformedShapePoints[i];
        for (obj, _) in PartitionManager_objectsInRange(w, &at, d.m_damageRadius) {
            // ignore bridge towers ... water waves will destroy bridges by colliding with the actual bridge object in the *center* of the bridge, not the towers
            if w[obj].isDestroyed() || Object::isKindOf(w, obj, KindOfType::KINDOF_WAVEGUIDE) || Object::isKindOf(w, obj, KindOfType::KINDOF_BRIDGE_TOWER) {
                continue;
            }
            // only damage objects that are below the preferred height of the wave doing the damage, bridges are an exception as their object is raised above the ground, but we'll say the water is destroying the foundation of it
            let (pos, isBridge) = (*w[obj].getPosition(), Object::isKindOf(w, obj, KindOfType::KINDOF_BRIDGE));
            if pos.z > d.m_preferredHeight && !isBridge {
                continue;
            }
            // forget Z, this is really a top down 2D calculation
            let away = Coord3D { x: pos.x - at.x, y: pos.y - at.y, z: 0.0 };
            let mut v = away;
            v.normalize();
            // Meant as the cosine of the angle between our forward direction and the vector to the object. A fault of the C++: it takes the position of the point and not the direction.
            let angle = v.x * at.x + v.y * at.y + v.z * at.z;
            // we will only do damage if the object is "behind" the wave, and was not wet before
            if angle < 0.0 && !w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_WET) {
                if let Some(system) = particles(w, b"WaveHit01") {
                    let (who, near) = (w.getID(me), w[this].m_shapePoints[i]);
                    show(&mut w.be(me), Audience::Thing, Seen::Particles { system, who, offset: Coord3D { z: pos.z, ..near }, frames: 0 })
                }
                w[obj].setStatus(ObjectStatusTypes::OBJECT_STATUS_WET, true);
                Self::flood(w, me, obj, d, &away);
                if isBridge {
                    Self::replaceBridge(w, me, d, &pos)
                }
            }
        }
    }
    fn flood(w: &mut Now, me: Obj, obj: Obj, d: &WaveGuideUpdateModuleData, away: &Coord3D) {
        // some things can be toppled ... ooo, xtra special of us!
        Object::topple(w, obj, away, d.m_toppleForce, (TOPPLE_OPTIONS_NO_BOUNCE | TOPPLE_OPTIONS_NO_FX) as u32);
        // do a lot of water damage
        let in_ = DamageInfoInput {
            m_damageType: DamageType::DAMAGE_WATER,
            m_deathType: DeathType::DEATH_FLOODED,
            m_sourceID: w.getID(me),
            m_amount: d.m_damageAmount,
            ..Default::default()
        };
        Object_attemptDamage(w, obj, &mut DamageInfo { in_, ..Default::default() });
        w[obj].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_FLOODED, true)
    }
    /// Temp demo hack, replace bridges destroyed with the special destroyed bridge art
    fn replaceBridge(w: &mut Now, me: Obj, d: &WaveGuideUpdateModuleData, pos: &Coord3D) {
        let template = findThing(w, b"WaterWaveBridge");
        if template.is_none() {
            return;
        }
        let newBridge = TheThingFactory_newObject(w, template, None);
        // compute the angle of the object based on the angle of the bridge
        let angle = w.the::<TerrainLogic>().findBridgeAt(pos).map_or(0.0, |it| Coord2D { x: it.to.x - it.from.x, y: it.to.y - it.from.y }.toAngle());
        let mut him = w.be(newBridge);
        setPosition(&mut him, pos);
        setOrientation(&mut him, angle);
        if d.m_bridgeParticle.is_some() {
            // angle is rotated, because we computed from 'from' and 'to' points of the bridge going *across* the valley, not pointing *down* it
            let (c, s) = (Cos(angle + d.m_bridgeParticleAngleFudge), Sin(angle + d.m_bridgeParticleAngleFudge));
            let at = Matrix3D { Row: [[c, -s, 0.0, pos.x], [s, c, 0.0, pos.y], [0.0, 0.0, 1.0, pos.z]] };
            let system = rules(w).TheParticleSystemManager.keyOf(d.m_bridgeParticle);
            show(&mut w.be(me), Audience::Place, Seen::ParticlesAt { system, at })
        }
        deleteBridge(w, pos)
    }
}
