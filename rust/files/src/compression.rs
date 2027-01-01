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

//! Translated to Rust and changed: Compression.h and CompressionManager.cpp of the library Compression.

use crate::eac::{BTREE_decode, HUFF_decode};
use crate::inflate::inflate;
use crate::lzhl::LZHLDecompress;
use crate::refpack::{REF_decode_bounded, REF_encode};

/// How a file is packed. The editor that came with the game packs with RefPack or not at all, an early one with zlib, and the one that players have made of it since with any kind.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum CompressionType {
    COMPRESSION_NONE,
    COMPRESSION_REFPACK,
    COMPRESSION_NOXLZH,
    /// With the level, 1 to 9.
    COMPRESSION_ZLIB(u8),
    COMPRESSION_BTREE,
    COMPRESSION_HUFF,
}
use CompressionType::*;

/// The first four bytes of a packed file name how it is packed, the next four its unpacked size, little-endian.
pub fn getCompressionType(mem: &[u8]) -> CompressionType {
    match mem {
        _ if mem.len() < 8 => COMPRESSION_NONE,
        [b'N', b'O', b'X', 0, ..] => COMPRESSION_NOXLZH,
        [b'Z', b'L', level @ b'1'..=b'9', 0, ..] => COMPRESSION_ZLIB(level - b'0'),
        [b'E', b'A', b'B', 0, ..] => COMPRESSION_BTREE,
        [b'E', b'A', b'H', 0, ..] => COMPRESSION_HUFF,
        [b'E', b'A', b'R', 0, ..] => COMPRESSION_REFPACK,
        _ => COMPRESSION_NONE,
    }
}

/// Of a file that says itself how large it is when it is unpacked. The largest map that is read, 4096 by 4096 cells, has 153 MB.
const LARGEST_UNPACKED: usize = 256 << 20;

/// None when the data are damaged, or larger than any map, and the same bytes when they are not packed.
pub fn decompressData(mem: Vec<u8>) -> Option<Vec<u8>> {
    let unpack = match getCompressionType(&mem) {
        COMPRESSION_NONE => return Some(mem),
        COMPRESSION_REFPACK => REF_decode_bounded,
        COMPRESSION_ZLIB(_) => inflate,
        COMPRESSION_NOXLZH => LZHLDecompress,
        COMPRESSION_BTREE => BTREE_decode,
        COMPRESSION_HUFF => HUFF_decode,
    };
    let size = usize::try_from(i32::from_le_bytes(mem[4..8].try_into().unwrap())).ok().filter(|size| *size <= LARGEST_UNPACKED)?;
    unpack(&mem[8..], size).filter(|data| data.len() == size)
}

/// With RefPack, as the editor does it.
pub fn compressData(data: &[u8]) -> Vec<u8> {
    let mut packed = b"EAR\0".to_vec();
    packed.extend((data.len() as i32).to_le_bytes());
    REF_encode(data, &mut packed);
    packed
}
