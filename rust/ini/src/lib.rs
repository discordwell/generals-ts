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

//! Translated to Rust and changed: INI.cpp, INI.h and INIException.h.
//!
//! The text of a file is made ready once ([`INI::ready`]) and never copied afterwards: a line and its tokens are pieces of it.
//!
//! Which fields a block has says `impl Fields`, as a rule written by the macro `fields!`. A parse function takes the reader and gives the value:
//!
//! ```text
//! fn parseFrictionPerSec(ini: &mut INI) -> Result<Real>
//! ```
//!
//! It may also take the field as it is (`&mut T`, then it gives nothing back), what names are looked up in (`&mut C`), or both, in this order. Whoever needs a list of names gives it to a function
//! that returns such a one: `INI::parseBitString32(TheLocomotorSurfaceTypeNames)`.
//!
//! As in src/engine/ini.ts: an unknown field in a block is an error, a whole number that needs more than 32 bits loses the upper ones, and `load` reads one file.

mod error;
mod fields;
mod parse;
mod rate;
mod scan;
pub use error::*;
pub use fields::*;
pub use rate::{Field, Rated, Unrated, asRead, framesToSteps, inFrames, perFrame};
pub use scan::*;

use text::{AsciiString, equalNoCase, shown};

/// What separates tokens. A set is a bit in [`KIND`].
#[derive(Clone, Copy)]
pub struct Seps(u8);
impl Seps {
    pub const USUAL: Seps = Seps(1);
    pub const PERCENT: Seps = Seps(2);
    pub const COLON: Seps = Seps(4);
    pub const QUOTE: Seps = Seps(8);
    /// For a list of sounds.
    pub const COMMA: Seps = Seps(16);
    /// Not even the =.
    pub const BLANK: Seps = Seps(32);
}
const KIND: [u8; 256] = {
    let sets: [&[u8]; 6] = [b" \n\r\t=", b" \n\r\t=%", b" \n\r\t=:", b"\"\n=", b" \t,=", b" \n\r\t"];
    let mut kind = [0; 256];
    let mut set = 0;
    while set < sets.len() {
        let mut i = 0;
        while i < sets[set].len() {
            kind[sets[set][i] as usize] |= 1 << set;
            i += 1;
        }
        set += 1;
    }
    kind
};

const INI_MAX_CHARS_PER_LINE: usize = 1028;
const END: &[u8] = b"END";

pub use enums::INILoadType;

/// Gets each line up to its comment, for the checksum over the rules.
pub type LineSum<'a> = &'a mut dyn FnMut(&[u8]);

pub struct INI<'a> {
    m_readBuffer: &'a [u8],
    m_readBufferNext: usize,
    m_filename: &'a [u8],
    m_loadType: INILoadType,
    m_lineNum: u32,
    m_buffer: &'a [u8],
    /// What strtok has not yet looked at.
    rest: &'a [u8],
    fieldName: &'a [u8],
    m_endOfFile: bool,
    sum: Option<LineSum<'a>>,
}

impl<'a> INI<'a> {
    /// Makes the bytes of a file into the text that `new` takes: what the original does to each character while it copies a line. A zero ends a line like a comment.
    pub fn ready(file: &mut [u8]) {
        for c in file {
            *c = match *c {
                b'\n' => b'\n',
                0 => b';',
                1..32 => b' ',
                c => c,
            }
        }
    }

    pub fn new(text: &'a [u8], filename: &'a [u8], loadType: INILoadType, sum: Option<LineSum<'a>>) -> Self {
        INI {
            m_readBuffer: text,
            m_readBufferNext: 0,
            m_filename: filename,
            m_loadType: loadType,
            m_lineNum: 0,
            m_buffer: &[],
            rest: &[],
            fieldName: &[],
            m_endOfFile: false,
            sum,
        }
    }

