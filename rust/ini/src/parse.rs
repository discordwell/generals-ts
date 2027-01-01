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

//! INI.cpp: the parse functions that need nothing but the line. Those that look something up are where the thing is.

use crate::*;
use text::{AsciiString, equalNoCase, shown};

/// How a random variable spreads: GameClientRandomVariable::DistributionTypeNames.
const DistributionTypeNames: &[&str] = &["CONSTANT", "UNIFORM", "GAUSSIAN", "TRIANGULAR", "LOW_BIAS", "HIGH_BIAS"];
const UNIFORM: i32 = 1;

fn within(value: i32, low: i32, high: i32, what: &str) -> Result<i32> {
    if value < low || value > high { error("ERROR_BUG", format!("Bad value INI::{what}")) } else { Ok(value) }
}

/// A bit or a level by its name, with + or - before it, or all or none of them.
enum Change {
    All,
    None,
    Set(i32),
    Clear(i32),
}

impl INI<'_> {
    pub fn parseUnsignedByte(ini: &mut INI) -> Result<u8> {
        within(INI::scanInt(ini.getNextToken()?)?, 0, 255, "parseUnsignedByte").map(|n| n as u8)
    }
    pub fn parseShort(ini: &mut INI) -> Result<i16> {
        within(INI::scanInt(ini.getNextToken()?)?, -32768, 32767, "parseShort").map(|n| n as i16)
    }
    pub fn parseUnsignedShort(ini: &mut INI) -> Result<u16> {
        within(INI::scanInt(ini.getNextToken()?)?, 0, 65535, "parseUnsignedShort").map(|n| n as u16)
    }
    pub fn parseInt(ini: &mut INI) -> Result<i32> {
        INI::scanInt(ini.getNextToken()?)
    }
    pub fn parseUnsignedInt(ini: &mut INI) -> Result<u32> {
        INI::scanUnsignedInt(ini.getNextToken()?)
    }
    /// Not in the C++: how many of something are made at once. The game has 200 at most, and a map that says a thousand million would stand still for ever.
    pub fn parseCount(ini: &mut INI) -> Result<i32> {
        INI::scanCount(ini.getNextToken()?)
    }
    pub fn parseUnsignedCount(ini: &mut INI) -> Result<u32> {
        Ok(INI::parseUnsignedInt(ini)?.min(MOST_AT_ONCE as u32))
    }
    pub fn parseReal(ini: &mut INI) -> Result<f32> {
        INI::scanReal(ini.getNextToken()?)
    }
    pub fn parsePositiveNonZeroReal(ini: &mut INI) -> Result<f32> {
        let value = INI::parseReal(ini)?;
        if value <= 0.0 { error("INI_INVALID_DATA", format!("invalid Real value {value} -- expected > 0")) } else { Ok(value) }
    }
    /// degrees in the file, radians in the field
    pub fn parseAngleReal(ini: &mut INI) -> Result<f32> {
        Ok(INI::parseReal(ini)? * RADS_PER_DEGREE)
    }
    /// degrees per second in the file, radians per frame in the field
    pub fn parseAngularVelocityReal(ini: &mut INI) -> Result<f32> {
        INI::parseReal(ini).map(ConvertAngularVelocityInDegreesPerSecToRadsPerFrame)
    }
    pub fn parseBool(ini: &mut INI) -> Result<bool> {
        INI::scanBool(ini.getNextToken()?)
    }
    /// Yes sets the bits of the mask, No takes them away.
    pub fn parseBitInInt32(mask: u32) -> impl Fn(&mut INI, &mut u32) -> Result<()> {
        move |ini, bits| {
            *bits = if INI::parseBool(ini)? { *bits | mask } else { *bits & !mask };
            Ok(())
        }
    }

    pub fn parseAsciiString(ini: &mut INI) -> Result<AsciiString> {
        Ok(ini.getNextAsciiString())
    }
    pub fn parseQuotedAsciiString(ini: &mut INI) -> Result<AsciiString> {
        ini.getNextQuotedAsciiString()
    }
    pub fn parseAsciiStringVector(ini: &mut INI) -> Result<Vec<AsciiString>> {
        let mut asv = Vec::new();
        INI::parseAsciiStringVectorAppend(ini, &mut asv)?;
        Ok(asv)
    }
    pub fn parseAsciiStringVectorAppend(ini: &mut INI, asv: &mut Vec<AsciiString>) -> Result<()> {
        while let Some(token) = ini.getNextTokenOrNull() {
            asv.push(token.into())
        }
        Ok(())
    }
    pub fn parseSoundsList(ini: &mut INI) -> Result<Vec<AsciiString>> {
        let mut sounds = Vec::new();
        while let Some(token) = ini.getNextTokenOrNullBy(Seps::COMMA) {
            sounds.push(token.into())
        }
        Ok(sounds)
    }

    /// "23%" or "95.4%" in the file, 0.0 to 1.0 in the field
    pub fn parsePercentToReal(ini: &mut INI) -> Result<f32> {
        INI::scanPercentToReal(ini.getNextTokenBy(Seps::PERCENT)?)
    }

    pub fn parseBitString8(flagList: &'static [&'static str]) -> impl Fn(&mut INI, &mut u8) -> Result<()> {
        move |ini, bits| {
            // The original begins with a number that nobody set. This is the reference's way, where a set eighth bit counts as a sign: + and - then fail below.
            let mut wide = *bits as i8 as u32;
            INI::parseBitString32(flagList)(ini, &mut wide)?;
            *bits = u8::try_from(wide).or_else(|_| error("ERROR_BUG", "Bad bitstring list INI::parseBitString8"))?;
            Ok(())
        }
    }
    /// Plain names replace the flags that the field has, + and - change them.
    pub fn parseBitString32(flagList: &'static [&'static str]) -> impl Fn(&mut INI, &mut u32) -> Result<()> {
        move |ini, bits| {
            INI::bitString(ini, flagList, |change| match change {
                None => *bits = 0,
                Some((bit, true)) => *bits |= 1u32.wrapping_shl(bit as u32),
                Some((bit, false)) => *bits &= !1u32.wrapping_shl(bit as u32),
            })
        }
    }
    /// What all lists of flags have in common. `change` gets a bit to set or to clear, or none to clear them all.
    pub fn bitString(ini: &mut INI, flagList: &[&str], mut change: impl FnMut(Option<(i32, bool)>)) -> Result<()> {
        let mixed = || error("INI_INVALID_NAME_LIST", "you may not mix normal and +- ops in bitstring lists");
        let mut foundNormal = false;
        let mut foundAddOrSub = false;
        while let Some(token) = ini.getNextTokenOrNull() {
            if equalNoCase(token, b"NONE") {
                if foundNormal || foundAddOrSub {
                    return mixed();
                }
                change(None);
                break;
            }
            if let [op @ (b'+' | b'-'), name @ ..] = token {
                if foundNormal {
                    return mixed();
                }
                change(Some((INI::scanIndexList(name, flagList)?, *op == b'+')));
                foundAddOrSub = true;
            } else {
                if foundAddOrSub {
                    return mixed();
                }
                if !foundNormal {
                    change(None);
                }
                change(Some((INI::scanIndexList(token, flagList)?, true)));
                foundNormal = true;
            }
        }
        Ok(())
    }

    /// The place of the name in the list.
    pub fn parseIndexList<T: From<i32>>(nameList: &'static [&'static str]) -> impl Fn(&mut INI) -> Result<T> {
        move |ini| INI::scanIndexList(ini.getNextToken()?, nameList).map(T::from)
    }
    pub fn parseByteSizedIndexList(nameList: &'static [&'static str]) -> impl Fn(&mut INI) -> Result<u8> {
        move |ini| within(INI::scanIndexList(ini.getNextToken()?, nameList)?, 0, 255, "parseByteSizedIndexList").map(|n| n as u8)
    }
    /// The number that stands beside the name in the list.
    pub fn parseLookupList<T: From<i32>>(lookupList: &'static [(&'static str, i32)]) -> impl Fn(&mut INI) -> Result<T> {
        move |ini| INI::scanLookupList(ini.getNextToken()?, lookupList).map(T::from)
    }

    fn change(token: &[u8], names: &[&str]) -> Result<Change> {
        Ok(match token {
            _ if equalNoCase(token, b"ALL") => Change::All,
            _ if equalNoCase(token, b"NONE") => Change::None,
            [b'+', name @ ..] => Change::Set(INI::scanIndexList(name, names)?),
            [b'-', name @ ..] => Change::Clear(INI::scanIndexList(name, names)?),
            _ => return error("INI_UNKNOWN_TOKEN", shown(token)),
        })
    }
    /// ALL, NONE, +NAME and -NAME one after the other, beginning with all. At least one.
    fn flags(ini: &mut INI, names: &[&str], bit: impl Fn(i32) -> u32) -> Result<u32> {
        let mut flags = u32::MAX;
        let mut token = Some(ini.getNextToken()?);
        while let Some(name) = token {
            match INI::change(name, names)? {
                Change::All => flags = u32::MAX,
                Change::None => flags = 0,
                Change::Set(i) => flags |= bit(i),
                Change::Clear(i) => flags &= !bit(i),
            }
            token = ini.getNextTokenOrNull();
        }
        Ok(flags)
    }
    /// The bit of the first level or kind of death is number -1: the processor takes 31 for it.
    fn before(index: i32) -> u32 {
        1u32.wrapping_shl(index.wrapping_sub(1) as u32)
    }
    pub fn parseVeterancyLevelFlags(TheVeterancyNames: &'static [&'static str]) -> impl Fn(&mut INI) -> Result<u32> {
        move |ini| INI::flags(ini, TheVeterancyNames, INI::before)
    }
    pub fn parseDeathTypeFlags(TheDeathNames: &'static [&'static str]) -> impl Fn(&mut INI) -> Result<u32> {
        move |ini| INI::flags(ini, TheDeathNames, INI::before)
    }
    /// Like the two above, for sets of any size: each change goes to `change`, all or none of them as `None` with the state.
    pub fn parseFlags(ini: &mut INI, names: &[&str], mut change: impl FnMut(Option<i32>, bool)) -> Result<()> {
        let mut token = Some(ini.getNextToken()?);
        while let Some(name) = token {
            match INI::change(name, names)? {
                Change::All => change(None, true),
                Change::None => change(None, false),
                Change::Set(i) => change(Some(i), true),
                Change::Clear(i) => change(Some(i), false),
            }
            token = ini.getNextTokenOrNull();
        }
        Ok(())
    }

    fn color(name: &str, token: &[u8]) -> Result<i32> {
        let color = INI::scanInt(token)?;
        if (0..=255).contains(&color) { Ok(color) } else { error("INI_INVALID_DATA", format!("{name}:{color}")) }
    }
    /// `R:100 G:114 B:245` in the file, 0.0 to 1.0 in the field
    pub fn parseRGBColor<T: From<[f32; 3]>>(ini: &mut INI) -> Result<T> {
        let mut rgb = [0.0; 3];
        for (name, value) in ["R", "G", "B"].into_iter().zip(&mut rgb) {
            *value = INI::color(name, ini.getNextSubToken(name)?)? as f32 / 255.0;
        }
        Ok(rgb.into())
    }
    /// `R:100 G:114 B:245 [A:233]`
    fn parseColors(ini: &mut INI) -> Result<[i32; 4]> {
        let mut rgba = [255; 4];
        for (i, name) in ["R", "G", "B", "A"].into_iter().enumerate() {
            let Some(token) = ini.getNextTokenOrNullBy(Seps::COLON) else {
                if name == "A" {
                    break;
                }
                return error("INI_INVALID_DATA", format!("{name} is missing"));
            };
            if !equalNoCase(token, name.as_bytes()) {
                return error("INI_INVALID_DATA", format!("{} stands where {name} is expected", shown(token)));
            }
            rgba[i] = INI::color(name, ini.getNextTokenBy(Seps::COLON)?)?;
        }
        Ok(rgba)
    }
    pub fn parseRGBAColorInt<T: From<[u32; 4]>>(ini: &mut INI) -> Result<T> {
        INI::parseColors(ini).map(|rgba| rgba.map(|n| n as u32).into())
    }
    /// The Color of GameMakeColor: alpha, red, green, blue from the highest byte on.
    pub fn parseColorInt(ini: &mut INI) -> Result<i32> {
        INI::parseColors(ini).map(|[red, green, blue, alpha]| alpha << 24 | red << 16 | green << 8 | blue)
    }

    /// `X:400 Y:-214.3 Z:8.6`
    pub fn parseCoord3D<T: From<[f32; 3]>>(ini: &mut INI) -> Result<T> {
        Ok([INI::scanReal(ini.getNextSubToken("X")?)?, INI::scanReal(ini.getNextSubToken("Y")?)?, INI::scanReal(ini.getNextSubToken("Z")?)?].into())
    }
    pub fn parseCoord2D<T: From<[f32; 2]>>(ini: &mut INI) -> Result<T> {
        Ok([INI::scanReal(ini.getNextSubToken("X")?)?, INI::scanReal(ini.getNextSubToken("Y")?)?].into())
    }
    pub fn parseICoord2D<T: From<[i32; 2]>>(ini: &mut INI) -> Result<T> {
        Ok([INI::scanInt(ini.getNextSubToken("X")?)?, INI::scanInt(ini.getNextSubToken("Y")?)?].into())
    }

    /// `low high [distribution]`; the last is its number.
    pub fn parseGameClientRandomVariable<T: From<(f32, f32, i32)>>(ini: &mut INI) -> Result<T> {
        let low = INI::parseReal(ini)?;
        let high = INI::parseReal(ini)?;
        let kind = ini.getNextTokenOrNull().map_or(Ok(UNIFORM), |token| INI::scanIndexList(token, DistributionTypeNames))?;
        Ok((low, high, kind).into())
    }

    /// milliseconds in the file, frames in the field
    pub fn parseDurationReal(ini: &mut INI) -> Result<f32> {
        INI::parseReal(ini).map(ConvertDurationFromMsecsToFrames)
    }
    /// The same, rounded up.
    pub fn parseDurationUnsignedInt(ini: &mut INI) -> Result<u32> {
        Ok(ConvertDurationFromMsecsToFrames(INI::parseUnsignedInt(ini)? as f32).ceil() as u32)
    }
    pub fn parseDurationUnsignedShort(ini: &mut INI) -> Result<u16> {
        INI::parseDurationUnsignedInt(ini).map(|frames| frames as u16)
    }
    /// per second in the file, per frame in the field
    pub fn parseVelocityReal(ini: &mut INI) -> Result<f32> {
        INI::parseReal(ini).map(ConvertVelocityInSecsToFrames)
    }
    pub fn parseAccelerationReal(ini: &mut INI) -> Result<f32> {
        INI::parseReal(ini).map(ConvertAccelerationInSecsToFrames)
    }
}
