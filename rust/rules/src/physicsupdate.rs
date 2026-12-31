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

//! Of PhysicsUpdate.cpp and PhysicsUpdate.h what is read, and of Module.h, BehaviorModule.h and UpdateModule.h what stands above it. The module itself is in the crate `object`.

use crate::*;
use fields::fields;

fields! {
    /// The bases ModuleData and BehaviorModuleData have nothing that is read.
    #[derive(Clone)]
    pub struct UpdateModuleData {
        /// module tag key, unique among all modules for an object instance
        m_moduleTagNameKey: NameKeyType;
    }
}

const DEFAULT_MASS: Real = 1.0;
const DEFAULT_SHOCK_YAW: Real = 0.05;
const DEFAULT_SHOCK_PITCH: Real = 0.025;
const DEFAULT_SHOCK_ROLL: Real = 0.025;
const DEFAULT_FORWARD_FRICTION: Real = 0.15;
const DEFAULT_LATERAL_FRICTION: Real = 0.15;
const DEFAULT_Z_FRICTION: Real = 0.8;
const DEFAULT_AERO_FRICTION: Real = 0.0;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct PhysicsBehaviorModuleData : UpdateModuleData {
        m_mass: Real = DEFAULT_MASS, "Mass": INI::parsePositiveNonZeroReal;
        m_shockResistance: Real, "ShockResistance": INI::parsePositiveNonZeroReal;
        m_shockMaxYaw: Real = DEFAULT_SHOCK_YAW, "ShockMaxYaw": INI::parsePositiveNonZeroReal;
        m_shockMaxPitch: Real = DEFAULT_SHOCK_PITCH, "ShockMaxPitch": INI::parsePositiveNonZeroReal;
        m_shockMaxRoll: Real = DEFAULT_SHOCK_ROLL, "ShockMaxRoll": INI::parsePositiveNonZeroReal;
        m_forwardFriction: Real = DEFAULT_FORWARD_FRICTION, "ForwardFriction": parseFrictionPerSec;
        m_lateralFriction: Real = DEFAULT_LATERAL_FRICTION, "LateralFriction": parseFrictionPerSec;
        m_ZFriction: Real = DEFAULT_Z_FRICTION, "ZFriction": parseFrictionPerSec;
        /// The percent of the wind resistance effect you suffer from
        m_aerodynamicFriction: Real = DEFAULT_AERO_FRICTION, "AerodynamicFriction": parseFrictionPerSec;
        /// Distance the center of mass is from the center of geometry, to control pitch rate
        m_centerOfMassOffset: Real, "CenterOfMassOffset": INI::parseReal;
        /// when airborne==false and vel==0, kill it.
        m_killWhenRestingOnGround: bool, "KillWhenRestingOnGround": INI::parseBool;
        m_allowBouncing: bool, "AllowBouncing": INI::parseBool;
        m_allowCollideForce: bool = true, "AllowCollideForce": INI::parseBool;
        m_minFallSpeedForDamage: Real = 40.0, "MinFallHeightForDamage": parseHeightToSpeed;
        m_fallHeightDamageFactor: Real = 1.0, "FallHeightDamageFactor": INI::parseReal;
        m_pitchRollYawFactor: Real = 2.0, "PitchRollYawFactor": INI::parseReal;
        m_vehicleCrashesIntoBuildingWeaponTemplate: WeaponTemplateRef, "VehicleCrashesIntoBuildingWeaponTemplate": parseWeaponTemplate;
        m_vehicleCrashesIntoNonBuildingWeaponTemplate: WeaponTemplateRef, "VehicleCrashesIntoNonBuildingWeaponTemplate": parseWeaponTemplate;
    }
}

impl PhysicsBehaviorModuleData {
    /// What a new one takes from the other rules, before its block is read.
    pub fn new(rules: &mut Rules) -> Self {
        PhysicsBehaviorModuleData {
            m_minFallSpeedForDamage: rules.heightToSpeed(40.0),
            m_vehicleCrashesIntoBuildingWeaponTemplate: rules.findWeaponTemplate(b"VehicleCrashesIntoBuildingWeapon"),
            m_vehicleCrashesIntoNonBuildingWeaponTemplate: rules.findWeaponTemplate(b"VehicleCrashesIntoNonBuildingWeapon"),
            ..Default::default()
        }
    }
}

fn parseHeightToSpeed(ini: &mut INI, rules: &mut Rules) -> Result<Real> {
    INI::parseReal(ini).map(|height| rules.heightToSpeed(height))
}
impl Rules {
    fn heightToSpeed(&self, height: Real) -> Real {
        // don't bother trying to remember how far we've fallen; instead, back-calc it from our speed & gravity... v = sqrt(2*g*h)
        (2.0 * self.m_gravity * height).abs().sqrt()
    }
}
module_data!(UpdateModuleData);
module_data!(PhysicsBehaviorModuleData: UpdateModuleData);
