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

//! Translated to Rust and changed: DumbProjectileBehavior.cpp: a shell or a grenade that flies along a curve and bursts at its end, or where it meets somebody.

use crate::*;
use bitflags::KindOfMaskType;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, PI, RTS, sqr};
use math::bezier::BezierSegment;
use math::matrix3d::Matrix3D;
use math::real::toInt;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DumbProjectileBehavior : UpdateModule, version 1 {
        /// ID of object that launched us (zero if not yet launched)
        m_launcherID: ObjectID = ObjectID::INVALID_ID, save;
        /// ID of object we are targeting (zero if not yet launched)
        m_victimID: ObjectID = ObjectID::INVALID_ID, save;
        m_flightPathSegments: i32, save;
        m_flightPathSpeed: Real, save;
        m_flightPathStart: Coord3D, save;
        m_flightPathEnd: Coord3D, save;
        /// weapon to fire at end (or null)
        m_detonationWeaponTmpl: WeaponTemplateRef, save;
        /// if we haven't collided by this frame, blow up anyway
        m_lifespanFrame: u32, save;
        /// The frame by frame flight path in a Bezier curve
        m_flightPath: Vec<Coord3D>, state;
        /// Our current index in the flight path vector. Quicker than popping off.
        m_currentFlightPathStep: i32, state;
        m_extraBonusFlags: u32, state;
        m_hasDetonated: bool, state;
    }
}
class!(DumbProjectileBehavior = classes::DUMB_PROJECTILE_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl DumbProjectileBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        loadPostProcess: Some(|w, this| Self::loadPostProcess(w, own(this))),
        projectile: Some(&ProjectileUpdateInterface {
            projectileLaunchAtObjectOrPosition: |w, this, launch| Self::launch(w, own(this), launch),
            projectileFireAtObjectOrPosition: |w, this, victim, pos, weapon, _| Self::fire(w, own(this), victim, *pos, weapon),
            projectileHandleCollision: |w, this, other| Self::handleCollision(w, own(this), other),
            projectileComesDown: |w, this| {
                if let Some(shell) = w.owner::<_, Object>(this) {
                    Self::detonate(w, shell, own(this))
                }
                true
            },
            projectileIsArmed: |_, _| true,
            projectileGetLauncherID: |w, this| w[own::<Self>(this)].m_launcherID,
            setFramesTillCountermeasureDiversionOccurs: |_, _, _| {},
            projectileNowJammed: |_, _| {},
        }),
        ..ModuleClass::of::<Self>()
    };

    /// projectileLaunchAtObjectOrPosition: Prepares the missile for launch via proper weapon-system channels
    fn launch(w: &mut Now, this: Idx<Self>, launch: &ProjectileLaunch) {
        let (d, now) = (data::<DumbProjectileBehaviorModuleData>(w, this), w.getFrame());
        let Some(projectile) = w.owner::<_, Object>(this) else { return };
        let (launcherID, victimID) = (w.getID(launch.launcher), launch.victim.map_or(ObjectID::INVALID_ID, |it| w.getID(it)));
        let bonus = w[launch.launcher].m_weaponBonusCondition;
        let it = &mut w[this];
        (it.m_launcherID, it.m_victimID, it.m_extraBonusFlags) = (launcherID, victimID, bonus);
        it.m_detonationWeaponTmpl = launch.detWeap;
        it.m_lifespanFrame = now.wrapping_add(d.m_maxLifespan);
        Weapon::positionProjectileForLaunch(w, projectile, Some(launch.launcher), launch.slot, launch.barrel);
        Self::fire(w, this, launch.victim, launch.victimPos, launch.detWeap)
    }
    /// projectileFireAtObjectOrPosition: the actual firing, by a Bezier curve with points parameterized in ini
    fn fire(w: &mut Now, this: Idx<Self>, victim: Option<Obj>, victimPos: Coord3D, detWeap: WeaponTemplateRef) {
        let d = data::<DumbProjectileBehaviorModuleData>(w, this);
        let Some(projectile) = w.owner::<_, Object>(this) else { return };

        // if an object, aim at the center, not the ground part
        let to = victim.map_or(victimPos, |victim| w[victim].m_geometryInfo.getCenterPosition(w[victim].getPosition()));
        let mut speed = 0.0;
        if detWeap.is_some() {
            let t = &rules(w).TheWeaponStore[detWeap];
            speed = t.m_weaponSpeed;
            if t.m_isScaleWeaponSpeed {
                // Some weapons want to scale their start speed to the range
                let minRange = t.getMinimumAttackRange();
                let range = getDistanceSquaredToPos(w, projectile, &to, DistanceCalculationType::FROM_CENTER_2D).sqrt();
                let rangeRatio = (range - minRange) / (t.m_attackRange - minRange);
                speed = rangeRatio * (t.m_weaponSpeed - t.m_minWeaponSpeed) + t.m_minWeaponSpeed
            }
        }
        let start = *w[projectile].getPosition();
        let it = &mut w[this];
        (it.m_flightPathSpeed, it.m_flightPathStart, it.m_flightPathEnd) = (speed, start, to);
        if d.m_tumbleRandomly
            && let Some(physics) = w[projectile].m_physics
        {
            let rates = [(); 3].map(|_| w.real(-1.0 / PI, 1.0 / PI)).map(|rate| perStep(w, rate));
            let physics = &mut w[physics];
            [physics.m_pitchRate, physics.m_yawRate, physics.m_rollRate] = rates;
            physics.setFlag(PhysicsBehavior_PhysicsFlagsType::HAS_PITCHROLLYAW, rates.iter().any(|rate| *rate != 0.0))
        }
        if w.isMacro() {
            return w[this].m_lifespanFrame = macroArrival(w, projectile, &to, 0.0, speed);
        }
        let mut it = std::mem::take(&mut w[this]);
        let isThere = it.calcFlightPath(w, d, true);
        // We are at the first point, because the launching put us there
        it.m_currentFlightPathStep = 0;
        w[this] = it;
        if !isThere {
            // Can only fail if wildly incorrect points
            TheGameLogic_destroyObject(w, projectile)
        }
    }

    fn calcFlightPath(&mut self, w: &W, d: &DumbProjectileBehaviorModuleData, recalcNumSegments: bool) -> bool {
        // First point is us, last point is them
        let (start, end) = (self.m_flightPathStart, self.m_flightPathEnd);
        let Some(mut highest) = PartitionManager_highestTerrainAlongLine(w, &start, &end) else { return false };
        // X and Y for inner points are along the line between us, so normalize and scale a vector between us, but only use the x and y of the result
        let mut targetVector = vector(&(end - start));
        let targetDistance = targetVector.Length();
        targetVector.Normalize();
        // Z's are determined using the highest intervening height so they won't hit hills, low end bounded by current Zs
        if highest < start.z {
            highest = start.z
        }
        if highest < end.z {
            highest = end.z
        }
        let inner = |percent: Real, height: Real| {
            let distance = targetDistance * percent;
            Coord3D { x: targetVector.X * distance + start.x, y: targetVector.Y * distance + start.y, z: highest + height }
        };
        let curve =
            BezierSegment { m_controlPoints: [start, inner(d.m_firstPercentIndent, d.m_firstHeight), inner(d.m_secondPercentIndent, d.m_secondHeight), end] };
        // With four control points, we have a curve. We will decide how many frames we want to take to get to the target, and fill our vector with those curve points.
        if recalcNumSegments {
            // Without a speed the original has no number of segments that it could use. There the reference takes 1.
            let speed = if self.m_flightPathSpeed > 0.0 { self.m_flightPathSpeed } else { 1.0 };
            self.m_flightPathSegments = toInt((curve.getApproximateLength() / speed).ceil())
        }
        curve.getSegmentPoints(self.m_flightPathSegments, &mut self.m_flightPath);
        true
    }

    /// Behind World::goOnWith: what flies has its way as a list of places, one for each step. They are others now, on the same way, and the next one is as far on as it is in time.
    pub fn goOnWith(w: &mut world::World, steps: u32) {
        for this in w.all::<Self>().collect::<Vec<_>>() {
            w[this] = std::mem::take(&mut w[this]).inOtherSteps(if steps == 30 { 2.0 } else { 0.5 })
        }
    }
    /// `more`: so many of the old steps one of the new ones has.
    fn inOtherSteps(mut self, more: Real) -> Self {
        let was = std::mem::take(&mut self.m_flightPath);
        let count = self.m_flightPathSegments.max(0) as usize;
        if was.len() < 2 || count < 2 {
            self.m_flightPath = was;
            return self;
        }
        let (last, lastNow) = ((was.len() - 1) as Real, (count - 1) as Real);
        let place = |i: usize| {
            let at = i as Real * last / lastNow;
            let before = (at as usize).min(was.len() - 2);
            let (a, b, part) = (was[before], was[before + 1], at - before as Real);
            Coord3D { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part }
        };
        self.m_flightPath = (0..count).map(place).collect();
        // Where it is now is one before the step that comes.
        let next = (self.m_currentFlightPathStep - 1) as Real + more;
        self.m_currentFlightPathStep = toInt((next * lastNow / last + 0.5).floor()).clamp(0, count as i32);
        self
    }

    fn handleCollision(w: &mut Now, this: Idx<Self>, other: Option<Obj>) -> bool {
        let Some(projectile) = w.owner::<_, Object>(this) else { return true };
        let d = data::<DumbProjectileBehaviorModuleData>(w, this);
        if let Some(other) = other {
            let (launcher, victimID, weapon) = (w.findObjectByID(w[this].m_launcherID), w[this].m_victimID, w[this].m_detonationWeaponTmpl);
            // if it's not the specific thing we were targeting, see if we should incidentally collide...
            // What a payload drops has no weapon here. The original crashes then, the reference goes on.
            if weapon.is_some() && !shouldProjectileCollideWith(w, weapon, launcher, projectile, other, victimID) {
                return true;
            }
            // Of a small blast it is how deep it has gone in that decides whether it reaches the middle of somebody. With 60 steps it would burst at the edge, so it is asked as often as with 30.
            if stepsPerFrame(w) > 1.0 && w[this].m_currentFlightPathStep % (stepsPerFrame(w) as i32).max(1) != 0 {
                return true;
            }
            if !isTruce(w, projectile, other)
                && killsGarrison(w, launcher, other, d.m_garrisonHitKillCount, d.m_garrisonHitKillKindof, d.m_garrisonHitKillKindofNot, d.m_garrisonHitKillFX)
            {
                academyOf(w, projectile, |it| it.m_clearedGarrisonedBuildings += 1);
                // don't do the normal explosion; just destroy ourselves & return
                TheGameLogic_destroyObject(w, projectile);
                return true;
            }
        }
        // collided with something... blow'd up!
        Self::detonate(w, projectile, this);
        // mark ourself as "no collisions" (since we might still exist in slow death mode)
        w[projectile].setStatus(ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS, true);
        true
    }

    fn detonate(w: &mut Now, obj: Obj, this: Idx<Self>) {
        if w[this].m_hasDetonated && !RTS::GENERALS() {
            return;
        }
        let (weapon, bonus, pos) = (w[this].m_detonationWeaponTmpl, w[this].m_extraBonusFlags, *w[obj].getPosition());
        if weapon.is_some() {
            handleProjectileDetonation(w, weapon, obj, &pos, bonus, true)
        }
        if weapon.is_some() && !data::<DumbProjectileBehaviorModuleData>(w, this).m_detonateCallsKill {
            TheGameLogic_destroyObject(w, obj)
        } else {
            dieDetonated(w, obj)
        }
        w[this].m_hasDetonated = true
    }

    /// Simulate one frame of a missile's behavior
    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, now, me) = (data::<DumbProjectileBehaviorModuleData>(w, this.idx()), w.getFrame(), w.me());
        if w.isMacro() && now < w[this].m_lifespanFrame {
            return w[this].m_lifespanFrame - now;
        }
        if w.isMacro() && w[this].m_detonationWeaponTmpl.is_some() {
            let (end, victim, follows) = (w[this].m_flightPathEnd, w[this].m_victimID, d.m_flightPathAdjustDistPerFrame > 0.0);
            w.then(rank::DAMAGE, me.idx(), move |w| {
                let (shell, this) = (me.idx(), this.idx());
                let met = macroArrives(w, shell, victim, follows, &end);
                Self::handleCollision(w, this, met);
                // Whom it does not hurt it passes by, and bursts behind him.
                if !w[this].m_hasDetonated && !w[shell].isDestroyed() {
                    Self::detonate(w, shell, this)
                }
            });
            return UPDATE_SLEEP_FOREVER;
        }
        let burst = |w: &mut W| {
            let me = w.me().idx();
            w.then(rank::DAMAGE, me, move |w| Self::detonate(w, me, this.idx()));
            UPDATE_SLEEP_NONE
        };
        // lifetime demands detonation. No more steps to use: we could allow physics to take over and make us fall, but the point of this whole task is to guarantee where the shell explodes. This way, it _will_ explode at the target point.
        let step = w[this].m_currentFlightPathStep as usize;
        if w[this].m_lifespanFrame != 0 && now >= w[this].m_lifespanFrame || step >= w[this].m_flightPath.len() {
            return burst(w);
        }
        if d.m_flightPathAdjustDistPerFrame > 0.0
            && let Some(victim) = w.findObjectByID(w[this].m_victimID)
        {
            let newVictimPos = w[victim].m_geometryInfo.getCenterPosition(w[victim].getPosition());
            let mut delta = newVictimPos - w[this].m_flightPathEnd;
            let distVictimMovedSqr = sqr(delta.x) + sqr(delta.y) + sqr(delta.z);
            if distVictimMovedSqr > 0.1 {
                let mut distVictimMoved = distVictimMovedSqr.sqrt();
                if distVictimMoved > d.m_flightPathAdjustDistPerFrame {
                    distVictimMoved = d.m_flightPathAdjustDistPerFrame
                }
                delta.normalize();
                let mut it = std::mem::take(&mut w[this]);
                let end = &mut it.m_flightPathEnd;
                *end = Coord3D { x: end.x + distVictimMoved * delta.x, y: end.y + distVictimMoved * delta.y, z: end.z + distVictimMoved * delta.z };
                let isThere = it.calcFlightPath(w, d, false);
                w[this] = it;
                if !isThere {
                    return burst(w);
                }
            }
        }

        // Otherwise, continue to force the flight path
        let path = &w[this].m_flightPath;
        let mut flightStep = path[step];
        if d.m_orientToFlightPath && !d.m_tumbleRandomly && (step > 0 || !RTS::GENERALS()) {
            let (prevPos, curPos) = if step > 0 {
                // get it from the flight path and not from the object, on which Physics is applying gravity, which we duly ignore
                (path[step - 1], flightStep)
            } else if path.len() >= 2 {
                // on the zeroeth frame orient it the same as if it were on frame 1!
                (path[0], path[1])
            } else {
                // The original reads behind the end of a path with one point. This is the reference's repair.
                flightStep = w[this].m_flightPathEnd;
                (w[this].m_flightPathStart, flightStep)
            };
            let mut curDir = vector(&(curPos - prevPos));
            curDir.Normalize(); // buildTransformMatrix wants it this way
            let mut orientMtx = Matrix3D::default();
            orientMtx.buildTransformMatrix(&vector(&flightStep), &curDir);
            setTransformMatrix(w, &orientMtx)
        } else {
            setPosition(w, &flightStep)
        }

        if let Some(onBridge) = fallsThroughBridge(w) {
            setPosition(w, &onBridge);
            return burst(w);
        }
        w[this].m_currentFlightPathStep += 1;
        let _ = me;
        UPDATE_SLEEP_NONE // This no longer flys with physics, so it needs to not sleep
    }

    /// The file has neither the flight path nor the step. In the original a projectile in flight detonates after loading, and the reference sends it off from its muzzle once more. It moves on by one step in each frame since its launch, so here it goes on from
    /// where it is.
    fn loadPostProcess(w: &mut Now, this: Idx<Self>) {
        let (d, now) = (data::<DumbProjectileBehaviorModuleData>(w, this), w.getFrame());
        let mut it = std::mem::take(&mut w[this]);
        if it.m_flightPathSegments > 0 {
            it.calcFlightPath(w, d, false);
        }
        if it.m_lifespanFrame != 0 {
            it.m_currentFlightPathStep = now.wrapping_add(d.m_maxLifespan).wrapping_sub(it.m_lifespanFrame) as i32
        }
        w[this] = it
    }
}

