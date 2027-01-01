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
//! DamageFX.cpp and DamageFX.h.

use crate::*;
use enums::*;
use fields::fields;
use std::ops::Range;
use text::equalNoCase;

const DAMAGE_NUM_TYPES: usize = DamageType::DAMAGE_NUM_TYPES.0 as usize;
const LEVEL_COUNT: usize = VeterancyLevel::LEVEL_COUNT.0 as usize;

/// DamageFX::DFX
#[derive(Clone, Copy, Default, Debug)]
pub struct DamageFX_DFX {
    /// if damage done is >= this, use major fx
    pub m_amountForMajorFX: Real,
    pub m_majorDamageFXList: FXListRef,
    pub m_minorDamageFXList: FXListRef,
    pub m_damageFXThrottleTime: u32,
}

fields! {
    /// How an object reacts to taking a particular type of damage. (Note that "reacts" here implies only audio-video effects, not logic effects, damage modifiers, etc.)
    in Rules;
    #[derive(Clone)]
    pub struct DamageFX {
        m_dfx: [[DamageFX_DFX; LEVEL_COUNT]; DAMAGE_NUM_TYPES] = [[DamageFX_DFX::default(); LEVEL_COUNT]; DAMAGE_NUM_TYPES];
        "AmountForMajorFX": parseAmount::<false>;
        "MajorFX": parseMajorFXList::<false>;
        "MinorFX": parseMinorFXList::<false>;
        "ThrottleTime": parseTime::<false>;
        "VeterancyAmountForMajorFX": parseAmount::<true>;
        "VeterancyMajorFX": parseMajorFXList::<true>;
        "VeterancyMinorFX": parseMinorFXList::<true>;
        "VeterancyThrottleTime": parseTime::<true>;
    }
}

impl DamageFX {
    pub fn getDamageFXThrottleTime(&self, t: DamageType, source: VeterancyLevel) -> u32 {
        self.m_dfx[t.0 as usize][source.0 as usize].m_damageFXThrottleTime
    }
    /// For damage that comes from somebody of this rank. Of nobody it is LEVEL_REGULAR.
    pub fn getDamageFXList(&self, t: DamageType, damageAmount: Real, source: VeterancyLevel) -> FXListRef {
        // if damage is zero, never do damage fx. this is by design, since "zero" damage can happen with some special weapons, like the battleship, which is a "faux" weapon that never does damage.
        if damageAmount == 0.0 {
            return FXListRef::NONE;
        }
        let dfx = &self.m_dfx[t.0 as usize][source.0 as usize];
        if damageAmount >= dfx.m_amountForMajorFX { dfx.m_majorDamageFXList } else { dfx.m_minorDamageFXList }
    }
}

/// parseCommonStuff: all those that a line of the file is about, by the kind of damage and the rank of who has done it.
fn parseCommonStuff<'a>(ini: &mut INI, this: &'a mut DamageFX, isOfRank: bool) -> Result<impl Iterator<Item = &'a mut DamageFX_DFX> + use<'a>> {
    let levels = if isOfRank { one(INI::scanIndexList(ini.getNextToken()?, TheVeterancyNames)?) } else { 0..LEVEL_COUNT };
    let damageName = ini.getNextToken()?;
    // For an unknown name the original writes in front of the table. The reference stops, and so does this.
    let kinds = if equalNoCase(damageName, b"Default") { 0..DAMAGE_NUM_TYPES } else { one(INI::scanIndexList(damageName, DamageTypeFlags_s_bitNameList)?) };
    Ok(this.m_dfx[kinds].iter_mut().flat_map(move |all| &mut all[levels.clone()]))
}
fn one(at: i32) -> Range<usize> {
    at as usize..at as usize + 1
}
fn parseAmount<const OF_RANK: bool>(ini: &mut INI, this: &mut DamageFX) -> Result<()> {
    let all = parseCommonStuff(ini, this, OF_RANK)?;
    let amt = INI::scanReal(ini.getNextToken()?)?;
    all.for_each(|dfx| dfx.m_amountForMajorFX = amt);
    Ok(())
}
fn parseMajorFXList<const OF_RANK: bool>(ini: &mut INI, this: &mut DamageFX, rules: &mut Rules) -> Result<()> {
    let all = parseCommonStuff(ini, this, OF_RANK)?;
    let fx = parseFXList(ini, rules)?;
    all.for_each(|dfx| dfx.m_majorDamageFXList = fx);
    Ok(())
}
fn parseMinorFXList<const OF_RANK: bool>(ini: &mut INI, this: &mut DamageFX, rules: &mut Rules) -> Result<()> {
    let all = parseCommonStuff(ini, this, OF_RANK)?;
    let fx = parseFXList(ini, rules)?;
    all.for_each(|dfx| dfx.m_minorDamageFXList = fx);
    Ok(())
}
fn parseTime<const OF_RANK: bool>(ini: &mut INI, this: &mut DamageFX) -> Result<()> {
    let all = parseCommonStuff(ini, this, OF_RANK)?;
    let time = INI::parseDurationUnsignedInt(ini)?;
    all.for_each(|dfx| dfx.m_damageFXThrottleTime = time);
    Ok(())
}

pub type DamageFXRef = Ref<DamageFX>;
/// It has no overrides: what a map changes stays.
pub type DamageFXStore = Overridables<DamageFX>;

impl DamageFXStore {
    pub fn parseDamageFXDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let key = rules.TheNameKeyGenerator.nameToKey(ini.getNextToken()?);
        let mut dfx = DamageFX::default();
        ini.initFromINI(&mut dfx, rules)?;
        rules.TheDamageFXStore.put(key, dfx, false);
        Ok(())
    }
}
impl Rules {
    pub fn findDamageFX(&mut self, name: &[u8]) -> DamageFXRef {
        if isNone(name) { Ref::NONE } else { self.TheDamageFXStore.find(self.TheNameKeyGenerator.nameToKey(name)) }
    }
}
pub fn parseDamageFX(ini: &mut INI, rules: &mut Rules) -> Result<DamageFXRef> {
    Ok(rules.findDamageFX(ini.getNextToken()?))
}
