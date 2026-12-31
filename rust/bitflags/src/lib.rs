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

//! Translated to Rust and changed: BitFlags.h and BitFlagsIO.h: sets of what an enum numbers, such as the kinds of a thing or the state of its model.
//!
//! They have up to 128 bits and lie in two words, whatever their size is in the C++. In an INI file and in a saved game a set is the names of its bits.

use ini::{INI, Result};
use std::fmt;
use std::marker::PhantomData;
use text::{AsciiString, equalNoCase};
use xfer::{Error, Saved, State, Xfer, XferMode, xferVersion};

/// What tells one kind of set from another.
pub trait Names: 'static {
    const NUMBITS: u32;
    /// Fewer than bits, or none, where the original has no more.
    const s_bitNameList: &'static [&'static str];
}

pub struct BitFlags<T>(pub u128, PhantomData<fn() -> T>);

impl<T: Names> BitFlags<T> {
    pub const NONE: Self = BitFlags(0, PhantomData);
    /// kInitSetAll
    pub const ALL: Self = BitFlags(u128::MAX >> (128 - T::NUMBITS), PhantomData);

    pub fn of(bits: impl IntoIterator<Item = impl Into<i32>>) -> Self {
        let mut flags = Self::NONE;
        bits.into_iter().for_each(|bit| flags.set(bit, true));
        flags
    }
    /// The constant of one bit.
    pub const fn bit(i: i32) -> Self {
        assert!(i >= 0 && (i as u32) < T::NUMBITS, "out_of_range");
        BitFlags(1 << i, PhantomData)
    }

    #[inline]
    pub fn set(&mut self, i: impl Into<i32>, val: bool) {
        let bit = Self::bit(i.into()).0;
        if val { self.0 |= bit } else { self.0 &= !bit }
    }
    #[inline]
    pub fn test(self, i: impl Into<i32>) -> bool {
        self.0 & Self::bit(i.into()).0 != 0
    }
    /// Are bits set in both?
    #[inline]
    pub fn testForAny(self, that: Self) -> bool {
        self.0 & that.0 != 0
    }
    /// Are all bits of the other set here too?
    #[inline]
    pub fn testForAll(self, that: Self) -> bool {
        !self.0 & that.0 == 0
    }
    #[inline]
    pub fn testForNone(self, that: Self) -> bool {
        self.0 & that.0 == 0
    }
    pub fn testSetAndClear(self, mustBeSet: Self, mustBeClear: Self) -> bool {
        self.testForNone(mustBeClear) && self.testForAll(mustBeSet)
    }
    pub fn count(self) -> u32 {
        self.0.count_ones()
    }
    pub fn any(self) -> bool {
        self.0 != 0
    }
    pub fn flip(&mut self) {
        self.0 = !self.0 & Self::ALL.0
    }
    pub fn clear(&mut self) {
        self.0 = 0
    }
    pub fn countIntersection(self, that: Self) -> u32 {
        (self.0 & that.0).count_ones()
    }
    /// How many of the other are not here.
    pub fn countInverseIntersection(self, that: Self) -> u32 {
        (!self.0 & that.0).count_ones()
    }
    /// `clear(const BitFlags&)` takes the bits of the other away.
    pub fn clear_BitFlags(&mut self, clr: Self) {
        self.0 &= !clr.0
    }
    /// `set(const BitFlags&)` adds them.
    pub fn set_BitFlags(&mut self, set: Self) {
        self.0 |= set.0
    }
    pub fn clearAndSet(&mut self, clr: Self, set: Self) {
        self.0 = self.0 & !clr.0 | set.0
    }

    /// The numbers of the bits that are set.
    pub fn iter(self) -> impl Iterator<Item = i32> {
        let mut left = self.0;
        std::iter::from_fn(move || {
            let bit = (left != 0).then(|| left.trailing_zeros() as i32);
            left &= left.wrapping_sub(1);
            bit
        })
    }
    pub fn getBitNames() -> &'static [&'static str] {
        T::s_bitNameList
    }
    pub fn getSingleBitFromName(token: &[u8]) -> Option<i32> {
        T::s_bitNameList.iter().position(|name| equalNoCase(name.as_bytes(), token)).map(|i| i as i32)
    }

    // For an INI file. Those with a list of names go into fields!, as "KindOf": KindOfMaskType::parseFromINI.

    /// Plain names replace the flags that the field has, + and - change them.
    pub fn parseFromINI(ini: &mut INI, flags: &mut Self) -> Result<()> {
        INI::bitString(ini, T::s_bitNameList, |change| match change {
            None => flags.clear(),
            Some((bit, val)) => flags.set(bit, val),
        })
    }
    /// The number of the one bit.
    pub fn parseSingleBitFromINI<E: From<i32>>(ini: &mut INI) -> Result<E> {
        INI::scanIndexList(ini.getNextToken()?, T::s_bitNameList).map(E::from)
    }
    /// ALL, NONE, +NAME and -NAME one after the other, beginning with all: parseDamageTypeFlags.
    pub fn parseFlags(ini: &mut INI) -> Result<Self> {
        let mut flags = Self::ALL;
        INI::parseFlags(ini, T::s_bitNameList, |which, val| match which {
            Some(bit) => flags.set(bit, val),
            None => flags = if val { Self::ALL } else { Self::NONE },
        })?;
        Ok(flags)
    }
}