/// Macro mode, where nothing is moved through the air, since with its long steps it would pass through whom it is meant for: when it arrives. Until then it stays at the muzzle. `more`: so much longer than straight on is its way.
pub fn macroArrival(w: &W, projectile: Obj, to: &Coord3D, more: Real, speed: Real) -> u32 {
    let way = (*to - *w[projectile].getPosition()).length() + more;
    w.getFrame() + if speed > 0.0 { toInt(way / speed).max(1) as u32 } else { 1 }
}
/// There it is, and whom it meets: its victim, when it follows him or when he is still where it was sent.
pub fn macroArrives(w: &mut Now, projectile: Obj, victim: ObjectID, follows: bool, to: &Coord3D) -> Option<Obj> {
    let isThere = |it: &Obj| {
        let (pos, shape) = (*w[*it].getPosition(), &w[*it].m_geometryInfo);
        follows || sqr(pos.x - to.x) + sqr(pos.y - to.y) <= sqr(shape.getBoundingCircleRadius())
    };
    let met = w.findObjectByID(victim).filter(|it| !w[*it].isEffectivelyDead()).filter(isThere);
    let at = met.map_or(*to, |it| w[it].m_geometryInfo.getCenterPosition(w[it].getPosition()));
    setPosition(&mut w.be(projectile), &at);
    met
}

