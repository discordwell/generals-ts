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

//! Win32BIGFileSystem.cpp and ArchiveFile.cpp: the table of a `.big` archive, and how its files are called.

use crate::File;
use text::AsciiString;

/// Where a file lies.
#[derive(Clone, Copy)]
pub struct Archived {
    pub archive: u32,
    pub offset: u32,
    pub size: u32,
}

const PIECE: usize = 1 << 16;
const _MAX_PATH: usize = 260;

/// The key, place and size of each file, or none when the file is no archive, or when its table breaks off or has a name that is too long. Numbers in it are big-endian, except the size of the archive. The head
/// also says where the table ends; the original does not look at that, since the number of files is enough.
pub fn readTable(file: &File) -> Option<Vec<(AsciiString, u32, u32)>> {
    let mut table = Table { file, piece: vec![0; PIECE], start: 0, at: 0, end: 0 };
    if table.number()? != u32::from_be_bytes(*b"BIGF") {
        return None;
    }
    table.number()?;
    let count = table.number()?;
    table.number()?;

    let mut entries = Vec::new();
    let mut name = Vec::new();
    for _ in 0..count {
        let offset = table.number()?;
        let size = table.number()?;
        name.clear();
        loop {
            match table.byte()? {
                0 => break,
                c => name.push(c),
            }
            if name.len() >= _MAX_PATH {
                return None;
            }
        }
        entries.push((crate::join(&name), offset, size));
    }
    Some(entries)
}

struct Table<'a> {
    file: &'a File,
    piece: Vec<u8>,
    start: u64,
    at: usize,
    end: usize,
}
impl Table<'_> {
    fn byte(&mut self) -> Option<u8> {
        if self.at == self.end {
            self.start += self.end as u64;
            self.at = 0;
            self.end = self.file.read(self.start, &mut self.piece);
            if self.end == 0 {
                return None;
            }
        }
        self.at += 1;
        Some(self.piece[self.at - 1])
    }
    fn number(&mut self) -> Option<u32> {
        Some(u32::from_be_bytes([self.byte()?, self.byte()?, self.byte()?, self.byte()?]))
    }
}

/// The key under which a name is looked for. The original takes the first name with a point behind which no other point comes for the file, and forgets what follows. Without a point nothing is found.
pub fn archivedKey(filename: &[u8]) -> Option<AsciiString> {
    let point = filename.iter().rposition(|&c| c == b'.')?;
    let end = filename[point..].iter().position(|&c| c == b'\\' || c == b'/').map_or(filename.len(), |at| point + at);
    Some(crate::join(&filename[..end]))
}

/// `*` stands for any number of characters, `?` for one. The names are in lower case, and the pattern has to be so too.
pub fn searchStringMatches(mut str: &[u8], mut searchString: &[u8]) -> bool {
    if str.is_empty() || searchString.is_empty() {
        return str.is_empty() && searchString.is_empty();
    }
    loop {
        match searchString[0] {
            c if c == str[0] || c == b'?' => {
                str = &str[1..];
                searchString = &searchString[1..];
            }
            b'*' => {
                searchString = &searchString[1..];
                return searchString.is_empty() || (0..str.len()).any(|at| searchStringMatches(&str[at..], searchString));
            }
            _ => return false,
        }
        if str.is_empty() || searchString.is_empty() {
            return str.is_empty() && searchString.is_empty();
        }
    }
}
