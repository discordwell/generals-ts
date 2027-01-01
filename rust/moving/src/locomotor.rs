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

//! Translated to Rust and changed: Locomotor.cpp: how wheels, treads, legs, wings and rockets turn, speed up and brake on their way to a place.
//!
//! A locomotor lies in the set of its unit. Whoever uses it takes it out, `AIUpdateInterface::withCurLocomotor`, so it can change itself and the unit side by side. The unit is always the one whose turn it is.

use crate::PhysicsBehaviorMembers;
use Locomotor_LocoFlag as LocoFlag;
use PhysicsBehavior_PhysicsFlagsType as Flag;
use enums::*;
use math::basetype::{Coord3D, PI, clamp, sqr};
use math::matrix3d::Matrix3D;
use math::real::toInt;
use math::trig::{ACos, Cos, Sin, normalizeAngle, stdAngleDiff};
use math::vector3::Vector3;
use math::wwmath::WWMath;
use members::members;
use object::*;

const DONUT_TIME_DELAY_SECONDS: Real = 2.5;
const DONUT_DISTANCE: Real = 4.0 * PATHFIND_CELL_SIZE_F;
const MAX_BRAKING_FACTOR: Real = 5.0;
const TINY_EPSILON: Real = 0.001;

fn donutTime(w: &W) -> u32 {
    toInt(w.getFrame() as Real + DONUT_TIME_DELAY_SECONDS * stepsPerSecond(w) as Real) as u32
}
/// A cell in a second
fn minVel(w: &W) -> Real {
    PATHFIND_CELL_SIZE_F / stepsPerSecond(w) as Real
}
fn isNearlyZero(a: Real) -> bool {
    a.abs() < TINY_EPSILON
}
fn myPhysics(w: &W) -> Option<Mine<PhysicsBehavior>> {
    w[w.me()].m_physics.map(|it| w.mine(it))
}
fn damageState(w: &W) -> BodyDamageType {
    Object::getActiveBody(w, w.me().idx()).map_or(BodyDamageType::BODY_PRISTINE, |body| w[body].m_curDamageState)
}
/// Is it still as fast as a new one?
fn isBetter(w: &W, condition: BodyDamageType) -> bool {
    condition.0 < rules(w).TheGlobalData.m_movementPenaltyDamageState.0
}

fn calcSlowDownDist(curSpeed: Real, desiredSpeed: Real, maxBraking: Real) -> Real {
    let delta = curSpeed - desiredSpeed;
    if delta <= 0.0 {
        return 0.0;
    }
    let dist = sqr(delta) / maxBraking.abs() * 0.5;
    // use a little fudge so that things can stop "on a dime" more easily...
    const FUDGE: Real = 1.05;
    dist * FUDGE
}

/// The direction that it comes to, and the angle (in 3-space) that it turned. If maxAngle is negative, it's a percent (0...1) of the dist to rotate 'em
fn tryToRotateVector3D(mut maxAngle: Real, inCurDir: &Vector3, inGoalDir: &Vector3) -> (Vector3, Real) {
    if isNearlyZero(maxAngle) {
        return (*inCurDir, 0.0);
    }
    let (mut curDir, mut goalDir) = (*inCurDir, *inGoalDir);
    curDir.Normalize();
    goalDir.Normalize();
    // dot of two unit vectors is cos of angle between them.
    let cosine = Vector3::Dot_Product(&curDir, &goalDir);
    // bound it in case of numerical error
    let angleBetween = ACos(clamp(-1.0, cosine, 1.0));
    if maxAngle < 0.0 {
        maxAngle = -maxAngle * angleBetween;
        if isNearlyZero(maxAngle) {
            return (*inCurDir, 0.0);
        }
    }
    if angleBetween.abs() <= maxAngle {
        // close enough
        return (goalDir, angleBetween);
    }
    // nah, try as much as we can in the right dir. we need to rotate around the axis perpendicular to these two vecs. but: cross of two vectors is the perpendicular axis!
    let objCrossGoal = Vector3::Normalized_Cross_Product(&curDir, &goalDir);
    let rotMtx = Matrix3D::of_Vector3_float(&objCrossGoal, maxAngle);
    (Matrix3D::Rotate_Vector(&rotMtx, &curDir), maxAngle)
}

fn tryToOrientInThisDirection3D(w: &mut W, maxTurnRate: Real, desiredDir: &Vector3) -> Real {
    let me = w.me();
    let (actualDir, relAngle) = tryToRotateVector3D(maxTurnRate, &w[me].getTransformMatrix().Get_X_Vector(), desiredDir);
    if relAngle != 0.0 {
        let mut newXform = Matrix3D::default();
        newXform.buildTransformMatrix(&vector(w[me].getPosition()), &actualDir);
        setTransformMatrix(w, &newXform)
    }
    relAngle
}

/// our meta-goal here is to calculate the direction we should apply our motive force
/// in order to minimize the angle between (our velocity) and (direction towards goalpos).
/// this is complicated by the fact that we generally have an intrinsic velocity already,
/// that must be accounted for, and by the fact that we can only apply force in our
/// forward-x-direction (with a thrust-angle-range), and (due to limited range) might not
/// be able to apply the force in the optimal direction!
fn calcDirectionToApplyThrust(w: &W, physics: Mine<PhysicsBehavior>, goalPos: &Coord3D, maxAccel: Real) -> Vector3 {
    let me = w.me();
    let mut vecToGoal = vector(goalPos) - vector(w[me].getPosition());
    if isNearlyZero(vecToGoal.Length2()) {
        // goal pos is essentially same as current pos, so just stay the same & return
        return w[me].getTransformMatrix().Get_X_Vector();
    }
    let mut curVel = vector(&w[physics].m_vel);
    // add gravity to our vel so that we account for it in our calcs
    curVel.Z += rules(w).TheGlobalData.m_gravity;
    let distToGoal = WWMath::Sqrt(vecToGoal.Length2());
    let curVelMagSqr = curVel.Length2();
    let curVelMag = WWMath::Sqrt(curVelMagSqr);
    let denom = curVelMagSqr - sqr(maxAccel);
    if !isNearlyZero(denom) {
        // solve the (greatly simplified) quadratic...
        let mut t = distToGoal * (curVelMag + maxAccel) / denom;
        let t2 = distToGoal * (curVelMag - maxAccel) / denom;
        if t >= 0.0 || t2 >= 0.0 {
            // choose the smallest positive t.
            if t < 0.0 || t2 >= 0.0 && t2 < t {
                t = t2
            }
            // plug it in.
            if !isNearlyZero(t) {
                let mut goalDir = Vector3 { X: vecToGoal.X / t - curVel.X, Y: vecToGoal.Y / t - curVel.Y, Z: vecToGoal.Z / t - curVel.Z };
                goalDir.Normalize();
                return goalDir;
            }
        }
    }
    // Doh... no (useful) solution. revert to dumb.
    vecToGoal.Normalize();
    vecToGoal
}

/// Push it the way that it looks, so that its speed changes by so much, but no more than it can.
fn changeSpeed(w: &mut W, physics: Mine<PhysicsBehavior>, speedDelta: Real, acceleration: Real) {
    let dir = w[w.me()].getUnitDirectionVector2D();
    changeSpeedTowards(w, physics, speedDelta, acceleration, &dir)
}
fn changeSpeedTowards(w: &mut W, physics: Mine<PhysicsBehavior>, speedDelta: Real, acceleration: Real, dir: &Coord3D) {
    let mass = PhysicsBehavior::getMass(w, physics);
    let mut accelForce = mass * acceleration;
    // don't accelerate/brake more than necessary. do a quick calc to see how much force we really need to achieve our goal speed...
    let maxForceNeeded = mass * speedDelta;
    // The brake of a tank that stands exactly on its goal while it brakes is NaN, 0 / 0, and stays so on a short way to its next goal. The program that was sold brakes as hard as it has to then, since its processor calls NaN less than everything.
    if accelForce.is_nan() || accelForce.abs() > maxForceNeeded.abs() {
        accelForce = maxForceNeeded
    }
    PhysicsBehavior::applyMotiveForce(w, physics, &Coord3D { x: accelForce * dir.x, y: accelForce * dir.y, z: 0.0 })
}

/// By the repairs of number 6: he has just come onto other ground, or onto a bridge, and has a locomotor for it, which he takes when he looks next. The original pushes him back, and so whoever climbs stands for ever where a bridge begins between cliffs.
fn hasAnotherForHere(w: &W) -> bool {
    let me = &w[w.me()];
    let set = me.m_ai.and_then(|ai| w[ai].m_locomotorSet).filter(|_| w.repairs() >= 6);
    set.is_some_and(|set| Pathfinder_chooseBestLocomotorForPosition(w, me.m_layer, w.mine(set), me.getPosition()).is_some())
}

