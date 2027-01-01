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

//! Translated to Rust and changed: of W3DModelDraw.cpp what the logic asks of a picture: which model stands for which condition, and the names of the bones from which it shoots. What only the picture needs is read over, and
//! so is what the classes derived from it add. Where the bones are says `bones.rs`.

use super::*;
use ini::Fields;
use text::{equalNoCase, isNone};

const MAX_TURRETS: usize = WhichTurretType::MAX_TURRETS.0 as usize;
const WEAPONSLOT_COUNT: usize = WeaponSlotType::WEAPONSLOT_COUNT.0 as usize;
const ACBitsNames: &[&str] = &[
    "RANDOMSTART",
    "START_FRAME_FIRST",
    "START_FRAME_LAST",
    "ADJUST_HEIGHT_BY_CONSTRUCTION_PERCENT",
    "PRISTINE_BONE_POS_IN_FINAL_FRAME",
    "MAINTAIN_FRAME_ACROSS_STATES",
    "RESTART_ANIM_WHEN_COMPLETE",
    "MAINTAIN_FRAME_ACROSS_STATES2",
    "MAINTAIN_FRAME_ACROSS_STATES3",
    "MAINTAIN_FRAME_ACROSS_STATES4",
];
pub const START_FRAME_LAST: u32 = 1 << 2;
pub const PRISTINE_BONE_POS_IN_FINAL_FRAME: u32 = 1 << 4;

fields! {
    in Rules;
    /// ModelConditionInfo::TurretInfo: its bones, in small letters, and how far the model's turret is turned away from the front.
    #[derive(Clone)]
    pub struct ModelConditionInfo_TurretInfo {
        m_turretAngleName: AsciiString;
        m_turretPitchName: AsciiString;
        m_turretArtAngle: Real;
        m_turretArtPitch: Real;
    }
}
fields! {
    in Rules;
    /// A condition of the thing and how it looks then. All names of bones and models are in small letters.
    #[derive(Clone)]
    pub struct ModelConditionInfo {
        m_conditionsYesVec: Vec<ModelConditionFlags>;
        /// Empty where nothing is to be seen
        m_modelName: AsciiString, "Model": parseAsciiStringLC;
        /// Those that the logic may ask for
        m_publicBones: Vec<AsciiString>;
        m_weaponFireFXBoneName: [AsciiString; WEAPONSLOT_COUNT];
        m_weaponRecoilBoneName: [AsciiString; WEAPONSLOT_COUNT];
        m_weaponMuzzleFlashName: [AsciiString; WEAPONSLOT_COUNT];
        m_weaponProjectileLaunchBoneName: [AsciiString; WEAPONSLOT_COUNT];
        /// The first of its animations: bones are asked for where they are in that one.
        m_animation: AsciiString;
        m_isAnimationOfDefaultState: bool;
        m_flags: u32, "Flags": INI::parseBitString32(ACBitsNames);
        m_turrets: [ModelConditionInfo_TurretInfo; MAX_TURRETS];
        "Turret": |ini: &mut INI, this: &mut Self| { this.m_turrets[0].m_turretAngleName = this.parseBoneName(ini)?; Ok(()) };
        "TurretPitch": |ini: &mut INI, this: &mut Self| { this.m_turrets[0].m_turretPitchName = this.parseBoneName(ini)?; Ok(()) };
        "TurretArtAngle": |ini: &mut INI, this: &mut Self| { this.m_turrets[0].m_turretArtAngle = INI::parseAngleReal(ini)?; Ok(()) };
        "TurretArtPitch": |ini: &mut INI, this: &mut Self| { this.m_turrets[0].m_turretArtPitch = INI::parseAngleReal(ini)?; Ok(()) };
        "AltTurret": |ini: &mut INI, this: &mut Self| { this.m_turrets[1].m_turretAngleName = this.parseBoneName(ini)?; Ok(()) };
        "AltTurretPitch": |ini: &mut INI, this: &mut Self| { this.m_turrets[1].m_turretPitchName = this.parseBoneName(ini)?; Ok(()) };
        "AltTurretArtAngle": |ini: &mut INI, this: &mut Self| { this.m_turrets[1].m_turretArtAngle = INI::parseAngleReal(ini)?; Ok(()) };
        "AltTurretArtPitch": |ini: &mut INI, this: &mut Self| { this.m_turrets[1].m_turretArtPitch = INI::parseAngleReal(ini)?; Ok(()) };
        "WeaponFireFXBone": |ini: &mut INI, this: &mut Self| this.parseWeaponBoneName(ini, |this| &mut this.m_weaponFireFXBoneName);
        "WeaponRecoilBone": |ini: &mut INI, this: &mut Self| this.parseWeaponBoneName(ini, |this| &mut this.m_weaponRecoilBoneName);
        "WeaponMuzzleFlash": |ini: &mut INI, this: &mut Self| this.parseWeaponBoneName(ini, |this| &mut this.m_weaponMuzzleFlashName);
        "WeaponLaunchBone": |ini: &mut INI, this: &mut Self| this.parseWeaponBoneName(ini, |this| &mut this.m_weaponProjectileLaunchBoneName);
        "WeaponHideShowBone": |ini: &mut INI, this: &mut Self| this.parseWeaponBone(ini).map(|_| ());
        "Animation": |ini: &mut INI, this: &mut Self| this.parseAnimation(ini);
        "IdleAnimation": |ini: &mut INI, this: &mut Self| this.parseAnimation(ini);
    }
}
fields! {
    in Rules;
    /// The data of W3DModelDraw and of all classes derived from it
    #[derive(Clone)]
    pub struct W3DModelDrawModuleData : BehaviorModuleData {
        m_conditionStates: Vec<ModelConditionInfo>;
        m_hasDefaultState: bool;
        m_extraPublicBones: Vec<AsciiString>, "ExtraPublicBone": INI::parseAsciiStringVectorAppend;
        /// It sits on this bone of another module of the thing.
        m_attachToDrawableBone: AsciiString, "AttachToBoneInAnotherModule": parseAsciiStringLC;
        m_ignoreConditionStates: ModelConditionFlags, "IgnoreConditionStates": ModelConditionFlags::parseFromINI;
        "DefaultConditionState": |ini: &mut INI, this: &mut Self, rules: &mut Rules| this.parseConditionState(ini, rules, State::Default);
        "ConditionState": |ini: &mut INI, this: &mut Self, rules: &mut Rules| this.parseConditionState(ini, rules, State::Normal);
        "AliasConditionState": |ini: &mut INI, this: &mut Self, rules: &mut Rules| this.parseConditionState(ini, rules, State::Alias);
        "TransitionState": |ini: &mut INI, this: &mut Self, rules: &mut Rules| this.parseConditionState(ini, rules, State::Transition);
    }
}
module_data!(W3DModelDrawModuleData: BehaviorModuleData);

