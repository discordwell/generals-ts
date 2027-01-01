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

//! Translated to Rust and changed: of PhysicsUpdate.cpp what two do to each other that touch: they push each other away, go over each other, or wait.
//!
//! Each of the two has his own turn and writes only to himself. What the other one suffers is a deed.

use crate::PhysicsBehaviorMembers;
use crate::physicsupdate::isVerySmall3D;
use PhysicsBehavior_PhysicsFlagsType as Flag;
use enums::*;
use math::basetype::{Coord3D, sqr};
use math::trig::Sqrt;
use members::members;
use object::*;

/// Whoever is being crushed has three points: front, middle and back. Which one the other one goes over first: the one that is the least to the side of his way, and of two that are as much aside the nearer one.
fn whichEnd(crusher: &Object, crusheePos: &Coord3D, offset: &Coord3D) -> CrushEnum {
    let (dir, from) = (crusher.getUnitDirectionVector2D(), crusher.getPosition());
    // How far it is to the side, and how far away
    let look = |sign: Real| {
        let v = Coord3D { x: crusheePos.x + sign * offset.x - from.x, y: crusheePos.y + sign * offset.y - from.y, z: 0.0 };
        let rayLength = v.x * dir.x + v.y * dir.y;
        let perpVector = Coord3D { x: rayLength * dir.x - v.x, y: rayLength * dir.y - v.y, z: 0.0 };
        (perpVector.length(), v.length())
    };
    let (front, center, back) = (look(1.0), look(0.0), look(-1.0));
    fn perpsLogicallyEqual(one: (Real, Real), two: (Real, Real)) -> bool {
        const PERP_RANGE: Real = 0.15;
        (one.0 - two.0).abs() <= PERP_RANGE
    }
    // The straightline distance to crush point is the tie breaker. The first of the others that is as near to the side counts.
    let of = |one: (Real, Real), is, others: [((Real, Real), CrushEnum); 2]| match others.into_iter().find(|(other, _)| perpsLogicallyEqual(one, *other)) {
        Some((other, that)) if one.1 >= other.1 => that,
        _ => is,
    };
    if front.0 <= center.0 && front.0 <= back.0 {
        of(front, CrushEnum::FRONT_END_CRUSH, [(center, CrushEnum::TOTAL_CRUSH), (back, CrushEnum::BACK_END_CRUSH)])
    } else if back.0 <= center.0 && back.0 <= front.0 {
        of(back, CrushEnum::BACK_END_CRUSH, [(center, CrushEnum::TOTAL_CRUSH), (front, CrushEnum::FRONT_END_CRUSH)])
    } else {
        of(center, CrushEnum::TOTAL_CRUSH, [(front, CrushEnum::FRONT_END_CRUSH), (back, CrushEnum::BACK_END_CRUSH)])
    }
}

fn crush(w: &mut W, other: Obj, m_amount: Real) {
    let m_sourceID = w.getID(w.me().idx());
    let in_ = DamageInfoInput { m_damageType: DamageType::DAMAGE_CRUSH, m_deathType: DeathType::DEATH_CRUSHED, m_sourceID, m_amount, ..Default::default() };
    w.then(rank::DAMAGE, other, move |w| Object_attemptDamage(w, other, &mut DamageInfo { in_, ..Default::default() }))
}

#[members(Contacts)]
impl PhysicsBehavior {
    /// With nobody for the ground
    pub fn onCollide(w: &mut W, this: Mine<PhysicsBehavior>, other: Option<Obj>, loc: &Coord3D, normal: &Coord3D) {
        let me = w.me();
        if w[this].m_isProjectile {
            // projectiles always get a chance to handle their own collisions, and not go thru here
            let (loc, normal) = (*loc, *normal);
            return w.then(rank::DAMAGE, me.idx(), move |w| {
                let handled = Object::getProjectileUpdateInterface(w, me.idx()).is_some_and(|(module, it)| (it.projectileHandleCollision)(w, module, other));
                if !handled {
                    Self::collide(w, this, other, &loc, &normal)
                }
            });
        }
        Self::collide(w, this, other, loc, normal)
    }

