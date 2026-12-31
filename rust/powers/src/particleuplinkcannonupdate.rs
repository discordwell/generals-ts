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

//! Translated to Rust and changed: of ParticleUplinkCannonUpdate.cpp and ParticleUplinkCannonUpdate.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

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
        m_outerNodeOrientations: [Matrix3D; MAX_OUTER_NODES], state;
        m_outerNodePositions: [Coord3D; MAX_OUTER_NODES], state;
        ///  How wide the beam is, as in GeneralsX. Electronic Arts' code asks the drawable's LaserUpdate, which the client brings up to date before each frame of the logic. This gives the same numbers, whenever the client draws.

        m_orbitToTargetLaserRadius: LaserRadiusUpdate, state;
        m_clientShroudedLastFrame: bool, state;
    }
}
impl Snapshot for ParticleUplinkCannonUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, 3)?;
        self.base.xfer(xfer)?;
        self.m_status.xfer(xfer)?;
        self.m_laserStatus.xfer(xfer)?;
        self.m_frames.xfer(xfer)?;
        self.m_outerSystemIDs.xfer(xfer)?;
        self.m_laserBeamIDs.xfer(xfer)?;
        self.m_groundToOrbitBeamID.xfer(xfer)?;
        self.m_orbitToTargetBeamID.xfer(xfer)?;
        self.m_connectorSystemID.xfer(xfer)?;
        self.m_laserBaseSystemID.xfer(xfer)?;
        xfer::pieceOf(&mut self.m_outerNodePositions, xfer)?;
        xfer::rawAll(&mut self.m_outerNodeOrientations, xfer)?;
        self.m_connectorNodePosition.xfer(xfer)?;
        self.m_laserOriginPosition.xfer(xfer)?;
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
class!(ParticleUplinkCannonUpdate = classes::PARTICLE_UPLINK_CANNON_UPDATE, private, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

impl ParticleUplinkCannonUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("ParticleUplinkCannonUpdate.update")),
        disabledTypesToProcess: Some(|_, _| {
            DisabledMaskType::of([
                DisabledType::DISABLED_SUBDUED,
                DisabledType::DISABLED_UNDERPOWERED,
                DisabledType::DISABLED_EMP,
                DisabledType::DISABLED_HACKED,
            ])
        }),
        onObjectCreated: Some(|_, _| notYet("ParticleUplinkCannonUpdate.onObjectCreated")),
        loadPostProcess: Some(|_, _| notYet("ParticleUplinkCannonUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
