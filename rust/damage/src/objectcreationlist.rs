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

//! Translated to Rust and changed: ObjectCreationList.cpp: what somebody makes who dies, bursts or is told to: wrecks, debris that flies, a pilot, a crate. All of it is a deed.

use crate::*;
use enums::*;
use math::basetype::{Coord3D, PI, RTS};
use math::matrix3d::Matrix3D;
use math::real::toInt;
use math::wwmath::WWMath;
use moving::PhysicsBehaviorMembers;
use object::*;

/// Where and as what something is made
#[derive(Clone, Copy)]
struct At {
    pos: Coord3D,
    /// Of whom it is made, if it is somebody and not only a place
    mtx: Option<Matrix3D>,
    orientation: Real,
    source: Option<Obj>,
    /// He carries what is delivered himself: `createOwner` is false.
    isCarrier: bool,
    /// How long it lives, or 0 for as the lists say
    lifetimeFrames: u32,
}

/// ObjectCreationList::create for an object: the first thing that is made
pub fn createForObject(w: &mut Now, ocl: ObjectCreationListRef, primary: Obj, secondary: Option<Obj>, lifetimeFrames: u32) -> Option<Obj> {
    let to = secondary.map(|it| *w[it].getPosition());
    let at = At {
        pos: *w[primary].getPosition(),
        mtx: Some(*w[primary].getTransformMatrix()),
        orientation: w[primary].getOrientation(),
        source: Some(primary),
        isCarrier: false,
        lifetimeFrames,
    };
    create(w, ocl, &at, to)
}
/// The same at a place, by somebody
pub fn createAtPosition(
    w: &mut Now,
    ocl: ObjectCreationListRef,
    primaryObj: Option<Obj>,
    primary: &Coord3D,
    secondary: Option<Coord3D>,
    orientation: Real,
    lifetimeFrames: u32,
) -> Option<Obj> {
    let orientation = if orientation == INVALID_ANGLE { 0.0 } else { orientation };
    create(w, ocl, &At { pos: *primary, mtx: None, orientation, source: primaryObj, isCarrier: false, lifetimeFrames }, secondary)
}
/// The same by somebody who flies there himself with what he delivers, and sends nobody
pub fn createByCarrier(w: &mut Now, ocl: ObjectCreationListRef, carrier: Obj, primary: &Coord3D, secondary: Coord3D) -> Option<Obj> {
    create(w, ocl, &At { pos: *primary, mtx: None, orientation: 0.0, source: Some(carrier), isCarrier: true, lifetimeFrames: 0 }, Some(secondary))
}

fn create(w: &mut Now, ocl: ObjectCreationListRef, at: &At, to: Option<Coord3D>) -> Option<Obj> {
    if ocl.is_none() {
        return None;
    }
    let mut first = None;
    for nugget in &rules(w).TheObjectCreationListStore[ocl].m_nuggets {
        let made = match (nugget, at.source) {
            (ObjectCreationNugget::Generic(d), source) => {
                let isTooHigh = d.m_skipIfSignificantlyAirborne && at.mtx.is_some() && source.is_some_and(|it| Object::isSignificantlyAboveTerrain(w, it));
                if isTooHigh { None } else { reallyCreate(w, d, at) }
            }
            (ObjectCreationNugget::ApplyRandomForce(d), Some(source)) if at.mtx.is_some() => {
                applyRandomForce(w, d, source);
                None
            }
            (ObjectCreationNugget::FireWeapon(d), Some(source)) => {
                if let Some(to) = to {
                    TheWeaponStore_createAndFireTempWeapon(w, d.m_weapon, Some(source), &to)
                }
                None
            }
            (ObjectCreationNugget::Attack(d), Some(source)) => {
                if let (Some(to), Some(ai)) = (to, w[source].m_ai) {
                    // lock merely fires till the weapon is empty or the attack is "done"
                    w[source].m_weaponSet.setWeaponLock(d.m_weaponSlot, WeaponLockType::LOCKED_TEMPORARILY);
                    let mut him = w.be(source);
                    let ai = him.mine(ai);
                    let order = AICommandParms::new(AICommandType::AICMD_ATTACK_POSITION, CommandSourceType::CMD_FROM_AI);
                    AIInterface::aiDoCommand(&mut him, ai, &AICommandParms { m_pos: to, m_intValue: d.m_numberOfShots, ..order })
                }
                if let Some(to) = to {
                    RadiusDecalUpdate_createRadiusDecal(w, source, &d.m_deliveryDecalTemplate, d.m_deliveryDecalRadius, &to)
                }
                None
            }
            (ObjectCreationNugget::DeliverPayload(d), Some(source)) => to.and_then(|to| DeliverPayloadNugget_create(w, d, source, &at.pos, &to, !at.isCarrier)),
            _ => None,
        };
        first = first.or(made)
    }
    first
}