/// Of what flies: it enters the layer in which it is now, and when that is the ground below a bridge that it was above, it has hit the bridge there.
/// note that we want to use getHighestLayerForDestination() here, so that anything even slightly below the bridge translates into GROUND. (getLayerForDestination just does a "closest" check)
pub fn fallsThroughBridge(w: &mut W) -> Option<Coord3D> {
    let me = w.me();
    let (pos, oldLayer) = (*w[me].getPosition(), w[me].m_layer);
    let newLayer = TerrainLogic_getHighestLayerForDestination(w, &pos);
    if newLayer != oldLayer {
        w[me].m_layer = newLayer
    }
    if oldLayer == PathfindLayerEnum::LAYER_GROUND || newLayer != PathfindLayerEnum::LAYER_GROUND {
        return None;
    }
    // see if we' still in the bridge's xy area
    let testLayer = TerrainLogic_getHighestLayerForDestination(w, &Coord3D { z: 9999.0, ..pos });
    // ensure we are slightly above the bridge, to account for fudge & sloppy art
    const FUDGE: Real = 2.0;
    (testLayer == oldLayer).then(|| Coord3D { z: TerrainLogic_getLayerHeight(w, pos.x, pos.y, testLayer) + FUDGE, ..pos })
}

/// What detonate() writes out: damage that kills the missile for certain. don't call kill(); do it manually, so we can specify DEATH_DETONATED
pub fn dieDetonated(w: &mut Now, obj: Obj) {
    let m_amount = Object::getActiveBody(w, obj).map_or(0.0, |body| w[body].m_maxHealth);
    let in_ = DamageInfoInput { m_damageType: DamageType::DAMAGE_UNRESISTABLE, m_deathType: DeathType::DEATH_DETONATED, m_amount, ..Default::default() };
    Object_attemptDamage(w, obj, &mut DamageInfo { in_, ..Default::default() })
}

