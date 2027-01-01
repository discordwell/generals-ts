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

//! Translated to Rust and changed: GameText.cpp, what reads the two kinds of files, compiled (CSF) and plain text (STR), and what looks a text up.

use std::cmp::Ordering;
use text::{AsciiString, UnicodeString, compareNoCase, shown};

/// One label with its text, and the name of the spoken version.
#[derive(Clone, Default, Debug)]
pub struct StringInfo {
    pub label: AsciiString,
    pub text: UnicodeString,
    pub speech: AsciiString,
}
crate::canon::canon! {
    StringInfo { label, text, speech }
}

const CSF_ID: i32 = 0x43534620; // 'CSF '
const CSF_LABEL: i32 = 0x4c424c20; // 'LBL '
const CSF_STRING: i32 = 0x53545220; // 'STR '
const CSF_STRINGWITHWAVE: i32 = 0x53545257; // 'STRW'
const sizeofCSFHeader: usize = 24;

const MAX_UITEXT_LENGTH: usize = 10 * 1024;
/// The C++ compares a signed char with -1, so a byte 255 in a text counts as the end of the file.
const EOF: u8 = 0xff;

/// The buffers of the C++'s class, one behind the other as there. A text that is too long runs on into the next one, and one that breaks off keeps the end of the text before it.
struct Buffers {
    memory: Vec<u8>,
    m_tbuffer: Vec<u16>,
}
const m_buffer: usize = 0;
const m_buffer2: usize = MAX_UITEXT_LENGTH;
const m_buffer3: usize = 2 * MAX_UITEXT_LENGTH;

fn iswspace(ch: u8) -> bool {
    matches!(ch, b' ' | 9..=13)
}

struct Input<'a>(&'a [u8]);
impl Input<'_> {
    /// None at the end of the file, where the C++ returns 0.
    fn readChar(&mut self) -> Option<u8> {
        let (&first, rest) = self.0.split_first()?;
        self.0 = rest;
        Some(first)
    }
    /// At the end of the file the old value stays.
    fn readInt(&mut self, old: i32) -> i32 {
        let mut bytes = old.to_le_bytes();
        self.read(&mut bytes);
        i32::from_le_bytes(bytes)
    }
    fn read(&mut self, buffer: &mut [u8]) -> usize {
        let count = buffer.len().min(self.0.len());
        let (bytes, rest) = self.0.split_at(count);
        buffer[..count].copy_from_slice(bytes);
        self.0 = rest;
        count
    }
}

impl Buffers {
    fn new() -> Self {
        Buffers { memory: vec![0; 5 * MAX_UITEXT_LENGTH], m_tbuffer: vec![0; 2 * MAX_UITEXT_LENGTH + 1] }
    }
    fn string(&self, at: usize) -> &[u8] {
        let from = &self.memory[at..];
        &from[..from.iter().position(|&c| c == 0).unwrap_or(from.len())]
    }
    fn unicodeString(&self) -> UnicodeString {
        self.m_tbuffer.iter().copied().take_while(|&c| c != 0).collect::<Vec<_>>().into()
    }

    fn stripSpaces(&mut self) {
        let string = &mut self.m_tbuffer;
        let mut last = 0;
        let mut skipall = true;
        let mut out = 0;
        let mut at = 0;
        while string[at] != 0 {
            let ch = string[at];
            at += 1;
            if ch == b' ' as u16 && (last == b' ' as u16 || skipall) {
                continue;
            }
            skipall = ch == b'\n' as u16 || ch == b'\t' as u16;
            // remove last space
            if skipall && last == b' ' as u16 {
                out -= 1
            }
            string[out] = ch;
            out += 1;
            last = ch;
        }
        if last == b' ' as u16 {
            out -= 1
        }
        string[out] = 0;
    }

