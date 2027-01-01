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

//! The whole state of a thing as bytes: for whoever has parted from the others or comes late, and for sums that say at once whether and where two machines differ.
//!
//! It holds more than a saved game: all that `fields!` marks `save` or `state`. It has no versions, since both sides are the same program, and nothing in it depends on the machine, a thread or an address.

use crate::{Error, Result, Retime, Unit};
use math::basetype::*;
use math::matrix3d::Matrix3D;
use math::randomvalue::Seed;
use math::vector3::Vector3;
use std::collections::{BTreeMap, VecDeque};
use text::{AsciiString, UnicodeString};

/// Where each field of a state lies among its bytes: for whoever says what of two machines differs.
#[derive(Default)]
pub struct Names {
    all: Vec<(usize, usize, Name)>,
    depth: usize,
    /// Where there are references to rows of the world
    pub references: Vec<usize>,
}
enum Name {
    Field(&'static str),
    At(usize),
}
impl Names {
    fn inside(&mut self, start: usize, name: Name, does: impl FnOnce(&mut Names)) {
        self.all.push((start, self.depth, name));
        self.depth += 1;
        does(self);
        self.depth -= 1
    }
    pub fn field(&mut self, name: &'static str, value: &(impl State + ?Sized), to: &mut Vec<u8>) {
        self.inside(to.len(), Name::Field(name), |names| value.show(to, names))
    }
    fn elements<'a, T: State + 'a>(&mut self, all: impl Iterator<Item = &'a T>, to: &mut Vec<u8>) {
        all.enumerate().for_each(|(at, it)| self.inside(to.len(), Name::At(at), |names| it.show(to, names)))
    }
    /// For a test: each field with its name and its bytes, `bytes` being those of all
    pub fn each(&self, bytes: &[u8], mut does: impl FnMut(String, &[u8])) {
        let mut starts: Vec<usize> = self.all.iter().map(|(start, ..)| *start).collect();
        starts.dedup();
        for (i, from) in starts.iter().enumerate() {
            does(self.of(*from).0, &bytes[*from..starts.get(i + 1).copied().unwrap_or(bytes.len())])
        }
    }
    /// The one in which this byte lies, from the outside in: `m_states[3].m_goal`, and where it begins.
    pub fn of(&self, byte: usize) -> (String, usize) {
        let until = self.all.partition_point(|(start, ..)| *start <= byte);
        let (mut path, mut depth, mut begins) = (Vec::new(), usize::MAX, 0);
        for (start, at, name) in self.all[..until].iter().rev() {
            if *at < depth {
                begins = begins.max(*start);
                path.push(name);
                depth = *at
            }
        }
        let mut text = String::new();
        for name in path.into_iter().rev() {
            match name {
                Name::Field(name) => text = if text.is_empty() { (*name).into() } else { format!("{text}.{name}") },
                Name::At(at) => text.push_str(&format!("[{at}]")),
            }
        }
        (text, begins)
    }
}

pub trait State {
    fn put(&self, to: &mut Vec<u8>);
    /// One of so many shares of it, for a sum that takes its time: all of them together say as much as `put`. What is large cuts itself, or the frame in which its turn comes takes as long as all the others.
    fn put_share(&self, share: usize, _of: usize, to: &mut Vec<u8>) {
        if share == 0 {
            self.put(to)
        }
    }
    /// The same bytes, and the names of what lies in them.
    fn show(&self, to: &mut Vec<u8>, _: &mut Names) {
        self.put(to)
    }
    /// Takes its bytes off the front. What is worked out again stays as it is.
    fn take(&mut self, from: &mut &[u8]) -> Result<()>;
    /// Many of them, one behind the other: numbers go faster so, and the heights of a large map are four million.
    fn put_all(all: &[Self], to: &mut Vec<u8>)
    where
        Self: Sized,
    {
        all.iter().for_each(|it| it.put(to))
    }
    fn take_all(all: &mut [Self], from: &mut &[u8]) -> Result<()>
    where
        Self: Sized,
    {
        all.iter_mut().try_for_each(|it| it.take(from))
    }
    /// The game goes on with another number of steps a second: rate.rs. `unit`: what its class says of this number. A class that `fields!` has written knows those of its fields, and one that writes `State` by hand hands it on to those that
    /// count steps.
    fn retime(&mut self, _unit: Unit, _to: Retime) {}
}

/// A sum of bytes. That of a part of the state is the sum of those of its things, each with its number among its bytes, added up with `wrapping_add`: then it does not matter who comes first.
pub fn sum(bytes: &[u8]) -> u64 {
    const K: u64 = 0x9e3779b97f4a7c15;
    let mix = |sum: u64, word: u64| {
        let sum = (sum ^ word).wrapping_mul(K);
        sum ^ sum >> 32
    };
    let (words, rest) = bytes.as_chunks::<8>();
    let sum = words.iter().fold(bytes.len() as u64, |sum, word| mix(sum, u64::from_le_bytes(*word)));
    // Once more behind the last of them: whoever lays both halves over each other for a shorter number (`shorter`) would else undo the last step, and not see what differs in the upper half of the last word.
    mix(mix(sum, rest.iter().rev().fold(0, |word, &b| word << 8 | b as u64)), 0)
}
/// The same in 32 bits, as it goes over the line to the others
pub fn shorter(sum: u64) -> u32 {
    (sum ^ sum >> 32) as u32
}

fn bytes<'a>(from: &mut &'a [u8], count: usize) -> Result<&'a [u8]> {
    let (taken, rest) = from.split_at_checked(count).ok_or(Error("STATE_ENDS"))?;
    *from = rest;
    Ok(taken)
}
fn length(from: &mut &[u8]) -> Result<usize> {
    let mut length = 0u32;
    length.take(from)?;
    // Each element has a byte at least, so no list is longer than what is left.
    if length as usize > from.len() { Err(Error("STATE_ENDS")) } else { Ok(length as usize) }
}

