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

//! Translated to Rust and changed: Xfer.h, Xfer.cpp, XferSave.cpp, XferLoad.cpp, XferCRC.cpp and Snapshot.h; [`XferJudge`] is judge/dump.ts.
//!
//! One function says what of a thing is saved, in the order of the file: saving, loading, the checksum of a frame and the dump that the judge compares all go through it. What is saved are the bytes that a
//! value has in the memory of the C++, low byte first. The type of a field in Rust says which ([`Saved`]); the macro `fields!` writes the function.

mod kinds;
mod pointer;
mod rate;
mod saved;
mod state;
pub use kinds::*;
pub use pointer::*;
pub use rate::{Retime, Unit, unitOf};
pub use saved::*;
pub use state::*;

use math::basetype::RTS;
use math::matrix3d::Matrix3D;
use text::{AsciiString, UnicodeString};

pub use enums::XferMode;

/// The XferStatus that the C++ throws, such as XFER_READ_ERROR.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Error(pub &'static str);
pub type Result<T> = std::result::Result<T, Error>;

/// MAX_PLAYER_COUNT of the original, and with it of its files
pub const ORIGINAL_PLAYERS: usize = 16;

pub trait Xfer {
    fn getXferMode(&self) -> XferMode;

    /// What each kind does with the bytes. Loading writes into them.
    fn xferImplementation(&mut self, data: &mut [u8]) -> Result<()>;

    /// The size of the block that follows when loading, and otherwise nothing.
    fn beginBlock(&mut self) -> Result<i32> {
        Ok(0)
    }
    fn endBlock(&mut self) -> Result<()> {
        Ok(())
    }
    fn skip(&mut self, _dataSize: i32) -> Result<()> {
        Ok(())
    }

    fn xferSnapshot(&mut self, snapshot: &mut dyn Snapshot) -> Result<()>;
    fn xferAsciiString(&mut self, text: &mut AsciiString) -> Result<()>;
    fn xferUnicodeString(&mut self, text: &mut UnicodeString) -> Result<()>;
    /// The judge leaves it out.
    fn xferDrawableID(&mut self, id: &mut i32) -> Result<()>;
    /// With a version, but not for the judge. Where the C++ has `xferUser` the matrix goes without one: `save(with xfer::raw)`.
    fn xferMatrix3D(&mut self, mtx: &mut Matrix3D) -> Result<()>;

    /// What is a pointer in memory: `at` is its number there, or none. A file has a name or a number of its own for it, and only who knows the whole world knows which.
    fn xferPointer(&mut self, _to: Pointed, _at: &mut Option<u32>) -> Result<()> {
        Err(Error("XFER_POINTER"))
    }

    /// A set of upgrades: which bit is which upgrade changes from game to game, so a file has their names.
    fn xferUpgradeMask(&mut self, _bits: &mut u128) -> Result<()> {
        Err(Error("XFER_UPGRADES"))
    }
    /// Of a file that is loaded: so many bytes are still to come. Whoever makes room for what a count promises asks `room` first.
    fn bytesLeft(&self) -> usize {
        usize::MAX
    }
    /// For how many players a file has room. One of more than the original knows says so itself.
    fn getPlayerCount(&self) -> usize {
        ORIGINAL_PLAYERS
    }
    /// Whether the game plays by the rules for large battles: then a file has more of some units.
    fn isLargeBattle(&self) -> bool {
        false
    }
    /// Whether what is found wrong while a game is saved is put right in the game too, as the C++ does it: by the rules Original. In every other game whoever saves it goes on like those who do not.
    fn mendsTheGame(&self) -> bool {
        false
    }
    /// A judge: whoever only looks mends nothing, or the game that he looks at is another one.
    fn onlyLooks(&self) -> bool {
        false
    }

    /// Which field comes next, for a dump that names them.
    fn at(&mut self, _class: &'static str, _field: &'static str) {}
}

/// How many a count is, each of at least so many bytes. One that the rest of the file cannot hold is an error before anybody makes room for it.
pub fn room(count: i32, bytes: usize, xfer: &dyn Xfer) -> Result<usize> {
    let count = count.max(0) as usize;
    if xfer.getXferMode() == XferMode::XFER_LOAD && count > xfer.bytesLeft() / bytes { Err(Error("XFER_READ_ERROR")) } else { Ok(count) }
}

/// A thing that is saved, loaded and summed as a whole.
pub trait Snapshot {
    /// The "light" checksum: XferCRC comes here.
    fn crc(&mut self, _xfer: &mut dyn Xfer) -> Result<()> {
        Ok(())
    }
    /// Saving, loading and the deep checksum: which of them, the xfer knows.
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()>;
}

impl<T: Snapshot> Snapshot for Box<T> {
    fn crc(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        (**self).crc(xfer)
    }
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Result<()> {
        (**self).xfer(xfer)
    }
}

/// The version that the file has. A higher one than the class knows is an error.
pub fn xferVersion(xfer: &mut dyn Xfer, currentVersion: u8) -> Result<u8> {
    xferVersionOf(xfer, currentVersion, currentVersion)
}
/// The version of a class in the game that runs: the first game has lower ones than Zero Hour.
pub fn ofGame(zeroHour: u8, generals: u8) -> u8 {
    if RTS::GENERALS() { generals } else { zeroHour }
}
/// Where what is written needs an older version than the newest one that can be read.
pub fn xferVersionOf(xfer: &mut dyn Xfer, written: u8, newest: u8) -> Result<u8> {
    let mut version = [written];
    xfer.xferImplementation(&mut version)?;
    if version[0] > newest { Err(Error("XFER_INVALID_VERSION")) } else { Ok(version[0]) }
}
