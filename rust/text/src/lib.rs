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

//! Translated to Rust and changed: AsciiString.h, AsciiString.cpp, UnicodeString.h, UnicodeString.cpp and NameKeyGenerator.cpp.
//!
//! An AsciiString is bytes, one for a character, in whatever code page the file had. A UnicodeString is 16-bit units as on Windows.

mod namekey;
pub use namekey::*;

use std::borrow::Borrow;
use std::cmp::Ordering;
use std::fmt;
use std::ops::Deref;

#[derive(Clone, Default, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct AsciiString(Vec<u8>);

impl AsciiString {
    pub const fn new() -> Self {
        AsciiString(Vec::new())
    }
    pub fn as_bytes(&self) -> &[u8] {
        &self.0
    }
    pub fn push(&mut self, c: u8) {
        self.0.push(c)
    }
    pub fn append(&mut self, s: &[u8]) {
        self.0.extend_from_slice(s)
    }
    pub fn truncate(&mut self, length: usize) {
        self.0.truncate(length)
    }
    pub fn clear(&mut self) {
        self.0.clear()
    }
    pub fn toLower(&mut self) {
        self.0.make_ascii_lowercase()
    }
}
impl Deref for AsciiString {
    type Target = [u8];
    fn deref(&self) -> &[u8] {
        &self.0
    }
}
impl Borrow<[u8]> for AsciiString {
    fn borrow(&self) -> &[u8] {
        &self.0
    }
}
impl From<Vec<u8>> for AsciiString {
    fn from(s: Vec<u8>) -> Self {
        AsciiString(s)
    }
}
impl From<&[u8]> for AsciiString {
    fn from(s: &[u8]) -> Self {
        AsciiString(s.to_vec())
    }
}
impl From<&str> for AsciiString {
    fn from(s: &str) -> Self {
        AsciiString(s.as_bytes().to_vec())
    }
}
impl PartialEq<str> for AsciiString {
    fn eq(&self, s: &str) -> bool {
        self.0 == s.as_bytes()
    }
}
impl PartialEq<&str> for AsciiString {
    fn eq(&self, s: &&str) -> bool {
        self.0 == s.as_bytes()
    }
}
impl fmt::Display for AsciiString {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        shown(&self.0).fmt(f)
    }
}
impl fmt::Debug for AsciiString {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        fmt::Debug::fmt(&shown(&self.0), f)
    }
}

/// For people to read: each byte is the character of its number.
pub fn shown(s: &[u8]) -> String {
    s.iter().map(|&c| c as char).collect()
}

#[derive(Clone, Default, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct UnicodeString(Vec<u16>);

impl UnicodeString {
    pub const fn new() -> Self {
        UnicodeString(Vec::new())
    }
    pub fn as_units(&self) -> &[u16] {
        &self.0
    }
}
impl Deref for UnicodeString {
    type Target = [u16];
    fn deref(&self) -> &[u16] {
        &self.0
    }
}
impl From<Vec<u16>> for UnicodeString {
    fn from(s: Vec<u16>) -> Self {
        UnicodeString(s)
    }
}
impl From<&str> for UnicodeString {
    fn from(s: &str) -> Self {
        UnicodeString(s.encode_utf16().collect())
    }
}
impl fmt::Display for UnicodeString {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        String::from_utf16_lossy(&self.0).fmt(f)
    }
}
impl fmt::Debug for UnicodeString {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        fmt::Debug::fmt(&String::from_utf16_lossy(&self.0), f)
    }
}

/// _stricmp: only the letters A to Z have two cases.
pub fn compareNoCase(a: &[u8], b: &[u8]) -> Ordering {
    let lower = |s: &u8| s.to_ascii_lowercase();
    a.iter().map(lower).cmp(b.iter().map(lower))
}
pub fn equalNoCase(a: &[u8], b: &[u8]) -> bool {
    a.eq_ignore_ascii_case(b)
}
pub fn isNone(s: &[u8]) -> bool {
    equalNoCase(s, b"None")
}

/// Takes the next token off the front of `s`. It is empty when there is none.
pub fn nextToken<'a>(s: &mut &'a [u8], seps: &[u8]) -> &'a [u8] {
    let start = s.iter().position(|c| !seps.contains(c)).unwrap_or(s.len());
    let rest = &s[start..];
    let (token, rest) = rest.split_at(rest.iter().position(|c| seps.contains(c)).unwrap_or(rest.len()));
    *s = rest;
    token
}
/// x
pub fn zz() {}