/// Units check:
/// - Velocity:      dist/frame
/// - Acceleration:  dist/(frame*frame)
/// - Forces:        (mass*dist)/(frame*frame)
#[members]
impl Locomotor {
    pub fn new(w: &mut W, m_template: LocomotorTemplateRef) -> Locomotor {
        let mut this = Locomotor { m_template, ..Default::default() };
        let template = this.template(w);
        this.m_brakingFactor = 1.0;
        this.m_maxLift = BIGNUM;
        this.m_maxSpeed = BIGNUM;
        this.m_maxAccel = BIGNUM;
        this.m_maxBraking = BIGNUM;
        this.m_maxTurnRate = BIGNUM;
        this.m_closeEnoughDist = template.m_closeEnoughDist;
        this.setFlag(LocoFlag::IS_CLOSE_ENOUGH_DIST_3D, template.m_isCloseEnoughDist3D);
        this.m_preferredHeight = template.m_preferredHeight;
        this.m_preferredHeightDamping = template.m_preferredHeightDamping;
        this.m_angleOffset = w.real(-PI / 6.0, PI / 6.0);
        this.m_offsetIncrement = (PI / 40.0) * (w.real(0.8, 1.2) / template.m_wanderLengthFactor);
        let increasing = w.int(0, 1) != 0;
        this.setFlag(LocoFlag::OFFSET_INCREASING, increasing);
        this.m_donutTimer = donutTime(w);
        this
    }

    /// Indicates that a move is starting, primarily to reset the donut timer. jba.
    pub fn startMove(&mut self, w: &W) {
        self.m_donutTimer = donutTime(w)
    }

    pub fn getMaxSpeedForCondition(&self, w: &W, condition: BodyDamageType) -> Real {
        let better = isBetter(w, condition);
        let mut speed = if better { self.template(w).m_maxSpeed } else { self.template(w).m_maxSpeedDamaged };
        if speed > self.m_maxSpeed {
            speed = self.m_maxSpeed;
        }
        speed
    }

    pub fn getMaxTurnRate(&self, w: &W, condition: BodyDamageType) -> Real {
        let better = isBetter(w, condition);
        let mut turn = if better { self.template(w).m_maxTurnRate } else { self.template(w).m_maxTurnRateDamaged };
        if turn > self.m_maxTurnRate {
            turn = self.m_maxTurnRate;
        }
        let TURN_FACTOR = 2.0;
        if self.getFlag(LocoFlag::ULTRA_ACCURATE) {
            turn *= TURN_FACTOR;
        }
        turn
    }

    pub fn getMaxAcceleration(&self, w: &W, condition: BodyDamageType) -> Real {
        let better = isBetter(w, condition);
        let mut accel = if better { self.template(w).m_acceleration } else { self.template(w).m_accelerationDamaged };
        if accel > self.m_maxAccel {
            accel = self.m_maxAccel;
        }
        accel
    }

    pub fn getBraking(&self, w: &W) -> Real {
        let mut braking = self.template(w).m_braking;
        if braking > self.m_maxBraking {
            braking = self.m_maxBraking;
        }
        braking
    }

    pub fn getMaxLift(&self, w: &W, condition: BodyDamageType) -> Real {
        let better = isBetter(w, condition);
        let mut lift = if better { self.template(w).m_lift } else { self.template(w).m_liftDamaged };
        if lift > self.m_maxLift {
            lift = self.m_maxLift;
        }
        lift
    }

    pub fn locoUpdate_moveTowardsAngle(&mut self, w: &mut W, goalAngle: Real) {
        self.setFlag(LocoFlag::MAINTAIN_POS_IS_VALID, false);
        let me = w.me();
        let Some(physics) = myPhysics(w) else { return };
        // Skip moveTowardsAngle if physics say you're stunned
        if w[physics].getFlag(Flag::IS_STUNNED) {
            return;
        }
        let mut desiredPos = *w[me].getPosition();
        let minSpeed = self.template(w).m_minSpeed;
        if minSpeed > 0.0 {
            // can't stay in one place; move in the desired direction at min speed.
            desiredPos.x += Cos(goalAngle) * minSpeed * 2.0;
            desiredPos.y += Sin(goalAngle) * minSpeed * 2.0;
            // pass a huge num for "dist to goal", so that we don't think we're nearing our destination and thus slow down...
            let onPathDistToGoal = 99999.0;
            self.locoUpdate_moveTowardsPosition(w, &desiredPos, onPathDistToGoal, minSpeed, &mut false)
            // don't need to call handleBehaviorZ() here, since locoUpdate_moveTowardsPosition() will do so
        } else {
            desiredPos.x += Cos(goalAngle) * 1000.0;
            desiredPos.y += Sin(goalAngle) * 1000.0;
            w[physics].m_turning = self.rotateTowardsPosition(w, &desiredPos, &mut 0.0);
            let pos = *w[me].getPosition();
            self.handleBehaviorZ(w, physics, &pos);
        }
    }

    pub fn rotateTowardsPosition(&mut self, w: &mut W, goalPos: &Coord3D, relAngle: &mut Real) -> PhysicsTurningType {
        let turnRate = self.getMaxTurnRate(w, damageState(w));
        self.rotateObjAroundLocoPivot(w, goalPos, turnRate, relAngle)
    }