/// A number, as its bytes.
#[macro_export]
macro_rules! state_as_number {
    ($($t:ty $(: $retime:expr)?),* $(,)?) => {$(
        impl $crate::State for $t {
            fn put(&self, to: &mut Vec<u8>) {
                let start = to.len();
                to.resize(start + <$t as $crate::Plain>::SIZE, 0);
                $crate::Plain::toBytes(*self, &mut to[start..]);
            }
            fn take(&mut self, from: &mut &[u8]) -> $crate::Result<()> {
                let (taken, rest) = from.split_at_checked(<$t as $crate::Plain>::SIZE).ok_or($crate::Error("STATE_ENDS"))?;
                *from = rest;
                *self = $crate::Plain::ofBytes(taken);
                Ok(())
            }
            fn put_all(all: &[$t], to: &mut Vec<u8>) {
                let start = to.len();
                to.resize(start + all.len() * <$t as $crate::Plain>::SIZE, 0);
                to[start..].chunks_exact_mut(<$t as $crate::Plain>::SIZE).zip(all).for_each(|(bytes, it)| $crate::Plain::toBytes(*it, bytes))
            }
            fn take_all(all: &mut [$t], from: &mut &[u8]) -> $crate::Result<()> {
                let (taken, rest) = from.split_at_checked(all.len() * <$t as $crate::Plain>::SIZE).ok_or($crate::Error("STATE_ENDS"))?;
                *from = rest;
                all.iter_mut().zip(taken.chunks_exact(<$t as $crate::Plain>::SIZE)).for_each(|(it, bytes)| *it = $crate::Plain::ofBytes(bytes));
                Ok(())
            }
            $(
                fn retime(&mut self, unit: $crate::Unit, to: $crate::Retime) {
                    let retime: fn($crate::Retime, $crate::Unit, $t) -> $t = $retime;
                    *self = retime(to, unit, *self)
                }
            )?
        }
    )*};
}
state_as_number!(u8, i8, i16, u64, i64, bool);
state_as_number! {
    u32: |to, unit, it| to.number(unit, it),
    // Below 0 it stands for something else.
    i32: |to, unit, it| if it > 0 { to.number(unit, it as u32) as i32 } else { it },
    u16: |to, unit, it| if it < u16::MAX { to.number(unit, it as u32).min(u16::MAX as u32 - 1) as u16 } else { it },
    f32: |to, unit, it| to.real(unit, it),
}