    fn collide(w: &mut W, this: Mine<PhysicsBehavior>, other: Option<Obj>, loc: &Coord3D, normal: &Coord3D) {
        let me = w.me();
        let container = w[me].m_containedBy;
        // Note that other == null means "collide with ground"
        let Some(other) = other else {
            if let Some(container) = container {
                // if we are in a container, tell the container we collided with the ground. (handy for parachutes.)
                let (loc, normal) = (*loc, *normal);
                w.then(rank::CONTAIN, container, move |w| meetsGround(&mut w.be(container), &loc, &normal))
            }
            return;
        };
        // if we are containing this object, ignore collisions with it.
        if w[other].m_containedBy == Some(me.idx()) || container == Some(other) {
            return;
        }
        // if we're both on parachutes, we never collide with each other.
        let isParachuting = w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_PARACHUTING);
        if isParachuting && w[other].testStatus(ObjectStatusTypes::OBJECT_STATUS_PARACHUTING) {
            return;
        }
        // ignore collisions with our "ignore" thingie, if any (and vice versa)
        let ai = w[me].m_ai.map(|ai| w.mine(ai));
        let (myID, hisID) = (w.getID(me.idx()), w.getID(other));
        if ai.is_some_and(|ai| w[ai].m_ignoreObstacleID == hisID) {
            // Before we return, check for a very special case of an infantry colliding with an unmanned vehicle.
            // If this is the case, it'll become its new pilot!
            // A closed fault: a hero who has laid a charge on it touches it on his way off, gets in and is gone.
            let wantsToGetIn = w.isExact() || ai.is_some_and(|ai| w[ai].isInState(AIStateType::AI_ENTER));
            if wantsToGetIn && Object::isKindOf(w, me.idx(), KindOfType::KINDOF_INFANTRY) && w[other].isDisabledByType(DisabledType::DISABLED_UNMANNED) {
                w.then(rank::CLAIM, other, move |w| Self::takeVehicle(w, me.idx(), other))
            }
            return;
        }
        if w[other].m_ai.is_some_and(|ai| w[ai].m_ignoreObstacleID == myID) || w[this].isIgnoringCollisionsWith(hisID) {
            return;
        }
        let otherImmobile = Object::isKindOf(w, other, KindOfType::KINDOF_IMMOBILE);
        match w[other].m_physics {
            Some(physics) if w[physics].isIgnoringCollisionsWith(myID) => return,
            // if the object we have collided with has no physics, it is insubstantial (exception: if it's immobile.)
            None if !otherImmobile => return,
            _ => {}
        }
        if Self::checkForOverlapCollision(w, this, other) {
            // we should overlap them, rather than bounce them, so punt here.
            // (note that we do this prior to checking for Physics update, because Overlap doesn't require 'other' to have Physics...)
            return;
        }
        if let Some(ai) = ai {
            // AI objects move under their own initiative, not by getting bounced.  jba.
            // unless they are dead & colliding with something immobile. (srj) or parachuting and colliding with something immobile. (srj)
            let isHelpless = (w[me].isEffectivelyDead() || isParachuting) && otherImmobile;
            if !isHelpless && !AIUpdateInterface_processCollision(w, ai, other) {
                return;
            }
        }
        Self::bounceOff(w, this, other, otherImmobile, isParachuting)
    }

    /// A closed fault: a wreck that bounces on mines beside a building harms everybody around it in each frame, and the building comes down. Now it harms what it hits.
    fn crashInto(w: &mut Now, me: Obj, other: Obj, weapon: WeaponTemplateRef) {
        let pos = *w[me].getPosition();
        if w.isExact() {
            return TheWeaponStore_createAndFireTempWeapon(w, weapon, Some(me), &pos);
        }
        let weapon = &rules(w).TheWeaponStore[weapon];
        let in_ = DamageInfoInput {
            m_damageType: weapon.m_damageType,
            m_deathType: weapon.m_deathType,
            m_sourceID: w.getID(me),
            m_sourcePlayerMask: Object::getPlayerIndex(w, me).map_or(Players::NONE, Players::of),
            m_amount: weapon.m_primaryDamage,
            ..Default::default()
        };
        Object_attemptDamage(w, other, &mut DamageInfo { in_, ..Default::default() });
        let level = w[me].m_experienceTracker.m_currentLevel;
        effectOn(&mut w.be(me), weapon.m_fireFXs[level.0 as usize], me)
    }

    /// He is in it, and no longer there. Of two who reach it in the same frame the first one gets it.
    fn takeVehicle(w: &mut Now, driver: Obj, vehicle: Obj) {
        if w[driver].isDestroyed() || !w[vehicle].isDisabledByType(DisabledType::DISABLED_UNMANNED) {
            return;
        }
        Object_clearDisabled(w, vehicle, DisabledType::DISABLED_UNMANNED);
        w[vehicle].m_privateStatus |= Object_ObjectPrivateStatusBits::CAPTURED.0 as u8;
        let team = w[driver].m_team;
        Object_defect(w, vehicle, team, 0);
        // the name of the infantry goes to the vehicle... so the designer can control the vehicle with their scripts.
        ScriptEngine_transferObjectName(w, driver, vehicle);
        TheGameLogic_destroyObject(w, driver)
    }

    fn bounceOff(w: &mut W, this: Mine<PhysicsBehavior>, other: Obj, otherImmobile: bool, isParachuting: bool) {
        let me = w.me();
        let (mine, his) = (w[me].getGeometryInfo(), w[other].getGeometryInfo());
        let mut delta = his.getCenterPosition(w[other].getPosition()) - mine.getCenterPosition(w[me].getPosition());
        let (usRadius, themRadius, distSqr);
        if Object::isAboveTerrain(w, me.idx()) {
            // do 3d testing.
            (usRadius, themRadius) = (mine.m_boundingSphereRadius, his.m_boundingSphereRadius);
            distSqr = sqr(delta.x) + sqr(delta.y) + sqr(delta.z)
        } else {
            // do 2d testing.
            (usRadius, themRadius) = (mine.m_boundingCircleRadius, his.m_boundingCircleRadius);
            distSqr = sqr(delta.x) + sqr(delta.y);
            delta.z = 0.0
        }
        if distSqr > sqr(usRadius + themRadius) {
            // We don't overlap at all.  How did we get here?
            return;
        }
        w[this].m_lastCollidee = w.getID(other);
        let mut dist = Sqrt(distSqr);
        let mut overlap = usRadius + themRadius - dist;
        // if objects are coincident, dist is zero, so force would be infinite -- clearly not what we want. so just cap it here for now. (srj)
        if dist < 1.0 {
            dist = 1.0
        }
        if !w[this].getFlag(Flag::ALLOW_COLLIDE_FORCE) {
            return;
        }
        let factor;
        if otherImmobile && !w[me].isDestroyed() {
            if isParachuting {
                // don't let us intersect buildings. cheat. applying a force won't work cuz we are usually braking. jam it.
                let mut objToBounce = me.idx();
                while let Some(container) = w[objToBounce].m_containedBy {
                    objToBounce = container
                }
                let bounceOutDist = usRadius * 0.1;
                let (x, y) = (bounceOutDist * delta.x / dist, bounceOutDist * delta.y / dist);
                return w.tell(rank::CONTAIN, objToBounce, move |w| {
                    let me = w.me();
                    let pos = *w[me].getPosition();
                    setPosition(w, &Coord3D { x: pos.x - x, y: pos.y - y, z: pos.z });
                    if let Some(physics) = w[me].m_physics.map(|it| w.mine(it)) {
                        w[physics].scrubVelocity2D(0.0)
                    }
                });
            }
            // if other is immobile, we must apply enough force to at least stop our motion,
            // and preferably negate it, otherwise we will pass thru the object. so cheat,
            // and act like we're bouncing off the ground.
            let stiffness = math::basetype::clamp(0.01, rules(w).TheGlobalData.m_structureStiffness, 0.99);
            let mut mag = w[this].getVelocityMagnitude();
            let minBounceSpeed = 1.0 / (stepsPerSecond(w) as Real * 5.0);
            if mag < minBounceSpeed {
                mag = minBounceSpeed
            }
            factor = -mag * Self::getMass(w, this) * stiffness;

            // if we are moving down, we may want to blow ourselves into smithereens....
            if delta.z < 0.0 && w[me].getPosition().z >= rules(w).TheGlobalData.m_defaultStructureRubbleHeight {
                let (data, isVehicle) = (data::<PhysicsBehaviorModuleData>(w, this.idx()), Object::isKindOf(w, me.idx(), KindOfType::KINDOF_VEHICLE));
                let isStructure = Object::isKindOf(w, other, KindOfType::KINDOF_STRUCTURE);
                let weapon = if isStructure { data.m_vehicleCrashesIntoBuildingWeaponTemplate } else { data.m_vehicleCrashesIntoNonBuildingWeaponTemplate };
                if isVehicle && weapon.is_some() {
                    w.then(rank::DAMAGE, me.idx(), move |w| Self::crashInto(w, me.idx(), other, weapon))
                }
                // fall into a building. if a vehicle, blow up. then destroy ourself (not die), regardless.
                // fall into a nonbuilding -- whatever. if we're a vehicle, quietly do a little damage.
                if isStructure {
                    return w.then(rank::DAMAGE, me.idx(), move |w| TheGameLogic_destroyObject(w, me.idx()));
                }
            }
            // nuke the velocity. why? very simple: we want to ignore the previous vel in favor of
            // this. in theory, we could be clever and calculate the right force to apply to achieve this,
            // but then if we were still colliding next frame, we'd get a sudden 'aceleration' of bounce
            // that would look freakish. so cheat.
            let physics = &mut w[this];
            (physics.m_vel, physics.m_velMag) = (Coord3D::default(), INVALID_VEL_MAG)
        } else {
            if overlap > 5.0 {
                overlap = 5.0
            }
            // So much faster in each frame, as long as they overlap
            factor = -overlap * perStep(w, 1.0) * perStep(w, 1.0)
        }
        Self::applyForce(w, this, &Coord3D { x: factor * delta.x / dist, y: factor * delta.y / dist, z: factor * delta.z / dist })
    }

    /// Whether it goes over the other one, or the other one over it: then nobody bounces.
    fn checkForOverlapCollision(w: &mut W, this: Mine<PhysicsBehavior>, other: Obj) -> bool {
        // This is the most Supreme Truth... that unless I am moving right now, I may not crush anyhing!
        if isVerySmall3D(w, &w[this].m_vel) {
            return false;
        }
        let me = w.me().idx();
        // Determine if we can crush the other object.
        let selfCrushingOther = Object::canCrushOrSquish(w, me, other, CrushSquishTestType::TEST_CRUSH_ONLY);
        let selfBeingCrushed = Object::canCrushOrSquish(w, other, me, CrushSquishTestType::TEST_CRUSH_ONLY);
        if selfCrushingOther == selfBeingCrushed {
            // Is it possible to crush and be crushed at the same time?
            return false;
        }
        // if we are being crushed, then skip all this and return true;
        // this allows us to NOT react in the normal way and just be passive to the overlap...
        if selfBeingCrushed {
            return true;
        }
        // ok, add this to our list-of-overlapped-things.
        w[this].m_currentOverlap = w.getID(other);
        // In macro mode he may be far past it with his next step.
        let isPast = w.isMacro() || isPastCrushPoint(w, other);
        if w[this].m_previousOverlap != w.getID(other) {
            // yes, that's right -- we don't want to do damage, just to trigger the minor DamageFX, if any
            crush(w, other, 0.0)
        }
        if isPast {
            // do a boat load of crush damage, and the onDie will handle cases like crushed car object
            crush(w, other, HUGE_DAMAGE_AMOUNT)
        }
        true
    }
}

