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

//! Translated to Rust and changed: Dict.h, Dict.cpp, and of DataChunk.h and DataChunk.cpp what reads: the chunks of maps and scripts.

use crate::canon::{Canon, Sink, canon};
use crate::structs::{FromBytes, text};
use text::{AsciiString, NameKeyGenerator, NameKeyType, UnicodeString};

#[derive(Clone, PartialEq, Debug)]
pub enum DictValue {
    Bool(bool),
    Int(i32),
    Real(f32),
    AsciiString(AsciiString),
    UnicodeString(UnicodeString),
}
/// Properties by the keys of their names, of a map, a side, a team or an object. In the order of the keys.
#[derive(Clone, Default, PartialEq, Debug)]
pub struct Dict {
    pairs: Vec<(NameKeyType, DictValue)>,
}
impl Dict {
    pub fn iter(&self) -> impl ExactSizeIterator<Item = &(NameKeyType, DictValue)> {
        self.pairs.iter()
    }
    pub fn get(&self, key: NameKeyType) -> Option<&DictValue> {
        self.pairs.binary_search_by_key(&key, |pair| pair.0).ok().map(|at| &self.pairs[at].1)
    }
    pub fn set(&mut self, key: NameKeyType, value: DictValue) {
        match self.pairs.binary_search_by_key(&key, |pair| pair.0) {
            Ok(at) => self.pairs[at].1 = value,
            Err(at) => self.pairs.insert(at, (key, value)),
        }
    }
    pub fn remove(&mut self, key: NameKeyType) -> bool {
        self.pairs.binary_search_by_key(&key, |pair| pair.0).map(|at| self.pairs.remove(at)).is_ok()
    }
    pub fn copyPairFrom(&mut self, that: &Dict, key: NameKeyType) {
        match that.get(key) {
            Some(value) => self.set(key, value.clone()),
            None => _ = self.remove(key),
        }
    }

    // None for a value of another type too.
    pub fn getBool(&self, key: NameKeyType) -> Option<bool> {
        if let Some(DictValue::Bool(value)) = self.get(key) { Some(*value) } else { None }
    }
    pub fn getInt(&self, key: NameKeyType) -> Option<i32> {
        if let Some(DictValue::Int(value)) = self.get(key) { Some(*value) } else { None }
    }
    pub fn getReal(&self, key: NameKeyType) -> Option<f32> {
        if let Some(DictValue::Real(value)) = self.get(key) { Some(*value) } else { None }
    }
    pub fn getAsciiString(&self, key: NameKeyType) -> Option<&AsciiString> {
        if let Some(DictValue::AsciiString(value)) = self.get(key) { Some(value) } else { None }
    }
    pub fn getUnicodeString(&self, key: NameKeyType) -> Option<&UnicodeString> {
        if let Some(DictValue::UnicodeString(value)) = self.get(key) { Some(value) } else { None }
    }
}

/// What the C++ throws.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct CorruptFile;
pub type Result<T> = std::result::Result<T, CorruptFile>;

#[derive(Clone, Copy, Debug)]
pub struct InputChunk {
    pub id: u32,
    pub version: u16,
    pub dataSize: i32,
    /// data left to read in this chunk
    pub dataLeft: i32,
}

/// What a parser is told of its chunk.
#[derive(Clone, Copy, Debug)]
pub struct DataChunkInfo<'a> {
    pub label: &'a AsciiString,
    pub parentLabel: &'a AsciiString,
    pub version: u16,
    pub dataSize: i32,
}

/// The function for the chunks of one name inside of those of another (`""` for the outermost). False or an error ends the reading.
pub struct DataChunkParser<U: ?Sized> {
    pub label: &'static str,
    pub parentLabel: &'static str,
    pub parse: fn(&mut DataChunkInput, &DataChunkInfo, &mut U) -> Result<bool>,
}

/// Our largest map has 37,000, a thing in each. The same number is in datachunk.ts.
const MOST_CHUNKS: usize = 1 << 19;

/// The header of a chunk has 10 bytes. The C++ counts 4 and so goes on into the 4 to 9 bytes that may be left over in a chunk.
const CHUNK_HEADER_BYTES: i32 = 4;

/// A file of chunks in memory, already unpacked (`files::decompressData`). A copy of it goes on from the same place.
#[derive(Clone)]
pub struct DataChunkInput<'a> {
    data: &'a [u8],
    position: usize,
    /// The names of the kinds of chunks and of all properties, by the numbers that the file has for them. The last one of a number counts.
    contents: Vec<(u32, &'a [u8])>,
    /// Whether these stand in the order of their numbers, one by one from the first.
    dense: Option<u32>,
    isOpened: bool,
    fileposOfFirstChunk: usize,
    chunkStack: Vec<InputChunk>,
    opened: usize,
}

