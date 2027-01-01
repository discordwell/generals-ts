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

//! Translated to Rust and changed: NameKeyGenerator.h and NameKeyGenerator.cpp.

use crate::{AsciiString, equalNoCase};

pub use enums::NameKeyType;
pub const NAMEKEY_INVALID: NameKeyType = NameKeyType::NAMEKEY_INVALID;

const SOCKET_COUNT: usize = 45007;

/// Names to numbers. A new name gets the next number, so the numbers depend on the order of the calls.
#[derive(Clone)]
pub struct NameKeyGenerator {
    /// The newest key in each socket, 0 for none.
    m_sockets: Vec<u32>,
    /// By key: the name, and the next older key in the same socket.
    m_names: Vec<(AsciiString, u32)>,
}

impl Default for NameKeyGenerator {
    fn default() -> Self {
        NameKeyGenerator { m_sockets: vec![0; SOCKET_COUNT], m_names: vec![Default::default()] }
    }
}

/// A character is a signed byte here.
fn calcHashForString(s: &[u8]) -> usize {
    s.iter().fold(0u32, |h, &c| h.wrapping_mul(33).wrapping_add(c as i8 as u32)) as usize % SOCKET_COUNT
}
/// Above 127 tolower gives the unsigned byte in the reference, except for 255, which it takes for EOF.
fn calcHashForLowercaseString(s: &[u8]) -> usize {
    let lower = |c: u8| if c == 255 { u32::MAX } else { c.to_ascii_lowercase() as u32 };
    s.iter().fold(0u32, |h, &c| h.wrapping_mul(33).wrapping_add(lower(c))) as usize % SOCKET_COUNT
}

impl NameKeyGenerator {
    pub fn reset(&mut self) {
        *self = Self::default()
    }

    pub fn keyToName(&self, key: NameKeyType) -> &AsciiString {
        const NONE: &AsciiString = &AsciiString::new();
        self.m_names.get(key.0 as usize).map_or(NONE, |(name, _)| name)
    }

    pub fn nameToKey(&mut self, name: &[u8]) -> NameKeyType {
        let socket = calcHashForString(name);
        self.find(socket, |known| known == name).unwrap_or_else(|| self.createNameKey(socket, name.into()))
    }

    /// Lies in the socket of the lower-case name, so nameToKey finds it only by that name.
    pub fn nameToLowercaseKey(&mut self, name: &[u8]) -> NameKeyType {
        let socket = calcHashForLowercaseString(name);
        self.find(socket, |known| equalNoCase(known, name)).unwrap_or_else(|| self.createNameKey(socket, name.to_ascii_lowercase().into()))
    }

    /// The key of a name that has one.
    pub fn findKey(&self, name: &[u8]) -> Option<NameKeyType> {
        self.find(calcHashForString(name) % SOCKET_COUNT, |it| it == name)
    }
    fn find(&self, socket: usize, is: impl Fn(&[u8]) -> bool) -> Option<NameKeyType> {
        let mut key = self.m_sockets[socket];
        while key != 0 {
            let (name, older) = &self.m_names[key as usize];
            if is(name) {
                return Some(NameKeyType(key as i32));
            }
            key = *older;
        }
        None
    }

    fn createNameKey(&mut self, socket: usize, name: AsciiString) -> NameKeyType {
        let key = self.m_names.len() as u32;
        self.m_names.push((name, self.m_sockets[socket]));
        self.m_sockets[socket] = key;
        NameKeyType(key as i32)
    }

    /// Electronic Arts' FileSystem::doesFileExist took a number for each file it was asked for, three of them before the sciences and upgrades. To be called right after TheAudio is there.
    pub fn syncNameKeyID(&mut self) {
        self.nameToLowercaseKey(b"Data\\English\\Language9x.ini");
        self.nameToLowercaseKey(b"Data\\Audio\\Tracks\\English\\GLA_02.mp3");
        self.nameToLowercaseKey(b"Data\\Audio\\Tracks\\GLA_02.mp3");
    }
}