    pub fn getFilename(&self) -> &'a [u8] {
        self.m_filename
    }
    pub fn getLoadType(&self) -> INILoadType {
        self.m_loadType
    }
    pub fn getLineNum(&self) -> u32 {
        self.m_lineNum
    }
    /// The line up to its comment.
    pub fn getLine(&self) -> &'a [u8] {
        self.m_buffer
    }
    /// The first word of the line of a block, for whoever takes any name: `Fields::field` gets one that is not UTF-8 as an empty one.
    pub fn getFieldName(&self) -> &'a [u8] {
        self.fieldName
    }
    pub fn isEOF(&self) -> bool {
        self.m_endOfFile
    }

    /// Reads all blocks of the file. `block` finds the function for the first word of a line, INI.cpp's theTypeTable.
    pub fn load<C: ?Sized>(&mut self, cx: &mut C, block: fn(&[u8]) -> Option<INIBlockParse<C>>) -> Result<()> {
        while !self.m_endOfFile {
            self.readLine();
            let line = self.m_buffer;
            if let Some(token) = self.getNextTokenOrNull() {
                let Some(parse) = block(token) else {
                    return error("INI_UNKNOWN_TOKEN", format!("{} Unknown block '{}'", self.here(), shown(token)));
                };
                parse(self, cx).map_err(|e| e.inside(format!("Error parsing INI file '{}' (Line: '{}')\n", shown(self.m_filename), shown(line))))?;
            }
        }
        Ok(())
    }

    fn here(&self) -> String {
        format!("[LINE: {} - FILE: '{}']", self.m_lineNum, shown(self.m_filename))
    }

    /// A line ends after 1028 characters, also in the middle of a word or a comment.
    fn readLine(&mut self) {
        let start = self.m_readBufferNext;
        self.m_buffer = &[];
        if !self.m_endOfFile {
            let rest = &self.m_readBuffer[start..];
            let whole = &rest[..rest.len().min(INI_MAX_CHARS_PER_LINE)];
            let (length, end) = line(whole);
            self.m_buffer = &whole[..length];
            if end < whole.len() {
                self.m_readBufferNext = start + end + 1;
            } else {
                self.m_readBufferNext = start + end;
                self.m_endOfFile = whole.len() < INI_MAX_CHARS_PER_LINE;
            }
            self.m_lineNum += 1;
        }
        self.rest = self.m_buffer;
        if let Some(sum) = &mut self.sum {
            sum(self.m_buffer)
        }
    }

    /// Goes to the next line, for who reads a file that has no blocks.
    pub fn nextLine(&mut self) {
        self.readLine()
    }

    /// Reads the lines of a block into `what`, up to its End.
    pub fn initFromINI<C: ?Sized>(&mut self, what: &mut dyn Fields<C>, cx: &mut C) -> Result<()> {
        loop {
            self.readLine();
            if let Some(field) = self.getNextTokenOrNull() {
                if equalNoCase(field, END) {
                    return Ok(());
                }
                self.fieldName = field;
                let name = std::str::from_utf8(field).unwrap_or("");
                match what.field(name, self, cx) {
                    Ok(true) => {}
                    Ok(false) => return error("INI_UNKNOWN_TOKEN", format!("{} Unknown field '{}'", self.here(), shown(field))),
                    Err(e) => return Err(e.inside(format!("{} Error reading field '{}'\n", self.here(), shown(field)))),
                }
            }
            if self.m_endOfFile {
                return error("INI_MISSING_END_TOKEN", shown(self.m_filename));
            }
        }
    }

    /// The next token of the line. There has to be one.
    pub fn getNextToken(&mut self) -> Result<&'a [u8]> {
        self.getNextTokenBy(Seps::USUAL)
    }
    pub fn getNextTokenBy(&mut self, seps: Seps) -> Result<&'a [u8]> {
        self.getNextTokenOrNullBy(seps).map_or_else(|| error("INI_INVALID_DATA", "a value is missing"), Ok)
    }
    pub fn getNextTokenOrNull(&mut self) -> Option<&'a [u8]> {
        self.getNextTokenOrNullBy(Seps::USUAL)
    }
    /// strtok(NULL, seps)
    pub fn getNextTokenOrNullBy(&mut self, seps: Seps) -> Option<&'a [u8]> {
        let is = |c: &u8| KIND[*c as usize] & seps.0 != 0;
        let start = self.rest.iter().position(|c| !is(c)).unwrap_or(self.rest.len());
        let rest = &self.rest[start..];
        let length = rest.iter().position(is).unwrap_or(rest.len());
        self.rest = rest.get(length + 1..).unwrap_or(&[]);
        (length > 0).then(|| &rest[..length])
    }

    /// The value of `Tag:value`. Another tag is an error.
    pub fn getNextSubToken(&mut self, expected: &str) -> Result<&'a [u8]> {
        let token = self.getNextTokenBy(Seps::COLON)?;
        if !equalNoCase(token, expected.as_bytes()) {
            return error("INI_INVALID_DATA", format!("{} stands where {expected} is expected", shown(token)));
        }
        self.getNextTokenBy(Seps::COLON)
    }

    /// The next token, or several words in quotes.
    pub fn getNextAsciiString(&mut self) -> AsciiString {
        let Some(token) = self.getNextTokenOrNull() else { return AsciiString::new() };
        let Some(first) = token.strip_prefix(b"\"") else { return token.into() };

        let mut buff = AsciiString::from(first);
        if let Some(token) = self.getNextTokenOrNullBy(Seps::QUOTE) {
            // A last word of one letter sticks to the word before it.
            if token.len() > 1 {
                buff.push(b' ');
            }
            buff.append(token);
        } else if let Some(word) = first.strip_suffix(b"\"") {
            buff = word.into();
        }
        buff
    }

    /// The repaired form of the one above, which the original keeps beside it for the files that were made with it.
    pub fn getNextQuotedAsciiString(&mut self) -> Result<AsciiString> {
        let Some(token) = self.getNextTokenOrNull() else { return Ok(AsciiString::new()) };
        let Some(first) = token.strip_prefix(b"\"") else { return Ok(token.into()) };
        if let Some(word) = first.strip_suffix(b"\"") {
            return Ok(word.into());
        }
        let mut buff = AsciiString::from(first);
        // A last word of one letter is lost.
        let token = self.getNextTokenBy(Seps::QUOTE)?;
        if token.len() > 1 {
            buff.push(b' ');
            buff.append(token);
        }
        Ok(buff)
    }
}

/// How long the text of the first line is without its comment, and where the line ends. Eight characters at a time.
fn line(text: &[u8]) -> (usize, usize) {
    const ONES: u64 = 0x0101010101010101;
    const HIGH: u64 = 0x8080808080808080;
    /// Has the highest bit in the first byte of `word` that is `c`, and perhaps in some behind it.
    fn find(word: u64, c: u8) -> u64 {
        let x = word ^ (ONES * c as u64);
        x.wrapping_sub(ONES) & !x & HIGH
    }
    let mut length = None;
    let mut at = 0;
    while let Some(word) = text.get(at..at + 8) {
        let word = u64::from_le_bytes(word.try_into().unwrap());
        let (newline, comment) = (find(word, b'\n'), find(word, b';'));
        if length.is_none() && comment.trailing_zeros() < newline.trailing_zeros() {
            length = Some(at + comment.trailing_zeros() as usize / 8);
        }
        if newline != 0 {
            let end = at + newline.trailing_zeros() as usize / 8;
            return (length.unwrap_or(end), end);
        }
        at += 8;
    }
    while at < text.len() && text[at] != b'\n' {
        if text[at] == b';' && length.is_none() {
            length = Some(at);
        }
        at += 1;
    }
    (length.unwrap_or(at), at)
}