impl<'a> DataChunkInput<'a> {
    pub fn new(data: &'a [u8]) -> Self {
        let mut file =
            DataChunkInput { data, position: 0, contents: Vec::new(), dense: None, isOpened: false, fileposOfFirstChunk: 0, chunkStack: Vec::new(), opened: 0 };
        file.readTableOfContents();
        file.fileposOfFirstChunk = file.position;
        file
    }

    fn readTableOfContents(&mut self) {
        // Don't throw, may happen with legacy files.
        if self.take(4) != b"CkMp" {
            return;
        }
        let count: i32 = self.number();
        for _ in 0..count {
            if self.atEndOfFile() {
                break; // Behind the end there are only zeros, and none of them names anything.
            }
            let length = self.number::<u8>() as usize;
            let name = self.take(length);
            let id = self.number();
            self.contents.push((id, &name[..name.iter().position(|&c| c == 0).unwrap_or(name.len())]));
        }
        self.isOpened = count > 0 && !self.atEndOfFile();
        self.dense =
            self.contents.first().map(|&(first, _)| first).filter(|&first| self.contents.iter().zip(0..).all(|(&(id, _), i)| id == first.wrapping_add(i)));
        if self.dense.is_none() {
            // The original goes through its list from the last one on, so of several with a number the last one counts.
            self.contents.reverse();
            self.contents.sort_by_key(|entry| entry.0);
            self.contents.dedup_by_key(|entry| entry.0)
        }
    }