    fn removeLeadingAndTrailing(&mut self) {
        let line = self.string(m_buffer);
        let start = line.iter().position(|&c| !iswspace(c)).unwrap_or(line.len());
        let end = line.iter().rposition(|&c| !iswspace(c)).map_or(start, |at| at + 1);
        self.memory.copy_within(start..end, m_buffer);
        self.memory[m_buffer + end - start] = 0;
    }

    /// Reads the quoted text whose first line stands in m_buffer: the text into m_buffer2, what comes behind it into m_buffer3.
    fn readQuotedLine(&mut self, file: &mut Input) {
        let length = self.string(m_buffer).len();
        self.memory[length] = b'\n';
        self.memory[length + 1] = 0;
        self.readToEndOfQuote(file);
    }
    fn readToEndOfQuote(&mut self, file: &mut Input) {
        let mut input = Some(m_buffer + 1); // the rest of the line that has been read already
        let mut next = |memory: &[u8]| {
            if let Some(at) = input {
                if memory[at] != 0 {
                    input = Some(at + 1).filter(|&at| at < memory.len());
                    return Some(memory[at]);
                }
                input = None; // have exhausted the input buffer
            }
            file.readChar()
        };

        let mut slash = false;
        let mut out = m_buffer2;
        // Changed: at the end of the file the C++ reads zeros for ever, and the game hangs. A text ends with its file.
        while out < m_buffer2 + MAX_UITEXT_LENGTH {
            let Some(mut ch) = next(&self.memory) else { break };
            match ch {
                EOF => return,
                b'"' if !slash => break,
                _ => slash = ch == b'\\' && !slash,
            }
            if iswspace(ch) {
                ch = b' '
            }
            self.memory[out] = ch;
            out += 1;
        }
        self.memory[out] = 0;

        // A name in letters, digits and _, which a = may stand before.
        let mut wavefile = m_buffer3;
        let mut state = 0;
        while let Some(ch) = next(&self.memory).filter(|&ch| ch != b'\n' && ch != EOF) {
            if state == 0 && (iswspace(ch) || ch == b'=') {
                continue;
            }
            if state < 2 && (ch.is_ascii_alphanumeric() || ch == b'_') {
                state = 1;
                self.memory[wavefile] = ch;
                wavefile += 1;
            } else {
                state = 2
            }
        }
        if wavefile > m_buffer3 && self.memory[wavefile - 1].is_ascii_digit() {
            self.memory[wavefile] = b'e';
            wavefile += 1;
        }
        self.memory[wavefile] = 0;
    }

    /// From m_buffer2 to m_tbuffer.
    fn translateCopy(&mut self) {
        let mut slash = false;
        let mut out = 0;
        let mut at = m_buffer2;
        while self.memory[at] != 0 {
            let ch = self.memory[at];
            at += 1;
            if ch == b'\\' && !slash {
                slash = true;
                continue;
            }
            self.m_tbuffer[out] = match ch {
                b't' if slash => b'\t',
                b'n' if slash => b'\n',
                ch => ch,
            } as u16;
            slash = false;
            out += 1;
        }
        self.m_tbuffer[out] = 0;
    }

    /// False at the end of the file.
    fn readLine(&mut self, max: usize, file: &mut Input) -> bool {
        let mut at = m_buffer;
        let mut ok = false;
        while at < m_buffer + max {
            let Some(ch) = file.readChar() else { break };
            ok = true;
            self.memory[at] = ch;
            if ch == b'\n' {
                break;
            }
            at += 1;
        }
        self.memory[at] = 0;
        ok
    }
}

/// Not in the C++. The game has 7,000, and a header can promise any number.
const MOST_LABELS: usize = 1 << 20;