/// What flies into a house can kill so many in it instead of bursting: whether it has.
pub fn killsGarrison(w: &mut Now, launcher: Option<Obj>, house: Obj, most: i32, kinds: KindOfMaskType, kindsNot: KindOfMaskType, fx: FXListRef) -> bool {
    let Some(contain) = w[house].m_contain.filter(|_| most > 0) else { return false };
    if ContainModuleInterface::getContainCount(w, contain) == 0
        || !ContainModuleInterface::isGarrisonable(w, contain)
        || ContainModuleInterface::isImmuneToClearBuildingAttacks(w, contain)
    {
        return false;
    }
    // garrisonable buildings subvert the normal process here. The list is gone over as it was, since the dead leave it.
    let mut numKilled = 0;
    for thingToKill in ContainModuleInterface::getContainedItemsList(w, contain) {
        if numKilled < most && !w[thingToKill].isEffectivelyDead() && Object::getTemplate(w, thingToKill).m_kindof.testSetAndClear(kinds, kindsNot) {
            if let Some(launcher) = launcher {
                Object_scoreTheKill(w, launcher, thingToKill)
            }
            Object_kill(w, thingToKill);
            numKilled += 1
        }
    }
    // note, fx is played at center of building, not at grenade's location
    if numKilled > 0 {
        effectOn(&mut w.be(house), fx, house)
    }
    numKilled > 0
}