fn lower(name: &[u8]) -> AsciiString {
    name.to_ascii_lowercase()[..].into()
}
fn parseAsciiStringLC(ini: &mut INI) -> Result<AsciiString> {
    Ok(lower(&ini.getNextAsciiString()))
}
/// initFromINI for a block of which only some lines count
pub(super) fn readOver(ini: &mut INI, what: &mut dyn Fields<Rules>, rules: &mut Rules) -> Result<()> {
    loop {
        ini.nextLine();
        match ini.getNextTokenOrNull() {
            Some(token) if equalNoCase(token, b"End") => return Ok(()),
            Some(token) => {
                what.field(std::str::from_utf8(token).unwrap_or(""), ini, rules)?;
            }
            None if ini.isEOF() => return error("INI_MISSING_END_TOKEN", text::shown(ini.getFilename())),
            None => {}
        }
    }
}

impl ModelConditionInfo {
    pub fn addPublicBone(&mut self, boneName: &[u8]) {
        let tmp = lower(boneName);
        if !boneName.is_empty() && !isNone(boneName) && !self.m_publicBones.contains(&tmp) {
            self.m_publicBones.push(tmp)
        }
    }
    /// parseBoneNameKey
    fn parseBoneName(&mut self, ini: &mut INI) -> Result<AsciiString> {
        let name = lower(ini.getNextToken()?);
        self.addPublicBone(&name);
        Ok(if isNone(&name) { AsciiString::new() } else { name })
    }
    /// The slot of the weapon, and its bone
    fn parseWeaponBone(&mut self, ini: &mut INI) -> Result<(usize, AsciiString)> {
        let wslot = INI::scanIndexList(ini.getNextToken()?, TheWeaponSlotTypeNames)? as usize;
        let name = lower(&ini.getNextAsciiString());
        self.addPublicBone(&name);
        Ok((wslot, if isNone(&name) { AsciiString::new() } else { name }))
    }
    fn parseWeaponBoneName(&mut self, ini: &mut INI, names: fn(&mut Self) -> &mut [AsciiString; WEAPONSLOT_COUNT]) -> Result<()> {
        let (wslot, name) = self.parseWeaponBone(ini)?;
        names(self)[wslot] = name;
        Ok(())
    }
    fn parseAnimation(&mut self, ini: &mut INI) -> Result<()> {
        let animName = lower(&ini.getNextAsciiString());
        if std::mem::take(&mut self.m_isAnimationOfDefaultState) {
            self.m_animation.clear()
        }
        if self.m_animation.is_empty() && !isNone(&animName) {
            self.m_animation = animName
        }
        Ok(())
    }
}