/// All labels of a CSF file, or none if it is no such file or a damaged one.
pub fn parseCSF(file: &[u8]) -> Option<Vec<StringInfo>> {
    let header = file.get(..sizeofCSFHeader)?;
    if header[..4] != CSF_ID.to_le_bytes() {
        return None;
    }
    // Empty labels fill up what the header promises.
    let count = i32::from_le_bytes(header[8..12].try_into().unwrap()).max(0) as usize;
    if count > MOST_LABELS {
        return None;
    }
    let mut list = Vec::new();
    let mut buffers = Buffers::new();
    let mut file = Input(&file[sizeofCSFHeader..]);
    let (mut len, mut num_strings) = (0, 0);
    let within = |len: i32| usize::try_from(len).ok().filter(|&len| len < MAX_UITEXT_LENGTH);
    let mut text = Vec::new();
    while file.0.len() >= 4 {
        if file.readInt(0) != CSF_LABEL {
            return None;
        }
        let mut info = StringInfo::default();
        num_strings = file.readInt(num_strings);
        len = file.readInt(len);
        let length = within(len)?;
        file.read(&mut buffers.memory[..length]);
        buffers.memory[length] = 0;
        info.label = buffers.string(m_buffer).into();
        let mut id = CSF_LABEL;
        // only use the first string found
        for num in 0..num_strings {
            if file.0.len() < 4 {
                return None; // The C++ reads the last word again, as often as the file says.
            }
            id = file.readInt(id);
            if id != CSF_STRING && id != CSF_STRINGWITHWAVE {
                return None;
            }
            len = file.readInt(len);
            let length = within(len)?;
            // Where the file breaks off the text before this one stays, also half a letter of it.
            text.clear();
            text.extend(buffers.m_tbuffer[..length].iter().flat_map(|c| c.to_le_bytes()));
            file.read(&mut text);
            buffers.m_tbuffer.iter_mut().zip(text.as_chunks().0).for_each(|(c, &unit)| *c = u16::from_le_bytes(unit));
            if num == 0 {
                // Every bit is turned over, and the first zero in the file is the end.
                buffers.m_tbuffer[length] = 0;
                buffers.m_tbuffer.iter_mut().take_while(|c| **c != 0).for_each(|c| *c = !*c);
                buffers.stripSpaces();
                info.text = buffers.unicodeString();
            }
            if id == CSF_STRINGWITHWAVE {
                len = file.readInt(len);
                let length = within(len)?;
                file.read(&mut buffers.memory[..length]);
                buffers.memory[length] = 0;
                if num == 0 {
                    info.speech = buffers.string(m_buffer).into()
                }
            }
        }
        list.push(info);
    }
    if list.len() > count {
        return None; // The C++ writes past the end of its array.
    }
    list.resize(count, StringInfo::default());
    Some(list)
}

/// All labels of a STR file, and whether the file ends well. It does not when the last label has no END: what stands before it counts all the same for a map.
pub fn parseStringFile(file: &[u8], filterLine: impl Fn(UnicodeString) -> UnicodeString) -> (Vec<StringInfo>, bool) {
    let mut buffers = Buffers::new();
    let mut file = Input(file);
    let mut list: Vec<StringInfo> = Vec::new();
    while buffers.readLine(MAX_UITEXT_LENGTH - 1, &mut file) {
        buffers.removeLeadingAndTrailing();
        let label = buffers.string(m_buffer);
        if label.is_empty() || label.starts_with(b"//") {
            continue;
        }
        let mut info = StringInfo { label: label.into(), ..Default::default() };
        let mut readString = false;
        loop {
            if !buffers.readLine(MAX_UITEXT_LENGTH - 1, &mut file) {
                list.push(info);
                return (list, false);
            }
            buffers.removeLeadingAndTrailing();
            let line = buffers.string(m_buffer);
            if line.starts_with(b"\"") {
                buffers.readQuotedLine(&mut file);
                if !readString {
                    buffers.translateCopy();
                    buffers.stripSpaces();
                    info.text = filterLine(buffers.unicodeString());
                    info.speech = buffers.string(m_buffer3).into();
                    readString = true;
                }
            } else if line.eq_ignore_ascii_case(b"END") {
                break;
            }
        }
        list.push(info);
    }
    (list, true)
}

