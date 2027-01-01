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

//! INI.cpp: from a token to a number.

use crate::{INI, Result, error};
use math::basetype::RTS;
use text::{equalNoCase, shown};

pub const RADS_PER_DEGREE: f32 = 3.14159265359 / 180.0;
pub const LOGICFRAMES_PER_SECOND: i32 = 30;
pub const MOST_AT_ONCE: i32 = 1000;
pub const LOGICFRAMES_PER_MSEC_REAL: f32 = 30.0 / 1000.0;
pub const SECONDS_PER_LOGICFRAME_REAL: f32 = 1.0 / 30.0;

pub fn ConvertDurationFromMsecsToFrames(msec: f32) -> f32 {
    msec * LOGICFRAMES_PER_MSEC_REAL
}
pub fn ConvertVelocityInSecsToFrames(distPerSec: f32) -> f32 {
    distPerSec * SECONDS_PER_LOGICFRAME_REAL
}
pub fn ConvertAccelerationInSecsToFrames(distPerSec2: f32) -> f32 {
    distPerSec2 * (SECONDS_PER_LOGICFRAME_REAL * SECONDS_PER_LOGICFRAME_REAL)
}
pub fn ConvertAngularVelocityInDegreesPerSecToRadsPerFrame(degPerSec: f32) -> f32 {
    degPerSec * (SECONDS_PER_LOGICFRAME_REAL * RADS_PER_DEGREE)
}

fn sign(token: &[u8]) -> (bool, &[u8]) {
    match token {
        [b'-', rest @ ..] => (true, rest),
        [b'+', rest @ ..] => (false, rest),
        _ => (false, token),
    }
}
fn digits(s: &[u8]) -> usize {
    s.iter().position(|c| !c.is_ascii_digit()).unwrap_or(s.len())
}

// The scans are sscanf with %d, %u and %f: they read as far as the number goes and leave the rest, so 12.5 is 12 for a whole number.
impl INI<'_> {
    pub fn scanInt(token: &[u8]) -> Result<i32> {
        let (minus, rest) = sign(token);
        let count = digits(rest);
        if count == 0 {
            return error("INI_INVALID_DATA", format!("{} is not a whole number", shown(token)));
        }
        let value = rest[..count].iter().fold(0i32, |n, c| n.wrapping_mul(10).wrapping_add((c - b'0') as i32));
        Ok(if minus { value.wrapping_neg() } else { value })
    }

    pub fn scanCount(token: &[u8]) -> Result<i32> {
        Ok(Self::scanInt(token)?.min(MOST_AT_ONCE))
    }
    /// Takes a minus: -1 is 4294967295.
    pub fn scanUnsignedInt(token: &[u8]) -> Result<u32> {
        Self::scanInt(token).map(|n| n as u32)
    }

    pub fn scanReal(token: &[u8]) -> Result<f32> {
        let (minus, rest) = sign(token);
        let whole = digits(rest);
        let mut end = whole;
        let mut part = 0;
        if rest.get(whole) == Some(&b'.') {
            part = digits(&rest[whole + 1..]);
            end = whole + 1 + part;
        }
        if whole + part == 0 {
            return error("INI_INVALID_DATA", format!("{} is not a number", shown(token)));
        }
        if let Some(b'e' | b'E') = rest.get(end) {
            let (_, exponent) = sign(&rest[end + 1..]);
            let count = digits(exponent);
            if count > 0 {
                end = rest.len() - exponent.len() + count;
            }
        }
        // Rust's own reading gives the float next to the decimal number, by definition and on every machine.
        let value: f32 = std::str::from_utf8(&rest[..end]).unwrap().parse().unwrap();
        // No number without end: whoever counts up to it never comes there.
        let value = if value > f32::MAX { f32::MAX } else { value };
        Ok(if minus { -value } else { value })
    }

    pub fn scanPercentToReal(token: &[u8]) -> Result<f32> {
        Ok(Self::scanReal(token)? / 100.0)
    }

    pub fn scanBool(token: &[u8]) -> Result<bool> {
        if equalNoCase(token, b"yes") {
            Ok(true)
        } else if equalNoCase(token, b"no") {
            Ok(false)
        } else {
            error("INI_INVALID_DATA", format!("invalid boolean token {} -- expected Yes or No", shown(token)))
        }
    }

    pub fn scanIndexList(token: &[u8], nameList: &[&str]) -> Result<i32> {
        let find = |token: &[u8]| nameList.iter().position(|name| equalNoCase(name.as_bytes(), token));
        match find(token).or_else(|| find(nameInZeroHour(token)?)) {
            Some(index) => Ok(index as i32),
            None => error("INI_INVALID_DATA", format!("token {} is not a valid member of the index list", shown(token))),
        }
    }

    pub fn scanLookupList(token: &[u8], lookupList: &[(&str, i32)]) -> Result<i32> {
        match lookupList.iter().find(|(name, _)| equalNoCase(name.as_bytes(), token)) {
            Some((_, value)) => Ok(*value),
            None => error("INI_INVALID_DATA", format!("token {} is not a valid member of the lookup list", shown(token))),
        }
    }
}

/// What the headers of Generals name otherwise than those of Zero Hour (KindOf.h, Damage.h, ControlBar.h). The numbers are the same.
fn nameInZeroHour(token: &[u8]) -> Option<&'static [u8]> {
    const NAMES: [(&[u8], &[u8]); 3] =
        [(b"AIRFIELD", b"FS_AIRFIELD"), (b"FLESHY_SNIPER", b"SUBDUAL_MISSILE"), (b"SPECIAL_POWER_FROM_COMMAND_CENTER", b"SPECIAL_POWER_FROM_SHORTCUT")];
    let found = NAMES.iter().find(|(name, _)| RTS::GENERALS() && equalNoCase(name, token));
    found.map(|(_, name)| *name)
}