#[derive(Clone, Copy, PartialEq)]
enum State {
    Normal,
    Default,
    Transition,
    Alias,
}
impl W3DModelDrawModuleData {
    fn parseConditionState(&mut self, ini: &mut INI, rules: &mut Rules, cst: State) -> Result<()> {
        let bad = |why: &str| error("INI_INVALID_DATA", why);
        let mut info = ModelConditionInfo::default();
        if self.m_hasDefaultState
            && matches!(cst, State::Normal | State::Transition)
            && let Some(default) = self.m_conditionStates.first()
        {
            info = default.clone();
            (info.m_isAnimationOfDefaultState, info.m_conditionsYesVec) = (true, Vec::new())
        }
        match cst {
            State::Default => {
                if self.m_hasDefaultState {
                    return bad("you may have only one default state");
                }
                if !self.m_conditionStates.is_empty() {
                    return bad("when using DefaultConditionState, it must be the first state listed");
                }
                self.m_hasDefaultState = true;
                info.m_conditionsYesVec = vec![ModelConditionFlags::default()]
            }
            State::Transition => {}
            State::Normal | State::Alias => {
                let mut conditionsYes = ModelConditionFlags::default();
                ModelConditionFlags::parseFromINI(ini, &mut conditionsYes)?;
                if conditionsYes.testForAny(self.m_ignoreConditionStates) {
                    return bad("You should not specify bits in a state once they are used in IgnoreConditionStates");
                }
                if self.m_conditionStates.iter().any(|it| it.m_conditionsYesVec.contains(&conditionsYes)) {
                    return bad("duplicate condition states are not currently allowed");
                }
                if !conditionsYes.any() && self.m_hasDefaultState {
                    return bad("you may not specify both a Default state and a Conditions=None state");
                }
                if cst == State::Alias {
                    let Some(prevState) = self.m_conditionStates.last_mut() else { return bad("AliasConditionState must refer to the previous state") };
                    prevState.m_conditionsYesVec.push(conditionsYes);
                    return Ok(());
                }
                if self.m_conditionStates.is_empty() && conditionsYes.any() {
                    return bad("when not using DefaultConditionState, the first ConditionState must be for NONE");
                }
                info.m_conditionsYesVec = vec![conditionsYes]
            }
        }
        readOver(ini, &mut info, rules)?;
        if info.m_modelName.is_empty() {
            return bad("you must specify a model name");
        }
        if isNone(&info.m_modelName) {
            info.m_modelName.clear()
        }
        // No rule asks for what is seen between two conditions.
        if cst != State::Transition {
            self.m_conditionStates.push(info)
        }
        Ok(())
    }
    /// The state that fits best.
    pub fn findBestInfo(&self, c: &ModelConditionFlags) -> Option<usize> {
        let mut bits = *c;
        bits.clear_BitFlags(self.m_ignoreConditionStates);
        // Of one state its last conditions are asked first.
        let all = self.m_conditionStates.iter().enumerate().flat_map(|(i, it)| it.m_conditionsYesVec.iter().rev().map(move |yes| (i, *yes)));
        crate::findBestInfo(all.clone().map(|(_, yes)| yes), bits).and_then(|at| all.clone().nth(at)).map(|(i, _)| i)
    }
}