/// So strong and so steep, in any direction: `leastAngle` and a whole turn.
pub(crate) fn calcRandomForce(w: &mut Now, leastAngle: Real, minMag: Real, maxMag: Real, minPitch: Real, maxPitch: Real) -> Coord3D {
    let angle = w.real(leastAngle, leastAngle + 2.0 * PI);
    let pitch = w.real(minPitch, maxPitch);
    let mag = w.real(minMag, maxMag);
    let mut mtx = object::identity();
    mtx.Scale(mag); // The rules have it for a step already.
    mtx.Rotate_Z(angle);
    mtx.Rotate_Y(-pitch);
    let v = mtx.Get_X_Vector();
    Coord3D { x: v.X, y: v.Y, z: v.Z }
}
/// How fast it turns, around each axis by chance: yaw, roll and pitch, drawn in this order
fn spin(w: &mut Now, [yaw, roll, pitch]: [Real; 3]) -> [Real; 3] {
    [w.real(-yaw, yaw), w.real(-roll, roll), w.real(-pitch, pitch)]
}
fn setSpin(w: &mut Now, physics: Idx<PhysicsBehavior>, [yaw, roll, pitch]: [Real; 3]) {
    let it = &mut w[physics];
    (it.m_yawRate, it.m_rollRate, it.m_pitchRate) = (yaw, roll, pitch);
    it.setFlag(PhysicsBehavior_PhysicsFlagsType::HAS_PITCHROLLYAW, yaw != 0.0 || roll != 0.0 || pitch != 0.0)
}
fn applyForce(w: &mut Now, obj: Obj, physics: Idx<PhysicsBehavior>, force: &Coord3D) {
    let mut him = w.be(obj);
    let physics = him.mine(physics);
    PhysicsBehavior::applyForce(&mut him, physics, force)
}

fn applyRandomForce(w: &mut Now, d: &ApplyRandomForceNugget, primary: Obj) {
    let Some(physics) = w[primary].m_physics else { return };
    let force = calcRandomForce(w, 0.0, d.m_minMag, d.m_maxMag, d.m_minPitch, d.m_maxPitch);
    applyForce(w, primary, physics, &force);
    let rates = spin(w, [d.m_spinRate; 3]);
    setSpin(w, physics, rates)
}

