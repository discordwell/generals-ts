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

//! Of Weapon.cpp and Weapon.h the template and its store.

use crate::*;
use enums::*;
use fields::fields;
use ini::{ConvertDurationFromMsecsToFrames, Seps, asRead, framesToSteps, perFrame};
use math::basetype::{Coord2D, REAL_TO_INT, REAL_TO_INT_FLOOR};
use text::equalNoCase;

const PI: Real = 3.14159265359;
const LEVEL_COUNT: usize = VeterancyLevel::LEVEL_COUNT.0 as usize;
const FIELD_COUNT: usize = WeaponBonus_Field::FIELD_COUNT.0 as usize;
const WEAPONBONUSCONDITION_COUNT: usize = WeaponBonusConditionType::WEAPONBONUSCONDITION_COUNT.0 as usize;

/// Note - undersize by 1/4 of a pathfind cell, so that the goal is not teetering on the edge of firing range.  jba.
pub const UNDERSIZE: Real = PATHFIND_CELL_SIZE_F * 0.25;
pub const PATHFIND_CELL_SIZE_F: Real = 10.0;

/// How much more somebody makes of a weapon, by field
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct WeaponBonus {
    pub m_field: [Real; FIELD_COUNT],
}
impl Default for WeaponBonus {
    fn default() -> Self {
        WeaponBonus { m_field: [1.0; FIELD_COUNT] }
    }
}
impl WeaponBonus {
    pub fn getField(&self, f: WeaponBonus_Field) -> Real {
        self.m_field[f.0 as usize]
    }
}

