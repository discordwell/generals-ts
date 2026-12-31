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

//! Translated to Rust and changed: chunkio.cpp and chunkio.h, for a file that lies in memory.
//!
//! A chunk is its number, its size and its bytes, which may be chunks again. Whoever reads one looks at its bytes and goes on to the next, whatever was left unread.
//!
//! Some files have a chunk that is longer than the one around it. The original reads on in the file all the same, and the outer one then ends where the inner one does.

use crate::structs::FromBytes;

#[derive(Clone, Copy)]
pub struct Chunk<'a> {
    pub id: u32,
    /// Its bytes, as far as the file has them.
    pub data: &'a [u8],
    /// The size that the file says.
    pub size: usize,
    /// It holds chunks and not data.
    isHolder: bool,
    /// From its first byte to the end of the file.
    rest: &'a [u8],
}

/// Chunks that lie one after the other.
#[derive(Clone)]
pub struct Chunks<'a> {
    rest: &'a [u8],
    at: usize,
    /// How far one is by the sizes of the chunks, and how far one may come.
    counted: usize,
    size: Option<usize>,
}
/// Those of a file.
pub fn Chunks(file: &[u8]) -> Chunks<'_> {
    Chunks { rest: file, at: 0, counted: 0, size: None }
}
impl<'a> Iterator for Chunks<'a> {
    type Item = Chunk<'a>;
    fn next(&mut self) -> Option<Chunk<'a>> {
        if self.size == Some(self.counted) {
            return None;
        }
        let (head, rest) = self.rest.get(self.at..)?.split_at_checked(8)?;
        let size = u32::from_bytes(&head[4..]);
        let isHolder = size >> 31 != 0;
        let size = (size & 0x7fffffff) as usize;
        let chunk = Chunk { id: u32::from_bytes(head), data: &rest[..size.min(rest.len())], size, isHolder, rest };
        self.counted += 8 + size;
        self.at += 8 + chunk.length();
        Some(chunk)
    }
}
impl<'a> Chunks<'a> {
    /// The next one, which has to be this one.
    pub fn expect(&mut self, id: u32) -> Option<Chunk<'a>> {
        self.next().filter(|chunk| chunk.id == id)
    }
}

impl<'a> Chunk<'a> {
    pub fn chunks(&self) -> Chunks<'a> {
        Chunks { rest: self.rest, at: 0, counted: 0, size: Some(self.size) }
    }
    /// Its size, or more when a chunk in it is longer.
    fn length(&self) -> usize {
        if !self.isHolder {
            return self.size;
        }
        let mut inside = self.chunks();
        while inside.next().is_some() {}
        inside.at.max(self.size)
    }
    pub fn read(&self) -> Read<'a> {
        Read(self.data)
    }
    /// A structure at the beginning.
    pub fn one<T: FromBytes>(&self) -> Option<T> {
        self.read().one()
    }
    /// The whole chunk as a text, up to its first zero.
    pub fn string(&self) -> text::AsciiString {
        if self.data.len() < self.size { text::AsciiString::new() } else { crate::structs::text(self.data) }
    }
}

/// Takes one thing after the other from the front.
pub struct Read<'a>(pub &'a [u8]);
impl<'a> Read<'a> {
    pub fn bytes(&mut self, length: usize) -> Option<&'a [u8]> {
        let (bytes, rest) = self.0.split_at_checked(length)?;
        self.0 = rest;
        Some(bytes)
    }
    pub fn one<T: FromBytes>(&mut self) -> Option<T> {
        self.bytes(T::SIZE).map(T::from_bytes)
    }
    /// `count` of them, and how many were there. The rest is zero.
    pub fn many<T: FromBytes + Clone + Default>(&mut self, count: usize) -> (Vec<T>, usize) {
        let there = count.min(self.0.len() / T::SIZE);
        let mut all = Vec::with_capacity(count.min(1 << 24));
        all.extend(self.bytes(there * T::SIZE).unwrap().chunks_exact(T::SIZE).map(T::from_bytes));
        all.resize(count.min(1 << 28), T::default());
        (all, there)
    }
    /// All of them, or none.
    pub fn all<T: FromBytes + Clone + Default>(&mut self, count: usize) -> Option<Vec<T>> {
        let (all, there) = self.many(count);
        (there == count).then_some(all)
    }
    /// The same where the C++ does not look whether an element was there: it then takes the one before again.
    pub fn unchecked<T: FromBytes + Clone + Default>(&mut self, count: usize) -> Vec<T> {
        let (mut all, there) = self.many::<T>(count);
        if there > 0 {
            let last = all[there - 1].clone();
            all[there..].fill(last);
        }
        all
    }
}

/// Micro chunks have a number of one byte and a size of one byte.
pub struct MicroChunks<'a>(pub &'a [u8]);
impl<'a> Iterator for MicroChunks<'a> {
    type Item = (u8, &'a [u8]);
    fn next(&mut self) -> Option<(u8, &'a [u8])> {
        let (&[id, size], rest) = self.0.split_first_chunk()?;
        let (data, rest) = rest.split_at((size as usize).min(rest.len()));
        self.0 = rest;
        Some((id, data))
    }
}

/// Writes chunks.
#[derive(Default)]
pub struct ChunkSave {
    pub data: Vec<u8>,
}
impl ChunkSave {
    /// `inside` writes what the chunk holds: bytes into `data`, or chunks.
    pub fn chunk(&mut self, id: u32, holdsChunks: bool, inside: impl FnOnce(&mut Self)) {
        self.data.extend(id.to_le_bytes());
        let start = self.data.len();
        self.data.extend([0; 4]);
        inside(self);
        let size = (self.data.len() - start - 4) as u32 | (holdsChunks as u32) << 31;
        self.data[start..start + 4].copy_from_slice(&size.to_le_bytes());
    }
}