    /// In each of the original's frames it goes this part of the way to the height that it wants to have.
    fn heightDamping(&self, w: &W) -> Real {
        if stepsPerFrame(w) == 1.0 { self.m_preferredHeightDamping } else { 1.0 - eachStep(w, 1.0 - self.m_preferredHeightDamping) }
    }
    pub fn setPhysicsOptions(&self, w: &mut W) {
        let Some(physics) = myPhysics(w) else { return };
        // crank up the friction in ultra-accurate mode to increase movement precision.
        const EXTRA_FRIC: Real = 0.5;
        let extraExtraFriction = if self.getFlag(LocoFlag::ULTRA_ACCURATE) { perStep(w, EXTRA_FRIC) } else { 0.0 };
        let (template, me) = (self.template(w), w.me());
        let isOnDeck = w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_DECK_HEIGHT_OFFSET);
        let deckHeight = if isOnDeck { Object_getCarrierDeckHeight(w, me.idx()) } else { 0.0 };
        let physics = &mut w[physics];
        physics.m_extraFriction = template.m_extra2DFriction + extraExtraFriction;
        physics.m_deckHeight = deckHeight;
        // this is important if you want an airborne "thing" to stop
        physics.setFlag(Flag::APPLY_FRICTION2D_WHEN_AIRBORNE, template.m_apply2DFrictionWhenAirborne);
        // you'd think we wouldn't stick to ground if we were flying... but maybe we need to hover close?
        physics.setFlag(Flag::STICK_TO_GROUND, template.m_stickToGround)
    }

    pub fn locoUpdate_moveTowardsPosition(&mut self, w: &mut W, goalPos: &Coord3D, mut onPathDistToGoal: Real, mut desiredSpeed: Real, blocked: &mut bool) {
        let me = w.me();
        self.setFlag(LocoFlag::MAINTAIN_POS_IS_VALID, false);
        let bdt = damageState(w);
        let maxSpeed = self.getMaxSpeedForCondition(w, bdt);
        // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
        if desiredSpeed > maxSpeed {
            desiredSpeed = maxSpeed;
        }
        let distToStopAtMaxSpeed = ((maxSpeed / self.getBraking(w)) * maxSpeed) / 2.0;
        if onPathDistToGoal > PATHFIND_CELL_SIZE_F && onPathDistToGoal > distToStopAtMaxSpeed {
            self.setFlag(LocoFlag::IS_BRAKING, false);
            self.m_brakingFactor = 1.0;
        }
        let Some(physics) = myPhysics(w) else { return };
        // Skip moveTowardsPosition if physics say you're stunned
        if w[physics].getFlag(Flag::IS_STUNNED) {
            return;
        }
        // do not allow for invalid positions that the pathfinder cannot handle ... for airborne
        // objects we don't need the pathfinder so we'll ignore this
        let isAir = self.template(w).m_surfaces & LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32 != 0;
        if !isAir
            && !self.getFlag(LocoFlag::ALLOW_INVALID_POSITION)
            && !Pathfinder_validMovementTerrain(w, w[me].m_layer, self, w[me].getPosition())
            && !hasAnotherForHere(w)
        {
            // Somehow, we have gotten to an invalid location.
            if self.fixInvalidPosition(w, physics) {
                // the we adjusted us toward a legal position, so just return.
                return;
            }
        }
        // If the actual distance is farther, then use the actual distance so we get there.
        let mut dx = goalPos.x - w[me].getPosition().x;
        let mut dy = goalPos.y - w[me].getPosition().y;
        let mut dz = goalPos.z - w[me].getPosition().z;
        let mut dist = WWMath::Sqrt(dx * dx + dy * dy);
        if dist > onPathDistToGoal {
            if !Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PROJECTILE) && dist > (2.0 * onPathDistToGoal) {
                self.setFlag(LocoFlag::IS_BRAKING, true);
            }
            onPathDistToGoal = dist;
        }
        let mut treatAsAirborne = false;
        let mut pos = *w[me].getPosition();
        let mut heightAboveSurface = pos.z - TerrainLogic_getLayerHeight(w, pos.x, pos.y, w[me].m_layer);
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_DECK_HEIGHT_OFFSET) {
            heightAboveSurface -= Object_getCarrierDeckHeight(w, me.idx());
        }
        if heightAboveSurface > -(3.0 * 3.0) * gravityPerFrame(w) {
            // If we get high enough to stay up for 3 frames, then we left the ground.
            treatAsAirborne = true;
        }
        // We apply a zero acceleration to all units, as the call to
        // applyMotiveForce flags an object as being "driven" by a locomotor, rather
        // than being pushed around by objects bumping it.
        PhysicsBehavior::applyMotiveForce(w, physics, &Coord3D::default());
        if *blocked {
            if desiredSpeed > w[physics].getVelocityMagnitude() {
                *blocked = false;
            }
            if treatAsAirborne && isAir {
                // Airborne flying objects don't collide for now.  jba.
                *blocked = false;
            }
        }
        if *blocked {
            w[physics].scrubVelocity2D(desiredSpeed);
            let turnRate = self.getMaxTurnRate(w, damageState(w));
            if self.template(w).m_wanderWidthFactor == 0.0 {
                *blocked = PhysicsTurningType::TURN_NONE != self.rotateObjAroundLocoPivot(w, goalPos, turnRate, &mut 0.0);
            }
            // it is very important to be sure to call this in all situations, even if not moving in 2d space.
            self.handleBehaviorZ(w, physics, goalPos);
            return;
        }
        // srj sez: I don't know why we didn't want HOVERs to allow to "brake".
        // we actually really want them to, because it allows much more precise destination positioning.
        if self.template(w).m_appearance == LocomotorAppearance::LOCO_WINGS {
            self.setFlag(LocoFlag::IS_BRAKING, false);
        }
        let wasBraking = w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_BRAKING);
        w[physics].m_turning = PhysicsTurningType::TURN_NONE;
        if self.template(w).m_allowMotiveForceWhileAirborne || !treatAsAirborne {
            match self.template(w).m_appearance {
                LocomotorAppearance::LOCO_LEGS_TWO => {
                    self.moveTowardsPositionLegs(w, physics, goalPos, onPathDistToGoal, desiredSpeed);
                }
                LocomotorAppearance::LOCO_CLIMBER => {
                    self.moveTowardsPositionClimb(w, physics, goalPos, onPathDistToGoal, desiredSpeed);
                }
                LocomotorAppearance::LOCO_WHEELS_FOUR | LocomotorAppearance::LOCO_MOTORCYCLE => {
                    self.moveTowardsPositionWheels(w, physics, goalPos, onPathDistToGoal, desiredSpeed);
                }
                LocomotorAppearance::LOCO_TREADS => {
                    self.moveTowardsPositionTreads(w, physics, goalPos, onPathDistToGoal, desiredSpeed);
                }
                LocomotorAppearance::LOCO_HOVER => {
                    self.moveTowardsPositionHover(w, physics, goalPos, onPathDistToGoal, desiredSpeed);
                }
                LocomotorAppearance::LOCO_WINGS => {
                    self.moveTowardsPositionWings(w, physics, goalPos, onPathDistToGoal, desiredSpeed);
                }
                LocomotorAppearance::LOCO_THRUST => {
                    self.moveTowardsPositionThrust(w, physics, goalPos, onPathDistToGoal, desiredSpeed);
                }
                _ => {
                    self.moveTowardsPositionOther(w, physics, goalPos, onPathDistToGoal, desiredSpeed);
                }
            }
        }
        self.handleBehaviorZ(w, physics, goalPos);
        // Objects that are braking don't follow the normal physics, so they end up at their destination exactly.
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_BRAKING, self.getFlag(LocoFlag::IS_BRAKING));
        if wasBraking {
            pos = *w[me].getPosition();
            if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PROJECTILE) {
                // Projectiles never stop braking once they start.  jba.
                w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_BRAKING, true);
                // Projectiles cheat in 3 dimensions.
                dist = WWMath::Sqrt(dx * dx + dy * dy + dz * dz);
                let mut vel = w[physics].getVelocityMagnitude();
                if vel < minVel(w) {
                    vel = minVel(w);
                }
                if vel > dist {
                    vel = dist;
                }
                // Normalize.
                if dist > 0.001 {
                    dist = 1.0 / dist;
                    dx *= dist;
                    dy *= dist;
                    dz *= dist;
                    pos.x += dx * vel;
                    pos.y += dy * vel;
                    pos.z += dz * vel;
                }
            } else {
                // not projectiles only cheat in x & y.
                // Normalize.
                if dist > 0.001 {
                    let mut vel = PhysicsBehavior::getForwardSpeed2D(w, physics).abs();
                    if vel < minVel(w) {
                        vel = minVel(w);
                    }
                    if vel > dist {
                        vel = dist;
                    }
                    dist = 1.0 / dist;
                    dx *= dist;
                    dy *= dist;
                    pos.x += dx * vel;
                    pos.y += dy * vel;
                }
            }
            setPosition(w, &pos)
        }
    }

    pub fn moveTowardsPositionTreads(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>, goalPos: &Coord3D, onPathDistToGoal: Real, mut desiredSpeed: Real) {
        let me = w.me();
        // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
        let bdt = damageState(w);
        let maxSpeed = self.getMaxSpeedForCondition(w, bdt);
        if desiredSpeed > maxSpeed {
            desiredSpeed = maxSpeed;
        }
        let maxAcceleration = self.getMaxAcceleration(w, bdt);
        // Locomotion for treaded vehicles, ie tanks.
        // Orient toward goal position
        let mut relAngle = 0.0;
        let rotating = self.rotateTowardsPosition(w, goalPos, &mut relAngle);
        w[physics].m_turning = rotating;
        // Modulate speed according to turning. The more we have to turn, the slower we go
        const QUAETERPI: Real = PI / 4.0;
        let mut angleCoeff = relAngle.abs() / QUAETERPI;
        if angleCoeff > 1.0 {
            angleCoeff = 1.0;
        }
        let dx = w[me].getPosition().x - goalPos.x;
        let dy = w[me].getPosition().y - goalPos.y;
        let mut goalSpeed = (1.0 - angleCoeff) * desiredSpeed;
        let actualSpeed = PhysicsBehavior::getForwardSpeed2D(w, physics);
        let slowDownTime = actualSpeed / self.getBraking(w);
        let slowDownDist = (actualSpeed / 1.5) * slowDownTime;
        // 0.05 is a double in the C++
        if (sqr(dx) + sqr(dy)) < sqr(2.0 * PATHFIND_CELL_SIZE_F) && angleCoeff as f64 > 0.05 {
            goalSpeed = actualSpeed * eachStep(w, 0.6);
        }
        if onPathDistToGoal < slowDownDist && !self.getFlag(LocoFlag::IS_BRAKING) && !self.getFlag(LocoFlag::NO_SLOW_DOWN_AS_APPROACHING_DEST) {
            self.setFlag(LocoFlag::IS_BRAKING, true);
            self.m_brakingFactor = 1.1;
        }
        if onPathDistToGoal > PATHFIND_CELL_SIZE_F && onPathDistToGoal > 2.0 * slowDownDist {
            self.setFlag(LocoFlag::IS_BRAKING, false);
        }
        if self.getFlag(LocoFlag::IS_BRAKING) {
            self.m_brakingFactor = slowDownDist / onPathDistToGoal;
            self.m_brakingFactor *= self.m_brakingFactor;
            if self.m_brakingFactor > MAX_BRAKING_FACTOR {
                self.m_brakingFactor = MAX_BRAKING_FACTOR;
            }
            if slowDownDist > onPathDistToGoal {
                goalSpeed = actualSpeed - self.getBraking(w);
                if goalSpeed < 0.0 {
                    goalSpeed = 0.0;
                }
            } else if slowDownDist > (onPathDistToGoal * 0.75) {
                goalSpeed = actualSpeed - (self.getBraking(w) / 2.0);
                if goalSpeed < 0.0 {
                    goalSpeed = 0.0;
                }
            } else {
                goalSpeed = actualSpeed;
            }
        }
        // Maintain goal speed
        let speedDelta = goalSpeed - actualSpeed;
        if speedDelta != 0.0 {
            let acceleration = if speedDelta > 0.0 { maxAcceleration } else { -self.m_brakingFactor * self.getBraking(w) };
            changeSpeed(w, physics, speedDelta, acceleration)
        }
    }

    pub fn moveTowardsPositionWheels(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>, goalPos: &Coord3D, onPathDistToGoal: Real, mut desiredSpeed: Real) {
        let me = w.me();
        let bdt = damageState(w);
        let maxSpeed = self.getMaxSpeedForCondition(w, bdt);
        let maxTurnRate = self.getMaxTurnRate(w, bdt);
        let maxAcceleration = self.getMaxAcceleration(w, bdt);
        // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
        if desiredSpeed > maxSpeed {
            desiredSpeed = maxSpeed;
        }
        // Locomotion for wheeled vehicles, ie trucks.
        // See if we are turning.  If so, use the min turn speed.
        let mut turnSpeed = self.template(w).m_minTurnSpeed;
        let angle = w[me].getOrientation();
        let mut desiredAngle = {
            let pos = w[me].getPosition();
            WWMath::Atan2(goalPos.y - pos.y, goalPos.x - pos.x)
        };
        let mut relAngle = stdAngleDiff(desiredAngle, angle);
        let mut moveBackwards = false;
        // Wheeled vehicles can only turn while moving, so make sure the turn speed is reasonable.
        if turnSpeed < (maxSpeed / 4.0) {
            turnSpeed = maxSpeed / 4.0;
        }
        let mut actualSpeed = PhysicsBehavior::getForwardSpeed2D(w, physics);
        let mut do3pointTurn = false;
        if actualSpeed == 0.0 {
            self.setFlag(LocoFlag::MOVING_BACKWARDS, false);
            if self.template(w).m_canMoveBackward && relAngle.abs() > (PI / 2.0) {
                self.setFlag(LocoFlag::MOVING_BACKWARDS, true);
                self.setFlag(LocoFlag::DOING_THREE_POINT_TURN, onPathDistToGoal > (5.0 * w[me].m_geometryInfo.m_majorRadius));
            }
        }
        if self.getFlag(LocoFlag::MOVING_BACKWARDS) {
            if relAngle.abs() < (PI / 2.0) {
                moveBackwards = false;
                self.setFlag(LocoFlag::MOVING_BACKWARDS, false);
            } else {
                moveBackwards = true;
                self.setFlag(LocoFlag::DOING_THREE_POINT_TURN, onPathDistToGoal > (5.0 * w[me].m_geometryInfo.m_majorRadius));
                do3pointTurn = self.getFlag(LocoFlag::DOING_THREE_POINT_TURN);
                if !do3pointTurn {
                    desiredAngle = stdAngleDiff(desiredAngle, PI);
                    relAngle = stdAngleDiff(desiredAngle, angle);
                }
            }
        }
        const SMALL_TURN: Real = PI / 20.0;
        if relAngle.abs() > SMALL_TURN {
            if desiredSpeed > turnSpeed {
                desiredSpeed = turnSpeed;
            }
        }
        let mut goalSpeed = desiredSpeed;
        if moveBackwards {
            actualSpeed = -actualSpeed;
        }
        let slowDownTime = (actualSpeed / self.getBraking(w)) + stepsPerFrame(w);
        let slowDownDist = ((actualSpeed / 1.5) * slowDownTime) + actualSpeed * stepsPerFrame(w);
        let mut effectiveSlowDownDist = slowDownDist;
        if effectiveSlowDownDist < PATHFIND_CELL_SIZE_F {
            effectiveSlowDownDist = PATHFIND_CELL_SIZE_F;
        }
        const FIFTEEN_DEGREES: Real = PI / 12.0;
        let PROJECT_FRAMES = stepsPerSecond(w) as Real / 2.0;
        if relAngle.abs() > FIFTEEN_DEGREES {
            // If we're turning more than 10 degrees, check & see if we're moving into "impassable territory"
            let distance = PROJECT_FRAMES * (goalSpeed + actualSpeed) / 2.0;
            let mut targetAngle = w[me].getOrientation();
            let mut turnFactor = ((goalSpeed + actualSpeed) / 2.0) / turnSpeed;
            if turnFactor > 1.0 {
                turnFactor = 1.0;
            }
            let turnAmount = PROJECT_FRAMES * turnFactor * maxTurnRate / 4.0;
            if relAngle < 0.0 {
                targetAngle -= turnAmount;
            } else {
                targetAngle += turnAmount;
            }
            let offset_x = Cos(targetAngle) * distance;
            let offset_y = Sin(targetAngle) * distance;
            let pos = *w[me].getPosition();
            let nextPos = Coord3D { x: pos.x + offset_x, y: pos.y + offset_y, z: pos.z };
            let halfPos = Coord3D { x: pos.x + (offset_x / 2.0), y: pos.y + (offset_y / 2.0), z: pos.z };
            if !Pathfinder_validMovementTerrain(w, w[me].m_layer, self, &halfPos) || !Pathfinder_validMovementTerrain(w, w[me].m_layer, self, &nextPos) {
                let rotating = self.rotateTowardsPosition(w, goalPos, &mut 0.0);
                w[physics].m_turning = rotating;
                // apply a zero force to object so that it acts "driven"
                PhysicsBehavior::applyMotiveForce(w, physics, &Coord3D::default());
                return;
            }
        }
        if onPathDistToGoal < effectiveSlowDownDist && !self.getFlag(LocoFlag::IS_BRAKING) && !self.getFlag(LocoFlag::NO_SLOW_DOWN_AS_APPROACHING_DEST) {
            self.setFlag(LocoFlag::IS_BRAKING, true);
            self.m_brakingFactor = 1.1;
        }
        if onPathDistToGoal > PATHFIND_CELL_SIZE_F && onPathDistToGoal > 2.0 * slowDownDist {
            self.setFlag(LocoFlag::IS_BRAKING, false);
        }
        if onPathDistToGoal > DONUT_DISTANCE {
            self.m_donutTimer = donutTime(w);
        } else {
            if self.m_donutTimer < w.getFrame() {
                self.setFlag(LocoFlag::IS_BRAKING, true);
            }
        }
        if self.getFlag(LocoFlag::IS_BRAKING) {
            // The C++ computes it as for treads first, and then throws that away.
            self.m_brakingFactor = 1.0;
            if slowDownDist > onPathDistToGoal {
                goalSpeed = actualSpeed - self.getBraking(w);
                if goalSpeed < 0.0 {
                    goalSpeed = 0.0;
                }
            } else if slowDownDist > (onPathDistToGoal * 0.75) {
                goalSpeed = actualSpeed - (self.getBraking(w) / 2.0);
                if goalSpeed < 0.0 {
                    goalSpeed = 0.0;
                }
            } else {
                goalSpeed = actualSpeed;
            }
        }
        // Wheeled can only turn while moving.
        let mut turnFactor = actualSpeed / turnSpeed;
        if turnFactor < 0.0 {
            turnFactor = -turnFactor;
        }
        if turnFactor > 1.0 {
            turnFactor = 1.0;
        }
        let turnAmount = turnFactor * maxTurnRate;
        let rotating = if moveBackwards && !do3pointTurn {
            let mut backwardPos = *w[me].getPosition();
            backwardPos.x += -(goalPos.x - w[me].getPosition().x);
            backwardPos.y += -(goalPos.y - w[me].getPosition().y);
            self.rotateObjAroundLocoPivot(w, &backwardPos, turnAmount, &mut 0.0)
        } else {
            self.rotateObjAroundLocoPivot(w, goalPos, turnAmount, &mut 0.0)
        };
        w[physics].m_turning = rotating;
        // Maintain goal speed
        let mut speedDelta = goalSpeed - actualSpeed;
        if moveBackwards {
            speedDelta = -goalSpeed + actualSpeed;
        }
        if speedDelta != 0.0 {
            let acceleration = if moveBackwards {
                if speedDelta < 0.0 { -maxAcceleration } else { self.m_brakingFactor * self.getBraking(w) }
            } else {
                if speedDelta > 0.0 { maxAcceleration } else { -self.m_brakingFactor * self.getBraking(w) }
            };
            changeSpeed(w, physics, speedDelta, acceleration)
        }
    }

    /// Somehow, we have gotten to an invalid location: true if it pushes us towards a legal one.
    pub fn fixInvalidPosition(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>) -> bool {
        let me = w.me();
        if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_DOZER) {
            // don't fix him.
            return false;
        }
        let (mut dx, mut dy) = (0.0, 0.0);
        for j in -1..2 {
            for i in -1..2 {
                let mut thePos = *w[me].getPosition();
                thePos.x += i as Real * PATHFIND_CELL_SIZE_F;
                thePos.y += j as Real * PATHFIND_CELL_SIZE_F;
                if !Pathfinder_validMovementTerrain(w, w[me].m_layer, self, &thePos) {
                    dx -= i as Real;
                    dy -= j as Real
                }
            }
        }
        if dx == 0.0 && dy == 0.0 {
            return false;
        }
        let mass = PhysicsBehavior::getMass(w, physics);
        let push = perStep(w, mass);
        let correction = Coord3D { x: dx * push / 5.0, y: dy * push / 5.0, z: 0.0 };
        let mut correctionNormalized = correction;
        correctionNormalized.normalize();
        // Kill current velocity in the direction of the correction.
        let velocity = w[physics].m_vel;
        let mut dot = velocity.x * correctionNormalized.x + velocity.y * correctionNormalized.y;
        if dot > perStep(w, 0.25) {
            // It was already leaving.
            return false;
        }
        // Kill current accel
        if dot < 0.0 {
            dot = WWMath::Sqrt(-dot);
            correctionNormalized.x *= dot * mass;
            correctionNormalized.y *= dot * mass;
            PhysicsBehavior::applyMotiveForce(w, physics, &correctionNormalized)
        }
        // apply correction.
        PhysicsBehavior::applyMotiveForce(w, physics, &correction);
        true
    }

    /// And the time to travel that distance.
    pub fn calcMinTurnRadius(&self, w: &W, condition: BodyDamageType) -> (Real, Real) {
        let minSpeed = self.template(w).m_minSpeed; // in dist/frame
        let maxTurnRate = self.getMaxTurnRate(w, condition); // in rads/frame
        // our minimum circumference will be like so:
        // Real minTurnCircum = maxSpeed * (2*PI / maxTurnRate);
        // so therefore our minimum turn radius is:
        // Real minTurnRadius = minTurnCircum / 2*PI;
        // so we just eliminate the middleman:
        // if we can't turn, return a huge-but-finite radius rather than NAN...
        let minTurnRadius = if maxTurnRate > 0.0 { minSpeed / maxTurnRate } else { BIGNUM };
        (minTurnRadius, if minSpeed > 0.0 { minTurnRadius / minSpeed } else { 0.0 })
    }

    pub fn moveTowardsPositionLegs(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>, goalPos: &Coord3D, onPathDistToGoal: Real, mut desiredSpeed: Real) {
        let me = w.me();
        if self.template(w).m_downhillOnly && w[me].getPosition().z < goalPos.z {
            return;
        }
        let maxAcceleration = self.getMaxAcceleration(w, damageState(w));
        // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
        let maxSpeed = self.getMaxSpeedForCondition(w, damageState(w));
        if desiredSpeed > maxSpeed {
            desiredSpeed = maxSpeed;
        }
        // Locomotion for infantry.
        // Orient toward goal position
        let actualSpeed = PhysicsBehavior::getForwardSpeed2D(w, physics);
        let angle = w[me].getOrientation();
        let mut desiredAngle = {
            let pos = w[me].getPosition();
            WWMath::Atan2(goalPos.y - pos.y, goalPos.x - pos.x)
        };
        if self.template(w).m_wanderWidthFactor != 0.0 {
            let angleLimit = (PI / 8.0) * self.template(w).m_wanderWidthFactor;
            // This is the wander offline code - it forces the desired angle away from the goal, so we wander back & forth.  jba.
            if self.getFlag(LocoFlag::OFFSET_INCREASING) {
                self.m_angleOffset += self.m_offsetIncrement * actualSpeed;
                if self.m_angleOffset > angleLimit {
                    self.setFlag(LocoFlag::OFFSET_INCREASING, false);
                }
            } else {
                self.m_angleOffset -= self.m_offsetIncrement * actualSpeed;
                if self.m_angleOffset < -angleLimit {
                    self.setFlag(LocoFlag::OFFSET_INCREASING, true);
                }
            }
            desiredAngle = normalizeAngle(desiredAngle + self.m_angleOffset);
        }
        let relAngle = stdAngleDiff(desiredAngle, angle);
        self.locoUpdate_moveTowardsAngle(w, desiredAngle);
        // Modulate speed according to turning. The more we have to turn, the slower we go
        const QUARTERPI: Real = PI / 4.0;
        let mut angleCoeff = relAngle.abs() / QUARTERPI;
        if angleCoeff > 1.0 {
            angleCoeff = 1.0;
        }
        let mut goalSpeed = (1.0 - angleCoeff) * desiredSpeed;
        let slowDownDist = calcSlowDownDist(actualSpeed, self.template(w).m_minSpeed, self.getBraking(w));
        if onPathDistToGoal < slowDownDist && !self.getFlag(LocoFlag::NO_SLOW_DOWN_AS_APPROACHING_DEST) {
            goalSpeed = self.template(w).m_minSpeed;
        }
        // Maintain goal speed
        let speedDelta = goalSpeed - actualSpeed;
        if speedDelta != 0.0 {
            let acceleration = if speedDelta > 0.0 { maxAcceleration } else { -self.getBraking(w) };
            changeSpeed(w, physics, speedDelta, acceleration)
        }
    }

    pub fn moveTowardsPositionClimb(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>, goalPos: &Coord3D, onPathDistToGoal: Real, mut desiredSpeed: Real) {
        let me = w.me();
        let maxAcceleration = self.getMaxAcceleration(w, damageState(w));
        // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
        let maxSpeed = self.getMaxSpeedForCondition(w, damageState(w));
        if desiredSpeed > maxSpeed {
            desiredSpeed = maxSpeed;
        }
        // Locomotion for climbing infantry.
        let mut moveBackwards = false;
        let pos = *w[me].getPosition();
        let dz = pos.z - goalPos.z;
        if (dz * dz) > sqr(PATHFIND_CELL_SIZE_F) {
            self.setFlag(LocoFlag::CLIMBING, true);
        }
        if dz.abs() < 1.0 {
            self.setFlag(LocoFlag::CLIMBING, false);
        }
        if self.getFlag(LocoFlag::CLIMBING) {
            let mut delta = *goalPos;
            delta.x -= pos.x;
            delta.y -= pos.y;
            delta.z = 0.0;
            delta.normalize();
            delta.x += pos.x;
            delta.y += pos.y;
            delta.z = TerrainLogic_getLayerHeight(w, delta.x, delta.y, PathfindLayerEnum::LAYER_GROUND);
            // 0.1 is a double in the C++, and so is the difference
            if (delta.z as f64) < ((pos.z as f64) - 0.1) {
                moveBackwards = true;
            }
            let mut groundSlope = (delta.z - pos.z).abs();
            if groundSlope < 1.0 {
                groundSlope = 1.0;
            }
            if groundSlope > 1.0 {
                desiredSpeed /= groundSlope * 4.0;
            }
        }
        self.setFlag(LocoFlag::MOVING_BACKWARDS, moveBackwards);
        // Orient toward goal position
        let angle = w[me].getOrientation();
        let mut desiredAngle = {
            let pos = w[me].getPosition();
            WWMath::Atan2(goalPos.y - pos.y, goalPos.x - pos.x)
        };
        let mut relAngle = stdAngleDiff(desiredAngle, angle);
        if moveBackwards {
            desiredAngle = stdAngleDiff(desiredAngle, PI);
            relAngle = stdAngleDiff(desiredAngle, angle);
        }
        self.locoUpdate_moveTowardsAngle(w, desiredAngle);
        // Modulate speed according to turning. The more we have to turn, the slower we go
        const QUARTERPI: Real = PI / 4.0;
        let mut angleCoeff = relAngle.abs() / QUARTERPI;
        if angleCoeff > 1.0 {
            angleCoeff = 1.0;
        }
        let mut goalSpeed = (1.0 - angleCoeff) * desiredSpeed;
        let mut actualSpeed = PhysicsBehavior::getForwardSpeed2D(w, physics);
        if moveBackwards {
            actualSpeed = -actualSpeed;
        }
        let slowDownDist = calcSlowDownDist(actualSpeed, self.template(w).m_minSpeed, self.getBraking(w));
        if onPathDistToGoal < slowDownDist && !self.getFlag(LocoFlag::NO_SLOW_DOWN_AS_APPROACHING_DEST) {
            goalSpeed = self.template(w).m_minSpeed;
        }
        // Maintain goal speed
        let mut speedDelta = goalSpeed - actualSpeed;
        if moveBackwards {
            speedDelta = -goalSpeed + actualSpeed;
        }
        if speedDelta != 0.0 {
            let acceleration = if moveBackwards {
                if speedDelta < 0.0 { -maxAcceleration } else { self.getBraking(w) }
            } else {
                if speedDelta > 0.0 { maxAcceleration } else { -self.getBraking(w) }
            };
            changeSpeed(w, physics, speedDelta, acceleration)
        }
    }

    pub fn moveTowardsPositionWings(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>, goalPos: &Coord3D, onPathDistToGoal: Real, desiredSpeed: Real) {
        // handle the 2D component.
        self.moveTowardsPositionOther(w, physics, goalPos, onPathDistToGoal, desiredSpeed);
    }

    pub fn moveTowardsPositionHover(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>, goalPos: &Coord3D, onPathDistToGoal: Real, desiredSpeed: Real) {
        let me = w.me();
        // handle the 2D component.
        self.moveTowardsPositionOther(w, physics, goalPos, onPathDistToGoal, desiredSpeed);
        // Only hover locomotors care about their OverWater special effects.  (OverWater also affects speed, so this is not a client thing)
        let newPosition = *w[me].getPosition();
        if TerrainLogic_isUnderwater(w, newPosition.x, newPosition.y).is_some() {
            if !self.getFlag(LocoFlag::OVER_WATER) {
                // Change my model condition because I used to not be over water, but now I am
                self.setFlag(LocoFlag::OVER_WATER, true);
                w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_OVER_WATER, true)
            }
        } else {
            if self.getFlag(LocoFlag::OVER_WATER) {
                // Here, I was, but now I'm not
                self.setFlag(LocoFlag::OVER_WATER, false);
                w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_OVER_WATER, false)
            }
        }
    }

    pub fn moveTowardsPositionThrust(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>, goalPos: &Coord3D, onPathDistToGoal: Real, mut desiredSpeed: Real) {
        let me = w.me();
        let bdt = damageState(w);
        let mut maxForwardSpeed = self.getMaxSpeedForCondition(w, bdt);
        desiredSpeed = clamp(self.template(w).m_minSpeed, desiredSpeed, maxForwardSpeed);
        let actualForwardSpeed = PhysicsBehavior::getForwardSpeed3D(w, physics);
        if self.getBraking(w) > 0.0 {
            let slowDownDist = calcSlowDownDist(actualForwardSpeed, self.template(w).m_minSpeed, self.getBraking(w));
            if onPathDistToGoal < slowDownDist && !self.getFlag(LocoFlag::NO_SLOW_DOWN_AS_APPROACHING_DEST) {
                desiredSpeed = self.template(w).m_minSpeed;
            }
        }
        let mut localGoalPos = *goalPos;
        // out of the handleBehaviorZ() function
        let pos = *w[me].getPosition();
        if self.m_preferredHeight != 0.0 && !self.getFlag(LocoFlag::PRECISE_Z_POS) {
            // If we have a preferred flight height, and we haven't been told explicitly to ignore it...
            let surfaceHt = self.getSurfaceHtAtPt(w, pos.x, pos.y);
            localGoalPos.z = self.m_preferredHeight + surfaceHt;
            let mut delta = localGoalPos.z - pos.z;
            delta *= self.heightDamping(w);
            localGoalPos.z = pos.z + delta;
        }
        let forwardDir = w[me].getTransformMatrix().Get_X_Vector();
        // Maintain goal speed
        let forwardSpeedDelta = desiredSpeed - actualForwardSpeed;
        let maxAccel = if forwardSpeedDelta > 0.0 || self.getBraking(w) == 0.0 { self.getMaxAcceleration(w, bdt) } else { -self.getBraking(w) };
        let mut maxTurnRate = self.getMaxTurnRate(w, bdt);
        // what direction do we need to thrust in, in order to reach the goalpos?
        let desiredThrustDir = calcDirectionToApplyThrust(w, physics, &localGoalPos, maxAccel);
        // we might not be able to thrust in that dir, so thrust as closely as we can
        let maxThrustAngle = if maxTurnRate > 0.0 { self.template(w).m_maxThrustAngle } else { 0.0 };
        let (thrustDir, thrustAngle) = tryToRotateVector3D(maxThrustAngle, &forwardDir, &desiredThrustDir);
        // note that we are trying to orient in the direction of our vel, not the dir of our thrust.
        if !isNearlyZero(w[physics].getVelocityMagnitude()) {
            let mut vel = vector(&w[physics].m_vel);
            let mut adjust = true;
            if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_BRAKING) {
                // align to target, cause that's where we're going anyway.
                vel = Vector3 { X: goalPos.x - pos.x, Y: goalPos.y - pos.y, Z: goalPos.z - pos.z };
                if isNearlyZero((sqr(vel.X) + sqr(vel.Y)) + sqr(vel.Z)) {
                    // we are at target.
                    adjust = false;
                }
                maxTurnRate *= 3.0;
            }
            if adjust {
                tryToOrientInThisDirection3D(w, maxTurnRate, &vel);
            }
        }
        if forwardSpeedDelta != 0.0 || thrustAngle != 0.0 {
            if maxForwardSpeed <= 0.0 {
                maxForwardSpeed = 0.01;
            }
            let damping = clamp(0.0, maxAccel / maxForwardSpeed, 1.0);
            let curVel = w[physics].m_vel;
            let accelVec_X = (thrustDir.X * maxAccel) - (curVel.x * damping);
            let accelVec_Y = (thrustDir.Y * maxAccel) - (curVel.y * damping);
            let accelVec_Z = (thrustDir.Z * maxAccel) - (curVel.z * damping);
            let mass = PhysicsBehavior::getMass(w, physics);
            let force = Coord3D { x: mass * accelVec_X, y: mass * accelVec_Y, z: mass * accelVec_Z };
            // apply forces to object
            PhysicsBehavior::applyMotiveForce(w, physics, &force)
        }
    }

    fn getSurfaceHtAtPt(&self, w: &W, x: Real, y: Real) -> Real {
        let ht = TerrainLogic_isUnderwater(w, x, y).unwrap_or_else(|| TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND));
        if ht < self.m_leastSurface { self.m_leastSurface } else { ht }
    }

    pub fn calcLiftToUseAtPt(&self, w: &W, physics: Mine<PhysicsBehavior>, curZ: Real, preferredHeight: Real) -> Real {
        let bdt = damageState(w);
        let maxGrossLift = self.getMaxLift(w, bdt);
        let mut maxNetLift = maxGrossLift + rules(w).TheGlobalData.m_gravity;
        if maxNetLift < 0.0 {
            maxNetLift = 0.0;
        }
        let curVelZ = w[physics].m_vel.z;
        // With the long steps of macro mode what follows swings higher each time. There it is where it wants to be with the next step, as far as it can climb in one.
        if w.isMacro() {
            let (way, most) = (preferredHeight - curZ, self.template(w).m_speedLimitZ);
            let way = if way > most {
                most
            } else if way < -most {
                -most
            } else {
                way
            };
            return way - curVelZ - rules(w).TheGlobalData.m_gravity;
        }
        // going down, braking is limited by net lift; going up, braking is limited by gravity
        let maxAccel = if self.getFlag(LocoFlag::ULTRA_ACCURATE) {
            if curVelZ < 0.0 { 2.0 * maxNetLift } else { -2.0 * maxNetLift }
        } else {
            if curVelZ < 0.0 { maxNetLift } else { rules(w).TheGlobalData.m_gravity }
        };
        // see how far we need to slow to dead stop, given max braking
        let desiredAccel;
        let TINY_ACCEL = 0.001;
        if maxAccel.abs() > TINY_ACCEL {
            let deltaZ = preferredHeight - curZ;
            // calc how far it will take for us to go from cur speed to zero speed, at max accel.
            // Real brakeDist = calcSlowDownDist(curVelZ, 0, maxAccel);
            // in theory, the above is the correct calculation, but in practice,
            // doesn't work in some situations (eg, opening of USA01 map). Why, I dunno.
            // But for now I have gone back to the old, looks-incorrect-to-me-but-works calc. (srj)
            let brakeDist = sqr(curVelZ) / maxAccel.abs();
            if brakeDist.abs() > deltaZ.abs() {
                // if the dist-to-accel (or dist-to-brake) is further than the dist-to-go,
                // use the max accel.
                desiredAccel = maxAccel;
            } else if curVelZ.abs() > self.template(w).m_speedLimitZ {
                // or, if we're going too fast, limit it here.
                desiredAccel = self.template(w).m_speedLimitZ - curVelZ;
            } else {
                // ok, figure out the correct accel to use to get us there at zero.
                // dz = v t + 0.5 a t^2
                // thus
                // a = 2(dz - v t)/t^2
                // and
                // t = (-v +- sqrt(v*v + 2*a*dz))/a
                // but if we assume t=1, then
                // a=2(dz-v)
                // then, plug it back in and see if t is really 1...
                desiredAccel = 2.0 * (deltaZ - curVelZ);
            }
        } else {
            desiredAccel = 0.0;
        }
        let mut liftToUse = desiredAccel - rules(w).TheGlobalData.m_gravity;
        if self.getFlag(LocoFlag::ULTRA_ACCURATE) {
            // in ultra-accurate mode, we allow cheating.
            let UP_FACTOR = 3.0;
            if liftToUse > (UP_FACTOR * maxGrossLift) {
                liftToUse = UP_FACTOR * maxGrossLift;
            } else if liftToUse < -maxGrossLift {
                liftToUse = -maxGrossLift;
            }
        } else {
            if liftToUse > maxGrossLift {
                liftToUse = maxGrossLift;
            } else if liftToUse < 0.0 {
                liftToUse = 0.0;
            }
        }
        liftToUse
    }

    pub fn rotateObjAroundLocoPivot(&mut self, w: &mut W, goalPos: &Coord3D, maxTurnRate: Real, relAngle: &mut Real) -> PhysicsTurningType {
        let me = w.me();
        let angle = w[me].getOrientation();
        let mut offset = self.template(w).m_turnPivotOffset;
        let turn;
        if self.getFlag(LocoFlag::IS_BRAKING) {
            offset = 0.0;
        }
        // Rotating about pivot moves the object, and can make us miss our goal, so it is disabled.  jba.
        if offset != 0.0 {
            let radius = w[me].m_geometryInfo.m_boundingCircleRadius;
            let turnPointOffset = offset * radius;
            let mut turnPos = *w[me].getPosition();
            let dir = w[me].getUnitDirectionVector2D();
            turnPos.x += dir.x * turnPointOffset;
            turnPos.y += dir.y * turnPointOffset;
            let dx = goalPos.x - turnPos.x;
            let dy = goalPos.y - turnPos.y;
            // If we are very close to the goal, we twitch due to rounding error.  So just return. jba.
            if dx.abs() < 0.1 && dy.abs() < 0.1 {
                return PhysicsTurningType::TURN_NONE;
            }
            let desiredAngle = WWMath::Atan2(dy, dx);
            let mut amount = stdAngleDiff(desiredAngle, angle);
            *relAngle = amount;
            if amount > maxTurnRate {
                amount = maxTurnRate;
                turn = PhysicsTurningType::TURN_POSITIVE;
            } else if amount < -maxTurnRate {
                amount = -maxTurnRate;
                turn = PhysicsTurningType::TURN_NEGATIVE;
            } else {
                turn = PhysicsTurningType::TURN_NONE;
            }
            // / @todo srj -- there's probably a more efficient & more direct way to do this. find it.
            let mut tmp = Matrix3D::default();
            tmp.Make_Identity();
            tmp.Translate(turnPos.x, turnPos.y, 0.0);
            tmp.In_Place_Pre_Rotate_Z(amount);
            tmp.Translate(-turnPos.x, -turnPos.y, 0.0);
            let mtx = tmp * *w[me].getTransformMatrix();
            setTransformMatrix(w, &mtx)
        } else {
            let desiredAngle: Real = {
                let pos = w[me].getPosition();
                WWMath::Atan2(goalPos.y - pos.y, goalPos.x - pos.x)
            };
            let mut amount = stdAngleDiff(desiredAngle, angle);
            *relAngle = amount;
            if amount > maxTurnRate {
                amount = maxTurnRate;
                turn = PhysicsTurningType::TURN_POSITIVE;
            } else if amount < -maxTurnRate {
                amount = -maxTurnRate;
                turn = PhysicsTurningType::TURN_NEGATIVE;
            } else {
                turn = PhysicsTurningType::TURN_NONE;
            }
            setOrientation(w, normalizeAngle(angle + amount))
        }
        turn
    }

    pub fn handleBehaviorZ(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>, goalPos: &Coord3D) -> bool {
        let me = w.me();
        let requiresConstantCalling;
        // keep the agent aligned on the terrain
        match self.template(w).m_behaviorZ {
            LocomotorBehaviorZ::Z_NO_Z_MOTIVE_FORCE => {
                // nothing to do.
                requiresConstantCalling = false;
            }
            LocomotorBehaviorZ::Z_SEA_LEVEL => {
                requiresConstantCalling = true;
                if !w[me].isDisabledByType(DisabledType::DISABLED_HELD) {
                    let mut pos = *w[me].getPosition();
                    if let Some(waterZ) = TerrainLogic_isUnderwater(w, pos.x, pos.y) {
                        pos.z = waterZ;
                    } else {
                        pos.z = TerrainLogic_getLayerHeight(w, pos.x, pos.y, w[me].m_layer);
                    }
                    setPosition(w, &pos)
                }
            }
            LocomotorBehaviorZ::Z_FIXED_SURFACE_RELATIVE_HEIGHT | LocomotorBehaviorZ::Z_FIXED_ABSOLUTE_HEIGHT => {
                requiresConstantCalling = true;
                let mut pos = *w[me].getPosition();
                let surfaceRel = self.template(w).m_behaviorZ == LocomotorBehaviorZ::Z_FIXED_SURFACE_RELATIVE_HEIGHT;
                let surfaceHt = if surfaceRel { self.getSurfaceHtAtPt(w, pos.x, pos.y) } else { 0.0 };
                pos.z = self.m_preferredHeight + (if surfaceRel { surfaceHt } else { 0.0 });
                setPosition(w, &pos)
            }
            LocomotorBehaviorZ::Z_RELATIVE_TO_GROUND_AND_BUILDINGS => {
                requiresConstantCalling = true;
                // srj sez: use getGroundOrStructureHeight(), because someday it will cache building heights...
                let mut pos = *w[me].getPosition();
                let surfaceHt = PartitionManager_getGroundOrStructureHeight(w, pos.x, pos.y);
                pos.z = self.m_preferredHeight + surfaceHt;
                setPosition(w, &pos)
            }
            LocomotorBehaviorZ::Z_SMOOTH_RELATIVE_TO_HIGHEST_LAYER => {
                requiresConstantCalling = true;
                if self.m_preferredHeight != 0.0 || self.getFlag(LocoFlag::PRECISE_Z_POS) {
                    let pos = *w[me].getPosition();
                    // srj sez: if we aren't on the ground, never find the ground layer
                    let mut layerAtDest: PathfindLayerEnum = w[me].m_layer;
                    if layerAtDest == PathfindLayerEnum::LAYER_GROUND {
                        layerAtDest = TerrainLogic_getHighestLayerForDestination(w, &pos);
                    }
                    // return the height, even if off the edge of the bridge proper.
                    let surfaceHt = TerrainLogic_getLayerHeightUnclipped(w, pos.x, pos.y, layerAtDest);
                    let mut preferredHeight = self.m_preferredHeight + surfaceHt;
                    if self.getFlag(LocoFlag::PRECISE_Z_POS) {
                        preferredHeight = goalPos.z;
                    }
                    let mut delta = preferredHeight - pos.z;
                    delta *= self.heightDamping(w);
                    preferredHeight = pos.z + delta;
                    let liftToUse = self.calcLiftToUseAtPt(w, physics, pos.z, preferredHeight);
                    if liftToUse != 0.0 {
                        let force = Coord3D { x: 0.0, y: 0.0, z: liftToUse * PhysicsBehavior::getMass(w, physics) };
                        PhysicsBehavior::applyMotiveForce(w, physics, &force)
                    }
                }
            }
            LocomotorBehaviorZ::Z_SURFACE_RELATIVE_HEIGHT | LocomotorBehaviorZ::Z_ABSOLUTE_HEIGHT => {
                requiresConstantCalling = true;
                if self.m_preferredHeight != 0.0 || self.getFlag(LocoFlag::PRECISE_Z_POS) {
                    let pos = *w[me].getPosition();
                    let surfaceRel = self.template(w).m_behaviorZ == LocomotorBehaviorZ::Z_SURFACE_RELATIVE_HEIGHT;
                    let surfaceHt = if surfaceRel { self.getSurfaceHtAtPt(w, pos.x, pos.y) } else { 0.0 };
                    let mut preferredHeight = self.m_preferredHeight + (if surfaceRel { surfaceHt } else { 0.0 });
                    if self.getFlag(LocoFlag::PRECISE_Z_POS) {
                        preferredHeight = goalPos.z;
                    }
                    let mut delta = preferredHeight - pos.z;
                    delta *= self.heightDamping(w);
                    preferredHeight = pos.z + delta;
                    let liftToUse = self.calcLiftToUseAtPt(w, physics, pos.z, preferredHeight);
                    if liftToUse != 0.0 {
                        let force = Coord3D { x: 0.0, y: 0.0, z: liftToUse * PhysicsBehavior::getMass(w, physics) };
                        PhysicsBehavior::applyMotiveForce(w, physics, &force)
                    }
                }
            }
            _ => requiresConstantCalling = true,
        }
        requiresConstantCalling
    }

    pub fn moveTowardsPositionOther(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>, goalPos: &Coord3D, onPathDistToGoal: Real, mut desiredSpeed: Real) {
        let me = w.me();
        let bdt = damageState(w);
        let maxAcceleration = self.getMaxAcceleration(w, bdt);
        // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
        let maxSpeed = self.getMaxSpeedForCondition(w, bdt);
        if desiredSpeed > maxSpeed {
            desiredSpeed = maxSpeed;
        }
        let mut goalSpeed = desiredSpeed;
        let actualSpeed = PhysicsBehavior::getForwardSpeed2D(w, physics);
        // Locomotion for other things, ie don't know what it is jba :)
        // Orient toward goal position
        // exception: if very close (ie, we could get there in 2 frames or less),
        // and ULTRA_ACCURATE, just slide into place
        let pos = *w[me].getPosition();
        let mut dirToApplyForce = w[me].getUnitDirectionVector2D();
        if self.getFlag(LocoFlag::ULTRA_ACCURATE)
            && (goalPos.y - pos.y).abs() <= (goalSpeed * self.template(w).m_ultraAccurateSlideIntoPlaceFactor)
            && (goalPos.x - pos.x).abs() <= (goalSpeed * self.template(w).m_ultraAccurateSlideIntoPlaceFactor)
        {
            // don't turn, just slide in the right direction
            w[physics].m_turning = PhysicsTurningType::TURN_NONE;
            dirToApplyForce.x = goalPos.x - pos.x;
            dirToApplyForce.y = goalPos.y - pos.y;
            dirToApplyForce.z = 0.0;
            dirToApplyForce.normalize();
        } else {
            let rotating = self.rotateTowardsPosition(w, goalPos, &mut 0.0);
            w[physics].m_turning = rotating;
        }
        if !self.getFlag(LocoFlag::NO_SLOW_DOWN_AS_APPROACHING_DEST) {
            let slowDownDist = calcSlowDownDist(actualSpeed, self.template(w).m_minSpeed, self.getBraking(w));
            if onPathDistToGoal < slowDownDist {
                goalSpeed = self.template(w).m_minSpeed;
            }
        }
        // Maintain goal speed
        let speedDelta = goalSpeed - actualSpeed;
        if speedDelta != 0.0 {
            let acceleration = if speedDelta > 0.0 { maxAcceleration } else { -self.getBraking(w) };
            changeSpeedTowards(w, physics, speedDelta, acceleration, &dirToApplyForce)
        }
    }

    pub fn locoUpdate_maintainCurrentPosition(&mut self, w: &mut W) -> bool {
        let me = w.me();
        if !self.getFlag(LocoFlag::MAINTAIN_POS_IS_VALID) {
            self.m_maintainPos = *w[me].getPosition();
            self.setFlag(LocoFlag::MAINTAIN_POS_IS_VALID, true);
        }
        self.m_donutTimer = donutTime(w);
        self.setFlag(LocoFlag::IS_BRAKING, false);
        let Some(physics) = myPhysics(w) else { return true };
        let mut requiresConstantCalling;
        match self.template(w).m_appearance {
            LocomotorAppearance::LOCO_THRUST => {
                self.maintainCurrentPositionThrust(w, physics);
                requiresConstantCalling = true;
            }
            LocomotorAppearance::LOCO_LEGS_TWO => {
                self.maintainCurrentPositionLegs(w, physics);
                requiresConstantCalling = false;
            }
            LocomotorAppearance::LOCO_CLIMBER => {
                self.maintainCurrentPositionLegs(w, physics);
                requiresConstantCalling = false;
            }
            LocomotorAppearance::LOCO_WHEELS_FOUR | LocomotorAppearance::LOCO_MOTORCYCLE => {
                self.maintainCurrentPositionWheels(w, physics);
                requiresConstantCalling = false;
            }
            LocomotorAppearance::LOCO_TREADS => {
                self.maintainCurrentPositionTreads(w, physics);
                requiresConstantCalling = false;
            }
            LocomotorAppearance::LOCO_HOVER => {
                self.maintainCurrentPositionHover(w, physics);
                requiresConstantCalling = true;
            }
            LocomotorAppearance::LOCO_WINGS => {
                self.maintainCurrentPositionWings(w, physics);
                requiresConstantCalling = true;
            }
            _ => {
                self.maintainCurrentPositionOther(w, physics);
                requiresConstantCalling = true;
            }
        }
        // but we do need to do this even if not moving, for hovering/Thrusting things.
        let maintainPos = self.m_maintainPos;
        if self.handleBehaviorZ(w, physics, &maintainPos) {
            requiresConstantCalling = true;
        }
        requiresConstantCalling
    }

    pub fn maintainCurrentPositionThrust(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>) {
        let (maintainPos, minSpeed) = (self.m_maintainPos, self.template(w).m_minSpeed);
        self.moveTowardsPositionThrust(w, physics, &maintainPos, 0.0, minSpeed)
    }

    pub fn maintainCurrentPositionWings(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>) {
        let me = w.me();
        w[physics].m_turning = PhysicsTurningType::TURN_NONE;
        // no need to stop something that isn't moving (or is just sitting on the ground)
        if w[physics].isMotive(w.getFrame()) && Object::isAboveTerrain(w, me.idx()) {
            // aim for the spot on the opposite side of the circle.
            let bdt = damageState(w);
            let mut turnRadius = self.template(w).m_circlingRadius;
            if turnRadius == 0.0 {
                turnRadius = self.calcMinTurnRadius(w, bdt).0;
            }
            // find the direction towards our "maintain pos"
            let pos = *w[me].getPosition();
            let dx = self.m_maintainPos.x - pos.x;
            let dy = self.m_maintainPos.y - pos.y;
            let mut angleTowardMaintainPos = if isNearlyZero(dx) && isNearlyZero(dy) { w[me].getOrientation() } else { WWMath::Atan2(dy, dx) };
            let mut aimDir = PI - (PI / 8.0);
            if turnRadius < 0.0 {
                turnRadius = -turnRadius;
                aimDir = -aimDir;
            }
            angleTowardMaintainPos += aimDir;
            // project a spot "radius" dist away from it, in that dir
            let mut desiredPos = self.m_maintainPos;
            desiredPos.x += Cos(angleTowardMaintainPos) * turnRadius;
            desiredPos.y += Sin(angleTowardMaintainPos) * turnRadius;
            let minSpeed = self.template(w).m_minSpeed;
            self.moveTowardsPositionWings(w, physics, &desiredPos, 0.0, minSpeed)
        }
    }

    pub fn maintainCurrentPositionHover(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>) {
        w[physics].m_turning = PhysicsTurningType::TURN_NONE;
        // no need to stop something that isn't moving.
        if w[physics].isMotive(w.getFrame()) {
            let bdt = damageState(w);
            let maxAcceleration = self.getMaxAcceleration(w, bdt);
            let actualSpeed = PhysicsBehavior::getForwardSpeed2D(w, physics);
            // Stop
            let minSpeed = clamp(1e-10, self.template(w).m_minSpeed, Real::MAX);
            let speedDelta = minSpeed - actualSpeed;
            if speedDelta.abs() > minSpeed {
                let acceleration = if speedDelta > 0.0 { maxAcceleration } else { -self.getBraking(w) };
                changeSpeed(w, physics, speedDelta, acceleration)
            }
        }
    }

    pub fn maintainCurrentPositionOther(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>) {
        w[physics].m_turning = PhysicsTurningType::TURN_NONE;
        // no need to stop something that isn't moving.
        if w[physics].isMotive(w.getFrame()) {
            w[physics].scrubVelocity2D(0.0);
        }
    }

    pub fn maintainCurrentPositionLegs(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>) {
        self.maintainCurrentPositionOther(w, physics);
    }

    pub fn maintainCurrentPositionWheels(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>) {
        self.maintainCurrentPositionOther(w, physics);
    }

    pub fn maintainCurrentPositionTreads(&mut self, w: &mut W, physics: Mine<PhysicsBehavior>) {
        self.maintainCurrentPositionOther(w, physics);
    }
}