/// For each condition what it makes of each field.
#[derive(Clone, PartialEq, Debug)]
pub struct WeaponBonusSet {
    pub m_bonus: [[Real; FIELD_COUNT]; WEAPONBONUSCONDITION_COUNT],
}
impl Default for WeaponBonusSet {
    fn default() -> Self {
        WeaponBonusSet { m_bonus: [[1.0; FIELD_COUNT]; WEAPONBONUSCONDITION_COUNT] }
    }
}
impl WeaponBonusSet {
    pub fn appendBonuses(&self, flags: u32, bonus: &mut WeaponBonus) {
        for (_, fields) in self.m_bonus.iter().enumerate().filter(|(i, _)| flags & (1 << i) != 0) {
            bonus.m_field.iter_mut().zip(fields).for_each(|(sum, field)| *sum += field - 1.0)
        }
    }
    pub fn parseWeaponBonusSet(ini: &mut INI, set: &mut WeaponBonusSet) -> Result<()> {
        let wb = INI::scanIndexList(ini.getNextToken()?, TheWeaponBonusNames)? as usize;
        let wf = INI::scanIndexList(ini.getNextToken()?, TheWeaponBonusFieldNames)? as usize;
        set.m_bonus[wb][wf] = INI::scanPercentToReal(ini.getNextToken()?)?;
        Ok(())
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct WeaponTemplate {
        m_name: AsciiString = "NoNameWeapon".into();
        m_nameKey: NameKeyType;
        m_projectileStreamName: AsciiString, "ProjectileStreamName": INI::parseAsciiString;
        m_laserName: AsciiString, "LaserName": INI::parseAsciiString;
        m_laserBoneName: AsciiString, "LaserBoneName": INI::parseAsciiString;
        m_primaryDamage: Real, "PrimaryDamage": INI::parseReal;
        m_primaryDamageRadius: Real, "PrimaryDamageRadius": INI::parseReal;
        m_secondaryDamage: Real, "SecondaryDamage": INI::parseReal;
        m_secondaryDamageRadius: Real, "SecondaryDamageRadius": INI::parseReal;
        m_shockWaveAmount: Real, "ShockWaveAmount": perFrame(INI::parseReal);
        m_shockWaveRadius: Real, "ShockWaveRadius": INI::parseReal;
        m_shockWaveTaperOff: Real, "ShockWaveTaperOff": INI::parseReal;
        m_attackRange: Real, "AttackRange": INI::parseReal;
        m_minimumAttackRange: Real, "MinimumAttackRange": INI::parseReal;
        m_requestAssistRange: Real, "RequestAssistRange": INI::parseReal;
        m_aimDelta: Real, "AcceptableAimDelta": INI::parseAngleReal;
        m_scatterRadius: Real, "ScatterRadius": INI::parseReal;
        m_scatterTargetScalar: Real, "ScatterTargetScalar": INI::parseReal;
        m_scatterTargets: Vec<Coord2D>;
        m_damageType: DamageType = DamageType::DAMAGE_EXPLOSION, "DamageType": INI::parseIndexList(DamageTypeFlags_s_bitNameList);
        m_deathType: DeathType = DeathType::DEATH_NORMAL, "DeathType": INI::parseIndexList(TheDeathNames);
        /// effectively instant
        m_weaponSpeed: Real = 999999.0, "WeaponSpeed": INI::parseVelocityReal;
        /// effectively instant
        m_minWeaponSpeed: Real = 999999.0, "MinWeaponSpeed": INI::parseVelocityReal;
        m_isScaleWeaponSpeed: bool, "ScaleWeaponSpeed": INI::parseBool;
        /// no recoil
        m_weaponRecoil: Real, "WeaponRecoil": INI::parseAngleReal;
        m_minTargetPitch: Real = -PI, "MinTargetPitch": INI::parseAngleReal;
        m_maxTargetPitch: Real = PI, "MaxTargetPitch": INI::parseAngleReal;
        /// PI each way, so full circle
        m_radiusDamageAngle: Real = PI, "RadiusDamageAngle": INI::parseAngleReal;
        /// no projectile
        m_projectileName: AsciiString, "ProjectileObject": INI::parseAsciiString;
        /// What the name stands for, once all things have been read: WeaponStore::postProcessLoad
        m_projectileTmpl: ThingTemplateRef;
        m_fireOCLNames: [AsciiString; LEVEL_COUNT], "FireOCL": parseAllVetLevelsAsciiString, "VeterancyFireOCL": parsePerVetLevelAsciiString;
        m_projectileDetonationOCLNames: [AsciiString; LEVEL_COUNT], "ProjectileDetonationOCL": parseAllVetLevelsAsciiString, "VeterancyProjectileDetonationOCL": parsePerVetLevelAsciiString;
        /// What the names of these things stand for, as above
        m_laserTmpl: ThingTemplateRef;
        m_projectileStreamTmpl: ThingTemplateRef;
        /// What these names stand for, as above
        m_fireOCLs: [ObjectCreationListRef; LEVEL_COUNT];
        m_projectileDetonationOCLs: [ObjectCreationListRef; LEVEL_COUNT];
        m_projectileExhausts: [ParticleSystemTemplateRef; LEVEL_COUNT], "ProjectileExhaust": parseAllVetLevelsPSys, "VeterancyProjectileExhaust": parsePerVetLevelPSys;
        m_fireFXs: [FXListRef; LEVEL_COUNT], "FireFX": parseAllVetLevelsFXList, "VeterancyFireFX": parsePerVetLevelFXList;
        m_projectileDetonateFXs: [FXListRef; LEVEL_COUNT], "ProjectileDetonationFX": parseAllVetLevelsFXList, "VeterancyProjectileDetonationFX": parsePerVetLevelFXList;
        m_fireSound: AsciiString, "FireSound": parseAudioEventRTS;
        m_fireSoundLoopTime: u32, "FireSoundLoopTime": INI::parseDurationUnsignedInt;
        m_extraBonus: Option<WeaponBonusSet>;
        m_clipSize: i32, "ClipSize": INI::parseInt;
        /// LOGICFRAMES_PER_SECOND of this game. The three times that a bonus divides stay in the original's frames, are rounded to whole ones and then turned into steps.
        m_steps: i32 = 30;
        m_clipReloadTime: i32, "ClipReloadTime": asRead(signed(INI::parseDurationUnsignedInt));
        m_minDelayBetweenShots: i32;
        m_maxDelayBetweenShots: i32;
        m_continuousFireOneShotsNeeded: i32 = i32::MAX, "ContinuousFireOne": INI::parseInt;
        m_continuousFireTwoShotsNeeded: i32 = i32::MAX, "ContinuousFireTwo": INI::parseInt;
        m_continuousFireCoastFrames: u32, "ContinuousFireCoast": INI::parseDurationUnsignedInt;
        m_autoReloadWhenIdleFrames: u32, "AutoReloadWhenIdle": INI::parseDurationUnsignedInt;
        m_shotsPerBarrel: i32 = 1, "ShotsPerBarrel": INI::parseInt;
        /// but not air or projectile.
        m_antiMask: u32 = WeaponAntiMaskType::WEAPON_ANTI_GROUND.0 as u32, "AntiAirborneVehicle": INI::parseBitInInt32(WeaponAntiMaskType::WEAPON_ANTI_AIRBORNE_VEHICLE.0 as u32), "AntiGround": INI::parseBitInInt32(WeaponAntiMaskType::WEAPON_ANTI_GROUND.0 as u32), "AntiProjectile": INI::parseBitInInt32(WeaponAntiMaskType::WEAPON_ANTI_PROJECTILE.0 as u32), "AntiSmallMissile": INI::parseBitInInt32(WeaponAntiMaskType::WEAPON_ANTI_SMALL_MISSILE.0 as u32), "AntiMine": INI::parseBitInInt32(WeaponAntiMaskType::WEAPON_ANTI_MINE.0 as u32), "AntiParachute": INI::parseBitInInt32(WeaponAntiMaskType::WEAPON_ANTI_PARACHUTE.0 as u32), "AntiAirborneInfantry": INI::parseBitInInt32(WeaponAntiMaskType::WEAPON_ANTI_AIRBORNE_INFANTRY.0 as u32), "AntiBallisticMissile": INI::parseBitInInt32(WeaponAntiMaskType::WEAPON_ANTI_BALLISTIC_MISSILE.0 as u32);
        m_affectsMask: u32 = (WeaponAffectsMaskType::WEAPON_AFFECTS_ALLIES.0 | WeaponAffectsMaskType::WEAPON_AFFECTS_ENEMIES.0 | WeaponAffectsMaskType::WEAPON_AFFECTS_NEUTRALS.0) as u32, "RadiusDamageAffects": INI::parseBitString32(TheWeaponAffectsMaskNames);
        m_collideMask: u32 = WeaponCollideMaskType::WEAPON_COLLIDE_STRUCTURES.0 as u32, "ProjectileCollidesWith": INI::parseBitString32(TheWeaponCollideMaskNames);
        m_damageDealtAtSelfPosition: bool, "DamageDealtAtSelfPosition": INI::parseBool;
        m_reloadType: WeaponReloadType = WeaponReloadType::AUTO_RELOAD, "AutoReloadsClip": INI::parseIndexList(TheWeaponReloadNames);
        m_prefireType: WeaponPrefireType = WeaponPrefireType::PREFIRE_PER_SHOT, "PreAttackType": INI::parseIndexList(TheWeaponPrefireNames);
        m_historicBonusTime: u32, "HistoricBonusTime": INI::parseDurationUnsignedInt;
        m_historicBonusRadius: Real, "HistoricBonusRadius": INI::parseReal;
        m_historicBonusCount: i32, "HistoricBonusCount": INI::parseInt;
        m_historicBonusWeapon: WeaponTemplateRef, "HistoricBonusWeapon": parseWeaponTemplate;
        m_leechRangeWeapon: bool, "LeechRangeWeapon": INI::parseBool;
        m_capableOfFollowingWaypoint: bool, "CapableOfFollowingWaypoints": INI::parseBool;
        m_isShowsAmmoPips: bool, "ShowsAmmoPips": INI::parseBool;
        m_allowAttackGarrisonedBldgs: bool, "AllowAttackGarrisonedBldgs": INI::parseBool;
        m_playFXWhenStealthed: bool, "PlayFXWhenStealthed": INI::parseBool;
        m_preAttackDelay: i32, "PreAttackDelay": asRead(signed(INI::parseDurationUnsignedInt));
        m_continueAttackRange: Real, "ContinueAttackRange": INI::parseReal;
        m_infantryInaccuracyDist: Real, "ScatterRadiusVsInfantry": INI::parseReal;
        m_damageStatusType: ObjectStatusTypes = ObjectStatusTypes::OBJECT_STATUS_NONE, "DamageStatusType": INI::parseIndexList(ObjectStatusMaskType_s_bitNameList);
        m_suspendFXDelay: u32, "SuspendFXDelay": INI::parseDurationUnsignedInt;
        m_dieOnDetonate: bool, "MissileCallsOnDie": INI::parseBool;
        "DelayBetweenShots": WeaponTemplate::parseShotDelay;
        "WeaponBonus": WeaponTemplate::parseWeaponBonusSet;
        "ScatterTarget": WeaponTemplate::parseScatterTarget;
    }
}

fn parseAllVetLevelsAsciiString(ini: &mut INI) -> Result<[AsciiString; LEVEL_COUNT]> {
    let name = ini.getNextAsciiString();
    Ok(std::array::from_fn(|_| name.clone()))
}
fn parsePerVetLevelAsciiString(ini: &mut INI, names: &mut [AsciiString; LEVEL_COUNT]) -> Result<()> {
    let v = INI::scanIndexList(ini.getNextToken()?, TheVeterancyNames)?;
    names[v as usize] = ini.getNextAsciiString();
    Ok(())
}
fn parseAllVetLevelsFXList(ini: &mut INI, rules: &mut Rules) -> Result<[FXListRef; LEVEL_COUNT]> {
    Ok([parseFXList(ini, rules)?; LEVEL_COUNT])
}
fn parsePerVetLevelFXList(ini: &mut INI, fx: &mut [FXListRef; LEVEL_COUNT], rules: &mut Rules) -> Result<()> {
    let v = INI::scanIndexList(ini.getNextToken()?, TheVeterancyNames)?;
    fx[v as usize] = parseFXList(ini, rules)?;
    Ok(())
}
fn parseAllVetLevelsPSys(ini: &mut INI, rules: &mut Rules) -> Result<[ParticleSystemTemplateRef; LEVEL_COUNT]> {
    Ok([parseParticleSystemTemplate(ini, rules)?; LEVEL_COUNT])
}
fn parsePerVetLevelPSys(ini: &mut INI, systems: &mut [ParticleSystemTemplateRef; LEVEL_COUNT], rules: &mut Rules) -> Result<()> {
    let v = INI::scanIndexList(ini.getNextToken()?, TheVeterancyNames)?;
    systems[v as usize] = parseParticleSystemTemplate(ini, rules)?;
    Ok(())
}

impl WeaponTemplate {
    pub fn getAttackRange(&self, bonus: &WeaponBonus) -> Real {
        let r = self.m_attackRange * bonus.getField(WeaponBonus_Field::RANGE) - UNDERSIZE;
        if r < 0.0 { 0.0 } else { r }
    }
    pub fn getMinimumAttackRange(&self) -> Real {
        let r = self.m_minimumAttackRange - UNDERSIZE;
        if r < 0.0 { 0.0 } else { r }
    }
    pub fn getClipReloadTime(&self, bonus: &WeaponBonus) -> i32 {
        self.toSteps(dividedTime(self.m_clipReloadTime, bonus))
    }
    /// From one shot to the next: `frames` lies between its two delays.
    pub fn getDelay(&self, frames: i32, bonus: &WeaponBonus) -> i32 {
        self.toSteps(dividedTime(frames, bonus))
    }
    fn toSteps(&self, frames: i32) -> i32 {
        if frames > 0 { framesToSteps(frames as u32, self.m_steps as u32) as i32 } else { frames }
    }
    /// Macro mode, where a step is longer than many a pause between two shots: so much more does each of them do that in a minute it is as much as at 30 steps a second. Whoever has to go home for the next clip has no more shots for it than he had.
    pub fn macroShare(&self, bonus: &WeaponBonus) -> Real {
        let delay = (self.m_minDelayBetweenShots + self.m_maxDelayBetweenShots) / 2;
        // And what has no pause at all is fired once.
        if self.m_clipSize > 0 && !self.getAutoReloadsClip() || delay + self.m_clipReloadTime == 0 {
            return 1.0;
        }
        let all =
            |time: &dyn Fn(i32) -> i32| (self.m_clipSize - 1).max(0) * time(delay) + time(if self.m_clipSize > 0 { self.m_clipReloadTime } else { delay });
        let (frames, steps) = (all(&|it| dividedTime(it, bonus).max(1)), all(&|it| self.getDelay(it, bonus).max(1)));
        (steps * 30) as Real / (frames * self.m_steps) as Real
    }
    pub fn getPrimaryDamage(&self, bonus: &WeaponBonus) -> Real {
        self.m_primaryDamage * bonus.getField(WeaponBonus_Field::DAMAGE)
    }
    pub fn getPrimaryDamageRadius(&self, bonus: &WeaponBonus) -> Real {
        self.m_primaryDamageRadius * bonus.getField(WeaponBonus_Field::RADIUS)
    }
    pub fn getSecondaryDamage(&self, bonus: &WeaponBonus) -> Real {
        self.m_secondaryDamage * bonus.getField(WeaponBonus_Field::DAMAGE)
    }
    pub fn getSecondaryDamageRadius(&self, bonus: &WeaponBonus) -> Real {
        self.m_secondaryDamageRadius * bonus.getField(WeaponBonus_Field::RADIUS)
    }
    pub fn getPreAttackDelay(&self, bonus: &WeaponBonus) -> i32 {
        self.toSteps(REAL_TO_INT(self.m_preAttackDelay as Real * bonus.getField(WeaponBonus_Field::PRE_ATTACK)))
    }
    pub fn isContactWeapon(&self) -> bool {
        self.m_attackRange - UNDERSIZE < PATHFIND_CELL_SIZE_F
    }
    pub fn getAutoReloadsClip(&self) -> bool {
        self.m_reloadType == WeaponReloadType::AUTO_RELOAD
    }

