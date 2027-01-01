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

//! Translated to Rust and changed: SpectreGunshipUpdate.cpp and SpectreGunshipUpdate.h: a plane that circles over a place for a while. Its player says to where in the circle its guns shoot.

use crate::findThing;
use ai::{AIUpdateInterfaceMembers, isStealthedAndUndetected, tellAI};
use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use powers::{ObjectObjectPowers, SpecialPowerModuleSpecialPowerRules};

fields! {
    #[derive(Clone)]
    pub struct SpectreGunshipUpdate : SpecialPowerUpdateModule, version 2 {
        m_initialTargetPosition: Coord3D, save;
        m_overrideTargetDestination: Coord3D, save;
        m_satellitePosition: Coord3D, save;
        m_status: GunshipStatus = GunshipStatus::GUNSHIP_STATUS_IDLE, save;
        m_orbitEscapeFrame: u32, save;
        m_gattlingTargetPosition: Coord3D, save(since 2);
        m_positionToShootAt: Coord3D, save(since 2);
        m_okToFireHowitzerCounter: u32, save(since 2);
        m_gattlingID: ObjectID = ObjectID::INVALID_ID, save(since 2);
        m_specialPowerModule: Option<Idx<SpecialPowerModule>>, state;
        m_attackAreaDecal: RadiusDecal, state;
        m_targetingReticleDecal: RadiusDecal, state;
    }
}
class!(SpectreGunshipUpdate = classes::SPECTRE_GUNSHIP_UPDATE, shared, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

type Gunship = Mine<SpectreGunshipUpdate>;
use GunshipStatus as S;

/// What ends it
pub(crate) fn ends() -> DisabledMaskType {
    DisabledMaskType::of([DisabledType::DISABLED_SUBDUED, DisabledType::DISABLED_UNDERPOWERED, DisabledType::DISABLED_EMP, DisabledType::DISABLED_HACKED])
}
const ORBIT_INSERTION_SLOPE_MAX: Real = 0.8;
const ORBIT_INSERTION_SLOPE_MIN: Real = 0.5;
const LOTS_OF_SHOTS: i32 = 9999;
const AI: CommandSourceType = CommandSourceType::CMD_FROM_AI;
/// The numbers of its two circles on the ground
const ATTACK_AREA: u8 = 0;
const RETICLE: u8 = 1;

/// Without its height, and its length
fn flat(v: Coord3D) -> (Coord3D, Real) {
    let mut v = Coord3D { z: 0.0, ..v };
    let length = v.length();
    v.normalize();
    (v, length)
}

impl SpectreGunshipUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        disabledTypesToProcess: Some(|_, _| ends()),
        onObjectCreated: Some(|w, this| {
            let this = own::<Self>(this);
            if let Some(me) = w.owner::<_, Object>(this) {
                w[this].m_satellitePosition = *w[me].getPosition()
            }
        }),
        onEnd: Some(|w, this| {
            let Some(me) = w.owner::<_, Object>(this) else { return };
            let mut w = w.be(me);
            let this = w.mine(own::<Self>(this));
            Self::clearDecals(&mut w, this)
        }),
        specialPowerUpdate: Some(&SpecialPowerUpdateInterface {
            initiateIntentToDoSpecialPower: |w, this, power, target, commandOptions| Self::initiate(w, this.cast(), power, target, commandOptions).is_some(),
            isActive: |w, this| w[this.cast::<Self>()].isAtWork(),
            doesSpecialPowerHaveOverridableDestination: |_, _| true,
            doesSpecialPowerHaveOverridableDestinationActive: |w, this| w[this.cast::<Self>()].isAtWork(),
            setSpecialPowerOverridableDestination: |w, this, loc| {
                let Some(me) = w.owner::<_, Object>(this).filter(|me| !w[*me].isDisabled()) else { return };
                w[this.cast::<Self>()].m_overrideTargetDestination = *loc;
                let (who, pos) = (w.getID(me), *w[me].getPosition());
                let name = Object::getTemplate(w, me).m_audioarray[ThingTemplateAudioType::TTAUDIO_voiceAttack.0 as usize].clone();
                if let Some(player) = Object::getPlayerIndex(w, me).filter(|_| !name.is_empty()) {
                    show(&mut w.be(me), Audience::Player(player), Seen::Sound { name, who, pos, owner: player })
                }
            },
            ..SpecialPowerUpdateModule::SPECIAL_POWER_UPDATE
        }),
        ..ModuleClass::of::<Self>()
    };

    fn isAtWork(&self) -> bool {
        self.m_status.0 < S::GUNSHIP_STATUS_DEPARTING.0
    }
    fn data<'a>(w: &W<'a>, this: Gunship) -> &'a SpectreGunshipUpdateModuleData {
        data::<SpectreGunshipUpdateModuleData>(w, this.idx())
    }

    fn initiate(w: &mut Now, this: Idx<Self>, power: SpecialPowerTemplateRef, target: &SpecialPowerTarget, commandOptions: u32) -> Option<()> {
        let (d, me) = (data::<SpectreGunshipUpdateModuleData>(w, this), w.owner::<_, Object>(this)?);
        // Check to make sure our modules are connected.
        let module = Object::getSpecialPowerModule(w, me, d.m_specialPowerTemplate).filter(|module| SpecialPowerModule::isModuleForPower(w, *module, power))?;
        let targetPos = target.pos?;
        w[this].m_initialTargetPosition = targetPos;
        if commandOptions & CommandOption::COMMAND_FIRED_BY_SCRIPT.0 as u32 == 0 {
            (w[this].m_overrideTargetDestination, w[this].m_gattlingTargetPosition) = (targetPos, targetPos)
        } else {
            let now = w.getFrame();
            SpecialPowerModule::setReadyFrame(w, module, now)
        }
        // The gunship is en route to the tharget area, from map-edge
        w[this].m_status = S::GUNSHIP_STATUS_INSERTING;
        let (mut area, mut reticle) = (std::mem::take(&mut w[this].m_attackAreaDecal), std::mem::take(&mut w[this].m_targetingReticleDecal));
        {
            let mut w = w.be(me);
            Self::setTravelling(&mut w, true);
            let (pos, player) = (*w[me].getPosition(), Object::getPlayerIndex(&w, me));
            area.createRadiusDecal(&mut w, ATTACK_AREA, &d.m_attackAreaDecalTemplate, &pos, d.m_attackAreaRadius, player);
            reticle.createRadiusDecal(&mut w, RETICLE, &d.m_targetingReticleDecalTemplate, &pos, d.m_targetingReticleRadius, player)
        }
        (w[this].m_attackAreaDecal, w[this].m_targetingReticleDecal) = (area, reticle);
        // Tell the gunners aboard the gunship to hold their fire until orbit insertion
        if let Some(contain) = w[me].m_contain {
            w[this].m_gattlingID = ObjectID::INVALID_ID;
            let (template, team) = (findThing(w, &d.m_gattlingTemplateName), w[me].m_team);
            if template.is_some() {
                let newGattling = TheThingFactory_newObject(w, template, team);
                ContainModuleInterface::addToContain(w, contain, newGattling);
                w[this].m_gattlingID = w.getID(newGattling);
                Object_setDisabledUntil(w, newGattling, DisabledType::DISABLED_PARALYZED, object::FOREVER)
            }
        }
        SpecialPowerModule::markSpecialPowerTriggered(w, module, Some(&targetPos));
        Some(())
    }
    /// Make tweaks to AI so ship moves pretty: on its way with its doors closed and its afterburners on, and in its orbit the other way around
    fn setTravelling(w: &mut W, isTravelling: bool) {
        use ModelConditionFlagType as M;
        let me = w.me();
        if let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)) {
            let set = if isTravelling { LocomotorSetType::LOCOMOTORSET_PANIC } else { LocomotorSetType::LOCOMOTORSET_NORMAL };
            AIInterface::chooseLocomotorSet(w, ai, set);
            AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| {
                loco.setFlag(Locomotor_LocoFlag::ALLOW_INVALID_POSITION, true);
                loco.setFlag(Locomotor_LocoFlag::ULTRA_ACCURATE, true) // set ultra-accurate just so AI won't try to adjust our dest
            });
        }
        let shown = &mut w[me].m_modelCondition;
        shown.set(M::MODELCONDITION_DOOR_1_OPENING, !isTravelling);
        shown.set(M::MODELCONDITION_DOOR_1_CLOSING, isTravelling);
        shown.set(M::MODELCONDITION_JETAFTERBURNER, isTravelling);
        if let Some(name) = Object::getTemplate(w, me.idx()).getPerUnitSound(b"Afterburner") {
            soundLoop(w, name, isTravelling)
        }
    }

    fn update(w: &mut W, this: Gunship) -> SleepTime {
        if w[w.me()].isEffectivelyDead() {
            return UPDATE_SLEEP_FOREVER;
        }
        if w[this].isAtWork() {
            Self::fly(w, this)
        }
        match w[this].m_status {
            S::GUNSHIP_STATUS_ORBITING if w.getFrame() >= w[this].m_orbitEscapeFrame => Self::disengageAndDepartAO(w, this),
            S::GUNSHIP_STATUS_ORBITING => {
                let gattling = w.findObjectByID(w[this].m_gattlingID);
                // Only every few frames do we re-evaluate the target object
                if w.getFrame().is_multiple_of(Self::data(w, this).m_howitzerFiringRate.max(1)) {
                    Self::aim(w, this, gattling)
                }
                if gattling.is_some_and(|it| w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON)) {
                    Self::strafe(w, this)
                }
            }
            S::GUNSHIP_STATUS_DEPARTING if !TerrainLogic_getExtentIncludingBorder(w).isInRegionNoZ(w[w.me()].getPosition()) => {
                let me = w.me().idx();
                w.then(rank::DAMAGE, me, move |w| TheGameLogic_destroyObject(w, me));
                w[this].m_status = S::GUNSHIP_STATUS_IDLE;
                Self::cleanUp(w, this)
            }
            _ => {}
        }
        UPDATE_SLEEP_NONE
    }

    /// On its way to the circle, and around in it
    fn fly(w: &mut W, this: Gunship) {
        let (d, me) = (Self::data(w, this), w.me().idx());
        //   init'l    apogee
        //   target *<-------->*
        //    posi  ^\         /
        //          | \      /
        //  perigee |  \   /
        //          |   */ declination
        //          |  / \
        //          v/    * m_satelliteposition
        //          *
        //          |
        //          |
        //          * gunship->getPosition()
        // perigee is the point in the orbital arc nearest the satellite being captured
        let target = w[this].m_initialTargetPosition;
        let (perigee, distanceToTarget) = flat(*w[me].getPosition() - target);
        // apogee is the anteclockwise point fathest from the perigee line
        let apogee = Coord3D { x: -perigee.y, y: perigee.x, z: 0.0 };
        // declination intersects line [p][a], given an attack slope of n1/n2
        let n1 = if d.m_orbitInsertionSlope < ORBIT_INSERTION_SLOPE_MIN { ORBIT_INSERTION_SLOPE_MIN } else { d.m_orbitInsertionSlope };
        let n1 = if n1 > ORBIT_INSERTION_SLOPE_MAX { ORBIT_INSERTION_SLOPE_MAX } else { n1 };
        let n2 = 1.0 - n1;
        // scale out to the orbital radius
        let orbitalRadius = d.m_gunshipOrbitRadius;
        w[this].m_satellitePosition.x = target.x + (perigee.x * n1 + apogee.x * n2) * orbitalRadius;
        w[this].m_satellitePosition.y = target.y + (perigee.y * n1 + apogee.y * n2) * orbitalRadius;
        if let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)) {
            let to = w[this].m_satellitePosition;
            AIUpdateInterface::aiMoveToPosition(w, ai, &to, AI)
        }

        // Constrain Target Override to the targeting radius
        let constraintRadius = d.m_attackAreaRadius - d.m_targetingReticleRadius;
        let mut delta = target - w[this].m_overrideTargetDestination;
        if delta.length() > constraintRadius {
            delta.normalize();
            w[this].m_overrideTargetDestination.x = target.x - delta.x * constraintRadius;
            w[this].m_overrideTargetDestination.y = target.y - delta.y * constraintRadius
        }
        let reticle = w[this].m_overrideTargetDestination;
        Self::withDecals(w, this, |area, cross, w| {
            area.setPosition(w, ATTACK_AREA, &target);
            cross.setPosition(w, RETICLE, &reticle)
        });

        // close enough to shoot
        if w[this].m_status == S::GUNSHIP_STATUS_INSERTING && distanceToTarget < orbitalRadius {
            w[this].m_status = S::GUNSHIP_STATUS_ORBITING;
            w[this].m_orbitEscapeFrame = w.getFrame().wrapping_add(d.m_orbitFrames);
            if let Some(gattling) = w.findObjectByID(w[this].m_gattlingID) {
                w.then(rank::ORDER, gattling, move |w| {
                    Object_clearDisabled(w, gattling, DisabledType::DISABLED_PARALYZED);
                })
            }
            Self::setTravelling(w, false)
        }
    }

    /// The enemy nearest to the place, no farther than this from it
    fn enemyAt(w: &W, pos: &Coord3D, radius: Real, orbitRadius: Real) -> Option<Obj> {
        let (me, ship) = (w.me().idx(), *w[w.me()].getPosition());
        let player = Object::getPlayerIndex(w, me)?;
        let of = w.the::<PlayerList>().enemiesOf(player);
        // isFairDistanceFromShip
        let isFair = |it: Obj| flat(ship - *w[it].getPosition()).1 > orbitRadius * 0.75;
        let mut allow = |it: Obj| {
            !w[it].isEffectivelyDead()
                && w[it].isOffMap() == w[me].isOffMap()
                && Object::getRelationship(w, me, it) == Relationship::ENEMIES
                && !isStealthedAndUndetected(w, me, it)
                && weapons::isPossible(Object_getAbleToAttackSpecificObject(w, me, AbleToAttackType::ATTACK_NEW_TARGET, Some(it), AI))
                && Object_getShroudedStatus(w, it, player) == ObjectShroudStatus::OBJECTSHROUD_CLEAR
                && isFair(it)
        };
        let (around, dc) = (Around::Pos(*pos), DistanceCalculationType::FROM_BOUNDINGSPHERE_2D);
        if w.isExact() {
            // Whoever covers the place is at 0 from it. Of several the original, which sorts them, takes the one that was found last.
            return iterateObjectsNearToFar(w, around, radius, dc, allow).first().map(|(it, _)| *it);
        }
        PartitionManager_closest(w, around, radius, dc, of, &mut allow).map(|(it, _)| it)
    }
    fn aim(w: &mut W, this: Gunship, gattling: Option<Obj>) {
        let (d, me) = (Self::data(w, this), w.me().idx());
        let (reticle, target) = (w[this].m_overrideTargetDestination, w[this].m_initialTargetPosition);
        w[this].m_positionToShootAt = reticle; // unless we get a hit, below
        // This will find a valid target within the targeting reticle
        let mut enemy = Self::enemyAt(w, &reticle, d.m_targetingReticleRadius, d.m_gunshipOrbitRadius);
        // We want the wide-range autoacquire power disabled for human players so that the spectregunship requires babysitting at all times
        let isHuman = Object::getControllingPlayer(w, me).is_some_and(|player| w[player].m_playerType == PlayerType::PLAYER_HUMAN);
        if enemy.is_none() && !isHuman {
            // This will find a valid target anywhere inside the targeting area (the big circle)
            enemy = Self::enemyAt(w, &target, d.m_attackAreaRadius, d.m_gunshipOrbitRadius);
            if let Some(enemy) = enemy {
                w[this].m_positionToShootAt = *w[enemy].getPosition()
            }
        }
        // lets keep a constant barrage of gattling bullets on the current aim location
        let at = w[this].m_gattlingTargetPosition;
        if let Some(gattling) = gattling {
            tellAI(w, gattling, move |w, ai| match enemy {
                Some(enemy) => AIUpdateInterface::aiAttackObject(w, ai, enemy, LOTS_OF_SHOTS, AI), // either in the reticle or the targeting area
                None => AIUpdateInterface::aiAttackPosition(w, ai, &at, LOTS_OF_SHOTS, AI),
            })
        }
        // If the gattling gun has been plinking the target long enough, lets follow with a volley of howitzer fire
        if w[this].m_okToFireHowitzerCounter > d.m_howitzerFollowLag && d.m_howitzerWeaponTemplate.is_some() {
            // The C++ calls the random number of whole numbers here, which cuts both limits off.
            let offs = d.m_randomOffsetForHowitzer as i32;
            let x = at.x + w.int(-offs, offs) as Real;
            let y = at.y + w.int(-offs, offs) as Real;
            let howitzer = d.m_howitzerWeaponTemplate;
            w.then(rank::DAMAGE, me, move |w| TheWeaponStore_createAndFireTempWeapon(w, howitzer, Some(me), &Coord3D { x, y, z: at.z }));
            unitSound(w, "HowitzerFire")
        }
    }
    /// I am going to wind my gattling gun toward the next good spot, whether an object's position or a cursor position
    fn strafe(w: &mut W, this: Gunship) {
        let d = Self::data(w, this);
        if d.m_gattlingStrafeFXParticleSystem.is_none() {
            return;
        }
        let strafingIncrement = perStep(w, d.m_strafingIncrement);
        let it = &mut w[this];
        let mut delta = it.m_positionToShootAt - it.m_gattlingTargetPosition;
        if delta.length() < strafingIncrement {
            it.m_gattlingTargetPosition = it.m_positionToShootAt;
            it.m_okToFireHowitzerCounter = it.m_okToFireHowitzerCounter.wrapping_add(1)
        } else {
            it.m_okToFireHowitzerCounter = 0;
            delta.normalize();
            delta.scale(strafingIncrement);
            it.m_gattlingTargetPosition += delta
        }
        // This makes the client smoke effects of the gattling cannon strafing the ground toward the attack position
        if beginsFrame(w, 0) {
            let pos = w[this].m_gattlingTargetPosition;
            let system = rules(w).TheParticleSystemManager.keyOf(d.m_gattlingStrafeFXParticleSystem);
            show(w, Audience::Thing, Seen::Strafed { system, pos })
        }
    }

    /// Cease fire, return to base: head off the map in the direction you are facing
    fn disengageAndDepartAO(w: &mut W, this: Gunship) {
        const mapSize: Real = 99999.0;
        let me = w.me();
        w[this].m_status = S::GUNSHIP_STATUS_DEPARTING;
        let dir = w[me].getUnitDirectionVector3D();
        let exitPoint = Coord3D { x: dir.x * mapSize, y: dir.y * mapSize, ..dir } + *w[me].getPosition();
        if let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)) {
            AIUpdateInterface::aiMoveToPosition(w, ai, &exitPoint, AI)
        }
        Self::setTravelling(w, true);
        Self::cleanUp(w, this)
    }
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |_| true,
            |w, this: Gunship| {
                let (d, player) = (data::<SpectreGunshipUpdateModuleData>(w, this.idx()), Object::getPlayerIndex(w, w.me().idx()));
                Self::withDecals(w, this, |area, reticle, w| {
                    area.again(w, ATTACK_AREA, &d.m_attackAreaDecalTemplate, d.m_attackAreaRadius, player);
                    reticle.again(w, RETICLE, &d.m_targetingReticleDecalTemplate, d.m_targetingReticleRadius, player)
                })
            },
        )
    }
    fn withDecals(w: &mut W, this: Gunship, does: impl FnOnce(&mut RadiusDecal, &mut RadiusDecal, &mut W)) {
        let (mut area, mut reticle) = (std::mem::take(&mut w[this].m_attackAreaDecal), std::mem::take(&mut w[this].m_targetingReticleDecal));
        does(&mut area, &mut reticle, w);
        (w[this].m_attackAreaDecal, w[this].m_targetingReticleDecal) = (area, reticle)
    }
    fn clearDecals(w: &mut W, this: Gunship) {
        Self::withDecals(w, this, |area, reticle, w| {
            area.clear(w, ATTACK_AREA);
            reticle.clear(w, RETICLE)
        })
    }
    fn cleanUp(w: &mut W, this: Gunship) {
        Self::clearDecals(w, this);
        if let Some(gattling) = w.findObjectByID(w[this].m_gattlingID) {
            w.then(rank::DAMAGE, gattling, move |w| TheGameLogic_destroyObject(w, gattling))
        }
    }
}