impl<T: Names> Saved for BitFlags<T> {
    /// The names, since the numbers may change with a version of the game.
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        match xfer.getXferMode() {
            XferMode::XFER_SAVE => {
                (self.count() as i32).xfer(xfer)?;
                self.iter().filter_map(|bit| T::s_bitNameList.get(bit as usize)).try_for_each(|&name| AsciiString::from(name).xfer(xfer))
            }
            XferMode::XFER_LOAD => {
                self.clear();
                let mut count = 0i32;
                count.xfer(xfer)?;
                for _ in 0..count {
                    let mut name = AsciiString::new();
                    name.xfer(xfer)?;
                    self.set(Self::getSingleBitFromName(&name).ok_or(Error("XFER_READ_ERROR"))?, true);
                }
                Ok(())
            }
            // sizeof( this ) in the C++ is the size of a pointer: 8 in the reference, which has 64 bits, and 4 in the original. So only the first 64 bits count.
            _ => [self.0 as u32, (self.0 >> 32) as u32].xfer(xfer),
        }
    }
}
impl<T: Names> State for BitFlags<T> {
    fn put(&self, to: &mut Vec<u8>) {
        to.extend(self.0.to_le_bytes())
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let mut words = [0u64; 2];
        words.take(from)?;
        self.0 = words[0] as u128 | (words[1] as u128) << 64;
        Ok(())
    }
}

impl<T: Names> Default for BitFlags<T> {
    fn default() -> Self {
        Self::NONE
    }
}
impl<T> Clone for BitFlags<T> {
    fn clone(&self) -> Self {
        *self
    }
}
impl<T> Copy for BitFlags<T> {}
impl<T> PartialEq for BitFlags<T> {
    fn eq(&self, that: &Self) -> bool {
        self.0 == that.0
    }
}
impl<T> Eq for BitFlags<T> {}
impl<T: Names> fmt::Debug for BitFlags<T> {
    /// As a list of ones and zeros, for judge/rustrules.ts.
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "\"bits {:0width$b}\"", self.0, width = T::NUMBITS as usize)
    }
}

macro_rules! sets {
    ($($(#[$meta:meta])* $set:ident of $kind:ident: $bits:literal $names:expr;)*) => {$(
        $(#[$meta])*
        pub enum $kind {}
        impl Names for $kind {
            const NUMBITS: u32 = $bits;
            const s_bitNameList: &'static [&'static str] = $names;
        }
        pub type $set = BitFlags<$kind>;
    )*};
}
sets! {
    /// of ModelConditionFlagType
    ModelConditionFlags of ModelConditionNames: 117 enums::ModelConditionFlags_s_bitNameList;
    /// of ArmorSetType
    ArmorSetFlags of ArmorSetNames: 8 enums::ArmorSetFlags_s_bitNameList;
    /// of WeaponSetType
    WeaponSetFlags of WeaponSetNames: 17 enums::WeaponSetFlags_s_bitNameList;
    /// of DamageType
    DamageTypeFlags of DamageTypeNames: 38 enums::DamageTypeFlags_s_bitNameList;
    /// of KindOfType
    KindOfMaskType of KindOfNames: 116 enums::KindOfMaskType_s_bitNameList;
    /// of DisabledType
    DisabledMaskType of DisabledNames: 13 enums::DisabledMaskType_s_bitNameList;
    /// of ObjectStatusTypes
    ObjectStatusMaskType of ObjectStatusNames: 45 enums::ObjectStatusMaskType_s_bitNameList;
    /// of SpecialPowerType
    SpecialPowerMaskType of SpecialPowerNames: 67 enums::SpecialPowerMaskType_s_bitNameList;
    /// By the order of the upgrades in the INI files. A saved game has their names, which only the store of the upgrades knows: `save(with ...)`.
    UpgradeMaskType of UpgradeNames: 128 &[];
}