/// GameTextManager: the texts of the game in the language of the player.
#[derive(Default)]
pub struct GameText {
    m_stringLUT: Option<Vec<StringInfo>>,
    m_patchStringLUT: Vec<StringInfo>,
    m_mapStringLUT: Vec<StringInfo>,
}
fn sorted(mut list: Vec<StringInfo>) -> Vec<StringInfo> {
    list.sort_by(|a, b| compareNoCase(&a.label, &b.label));
    list
}
/// As the C library of the reference does it: which of several equal labels is found depends on the way of the search.
fn bsearch<'a>(label: &[u8], lut: &'a [StringInfo]) -> Option<&'a StringInfo> {
    let (mut l, mut u) = (0, lut.len());
    while l < u {
        let idx = (l + u) / 2;
        match compareNoCase(label, &lut[idx].label) {
            Ordering::Less => u = idx,
            Ordering::Greater => l = idx + 1,
            Ordering::Equal => return Some(&lut[idx]),
        }
    }
    None
}
impl GameText {
    /// `strFile` is taken before `csfFile`. `patchFile` has texts that stand before those.
    pub fn new(strFile: Option<&[u8]>, csfFile: Option<&[u8]>, patchFile: Option<&[u8]>) -> Self {
        let same = |text| text;
        let all = match strFile {
            Some(file) => Some(parseStringFile(file, same)).filter(|(_, whole)| *whole).map(|(list, _)| list),
            None => csfFile.and_then(parseCSF),
        };
        let all = all.filter(|list| !list.is_empty());
        let patch = if all.is_some() { patchFile.map_or(Vec::new(), |file| parseStringFile(file, same).0) } else { Vec::new() };
        GameText { m_stringLUT: all.map(sorted), m_patchStringLUT: sorted(patch), m_mapStringLUT: Vec::new() }
    }
    /// What a map brings with it, until `reset`.
    pub fn initMapStringFile(&mut self, file: &[u8], filterLine: impl Fn(UnicodeString) -> UnicodeString) {
        self.m_mapStringLUT = sorted(parseStringFile(file, filterLine).0)
    }
    /// Ours: one more, as if the map had brought it. What the language has of this name stays.
    pub fn add(&mut self, label: AsciiString, text: UnicodeString) {
        self.m_mapStringLUT.push(StringInfo { label, text, ..Default::default() });
        self.m_mapStringLUT = sorted(std::mem::take(&mut self.m_mapStringLUT))
    }
    pub fn reset(&mut self) {
        self.m_mapStringLUT.clear()
    }

    pub fn find(&self, label: &[u8]) -> Option<&UnicodeString> {
        let all = self.m_stringLUT.as_ref()?;
        [&self.m_patchStringLUT, all, &self.m_mapStringLUT].into_iter().find_map(|lut| bsearch(label, lut)).map(|info| &info.text)
    }
    /// A text also for a label that nobody knows.
    pub fn fetch(&self, label: &[u8]) -> UnicodeString {
        match self.find(label) {
            Some(text) => text.clone(),
            None if self.m_stringLUT.is_none() => "***FATAL*** String Manager failed to initilaize properly".into(),
            None => format!("MISSING: '{}'", shown(label)).as_str().into(),
        }
    }
    pub fn getStringsWithLabelPrefix(&self, prefix: &[u8]) -> Vec<&AsciiString> {
        let mut found: Vec<&AsciiString> = Vec::new();
        let begins = |info: &&StringInfo| info.label.starts_with(prefix);
        found.extend(self.m_stringLUT.iter().flatten().filter(begins).map(|info| &info.label));
        for info in self.m_patchStringLUT.iter().filter(begins) {
            if !found.contains(&&info.label) {
                found.push(&info.label)
            }
        }
        found.extend(self.m_mapStringLUT.iter().filter(begins).map(|info| &info.label));
        found
    }
}
