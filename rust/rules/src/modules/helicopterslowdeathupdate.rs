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

//! Translated to Rust and changed: of HelicopterSlowDeathUpdate.cpp and HelicopterSlowDeathUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct HelicopterSlowDeathBehaviorModuleData : SlowDeathBehaviorModuleData {
        /// (rads per frame) rate at which we do big circles down toward the ground
        m_spiralOrbitTurnRate: Real, "SpiralOrbitTurnRate": INI::parseAngularVelocityReal;
        /// (dist per frame) speed at which we move "forward" in the downward spiral
        m_spiralOrbitForwardSpeed: Real, "SpiralOrbitForwardSpeed": INI::parseVelocityReal;
        /// no damping
        m_spiralOrbitForwardSpeedDamping: Real = 1.0, "SpiralOrbitForwardSpeedDamping": INI::parseReal;
        /// (rads per frame) min turning rate at which we spin around our center of gravity
        m_minSelfSpin: Real, "MinSelfSpin": INI::parseAngularVelocityReal;
        /// (rads per frame) max turning rate at which we spin around our center of gravity
        m_maxSelfSpin: Real, "MaxSelfSpin": INI::parseAngularVelocityReal;
        /// (frames) every this many frames we will update the self spin angle, but we'll keep it inbetween the min and max self spin
        m_selfSpinUpdateDelay: Real, "SelfSpinUpdateDelay": INI::parseDurationReal;
        /// (radian) when we update the self spin every SelfSpinUpdateDelay frames, we change it this much, but keep it between min and max self spin
        m_selfSpinUpdateAmount: Real, "SelfSpinUpdateAmount": INI::parseAngleReal;
        /// a fraction of gravity we use to modify the helicopter's locomotor lift
        m_fallHowFast: Real, "FallHowFast": INI::parsePercentToReal;
        /// (frames) min and max frame that the blade will fly off at
        m_minBladeFlyOffDelay: Real, "MinBladeFlyOffDelay": INI::parseDurationReal;
        m_maxBladeFlyOffDelay: Real, "MaxBladeFlyOffDelay": INI::parseDurationReal;
        m_attachParticleSystem: ParticleSystemTemplateRef, "AttachParticle": parseParticleSystemTemplate;
        m_attachParticleBone: AsciiString, "AttachParticleBone": INI::parseAsciiString;
        /// loc attach particle system to if bone not present
        m_attachParticleLoc: Coord3D, "AttachParticleLoc": INI::parseCoord3D;
        m_bladeObjectName: AsciiString, "BladeObjectName": INI::parseAsciiString;
        /// bone name of main propeller blade
        m_bladeBone: AsciiString, "BladeBoneName": INI::parseAsciiString;
        m_oclEjectPilot: ObjectCreationListRef, "OCLEjectPilot": parseObjectCreationList;
        m_fxBlade: FXListRef, "FXBlade": parseFXList;
        m_oclBlade: ObjectCreationListRef, "OCLBlade": parseObjectCreationList;
        m_fxHitGround: FXListRef, "FXHitGround": parseFXList;
        m_oclHitGround: ObjectCreationListRef, "OCLHitGround": parseObjectCreationList;
        m_fxFinalBlowUp: FXListRef, "FXFinalBlowUp": parseFXList;
        m_oclFinalBlowUp: ObjectCreationListRef, "OCLFinalBlowUp": parseObjectCreationList;
        /// (frames) delay from when we hit the ground to final BOOM!
        m_delayFromGroundToFinalDeath: Real, "DelayFromGroundToFinalDeath": INI::parseDurationReal;
        /// final rubble object to create after it's ALL over
        m_finalRubbleObject: AsciiString, "FinalRubbleObject": INI::parseAsciiString;
        /// max braking we may use during death spiral
        m_maxBraking: Real = 99999.0, "MaxBraking": INI::parseAccelerationReal;
        /// Sound played during death sequence.
        m_deathSound: AsciiString, "SoundDeathLoop": parseAudioEventRTS;
    }
}
module_data!(HelicopterSlowDeathBehaviorModuleData: SlowDeathBehaviorModuleData);