    /// Empty for a number that the file does not name.
    pub fn getName(&self, id: u32) -> &'a [u8] {
        match self.dense {
            Some(first) => self.contents.get(id.wrapping_sub(first) as usize).map_or(b"", |entry| entry.1),
            None => self.contents.binary_search_by_key(&id, |entry| entry.0).map_or(b"", |at| self.contents[at].1),
        }
    }

    /// Fewer bytes at the end of the file.
    fn take(&mut self, length: usize) -> &'a [u8] {
        let bytes = &self.data[self.position..][..length.min(self.data.len() - self.position)];
        self.position += bytes.len();
        bytes
    }
    /// What lies past the end of the file reads as zero. The C++ leaves there what was in memory.
    fn number<T: FromBytes>(&mut self) -> T {
        let mut bytes = [0; 4];
        let taken = self.take(T::SIZE);
        bytes[..taken.len()].copy_from_slice(taken);
        T::from_bytes(&bytes)
    }
    /// since data read from a chunk is also read from all parent chunks, traverse the chunk stack and decrement the data left for each
    fn decrementDataLeft(&mut self, size: usize) {
        self.chunkStack.iter_mut().for_each(|chunk| chunk.dataLeft = chunk.dataLeft.wrapping_sub(size as i32));
    }

    /// Whether the file has the word at its beginning.
    pub fn isValidFileType(&self) -> bool {
        self.isOpened
    }

    /// Goes through the chunks from here on, in the chunk that is open or in the whole file, and gives each to its parser. Of several for the same chunk the last one counts.
    pub fn parse<U: ?Sized>(&mut self, parsers: &[DataChunkParser<U>], user: &mut U) -> Result<bool> {
        // If the header wasn't a chunk table of contents, we can't parse.
        if !self.isOpened {
            return Ok(false);
        }
        let parentLabel = AsciiString::from(self.getChunkLabel());
        while !self.atEndOfFile() {
            if self.chunkStack.last().is_some_and(|chunk| chunk.dataLeft < CHUNK_HEADER_BYTES) {
                break;
            }
            if self.opened == MOST_CHUNKS {
                return Err(CorruptFile);
            }
            let label = AsciiString::from(self.openDataChunk());
            // An empty chunk at the very end is lost here.
            if self.atEndOfFile() {
                break;
            }
            if let Some(parser) = parsers.iter().rev().find(|parser| label == *parser.label && parentLabel == *parser.parentLabel) {
                let InputChunk { version, dataSize, .. } = *self.chunkStack.last().unwrap();
                if !(parser.parse)(self, &DataChunkInfo { label: &label, parentLabel: &parentLabel, version, dataSize }, user)? {
                    return Ok(false);
                }
            }
            self.closeDataChunk();
        }
        Ok(true)
    }

    /// Back to the first chunk.
    pub fn reset(&mut self) {
        self.chunkStack.clear();
        self.opened = 0;
        self.position = self.fileposOfFirstChunk;
    }

    /// Its name.
    pub fn openDataChunk(&mut self) -> &'a [u8] {
        self.opened += 1;
        let id = self.number();
        let version = self.number();
        let dataSize = self.number();
        self.decrementDataLeft(10);
        self.chunkStack.push(InputChunk { id, version, dataSize, dataLeft: dataSize });
        if self.atEndOfFile() { b"" } else { self.getName(id) }
    }
    /// Goes to the start of the next chunk.
    pub fn closeDataChunk(&mut self) {
        let Some(chunk) = self.chunkStack.last() else { return };
        if chunk.dataLeft > 0 {
            let left = chunk.dataLeft as usize;
            self.position = (self.position + left).min(self.data.len());
            self.decrementDataLeft(left);
        }
        self.chunkStack.pop();
    }

    pub fn atEndOfFile(&self) -> bool {
        self.position == self.data.len()
    }
    pub fn atEndOfChunk(&self) -> bool {
        self.chunkStack.last().is_none_or(|chunk| chunk.dataLeft <= 0)
    }
    pub fn getChunkLabel(&self) -> &'a [u8] {
        self.chunkStack.last().map_or(b"", |chunk| self.getName(chunk.id))
    }
    pub fn getChunkVersion(&self) -> u16 {
        self.chunkStack.last().map_or(0, |chunk| chunk.version)
    }
    pub fn getChunkDataSize(&self) -> u32 {
        self.chunkStack.last().map_or(0, |chunk| chunk.dataSize as u32)
    }
    pub fn getChunkDataSizeLeft(&self) -> u32 {
        self.chunkStack.last().map_or(0, |chunk| chunk.dataLeft as u32)
    }

    fn read<T: FromBytes>(&mut self) -> T {
        self.decrementDataLeft(T::SIZE);
        self.number()
    }
    pub fn readReal(&mut self) -> f32 {
        self.read()
    }
    pub fn readInt(&mut self) -> i32 {
        self.read()
    }
    pub fn readByte(&mut self) -> i8 {
        self.read()
    }
    /// Fewer at the end of the file, where the C++ leaves the rest of its array as it was.
    pub fn readArrayOfBytes(&mut self, len: usize) -> &'a [u8] {
        self.decrementDataLeft(len);
        self.take(len)
    }
    /// Up to its first zero.
    pub fn readAsciiString(&mut self) -> AsciiString {
        let len = self.read::<u16>() as usize;
        text(self.readArrayOfBytes(len))
    }
    pub fn readUnicodeString(&mut self) -> UnicodeString {
        let len = self.read::<u16>() as usize;
        let bytes = self.readArrayOfBytes(len * 2);
        bytes.chunks_exact(2).map(u16::from_bytes).take_while(|&c| c != 0).collect::<Vec<_>>().into()
    }

    /// The number of a name in the upper three bytes, a type in the lowest.
    fn readKeyAndType(&mut self) -> (&'a [u8], u8) {
        let keyAndType = self.readInt();
        (self.getName((keyAndType >> 8) as u32), keyAndType as u8)
    }
    /// The name itself, where the C++ compares its number.
    pub fn readName(&mut self) -> &'a [u8] {
        self.readKeyAndType().0
    }
    pub fn readNameKey(&mut self, names: &mut NameKeyGenerator) -> NameKeyType {
        names.nameToKey(self.readKeyAndType().0)
    }
    pub fn readDict(&mut self, names: &mut NameKeyGenerator) -> Result<Dict> {
        let len = self.read::<u16>();
        let mut dict = Dict { pairs: Vec::with_capacity(len as usize) };
        for _ in 0..len {
            let (name, kind) = self.readKeyAndType();
            let key = names.nameToKey(name);
            let value = match kind {
                0 => DictValue::Bool(self.readByte() != 0),
                1 => DictValue::Int(self.readInt()),
                2 => DictValue::Real(self.readReal()),
                3 => DictValue::AsciiString(self.readAsciiString()),
                4 => DictValue::UnicodeString(self.readUnicodeString()),
                _ => return Err(CorruptFile),
            };
            dict.set(key, value);
        }
        Ok(dict)
    }
}

impl Canon for DictValue {
    fn canon(&self, sink: &mut Sink) {
        match self {
            DictValue::Bool(value) => value.canon(sink),
            DictValue::Int(value) => value.canon(sink),
            DictValue::Real(value) => value.canon(sink),
            DictValue::AsciiString(value) => value.canon(sink),
            DictValue::UnicodeString(value) => value.canon(sink),
        }
    }
}
impl Canon for NameKeyType {
    fn canon(&self, sink: &mut Sink) {
        self.0.canon(sink)
    }
}
impl Canon for (NameKeyType, DictValue) {
    fn canon(&self, sink: &mut Sink) {
        self.0.canon(sink);
        self.1.canon(sink)
    }
}
canon! {
    Dict { pairs }
}