/// A struct with these fields.
macro_rules! state_of_fields {
    ($($t:ty { $($field:ident)* })*) => {$(
        impl State for $t {
            fn put(&self, to: &mut Vec<u8>) {
                $(self.$field.put(to);)*
            }
            fn take(&mut self, from: &mut &[u8]) -> Result<()> {
                $(self.$field.take(from)?;)*
                Ok(())
            }
            fn retime(&mut self, unit: Unit, to: Retime) {
                $(self.$field.retime(unit, to);)*
            }
        }
    )*};
}
state_of_fields! {
    Coord2D { x y } Coord3D { x y z } ICoord2D { x y } ICoord3D { x y z } Region2D { lo hi } Region3D { lo hi } IRegion2D { lo hi } IRegion3D { lo hi }
    RGBColor { red green blue } RGBAColorInt { red green blue alpha } Matrix3D { Row } Vector3 { X Y Z } Seed { words draws }
}

impl<T: State, const N: usize> State for [T; N] {
    fn put(&self, to: &mut Vec<u8>) {
        self.iter().for_each(|it| it.put(to))
    }
    fn show(&self, to: &mut Vec<u8>, names: &mut Names) {
        names.elements(self.iter(), to)
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        self.iter_mut().try_for_each(|it| it.take(from))
    }
    fn retime(&mut self, unit: Unit, to: Retime) {
        self.iter_mut().for_each(|it| it.retime(unit, to))
    }
}
/// Which elements of so many are in a share
fn places(length: usize, share: usize, of: usize) -> std::ops::Range<usize> {
    length * share / of..length * (share + 1) / of
}
impl<T: State + Default> State for Vec<T> {
    fn put(&self, to: &mut Vec<u8>) {
        (self.len() as u32).put(to);
        T::put_all(self, to)
    }
    fn put_share(&self, share: usize, of: usize, to: &mut Vec<u8>) {
        (self.len() as u32).put(to);
        T::put_all(&self[places(self.len(), share, of)], to)
    }
    fn show(&self, to: &mut Vec<u8>, names: &mut Names) {
        (self.len() as u32).put(to);
        names.elements(self.iter(), to)
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        let length = length(from)?;
        self.clear();
        self.resize_with(length, T::default);
        T::take_all(self, from)
    }
    fn retime(&mut self, unit: Unit, to: Retime) {
        self.iter_mut().for_each(|it| it.retime(unit, to))
    }
}
/// A long list in which neighbours are mostly the same, such as what stands on each cell of a map. Its bytes say each value once, and how many have it: a large map has some hundred megabytes of cells, and they become one or two.
#[derive(Clone, Default, PartialEq, Debug)]
pub struct Runs<T>(pub Vec<T>);
impl<T> std::ops::Deref for Runs<T> {
    type Target = Vec<T>;
    #[inline(always)]
    fn deref(&self) -> &Vec<T> {
        &self.0
    }
}
impl<T> std::ops::DerefMut for Runs<T> {
    #[inline(always)]
    fn deref_mut(&mut self) -> &mut Vec<T> {
        &mut self.0
    }
}
/// The largest map has 4 million cells.
const MOST_IN_RUNS: u32 = 1 << 26;
/// Each value with how many have it, one after the other
fn runs<T: Copy + PartialEq>(all: &[T]) -> impl Iterator<Item = (T, usize)> {
    let mut rest = all;
    std::iter::from_fn(move || {
        let value = *rest.first()?;
        // Sixteen at a time, which takes a processor a few instructions.
        let whole = rest.as_chunks::<16>().0.iter().take_while(|chunk| chunk.iter().fold(true, |same, it| same & (*it == value))).count() * 16;
        let count = whole + rest[whole..].iter().take_while(|it| **it == value).count();
        rest = &rest[count..];
        Some((value, count))
    })
}
impl<T: State + Default + Copy + PartialEq> Runs<T> {
    fn put_runs(all: &[T], to: &mut Vec<u8>) {
        runs(all).for_each(|(value, count)| {
            (count as u32).put(to);
            value.put(to)
        })
    }
}
impl<T: State + Default + Copy + PartialEq> State for Runs<T> {
    fn put(&self, to: &mut Vec<u8>) {
        (self.len() as u32).put(to);
        Self::put_runs(self, to)
    }
    fn put_share(&self, share: usize, of: usize, to: &mut Vec<u8>) {
        (self.len() as u32).put(to);
        Self::put_runs(&self[places(self.len(), share, of)], to)
    }
    /// The name of a run is its first place.
    fn show(&self, to: &mut Vec<u8>, names: &mut Names) {
        (self.len() as u32).put(to);
        let mut first = 0;
        for (value, count) in runs(self) {
            names.inside(to.len(), Name::At(first), |names| {
                (count as u32).put(to);
                value.show(to, names)
            });
            first += count
        }
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        let mut length = 0u32;
        length.take(from)?;
        // A few bytes may say a long list, and they come from others.
        if length > MOST_IN_RUNS {
            return Err(Error("STATE_RUN"));
        }
        self.clear();
        while self.len() < length as usize {
            let (mut count, mut value) = (0u32, T::default());
            count.take(from)?;
            value.take(from)?;
            if count == 0 || count > length - self.len() as u32 {
                return Err(Error("STATE_RUN"));
            }
            let until = self.len() + count as usize;
            self.resize(until, value)
        }
        Ok(())
    }
}
impl<T: State + Default> State for VecDeque<T> {
    fn put(&self, to: &mut Vec<u8>) {
        (self.len() as u32).put(to);
        self.iter().for_each(|it| it.put(to))
    }
    fn show(&self, to: &mut Vec<u8>, names: &mut Names) {
        (self.len() as u32).put(to);
        names.elements(self.iter(), to)
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        let length = length(from)?;
        self.clear();
        self.resize_with(length, T::default);
        self.iter_mut().try_for_each(|it| it.take(from))
    }
    fn retime(&mut self, unit: Unit, to: Retime) {
        self.iter_mut().for_each(|it| it.retime(unit, to))
    }
}
impl<K: State + Default + Ord, V: State + Default> State for BTreeMap<K, V> {
    fn put(&self, to: &mut Vec<u8>) {
        (self.len() as u32).put(to);
        self.iter().for_each(|(key, value)| {
            key.put(to);
            value.put(to)
        })
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        self.clear();
        for _ in 0..length(from)? {
            let (mut key, mut value) = (K::default(), V::default());
            key.take(from)?;
            value.take(from)?;
            self.insert(key, value);
        }
        Ok(())
    }
    fn retime(&mut self, unit: Unit, to: Retime) {
        self.values_mut().for_each(|it| it.retime(unit, to))
    }
}
impl<T: State + Default> State for Option<T> {
    fn put(&self, to: &mut Vec<u8>) {
        self.is_some().put(to);
        self.iter().for_each(|it| it.put(to))
    }
    fn show(&self, to: &mut Vec<u8>, names: &mut Names) {
        self.is_some().put(to);
        self.iter().for_each(|it| it.show(to, names))
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        let mut isSome = false;
        isSome.take(from)?;
        *self = isSome.then(T::default);
        self.iter_mut().try_for_each(|it| it.take(from))
    }
    fn retime(&mut self, unit: Unit, to: Retime) {
        self.iter_mut().for_each(|it| it.retime(unit, to))
    }
}
impl<T: State + ?Sized> State for Box<T> {
    fn put(&self, to: &mut Vec<u8>) {
        (**self).put(to)
    }
    fn show(&self, to: &mut Vec<u8>, names: &mut Names) {
        (**self).show(to, names)
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        (**self).take(from)
    }
    fn retime(&mut self, unit: Unit, to: Retime) {
        (**self).retime(unit, to)
    }
}
impl<A: State, B: State> State for (A, B) {
    fn put(&self, to: &mut Vec<u8>) {
        self.0.put(to);
        self.1.put(to)
    }
    fn show(&self, to: &mut Vec<u8>, names: &mut Names) {
        self.0.show(to, names);
        self.1.show(to, names)
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        self.0.take(from)?;
        self.1.take(from)
    }
    /// Of a pair the second says when, and the first who or what.
    fn retime(&mut self, unit: Unit, to: Retime) {
        self.1.retime(unit, to)
    }
}
impl State for AsciiString {
    fn put(&self, to: &mut Vec<u8>) {
        (self.len() as u32).put(to);
        to.extend_from_slice(self)
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        let length = length(from)?;
        *self = bytes(from, length)?.into();
        Ok(())
    }
}
impl State for UnicodeString {
    fn put(&self, to: &mut Vec<u8>) {
        (self.len() as u32).put(to);
        self.iter().for_each(|unit| unit.put(to))
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        let mut units = vec![0u16; length(from)?];
        units.iter_mut().try_for_each(|unit| unit.take(from))?;
        *self = units.into();
        Ok(())
    }
}