fn reallyCreate(w: &mut Now, d: &GenericObjectCreationNugget, at: &At) -> Option<Obj> {
    if d.m_names.is_empty() {
        return None;
    }
    let player = at.source.and_then(|it| Object::getControllingPlayer(w, it));
    if d.m_requiresLivePlayer && !player.is_some_and(|player| w[player].isPlayerActive()) {
        return None; // don't spawn useful objects for dead players.  Avoid the zombie units from Yuri's.
    }
    // Object type debris might need this information to process visual UpgradeModules. Nobody's belongs to the neutral player.
    let debrisOwner = player.and_then(|player| w[player].m_defaultTeam).or(at.source.and_then(|it| w[it].m_team));
    let sourceID = at.source.map_or(ObjectID::INVALID_ID, |it| w.getID(it));
    let make = |w: &mut Now, template: ThingTemplateRef| {
        let made = TheThingFactory_newObject(w, template, debrisOwner);
        w[made].m_producerID = sourceID;
        made
    };
    let container = d.m_containerTemplate.is_some().then(|| make(w, d.m_containerTemplate));
    let mut firstObject = container;
    for _ in 0..d.m_debrisToGenerate {
        let pick = w.int(0, d.m_names.len() as i32 - 1) as usize;
        let template = d.m_templates.get(pick).copied().unwrap_or_default();
        if template.is_none() || !d.m_nameAreObjects && !Large_hasRoomForDebris(w) {
            continue;
        }
        let debris = make(w, template);
        if let Some(source) = at.source.filter(|_| w.repairs() >= 4) {
            ExperienceTracker::learnFrom(w, source, debris)
        }
        firstObject = firstObject.or(Some(debris));
        if let Some(source) = at.source.filter(|_| d.m_preserveLayer && container.is_none()) {
            let layer = w[source].m_layer;
            if layer != PathfindLayerEnum::LAYER_GROUND {
                w[debris].m_layer = layer
            }
        }
        if let Some(contain) = container.and_then(|it| w[it].m_contain).filter(|it| ContainModuleInterface::isValidContainerFor(w, *it, debris, true)) {
            ContainModuleInterface::addToContain(w, contain, debris)
        }
        // if we want the objects being created to appear in a spread formation
        let mut at = *at;
        if d.m_spreadFormation {
            let minRadius = w.real(d.m_minDistanceAFormation, d.m_minDistanceBFormation);
            // Where no place is found, Electronic Arts' code goes on with what lay on the stack. This is the reference's value.
            at.pos = PartitionManager_findPositionAround(
                w,
                &at.pos,
                &FindPositionOptions {
                    flags: FindPositionFlags::FPF_USE_HIGHEST_LAYER.0 as u32,
                    minRadius,
                    maxRadius: d.m_maxDistanceFormation,
                    ..Default::default()
                },
            )
            .unwrap_or(at.pos)
        }
        // do stuff to contained objects too
        doStuffToObj(w, d, debris, &d.m_names[pick], &at);
        for isIn in [d.m_fadeIn.then_some(true), d.m_fadeOut.then_some(false)].into_iter().flatten() {
            if let Some(source) = at.source {
                sound(&mut w.be(source), &d.m_fadeSoundName)
            }
            let who = w.getID(debris);
            show(&mut w.be(debris), Audience::Thing, Seen::Fade { who, frames: d.m_fadeFrames, isIn })
        }
    }
    if let Some(container) = container {
        doStuffToObj(w, d, container, &AsciiString::default(), at)
    }
    firstObject
}