/// Whether the one whose turn it is has driven over the end of the other one that lies in his way, or over his middle
fn isPastCrushPoint(w: &W, other: Obj) -> bool {
    let me = w.me().idx();
    let Some(body) = Object::getActiveBody(w, other) else { return false };
    let (frontCrushed, backCrushed) = (w[body].m_frontCrushed, w[body].m_backCrushed);
    if frontCrushed && backCrushed {
        return false;
    }
    let (dir, crusheeDir) = (w[me].getUnitDirectionVector2D(), w[other].getUnitDirectionVector2D());
    let (crusherPos, crusheePos) = (*w[me].getPosition(), *w[other].getPosition());
    let crushPointOffsetDistance = w[other].m_geometryInfo.m_majorRadius / 2.0;
    let crushPointOffset = Coord3D { x: crusheeDir.x * crushPointOffsetDistance, y: crusheeDir.y * crushPointOffsetDistance, z: 0.0 };
    // First decide which crush point has the shortest perp to our direction ray.
    let crushTarget = if frontCrushed {
        // Degenerate case; there is only one point to consider.
        CrushEnum::BACK_END_CRUSH
    } else if backCrushed {
        CrushEnum::FRONT_END_CRUSH
    } else {
        whichEnd(&w[me], &crusheePos, &crushPointOffset)
    };
    let sign = match crushTarget {
        CrushEnum::FRONT_END_CRUSH => 1.0,
        CrushEnum::BACK_END_CRUSH => -1.0,
        _ => 0.0,
    };
    // And just because there is only one crush point left doesn't
    // mean we automatically get it. (1.5x)^2 means if we are outside the crushed
    // front point, we will not auto get the back point (only 3/8 car spread)
    // Then ask ourselves if we have passed the correct crush point (dot < 0).
    let distanceTooFarSquared = (2.25 * crushPointOffsetDistance as f64 * crushPointOffsetDistance as f64) as Real;
    let (dx, dy) = (crusheePos.x + sign * crushPointOffset.x - crusherPos.x, crusheePos.y + sign * crushPointOffset.y - crusherPos.y);
    dir.x * dx + dir.y * dy < 0.0 && dx * dx + dy * dy < distanceTooFarSquared
}

/// Object::onCollide with the ground, for whose turn it is: each of its modules hears it.
pub(crate) fn meetsGround(w: &mut W, loc: &Coord3D, normal: &Coord3D) {
    let modules = w[w.me()].m_behaviors.clone();
    for &module in modules.iter() {
        // One of them may have been its end.
        if w[w.me()].testStatus(ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS) {
            return;
        }
        if let Some(onCollide) = moduleClass(w, module).onCollide {
            let module = w.mine(module);
            onCollide(w, module, None, loc, normal)
        }
    }
}
