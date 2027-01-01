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

//! Of Locomotor.cpp and Locomotor.h the template and its store.

use crate::*;
use enums::*;
use fields::fields;
use ini::perFrame;

pub const BIGNUM: Real = 99999.0;

// -1 for a damaged one means "make the same as undamaged if not explicitly specified": see validate().
fields! {
    in Rules;
    #[derive(Clone)]
    pub struct LocomotorTemplate {
        m_name: AsciiString;
        /// flags indicating the kinds of surfaces we can use
        m_surfaces: u32, "Surfaces": INI::parseBitString32(TheLocomotorSurfaceTypeNames);
        /// max speed
        m_maxSpeed: Real, "Speed": INI::parseVelocityReal;
        /// max speed when "damaged"
        m_maxSpeedDamaged: Real = -1.0, "SpeedDamaged": INI::parseVelocityReal;
        /// we should never brake past this
        m_minSpeed: Real, "MinSpeed": INI::parseVelocityReal;
        /// max rate at which we can turn, in rads/frame
        m_maxTurnRate: Real, "TurnRate": INI::parseAngularVelocityReal;
        /// max turn rate when "damaged"
        m_maxTurnRateDamaged: Real = -1.0, "TurnRateDamaged": INI::parseAngularVelocityReal;
        /// max acceleration
        m_acceleration: Real, "Acceleration": INI::parseAccelerationReal;
        /// max acceleration when damaged
        m_accelerationDamaged: Real = -1.0, "AccelerationDamaged": INI::parseAccelerationReal;
        /// max lifting acceleration (flying objects only)
        m_lift: Real, "Lift": INI::parseAccelerationReal;
        /// max lift when damaged
        m_liftDamaged: Real = -1.0, "LiftDamaged": INI::parseAccelerationReal;
        /// max braking (deceleration)
        m_braking: Real = BIGNUM, "Braking": INI::parseAccelerationReal;
        /// we must be going >= this speed in order to turn
        m_minTurnSpeed: Real = BIGNUM, "MinTurnSpeed": INI::parseVelocityReal;
        /// our preferred height (if flying)
        m_preferredHeight: Real, "PreferredHeight": INI::parseReal;
        /// how aggressively to adjust to preferred height: 1.0 = very much so, 0.1 = gradually, etc
        m_preferredHeightDamping: Real = 1.0, "PreferredHeightDamping": INI::parseReal;
        /// for flying things, the radius at which they circle their "maintain" destination. (pos = cw, neg = ccw, 0 = smallest possible)
        m_circlingRadius: Real, "CirclingRadius": INI::parseReal;
        /// try to avoid going up or down at more than this speed, if possible
        m_speedLimitZ: Real = 999999.0, "SpeedLimitZ": INI::parseVelocityReal;
        /// extra 2dfriction to apply (via Physics)
        m_extra2DFriction: Real, "Extra2DFriction": parseFrictionPerSec;
        /// THRUST locos only: how much we deflect our thrust angle
        m_maxThrustAngle: Real, "MaxThrustAngle": INI::parseAngleReal;
        /// z-axis behavior
        m_behaviorZ: LocomotorBehaviorZ = LocomotorBehaviorZ::Z_NO_Z_MOTIVE_FORCE, "ZAxisBehavior": INI::parseIndexList(TheLocomotorBehaviorZNames);
        /// how we should diddle the Drawable to imitate this motion
        m_appearance: LocomotorAppearance = LocomotorAppearance::LOCO_OTHER, "Appearance": INI::parseIndexList(TheLocomotorAppearanceNames);
        /// Where we move - front, middle, back.
        m_movePriority: LocomotorPriority = LocomotorPriority::LOCO_MOVES_MIDDLE, "GroupMovementPriority": INI::parseIndexList(TheLocomotorPriorityNames);
        /// Maximum amount we will pitch up  under acceleration (including recoil.)
        m_accelPitchLimit: Real, "AccelerationPitchLimit": INI::parseAngleReal;
        /// Maximum amount we will pitch down under deceleration (including recoil.)
        m_decelPitchLimit: Real, "DecelerationPitchLimit": INI::parseAngleReal;
        /// How much simulating rough terrain "bounces" a wheel up.
        m_bounceKick: Real, "BounceAmount": INI::parseAngularVelocityReal;
        /// How stiff the springs are forward & back.
        m_pitchStiffness: Real = 0.1, "PitchStiffness": INI::parseReal;
        /// How stiff the springs are side to side.
        m_rollStiffness: Real = 0.1, "RollStiffness": INI::parseReal;
        /// How good the shock absorbers are.
        m_pitchDamping: Real = 0.9, "PitchDamping": INI::parseReal;
        /// How good the shock absorbers are.
        m_rollDamping: Real = 0.9, "RollDamping": INI::parseReal;
        /// How much we pitch in response to z-speed.
        m_pitchByZVelCoef: Real, "PitchInDirectionOfZVelFactor": INI::parseReal;
        /// Thrust roll around X axis
        m_thrustRoll: Real, "ThrustRoll": INI::parseReal;
        /// how fast thrust things "wobble"
        m_wobbleRate: Real, "ThrustWobbleRate": perFrame(INI::parseReal);
        /// how much thrust things "wobble"
        m_minWobble: Real, "ThrustMinWobble": INI::parseReal;
        /// how much thrust things "wobble"
        m_maxWobble: Real, "ThrustMaxWobble": INI::parseReal;
        /// How much we pitch in response to speed.
        m_forwardVelCoef: Real, "ForwardVelocityPitchFactor": INI::parseReal;
        /// How much we roll in response to speed.
        m_lateralVelCoef: Real, "LateralVelocityRollFactor": INI::parseReal;
        /// How much we pitch in response to acceleration.
        m_forwardAccelCoef: Real, "ForwardAccelerationPitchFactor": INI::parseReal;
        /// How much we roll in response to acceleration.
        m_lateralAccelCoef: Real, "LateralAccelerationRollFactor": INI::parseReal;
        /// For Attenuating the pitch and roll rates
        m_uniformAxialDamping: Real = 1.0, "UniformAxialDamping": INI::parseReal;
        /// should we pivot around noncenter? (-1.0 = rear, 0.0 = center, 1.0 = front)
        m_turnPivotOffset: Real, "TurnPivotOffset": INI::parseReal;
        /// The height transition at witch I should mark myself as a AA target.
        m_airborneTargetingHeight: i32 = i32::MAX, "AirborneTargetingHeight": INI::parseInt;
        /// How close we have to approach the end of a path before stopping
        m_closeEnoughDist: Real = 1.0, "CloseEnoughDist": INI::parseReal;
        /// And is that calculation 3D, for very rare cases that need to move straight down.
        m_isCloseEnoughDist3D: bool, "CloseEnoughDist3D": INI::parseBool;
        /// how much we can fudge turning when ultra-accurate
        m_ultraAccurateSlideIntoPlaceFactor: Real, "SlideIntoPlaceTime": INI::parseDurationReal;
        /// should locomotor continue working even when object is "dead"?
        m_locomotorWorksWhenDead: bool, "LocomotorWorksWhenDead": INI::parseBool;
        /// can we apply motive when airborne?
        m_allowMotiveForceWhileAirborne: bool, "AllowAirborneMotiveForce": INI::parseBool;
        /// apply "2d friction" even when airborne... useful for realistic-looking movement
        m_apply2DFrictionWhenAirborne: bool, "Apply2DFrictionWhenAirborne": INI::parseBool;
        /// pinewood derby, moves only by gravity pulling downhill
        m_downhillOnly: bool, "DownhillOnly": INI::parseBool;
        /// if true, can't leave ground
        m_stickToGround: bool, "StickToGround": INI::parseBool;
        /// if true, can move backwards.
        m_canMoveBackward: bool, "CanMoveBackwards": INI::parseBool;
        /// If true, calculate 4 wheel independent suspension values.
        m_hasSuspension: bool, "HasSuspension": INI::parseBool;
        /// Maximum distance wheels can move down.  (negative value)
        m_maximumWheelExtension: Real, "MaximumWheelExtension": INI::parseReal;
        /// Maximum distance wheels can move up.  (positive value)
        m_maximumWheelCompression: Real, "MaximumWheelCompression": INI::parseReal;
        /// How far the front wheels can turn.
        m_wheelTurnAngle: Real, "FrontWheelTurnAngle": INI::parseAngleReal;
        m_wanderWidthFactor: Real, "WanderWidthFactor": INI::parseReal;
        m_wanderLengthFactor: Real = 1.0, "WanderLengthFactor": INI::parseReal;
        m_wanderAboutPointRadius: Real, "WanderAboutPointRadius": INI::parseReal;
        m_rudderCorrectionDegree: Real, "RudderCorrectionDegree": INI::parseReal;
        m_rudderCorrectionRate: Real, "RudderCorrectionRate": INI::parseReal;
        m_elevatorCorrectionDegree: Real, "ElevatorCorrectionDegree": INI::parseReal;
        m_elevatorCorrectionRate: Real, "ElevatorCorrectionRate": INI::parseReal;
    }
}