fn doStuffToObj(w: &mut Now, d: &GenericObjectCreationNugget, obj: Obj, modelName: &AsciiString, at: &At) {
    // how hard, as a speed that it gets
    let intensity = d.m_dispositionIntensity;
    let does = |what: DebrisDisposition| d.m_disposition & what.0 as u32 != 0;
    let physics = w[obj].m_physics;
    // Passed in override, use this value for a specific lifetime!!! They will both be zero if no lifetime was specified in the OCL.  It could be in the Object so don't mess with it.
    // So the OCL listing will override the Object listing for lifetime, but ONLY if there is one.
    if at.lifetimeFrames != 0 {
        LifetimeUpdate::setLifetimeRange(w, obj, at.lifetimeFrames, at.lifetimeFrames)
    } else if d.m_maxFrames > 0 {
        LifetimeUpdate::setLifetimeRange(w, obj, d.m_minFrames, d.m_maxFrames)
    }
    if !d.m_nameAreObjects {
        // The logic's random numbers, though only the picture has the models of debris and how they move
        let animations = if d.m_animSets.is_empty() { Default::default() } else { d.m_animSets[w.int(0, d.m_animSets.len() as i32 - 1) as usize].clone() };
        let fxFinal = if d.m_fxFinal.is_some() { rules(w).TheFXListStore.keyOf(d.m_fxFinal) } else { Default::default() };
        let look = Box::new(DebrisSeen { model: modelName.clone(), isColored: d.m_okToChangeModelColor, shadowType: d.m_shadowType, animations, fxFinal });
        let who = w.getID(obj);
        show(&mut w.be(obj), Audience::Thing, Seen::Debris { who, look })
    }
    if let Some(name) = rules(w).TheNameKeyGenerator.findKey(&d.m_particleSysName).filter(|_| !d.m_particleSysName.is_empty()) {
        let system = rules(w).TheParticleSystemManager.find(name);
        particlesOn(&mut w.be(obj), system)
    }
    let mut offset = d.m_offset;
    if let Some(mtx) = &at.mtx {
        let turned = Matrix3D::Rotate_Vector(mtx, &vector(&offset));
        offset = Coord3D { x: turned.X, y: turned.Y, z: turned.Z }
    }
    let mut chunkPos = at.pos + offset;
    if d.m_ignorePrimaryObstacle
        && let Some(physics) = physics
    {
        w[physics].m_ignoreCollisionsWith = at.source.map_or(ObjectID::INVALID_ID, |it| w.getID(it))
    }
    // set its beginning health
    let healthPercent = w.real(d.m_minHealth, d.m_maxHealth);
    if let Some(body) = Object::getActiveBody(w, obj) {
        ActiveBody::setInitialHealth(w, obj, body, toInt(healthPercent * 100.0))
    }
    if let Some(source) = at.source {
        // If they have a SlavedUpdate, then I have to tell them who their daddy is from now on.
        if let Some(slaved) = Object::getSlavedUpdate(w, obj) {
            SlavedUpdateInterface::onEnslave(w, slaved, source)
        }
        if d.m_inheritsVeterancy && ExperienceTracker::isTrainable(w, obj) {
            let level = w[source].m_experienceTracker.m_currentLevel;
            ExperienceTracker::setVeterancyLevel(w, obj, level);
            // In order to make things easier for the designers, we are going to transfer the unit name to the ejected thing... so the designer can control the pilot with the scripts.
            if w[source].m_more.is_some_and(|more| !w[more].m_name.is_empty()) {
                ScriptEngine_transferObjectName(w, source, obj)
            }
        }
    }
    if d.m_invulnerableTime > 0 {
        Object::goInvulnerable(w, obj, d.m_invulnerableTime)
    }
    if does(DebrisDisposition::INHERIT_VELOCITY)
        && let (Some(from), Some(to)) = (at.source.and_then(|it| w[it].m_physics), physics)
    {
        let velocity = w[from].m_vel;
        applyForce(w, obj, to, &velocity)
    }

    if does(DebrisDisposition::LIKE_EXISTING) {
        let mut him = w.be(obj);
        // First it stands where the other one does, and comes into the areas of the scripts there.
        match &at.mtx {
            Some(mtx) => setTransformMatrix(&mut him, mtx),
            None => setOrientation(&mut him, at.orientation),
        }
        setPosition(&mut him, &chunkPos);
        if at.source.is_some_and(|it| Object::isAboveTerrain(w, it))
            && let Some(physics) = physics
        {
            w[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL, true)
        }
        // Lorenzen sez: Since the sneak attack is a structure created with an ocl, it bypasses a lot of the goodness that it would have gotten from dozerAI::build( the normal way to make structures )
        if !RTS::GENERALS() && Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE) {
            TerrainLogic_flattenTerrain(w, obj);
            let z = TerrainLogic_getLayerHeight(w, at.pos.x, at.pos.y, PathfindLayerEnum::LAYER_GROUND);
            let pos = Coord3D { z, ..*w[obj].getPosition() };
            setPosition(&mut w.be(obj), &pos);
            // Note - very important that we add to map AFTER we flatten terrain. jba.
            Pathfinder_addObjectToPathfindMap(w, obj)
        }
    }
    if does(DebrisDisposition::ON_GROUND_ALIGNED) {
        chunkPos.z = 99999.0;
        let layer = TerrainLogic_getHighestLayerForDestination(w, &chunkPos);
        let angle = w.real(0.0, 2.0 * PI);
        setOrientation(&mut w.be(obj), angle);
        chunkPos.z = TerrainLogic_getLayerHeight(w, chunkPos.x, chunkPos.y, layer);
        // ensure we are slightly above the bridge, to account for fudge & sloppy art
        if layer != PathfindLayerEnum::LAYER_GROUND {
            chunkPos.z += 1.0
        }
        w[obj].m_layer = layer;
        setPosition(&mut w.be(obj), &chunkPos)
    }
    if does(DebrisDisposition::SEND_IT_OUT) {
        let angle = w.real(0.0, 2.0 * PI);
        setOrientation(&mut w.be(obj), angle);
        chunkPos.z = TerrainLogic_getLayerHeight(w, chunkPos.x, chunkPos.y, PathfindLayerEnum::LAYER_GROUND);
        setPosition(&mut w.be(obj), &chunkPos);
        if let Some(physics) = physics {
            if !d.m_nameAreObjects {
                w[physics].m_mass = d.m_mass
            }
            w[physics].m_extraFriction = d.m_extraFriction;
            let horizForce = 4.0 * intensity; // 2
            let force = Coord3D { x: w.real(-horizForce, horizForce), y: w.real(-horizForce, horizForce), z: 0.0 };
            applyForce(w, obj, physics, &force)
        }
    }
    if does(DebrisDisposition::SEND_IT_FLYING) || does(DebrisDisposition::SEND_IT_UP) || does(DebrisDisposition::RANDOM_FORCE) {
        if let Some(mtx) = &at.mtx {
            setTransformMatrix(&mut w.be(obj), mtx)
        }
        setPosition(&mut w.be(obj), &chunkPos);
        if let Some(physics) = physics {
            let it = &mut w[physics];
            if !d.m_nameAreObjects {
                it.m_mass = d.m_mass
            }
            (it.m_extraBounciness, it.m_extraFriction) = (d.m_extraBounciness, d.m_extraFriction);
            it.setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_BOUNCE, true);
            if let Some(more) = w[obj].m_more {
                w[more].m_bounceSound = d.m_bounceSound.clone()
            }
            // if omitted from INI, calc it based on intensity. Treat the others as overrides.
            let or = |rate: Real, other: Real| if rate >= 0.0 { rate } else { other };
            let spinRate = or(d.m_spinRate, PI / 32.0 * intensity);
            let rates = spin(w, [or(d.m_yawRate, spinRate), or(d.m_rollRate, spinRate), or(d.m_pitchRate, spinRate)]);
            let force = if does(DebrisDisposition::SEND_IT_FLYING) {
                let (horizForce, vertForce) = (4.0 * intensity, 3.0 * intensity);
                Coord3D { x: w.real(-horizForce, horizForce), y: w.real(-horizForce, horizForce), z: w.real(vertForce * 0.33, vertForce) }
            } else if does(DebrisDisposition::SEND_IT_UP) {
                let (horizForce, vertForce) = (2.0 * intensity, 4.0 * intensity);
                Coord3D { x: w.real(-horizForce, horizForce), y: w.real(-horizForce, horizForce), z: w.real(vertForce * 0.75, vertForce) }
            } else {
                calcRandomForce(w, 0.0, d.m_minMag, d.m_maxMag, d.m_minPitch, d.m_maxPitch)
            };
            applyForce(w, obj, physics, &force);
            let orientation = if d.m_orientInForceDirection { WWMath::Atan2(force.y, force.x) } else { at.orientation };
            let mut him = w.be(obj);
            PhysicsBehavior::setAngles(&mut him, orientation, 0.0, 0.0);
            setSpin(w, physics, rates)
        }
    }
    if does(DebrisDisposition::WHIRLING)
        && let Some(physics) = physics
    {
        let rates = spin(w, [intensity; 3]);
        setSpin(w, physics, rates)
    }
    if does(DebrisDisposition::FLOATING) {
        FloatUpdate_setEnabled(w, obj, true)
    }
    if d.m_containInsideSourceObject {
        // The Obj has been totally made, so stuff it inside ourselves if desired. If we fail to contain it, we can't just leave it.  Stillborn it.
        match at.source.and_then(|it| w[it].m_contain).filter(|it| ContainModuleInterface::isValidContainerFor(w, *it, obj, true)) {
            Some(contain) => ContainModuleInterface::addToContain(w, contain, obj),
            None => TheGameLogic_destroyObject(w, obj),
        }
    }
    if d.m_diesOnBadLand {
        dieOnBadLand(w, obj)
    }
}
fn dieOnBadLand(w: &mut Now, obj: Obj) {
    let (pos, layer) = (*w[obj].getPosition(), w[obj].m_layer);
    // if we land in the water, we die. alas. use DAMAGE_WATER instead of UNRESISTABLE so we don't get a dusty damage effect
    if layer == PathfindLayerEnum::LAYER_GROUND && TerrainLogic_isUnderwater(w, pos.x, pos.y).is_some_and(|waterZ| pos.z <= waterZ + 10.0) {
        let in_ = DamageInfoInput {
            m_damageType: DamageType::DAMAGE_WATER,
            m_deathType: DeathType::DEATH_FLOODED,
            m_amount: HUGE_DAMAGE_AMOUNT,
            ..Default::default()
        };
        Object::attemptDamage(w, obj, &mut DamageInfo { in_, ..Default::default() })
    }
    // Kill if materialized on impassable ground. If we land outside the map, we die too.
    let bad = [PathfindCell_CellType::CELL_CLIFF, PathfindCell_CellType::CELL_WATER, PathfindCell_CellType::CELL_IMPASSABLE];
    if w[obj].isOffMap() || Pathfinder_getCellType(w, layer, &cellBelow(w, obj)).is_none_or(|cell| bad.contains(&cell)) {
        Object::kill(w, obj)
    }
}