    fn parseWeaponBonusSet(ini: &mut INI, weapon: &mut WeaponTemplate) -> Result<()> {
        WeaponBonusSet::parseWeaponBonusSet(ini, weapon.m_extraBonus.get_or_insert_default())
    }

    fn parseScatterTarget(ini: &mut INI, weapon: &mut WeaponTemplate) -> Result<()> {
        weapon.m_scatterTargets.push(INI::parseCoord2D(ini)?);
        Ok(())
    }

    /// This smart parser allows both a single number for traditional delay, and a labeled pair of numbers for a delay range
    fn parseShotDelay(ini: &mut INI, weapon: &mut WeaponTemplate) -> Result<()> {
        let frames = |msec: i32| ConvertDurationFromMsecsToFrames(msec as Real).ceil() as i32;
        // Where the line ends too early the original reads through null. The reference takes getNextToken, which throws.
        let token = ini.getNextTokenBy(Seps::COLON)?;
        let (min, max);
        if equalNoCase(token, b"Min") {
            min = INI::scanInt(ini.getNextTokenBy(Seps::COLON)?)?;
            max = if equalNoCase(ini.getNextTokenBy(Seps::COLON)?, b"Max") { INI::scanInt(ini.getNextTokenBy(Seps::COLON)?)? } else { min };
        } else {
            min = INI::scanInt(token)?;
            max = min;
        }
        weapon.m_minDelayBetweenShots = frames(min);
        weapon.m_maxDelayBetweenShots = frames(max);
        Ok(())
    }
}

/// A time by a rate of fire, in the original's frames and rounded down to one. yes, divide, not multiply; the larger the rate-of-fire bonus, the shorter we want the delay time to be.
fn dividedTime(frames: i32, bonus: &WeaponBonus) -> i32 {
    REAL_TO_INT_FLOOR(frames as Real / bonus.getField(WeaponBonus_Field::RATE_OF_FIRE))
}

pub type WeaponTemplateRef = Ref<WeaponTemplate>;
/// It has no overrides: see parseWeaponTemplateDefinition.
pub type WeaponStore = Overridables<WeaponTemplate>;

impl Rules {
    pub fn findWeaponTemplate(&mut self, name: &[u8]) -> WeaponTemplateRef {
        if isNone(name) { Ref::NONE } else { self.TheWeaponStore.find(self.TheNameKeyGenerator.nameToKey(name)) }
    }
}

impl WeaponStore {
    /// When all files are read.
    pub fn postProcessLoad(rules: &mut Rules) {
        let all: Vec<_> = rules.TheWeaponStore.iter().map(|(at, _)| at).collect();
        for at in all {
            let weapon = &rules.TheWeaponStore[at];
            let (name, fire, burst) = (weapon.m_projectileName.clone(), weapon.m_fireOCLNames.clone(), weapon.m_projectileDetonationOCLNames.clone());
            let (laser, stream) = (weapon.m_laserName.clone(), weapon.m_projectileStreamName.clone());
            let mut thing = |name: &[u8]| if name.is_empty() { Ref::NONE } else { rules.findTemplate(name) };
            let (projectile, laser, stream) = (thing(&name), thing(&laser), thing(&stream));
            let mut lists = |names: [AsciiString; LEVEL_COUNT]| names.map(|name| if name.is_empty() { Ref::NONE } else { rules.findObjectCreationList(&name) });
            let (fire, burst) = (lists(fire), lists(burst));
            let weapon = &mut rules.TheWeaponStore[at];
            (weapon.m_laserTmpl, weapon.m_projectileStreamTmpl) = (laser, stream);
            (weapon.m_projectileTmpl, weapon.m_fireOCLs, weapon.m_projectileDetonationOCLs) = (projectile, fire, burst)
        }
    }
    /// A second block of the same name counts for nothing. The original forgets to put the override of a map into its list, so a map that changes a weapon changes nothing but the m_extraBonus that both share.
    pub fn parseWeaponTemplateDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name = ini.getNextToken()?;
        let key = rules.TheNameKeyGenerator.nameToKey(name);
        let known = rules.TheWeaponStore.find(key);
        let isOverride = ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES;
        if known.is_some() && !isOverride {
            return Ok(()); // The lines of the block are then read as blocks of their own, as in the original.
        }

        let mut weapon =
            if known.is_some() { rules.TheWeaponStore[known].clone() } else { WeaponTemplate { m_name: name.into(), m_nameKey: key, ..Default::default() } };
        ini.initFromINI(&mut weapon, rules)?;
        if isNone(&weapon.m_projectileName) {
            weapon.m_projectileName.clear()
        }

        if known.is_none() {
            rules.TheWeaponStore.put(key, weapon, false);
        } else if let Some(shared) = &mut rules.TheWeaponStore[known].m_extraBonus {
            *shared = weapon.m_extraBonus.unwrap();
        }
        Ok(())
    }
}