pub fn parseFrictionPerSec(ini: &mut INI) -> Result<Real> {
    INI::parseReal(ini).map(|fricPerSec| fricPerSec * ini::SECONDS_PER_LOGICFRAME_REAL)
}

impl LocomotorTemplate {
    fn validate(&mut self) -> Result<()> {
        // for 'damaged' stuff that was omitted, set 'em to be the same as 'undamaged'...
        for (damaged, undamaged) in [
            (&mut self.m_maxSpeedDamaged, self.m_maxSpeed),
            (&mut self.m_maxTurnRateDamaged, self.m_maxTurnRate),
            (&mut self.m_accelerationDamaged, self.m_acceleration),
            (&mut self.m_liftDamaged, self.m_lift),
        ] {
            if *damaged < 0.0 {
                *damaged = undamaged
            }
        }

        let some = |speed: &mut Real| {
            if *speed <= 0.0 {
                *speed = 0.01
            }
        };
        if self.m_appearance == LocomotorAppearance::LOCO_WINGS {
            some(&mut self.m_minSpeed);
            some(&mut self.m_minTurnSpeed);
        }
        if self.m_appearance == LocomotorAppearance::LOCO_THRUST {
            if self.m_behaviorZ != LocomotorBehaviorZ::Z_NO_Z_MOTIVE_FORCE || self.m_lift != 0.0 || self.m_liftDamaged != 0.0 {
                return error("INI_INVALID_DATA", "THRUST locos may not use ZAxisBehavior or lift!");
            }
            // if one of these was omitted, it defaults to zero... just quietly heal it here, rather than crashing
            some(&mut self.m_maxSpeed);
            some(&mut self.m_maxSpeedDamaged);
            some(&mut self.m_minSpeed);
        }
        Ok(())
    }
}

pub type LocomotorTemplateRef = Ref<LocomotorTemplate>;
pub type LocomotorStore = Overridables<LocomotorTemplate>;

impl LocomotorStore {
    pub fn parseLocomotorTemplateDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let key = rules.TheNameKeyGenerator.nameToKey(name);
        let store = &rules.TheLocomotorStore;
        let known = store.find(key);
        let mut loco = if known.is_some() { store[store.getFinalOverride(known)].clone() } else { LocomotorTemplate::default() };

        loco.m_name = name.into();
        ini.initFromINI(&mut loco, rules)?;
        loco.validate()?;

        // A second block of the name in the files goes into the first one, that of a map becomes an override.
        rules.TheLocomotorStore.put(key, loco, ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES);
        Ok(())
    }
}
