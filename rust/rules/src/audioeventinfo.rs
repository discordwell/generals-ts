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

//! Translated to Rust and changed: INIAudioEventInfo.cpp and of AudioEventInfo.h what the logic has to know of a sound: when a script plays one the original draws from the logic's random numbers which of its files is heard.

use crate::*;
use enums::{AudioControl, theAudioControlNames};
use fields::fields;
use std::collections::BTreeMap;

fields! {
    in Rules;
    /// An AudioEvent of the files: a sound, no music and no speech
    #[derive(Clone)]
    pub struct AudioEventInfo {
        /// AC_...
        m_control: u32, "Control": INI::parseBitString32(theAudioControlNames);
        m_sounds: Vec<AsciiString>, "Sounds": INI::parseSoundsList;
        m_attackSounds: Vec<AsciiString>, "Attack": INI::parseSoundsList;
        m_decaySounds: Vec<AsciiString>, "Decay": INI::parseSoundsList;
        "Filename": notKept;
        "Volume": notKept;
        "VolumeShift": notKept;
        "MinVolume": notKept;
        "PitchShift": notKept;
        "Delay": notKept;
        "Limit": notKept;
        "LoopCount": notKept;
        "Priority": notKept;
        "Type": notKept;
        "SoundsNight": notKept;
        "SoundsEvening": notKept;
        "SoundsMorning": notKept;
        "MinRange": notKept;
        "MaxRange": notKept;
        "LowPassCutoff": notKept;
    }
}
/// The page has it.
fn notKept(_: &mut INI, _: &mut AudioEventInfo) -> Result<()> {
    Ok(())
}
/// By name, upper and lower case as in the files
pub type AudioEventInfos = BTreeMap<AsciiString, AudioEventInfo>;

impl AudioEventInfo {
    /// Out of how many one is drawn when it is played: of its files, of those with which it begins, and of those with which it ends.
    pub fn drawn(&self) -> impl Iterator<Item = i32> {
        let isRandom = self.m_control & AudioControl::AC_RANDOM.0 as u32 != 0;
        let all = [if isRandom { self.m_sounds.len() } else { 0 }, self.m_attackSounds.len(), self.m_decaySounds.len()];
        all.into_iter().filter(|count| *count > 0).map(|count| count as i32)
    }
    pub fn parseAudioEventDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let name: AsciiString = ini.getNextToken()?.into();
        // A name that is there already keeps what it has, if there is no usual one.
        let usual = rules.TheAudio.get(&b"DefaultSoundEffect"[..]).or_else(|| rules.TheAudio.get(&name));
        let mut info = usual.cloned().unwrap_or_default();
        ini.initFromINI(&mut info, rules)?;
        rules.TheAudio.insert(name, info);
        Ok(())
    }
}
