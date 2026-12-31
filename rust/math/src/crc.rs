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

// Translated to Rust and changed: crc.h and crc.cpp.

/** A class encapsulating CRC calculation. The release build adds up in assembler what the C++ beside it says: this. */
#[derive(Clone, Copy, Default, Debug, PartialEq, Eq)]
pub struct CRC {
    crc: u32,
}

impl CRC {
    pub fn new() -> CRC {
        CRC::default()
    }

    /** Compute the CRC for a buffer, added into current CRC */
    pub fn computeCRC(&mut self, buf: &[u8]) {
        let mut crc = self.crc;
        for &byte in buf {
            crc = add(crc, byte as u32);
        }
        self.crc = crc;
    }

    /** Clears the CRC to 0 */
    pub fn clear(&mut self) {
        self.crc = 0;
    }

    /** Get the combined CRC */
    pub fn get(&self) -> u32 {
        self.crc
    }
}

/** One step of this checksum and of XferCRC's, which takes words: turned by one bit, and the value added. */
#[inline(always)]
pub fn add(crc: u32, value: u32) -> u32 {
    (crc << 1).wrapping_add(value).wrapping_add(crc >> 31)
}
