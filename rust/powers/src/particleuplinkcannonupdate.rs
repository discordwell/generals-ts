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

//! Translated to Rust and changed: ParticleUplinkCannonUpdate.cpp and ParticleUplinkCannonUpdate.h: a beam from the ground to the sky and down again, which burns whatever it goes over. Its player drives it; a computer lets it swing.

use crate::*;
use bitflags::DisabledMaskType;
use damage::*;
use enums::*;
use fields::fields;
use math::basetype::PI;
use math::basetype::{Coord3D, RTS};
use math::matrix3d::Matrix3D;
use math::trig::ACos;
use math::vector2::Vector2;
use math::vector3::Vector3;
use math::wwmath::WWMath;
use object::*;
use xfer::{Saved, Snapshot, Xfer, ofGame, xferVersion};

pub const MAX_OUTER_NODES: usize = 16;

fields! {
    /// Of LaserUpdate.h: how wide a beam is.
    #[derive(Clone)]
    pub struct LaserRadiusUpdate, state {
        m_widening: bool, state;
        m_decaying: bool, state;
        m_widenStartFrame: u32, state;
        m_widenFinishFrame: u32, state;
        m_currentWidthScalar: Real = 1.0, state;
        m_decayStartFrame: u32, state;
        m_decayFinishFrame: u32, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct ParticleUplinkCannonUpdate : SpecialPowerUpdateModule, state {
        m_status: PUCStatus = PUCStatus::STATUS_IDLE, state;
        m_laserStatus: LaserStatus = LaserStatus::LASERSTATUS_NONE, state;
        m_frames: u32, state;
        m_outerSystemIDs: [ParticleSystemID; MAX_OUTER_NODES], state;
        m_laserBeamIDs: [DrawableID; MAX_OUTER_NODES], state;
        m_groundToOrbitBeamID: DrawableID = DrawableID::INVALID_DRAWABLE_ID, state;
        m_orbitToTargetBeamID: DrawableID = DrawableID::INVALID_DRAWABLE_ID, state;
        m_connectorSystemID: ParticleSystemID = ParticleSystemID::INVALID_PARTICLE_SYSTEM_ID, state;
        m_laserBaseSystemID: ParticleSystemID = ParticleSystemID::INVALID_PARTICLE_SYSTEM_ID, state;
        m_connectorNodePosition: Coord3D, state;
        m_laserOriginPosition: Coord3D, state;
        m_overrideTargetDestination: Coord3D, state;
        m_upBonesCached: bool, state;
        m_defaultInfoCached: bool, state;
        m_invalidSettings: bool, state;
        m_initialTargetPosition: Coord3D, state;
        m_currentTargetPosition: Coord3D, state;
        m_scorchMarksMade: u32, state;
        m_nextScorchMarkFrame: u32, state;
        m_nextLaunchFXFrame: u32, state;
        m_damagePulsesMade: u32, state;
        m_nextDamagePulseFrame: u32, state;
        m_startAttackFrame: u32, state;
        m_startDecayFrame: u32, state;
        m_lastDrivingClickFrame: u32, state;
        m_2ndLastDrivingClickFrame: u32, state;
        m_manualTargetMode: bool, state;
        m_scriptedWaypointMode: bool, state;
        m_nextDestWaypointID: u32, state;
        m_specialPowerModule: Option<Idx<SpecialPowerModule>>, state;
        m_outerNodeOrientations: [Matrix3D; MAX_OUTER_NODES] = [identity(); MAX_OUTER_NODES], state;
        m_outerNodePositions: [Coord3D; MAX_OUTER_NODES], state;
        ///  How wide the beam is, as in GeneralsX. Electronic Arts' code asks the drawable's LaserUpdate, which the client brings up to date before each frame of the logic. This gives the same numbers, whenever the client draws.

        m_orbitToTargetLaserRadius: LaserRadiusUpdate, state;
        m_clientShroudedLastFrame: bool, state;
    }
}
impl Snapshot for ParticleUplinkCannonUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, ofGame(3, 2))?;
        self.base.xfer(xfer)?;
        self.m_status.xfer(xfer)?;
        self.m_laserStatus.xfer(xfer)?;
        self.m_frames.xfer(xfer)?;
        // By their names the judge knows what only the picture numbers, and what begins at bones as they are drawn in this moment.
        macro_rules! shown {
            ($($field:ident)*) => { $(xfer.at("ParticleUplinkCannonUpdate", stringify!($field)); self.$field.xfer(xfer)?;)* };
        }
        shown!(m_outerSystemIDs m_laserBeamIDs m_groundToOrbitBeamID m_orbitToTargetBeamID m_connectorSystemID m_laserBaseSystemID);
        xfer::pieceOf(&mut self.m_outerNodePositions, xfer)?;
        xfer::rawAll(&mut self.m_outerNodeOrientations, xfer)?;
        shown!(m_connectorNodePosition m_laserOriginPosition);
        self.m_overrideTargetDestination.xfer(xfer)?;
        self.m_upBonesCached.xfer(xfer)?;
        self.m_defaultInfoCached.xfer(xfer)?;
        self.m_invalidSettings.xfer(xfer)?;
        self.m_initialTargetPosition.xfer(xfer)?;
        self.m_currentTargetPosition.xfer(xfer)?;
        self.m_scorchMarksMade.xfer(xfer)?;
        self.m_nextScorchMarkFrame.xfer(xfer)?;
        self.m_nextLaunchFXFrame.xfer(xfer)?;
        self.m_damagePulsesMade.xfer(xfer)?;
        self.m_nextDamagePulseFrame.xfer(xfer)?;
        self.m_startAttackFrame.xfer(xfer)?;
        if version >= 2 {
            self.m_startDecayFrame.xfer(xfer)?
        }
        self.m_lastDrivingClickFrame.xfer(xfer)?;
        self.m_2ndLastDrivingClickFrame.xfer(xfer)?;
        if version >= 3 {
            self.m_manualTargetMode.xfer(xfer)?;
            self.m_scriptedWaypointMode.xfer(xfer)?;
            self.m_nextDestWaypointID.xfer(xfer)?
        }
        Ok(())
    }
}
class!(ParticleUplinkCannonUpdate = classes::PARTICLE_UPLINK_CANNON_UPDATE, shared, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

type This = Mine<ParticleUplinkCannonUpdate>;
use LaserStatus as L;
use PUCStatus as S;

const ALMOST_1: Real = 0.99999;

impl LaserRadiusUpdate {
    /// It grows from nothing to its whole width in so many frames.
    fn initRadius(now: u32, growthFrames: u32) -> LaserRadiusUpdate {
        if growthFrames == 0 {
            return LaserRadiusUpdate::default();
        }
        LaserRadiusUpdate {
            m_widening: true,
            m_widenStartFrame: now,
            m_widenFinishFrame: now.wrapping_add(growthFrames),
            m_currentWidthScalar: 0.0,
            ..Default::default()
        }
    }
    fn setDecayFrames(&mut self, now: u32, decayFrames: u32) {
        if decayFrames > 0 {
            (self.m_decaying, self.m_decayStartFrame, self.m_decayFinishFrame) = (true, now, now.wrapping_add(decayFrames));
            self.m_currentWidthScalar = 1.0
        }
    }
    fn updateRadius(&mut self, now: u32) {
        let part = |start: u32, finish: u32| now.wrapping_sub(start) as Real / finish.wrapping_sub(start) as Real;
        if self.m_decaying {
            let left = 1.0 - part(self.m_decayStartFrame, self.m_decayFinishFrame);
            self.m_currentWidthScalar = if left <= 0.0 { 0.0 } else { left }
        } else if self.m_widening {
            self.m_currentWidthScalar = part(self.m_widenStartFrame, self.m_widenFinishFrame);
            if self.m_currentWidthScalar >= 1.0 {
                (self.m_currentWidthScalar, self.m_widening) = (1.0, false)
            }
        }
    }
}

impl ParticleUplinkCannonUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| {
            Self::update(w, this.cast());
            UPDATE_SLEEP_NONE
        }),
        disabledTypesToProcess: Some(|_, _| {
            DisabledMaskType::of([
                DisabledType::DISABLED_SUBDUED,
                DisabledType::DISABLED_UNDERPOWERED,
                DisabledType::DISABLED_EMP,
                DisabledType::DISABLED_HACKED,
            ])
        }),
        onObjectCreated: Some(|w, this| {
            let (this, pos) = (own::<Self>(this), *w[w.me()].getPosition());
            w[this].m_invalidSettings = data::<ParticleUplinkCannonUpdateModuleData>(w, this).m_specialPowerTemplate.is_none();
            (w[this].m_connectorNodePosition, w[this].m_laserOriginPosition) = (pos, pos)
        }),
        loadPostProcess: Some(|w, this| Self::loadPostProcess(w, own(this))),
        specialPowerUpdate: Some(&SpecialPowerUpdateInterface {
            initiateIntentToDoSpecialPower: |w, this, power, target, commandOptions| {
                let Some(me) = w.owner::<_, Object>(this) else { return false };
                let mut w = w.be(me);
                let this = w.mine(this).cast();
                Self::initiateIntentToDoSpecialPower(&mut w, this, power, target, commandOptions)
            },
            isActive: |w, this| w[this.cast::<Self>()].m_status != S::STATUS_IDLE,
            isPowerCurrentlyInUse: |w, this, _| {
                let start = w[this.cast::<Self>()].m_startAttackFrame;
                start != 0 && start <= w.getFrame()
            },
            doesSpecialPowerHaveOverridableDestination: |_, _| true,
            doesSpecialPowerHaveOverridableDestinationActive: |w, this| {
                matches!(w[this.cast::<Self>()].m_status, S::STATUS_PREFIRE | S::STATUS_FIRING | S::STATUS_POSTFIRE)
            },
            setSpecialPowerOverridableDestination: |w, this, loc| {
                if w.owner::<_, Object>(this).is_some_and(|me| !w[me].isDisabled()) {
                    let now = w.getFrame();
                    let it = &mut w[this.cast::<Self>()];
                    (it.m_overrideTargetDestination, it.m_manualTargetMode) = (*loc, true);
                    (it.m_2ndLastDrivingClickFrame, it.m_lastDrivingClickFrame) = (it.m_lastDrivingClickFrame, now)
                }
            },
            ..SpecialPowerUpdateModule::SPECIAL_POWER_UPDATE
        }),
        ..ModuleClass::of::<Self>()
    };

    fn data<'a>(w: &W<'a>, this: This) -> &'a ParticleUplinkCannonUpdateModuleData {
        data::<ParticleUplinkCannonUpdateModuleData>(w, this.idx())
    }
    fn power(w: &mut W, this: This) -> Option<Idx<SpecialPowerModule>> {
        if w[this].m_specialPowerModule.is_none() {
            w[this].m_specialPowerModule = Object::getSpecialPowerModule(w, w.me().idx(), Self::data(w, this).m_specialPowerTemplate)
        }
        w[this].m_specialPowerModule
    }

    fn initiateIntentToDoSpecialPower(w: &mut Now, this: This, power: SpecialPowerTemplateRef, target: &SpecialPowerTarget, commandOptions: u32) -> bool {
        // Check to make sure our modules are connected.
        let Some(module) = Self::power(w, this).filter(|module| SpecialPowerModule::isModuleForPower(w, *module, power)) else { return false };
        let now = w.getFrame();
        w[this].m_laserStatus = L::LASERSTATUS_NONE;
        let isDriven = commandOptions & CommandOption::COMMAND_FIRED_BY_SCRIPT.0 as u32 == 0;
        let way = target.way.and_then(|way| waypoint(w, way.0));
        let mut pos = target.pos.or_else(|| target.obj.map(|obj| *w[obj].getPosition())).unwrap_or_default();
        if isDriven {
            // All human players have manual control and must "drive" the beam around!
            w[this].m_startAttackFrame = now;
            w[this].m_manualTargetMode = true;
            w[this].m_overrideTargetDestination = pos;
            w[this].m_currentTargetPosition = pos
        } else {
            // All computer controlled players have automatic control -- the "S" curve. Or script fired with a specific waypoint path, so set things up to follow the waypoint!
            w[this].m_startAttackFrame = now.max(1);
            Self::setLogicalStatus(w, this, S::STATUS_READY_TO_FIRE);
            SpecialPowerModule::setReadyFrame(w, module, now);
            if let Some((place, _)) = way {
                pos = place;
                (w[this].m_scriptedWaypointMode, w[this].m_currentTargetPosition) = (true, pos);
                w[this].m_nextDestWaypointID = target.way.map_or(0, |way| way.0 as u32);
                Self::nextWaypoint(w, this)
            }
        }
        w[this].m_initialTargetPosition = pos;
        w[this].m_startDecayFrame = w[this].m_startAttackFrame.wrapping_add(Self::data(w, this).m_totalFiringFrames);
        SpecialPowerModule::markSpecialPowerTriggered(w, module, Some(&pos));
        true
    }
    /// Advance to the next waypoint. The original stops here with a crash, at the end of each path.
    fn nextWaypoint(w: &mut W, this: This) {
        let links = waypoint(w, w[this].m_nextDestWaypointID as i32).map(|(_, links)| links).unwrap_or_default();
        let which = if links.is_empty() { 0 } else { w.int(0, links.len() as i32 - 1) as usize };
        match links.get(which).and_then(|next| Some((*next, waypoint(w, *next)?.0))) {
            Some((next, place)) => (w[this].m_nextDestWaypointID, w[this].m_overrideTargetDestination) = (next as u32, place),
            None => w[this].m_nextDestWaypointID = WaypointID::INVALID_WAYPOINT_ID.0 as u32,
        }
    }

    fn update(w: &mut W, this: This) {
        let (me, now, data) = (w.me(), w.getFrame(), Self::data(w, this));
        let Some(power) = Self::power(w, this).filter(|_| !w[this].m_invalidSettings) else { return };
        // must test SOLD *before* the others.
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD) {
            // killEverything: the beam goes with the flares, and not only when the building has gone (see showIt).
            return Self::setLogicalStatus(w, this, S::STATUS_IDLE);
        }
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) || w[me].isEffectivelyDead() {
            return;
        }
        // Check to see what our status is -- there are a couple:
        // 1) Idle while waiting to get near the time when we should be preparing to be ready.
        // 2) If superweapon delay is nuked (cheat) then we need to make the building ready now.
        let readyToFireFrame = if SpecialPowerModule::isReady(w, power) { now } else { SpecialPowerModule::getReadyFrame(w, power) };
        let almostReadyFrame = readyToFireFrame.wrapping_sub(data.m_readyDelayFrames);
        let raiseAntennaFrame = almostReadyFrame.wrapping_sub(data.m_raiseAntennaFrames);
        let beginChargeFrame = raiseAntennaFrame.wrapping_sub(data.m_beginChargeFrames);

        let start = w[this].m_startAttackFrame;
        if start != 0 && start <= now {
            use DisabledType as D;
            let ends = [D::DISABLED_UNDERPOWERED, D::DISABLED_EMP, D::DISABLED_SUBDUED, D::DISABLED_HACKED];
            if w[this].m_startDecayFrame > now && ends.into_iter().any(|kind| w[me].isDisabledByType(kind)) {
                // We must end the special power early! ABORT! ABORT!
                w[this].m_startDecayFrame = now
            }
            let decay = w[this].m_startDecayFrame;
            let orbital = Orbital {
                birth: start.wrapping_add(data.m_beamTravelFrames),
                decay: decay.wrapping_add(data.m_beamTravelFrames),
                death: decay.wrapping_add(data.m_beamTravelFrames).wrapping_add(data.m_widthGrowFrames),
            };
            Self::updateLaser(w, this, &orbital);
            if matches!(w[this].m_laserStatus, L::LASERSTATUS_BORN | L::LASERSTATUS_DECAYING) && orbital.birth <= now && now <= orbital.death {
                Self::burn(w, this, &orbital)
            }
            let status = if decay.wrapping_add(data.m_widthGrowFrames) <= now {
                S::STATUS_PACKING
            } else if decay <= now {
                S::STATUS_POSTFIRE
            } else {
                S::STATUS_FIRING
            };
            Self::setLogicalStatus(w, this, status)
        } else if readyToFireFrame <= now {
            Self::setLogicalStatus(w, this, S::STATUS_READY_TO_FIRE)
        } else if almostReadyFrame <= now {
            Self::setLogicalStatus(w, this, S::STATUS_ALMOST_READY)
        } else if raiseAntennaFrame <= now {
            Self::setLogicalStatus(w, this, S::STATUS_PREPARING)
        } else if beginChargeFrame <= now {
            Self::setLogicalStatus(w, this, S::STATUS_CHARGING)
        } else if w[this].m_status == S::STATUS_READY_TO_FIRE && !RTS::GENERALS() {
            // The particle cannon timer has been reset (sabotaged?) If so, when ready, pack it up again.
            Self::setLogicalStatus(w, this, S::STATUS_PACKING)
        }
        if w[this].m_status == S::STATUS_FIRING && w[this].m_nextLaunchFXFrame <= now {
            // Generate iteration of fxlist for beam launching
            let origin = w[this].m_laserOriginPosition;
            effectAt(w, data.m_beamLaunchFX, &origin);
            w[this].m_nextLaunchFXFrame = now.wrapping_add(data.m_framesBetweenLaunchFXRefresh)
        }
    }

    /// How wide the beam is no file says: the original has it from the picture. It goes by when the beam came down, or began to fade.
    fn loadPostProcess(w: &mut Now, this: Idx<Self>) {
        let (now, data) = (w.getFrame(), data::<ParticleUplinkCannonUpdateModuleData>(w, this));
        let it = &mut w[this];
        if matches!(it.m_laserStatus, L::LASERSTATUS_BORN | L::LASERSTATUS_DECAYING) {
            let since = |frame: u32| frame.wrapping_add(data.m_beamTravelFrames);
            let mut radius = LaserRadiusUpdate::initRadius(since(it.m_startAttackFrame), data.m_widthGrowFrames);
            if it.m_laserStatus == L::LASERSTATUS_DECAYING {
                radius.setDecayFrames(since(it.m_startDecayFrame), data.m_widthGrowFrames)
            }
            radius.updateRadius(now);
            it.m_orbitToTargetLaserRadius = radius
        }
    }
    /// The beam that comes down: whether it is there, grows, or fades.
    fn updateLaser(w: &mut W, this: This, orbital: &Orbital) {
        let (now, grow) = (w.getFrame(), Self::data(w, this).m_widthGrowFrames);
        let it = &mut w[this];
        match it.m_laserStatus {
            // Means we are eligible to fire!
            L::LASERSTATUS_NONE if orbital.birth <= now => {
                it.m_orbitToTargetLaserRadius = LaserRadiusUpdate::initRadius(now, grow);
                it.m_laserStatus = L::LASERSTATUS_BORN;
                (it.m_scorchMarksMade, it.m_nextScorchMarkFrame) = (0, now);
                (it.m_damagePulsesMade, it.m_nextDamagePulseFrame) = (0, now)
            }
            L::LASERSTATUS_BORN if orbital.decay <= now => {
                it.m_orbitToTargetLaserRadius.setDecayFrames(now, grow);
                it.m_laserStatus = L::LASERSTATUS_DECAYING
            }
            L::LASERSTATUS_DECAYING if orbital.death <= now => {
                it.m_laserStatus = L::LASERSTATUS_DEAD;
                it.m_startAttackFrame = 0;
                Self::setLogicalStatus(w, this, S::STATUS_IDLE)
            }
            _ => return,
        }
        Self::showIt(w, this, false)
    }

    /// The beam goes on a little, and burns.
    fn burn(w: &mut W, this: This, orbital: &Orbital) {
        let (me, now, data) = (w.me().idx(), w.getFrame(), Self::data(w, this));
        let mut current = if !w[this].m_manualTargetMode && !w[this].m_scriptedWaypointMode { Self::swing(w, this, orbital) } else { Self::drive(w, this) };
        // Regardless of which method we used to set the target position, make sure the z position is at the terrain.
        current.z = groundHeight(w, current.x, current.y);
        w[this].m_currentTargetPosition = current;
        w[this].m_orbitToTargetLaserRadius.updateRadius(now);
        let radius = laserRadius(w, &data.m_particleBeamLaserName) * w[this].m_orbitToTargetLaserRadius.m_currentWidthScalar;
        // so many in all, evenly over its time
        let next = |made: u32, total: u32| (orbital.birth as Real + made as Real / total as Real * orbital.death.wrapping_sub(orbital.birth) as Real) as u32;
        let isScorching = w[this].m_nextScorchMarkFrame <= now;
        if isScorching {
            w[this].m_scorchMarksMade += 1;
            w[this].m_nextScorchMarkFrame = next(w[this].m_scorchMarksMade, data.m_totalScorchMarks);
            effectAt(w, data.m_groundHitFX, &current);
            // Also reveal vision because the owning player has full rights to watch the carnage he created!
            if let Some(player) = Object::getPlayerIndex(w, me) {
                let range = data.m_revealRange;
                w.then(rank::COUNT, me, move |w| {
                    PartitionManager_doShroudReveal(w, &current, range, 1 << player);
                    PartitionManager_undoShroudReveal(w, &current, range, 1 << player)
                })
            }
        }
        if w[this].m_nextDamagePulseFrame <= now {
            w[this].m_damagePulsesMade += 1;
            w[this].m_nextDamagePulseFrame = next(w[this].m_damagePulsesMade, data.m_totalDamagePulses);
            let it = this.idx();
            w.then(rank::DAMAGE, me, move |w| Self::pulse(&mut w.be(me), it, current, radius))
        }
        Self::showIt(w, this, isScorching)
    }
    fn pulse(w: &mut Now, this: Idx<Self>, at: Coord3D, radius: Real) {
        let (me, data) = (w.me().idx(), data::<ParticleUplinkCannonUpdateModuleData>(w, this));
        // Whole seconds: both are integers.
        let seconds = (data.m_totalFiringFrames / stepsPerSecond(w)) as Real;
        let in_ = DamageInfoInput {
            m_amount: seconds * data.m_damagePerSecond / data.m_totalDamagePulses as Real,
            m_sourceID: w.getID(me),
            m_damageType: data.m_damageType,
            m_deathType: data.m_deathType,
            ..Default::default()
        };
        let mut damageInfo = DamageInfo { in_, ..Default::default() }; // One for all, as in the original
        let isAlive = |w: &W, it: Obj| !w[it].isEffectivelyDead();
        let range = radius * data.m_damageRadiusScalar;
        for (victim, _) in iterateObjectsInRange(w, Around::Pos(at), range, DistanceCalculationType::FROM_CENTER_2D, |it| isAlive(w, it)) {
            Object::attemptDamage(w, victim, &mut damageInfo)
        }
        // Create a remnant damaging object that will fade over time to represent the burning trail.
        let remnant = findTemplate(w, &data.m_damagePulseRemnantObjectName);
        if remnant.is_some() {
            let team = w[me].m_team;
            let remnant = TheThingFactory_newObject(w, remnant, team);
            setPosition(&mut w.be(remnant), &at)
        }
    }

    /// Calculate the position of the beam because it swaths -- a nice S curve centering at the target location!
    fn swing(w: &W, this: This, orbital: &Orbital) -> Coord3D {
        let (me, data, it) = (*w[w.me()].getPosition(), Self::data(w, this), &w[this]);
        // First determine the factor of time completed (ranges between 0.0 and 1.0)
        let factor = w.getFrame().wrapping_sub(orbital.birth) as Real / orbital.death.wrapping_sub(orbital.birth) as Real;
        // We're generating a swath that travels the points between sin( -1PI ) and sin( 1PI )
        let radians = factor * (2.0 * PI) - PI;
        let cxDistance = factor * data.m_swathOfDeathDistance - data.m_swathOfDeathDistance * 0.5; // cx is cartesian x
        let cxHeight = WWMath::Sin(radians) * data.m_swathOfDeathAmplitude;
        // Calculate the point position assuming the target position is on the x axis relative to the building.
        let length = |v: Coord3D| WWMath::Sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
        let to = Coord3D { x: it.m_initialTargetPosition.x - me.x, y: it.m_initialTargetPosition.y - me.y, z: it.m_initialTargetPosition.z - me.z };
        let point = Coord3D { x: cxDistance + length(to), y: cxHeight, z: 0.0 };
        // Now that we have our cartesian offset relative to the target coordinate, we need to rotate that offset so it's aligned to along the building -> target vector.
        let mut buildingToTarget = Vector2 { X: to.x, Y: to.y };
        buildingToTarget.Normalize();
        let mut cartesianTarget = Vector2 { X: point.x, Y: point.y };
        cartesianTarget.Normalize();
        let dot = Vector2::Dot_Product(&buildingToTarget, &cartesianTarget);
        // Account for numerical errors.
        let mut angle = ACos(if dot < -ALMOST_1 {
            -ALMOST_1
        } else if dot > ALMOST_1 {
            ALMOST_1
        } else {
            dot
        });
        if buildingToTarget.Y >= 0.0 {
            angle = -angle
        }
        let mut mtx = Matrix3D::of_Vector3(&Vector3 { X: 1.0, Y: 0.0, Z: 0.0 });
        mtx.Scale(length(point));
        mtx.Rotate_Z(-angle);
        let v = mtx.Get_X_Vector();
        Coord3D { x: me.x + v.X, y: me.y + v.Y, z: 0.0 }
    }
    /// To where its player has clicked, or from waypoint to waypoint
    fn drive(w: &mut W, this: This) -> Coord3D {
        let (data, it) = (Self::data(w, this), &w[this]);
        let (isScripted, mut current, to) = (it.m_scriptedWaypointMode, it.m_currentTargetPosition, it.m_overrideTargetDestination);
        // Because we double clicked, use the faster driving speed.
        let isFast = isScripted || it.m_lastDrivingClickFrame.wrapping_sub(it.m_2ndLastDrivingClickFrame) < data.m_doubleClickToFastDriveDelay;
        let speed = if isFast { data.m_manualFastDrivingSpeed } else { data.m_manualDrivingSpeed };
        let mut speed = speed / stepsPerSecond(w) as Real;
        // Calculate the distance from our current position to our target dest.
        let mut vector = Coord3D { x: to.x - current.x, y: to.y - current.y, z: to.z - current.z };
        let distance = WWMath::Sqrt(vector.x * vector.x + vector.y * vector.y + vector.z * vector.z);
        if distance < speed {
            // Don't allow the speed to overshoot the target point if close.
            speed = distance;
            // If we're in scripted waypoint mode, go to the next waypoint!
            if isScripted {
                Self::nextWaypoint(w, this)
            }
        }
        // Move the current target position in the desired direction and speed.
        vector.normalize();
        (current.x, current.y) = (current.x + vector.x * speed, current.y + vector.y * speed);
        current
    }

    fn setLogicalStatus(w: &mut W, this: This, newStatus: PUCStatus) {
        use ModelConditionFlagType as M;
        if w[this].m_status == newStatus {
            return;
        }
        // Whether it packs, unpacks, or stands there unpacked
        let looks = match newStatus {
            S::STATUS_IDLE => Some([false, false, false]),
            S::STATUS_PREPARING => Some([false, true, false]),
            S::STATUS_ALMOST_READY | S::STATUS_READY_TO_FIRE | S::STATUS_FIRING => Some([false, false, true]),
            S::STATUS_PACKING => Some([true, false, false]),
            _ => None,
        };
        for (which, isOn) in [M::MODELCONDITION_PACKING, M::MODELCONDITION_UNPACKING, M::MODELCONDITION_DEPLOYED].into_iter().zip(looks.iter().flatten()) {
            condition(w, which, *isOn)
        }
        match newStatus {
            S::STATUS_CHARGING | S::STATUS_PREPARING | S::STATUS_ALMOST_READY | S::STATUS_READY_TO_FIRE => w[this].m_laserStatus = L::LASERSTATUS_NONE,
            S::STATUS_FIRING => w[this].m_nextLaunchFXFrame = 0,
            _ => {}
        }
        w[this].m_status = newStatus;
        if w.isExact() && !w[this].m_defaultInfoCached {
            Self::calculateDefaultInformation(w, this)
        }
        // From where the beam goes up, once it stands there unpacked
        if newStatus.0 >= S::STATUS_ALMOST_READY.0 && !w[this].m_upBonesCached {
            let (me, data) = (w.me().idx(), Self::data(w, this));
            let [connector, origin] = [&data.m_connectorBoneName, &data.m_fireBoneName].map(|bone| Object::getSingleBonePositionAtStart(w, me, bone).pos);
            (w[this].m_connectorNodePosition, w[this].m_laserOriginPosition, w[this].m_upBonesCached) = (connector, origin, true)
        }
        Self::showIt(w, this, false)
    }
    /// Where its outer nodes are. Only the picture needs that, which finds them by itself, but a saved game of the original has them, and a cannon without such bones does nothing there.
    fn calculateDefaultInformation(w: &mut W, this: This) {
        let (me, data) = (w.me().idx(), Self::data(w, this));
        let (own, count) = (*w[me].getTransformMatrix(), data.m_outerEffectNumBones as usize);
        let bones = Object::getMultiLogicalBonePosition(w, me, &data.m_outerEffectBaseBoneName, count, false);
        if bones.len() != count {
            w[this].m_invalidSettings = true;
            return;
        }
        for (i, bone) in bones.iter().enumerate().take(MAX_OUTER_NODES) {
            let at = Matrix3D::Transform_Vector(&own, &bone.Get_Translation());
            w[this].m_outerNodePositions[i] = Coord3D { x: at.X, y: at.Y, z: at.Z };
            w[this].m_outerNodeOrientations[i] = Matrix3D::Multiply(&own, bone)
        }
        w[this].m_defaultInfoCached = true
    }
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(w, |it: &Self| it.m_status != S::STATUS_IDLE, |w, this| Self::showIt(w, this, false))
    }
    /// The picture has the flares, the beams and the sounds.
    fn showIt(w: &mut W, this: This, scorch: bool) {
        let who = w.getID(w.me().idx());
        let isSold = w[w.me()].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD);
        let laser = if isSold { L::LASERSTATUS_NONE } else { w[this].m_laserStatus };
        let (status, at) = (w[this].m_status, w[this].m_currentTargetPosition);
        show(w, Audience::Thing, Seen::Uplink { who, status, laser, at, scorch })
    }
}

/// When the beam comes down, begins to fade, and is gone
struct Orbital {
    birth: u32,
    decay: u32,
    death: u32,
}
/// Where a waypoint is, and to which ones it leads
fn waypoint(w: &W, id: i32) -> Option<(Coord3D, Vec<i32>)> {
    TerrainLogic_getWaypoint(w, id)
}
/// LaserUpdate::getTemplateLaserRadius: half of the width that the thing's W3DLaserDraw has
fn laserRadius(w: &W, name: &[u8]) -> Real {
    let template = findTemplate(w, name);
    if template.is_none() {
        return 0.0;
    }
    let (rules, draws) = (rules(w), &rules(w).thing(template).m_drawModuleInfo);
    draws.iter().find_map(|draw| rules.moduleDatas.find::<W3DLaserDrawModuleData>(draw.data)).map_or(0.0, |draw| draw.m_outerBeamWidth * 0.5)
}
