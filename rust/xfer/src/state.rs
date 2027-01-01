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

use crate::{Error, Result};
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
    /// The same bytes, and the names of what lies in them.
    fn show(&self, to: &mut Vec<u8>, _: &mut Names) {
        self.put(to)
    }
    /// Takes its bytes off the front. What is worked out again stays as it is.
    fn take(&mut self, from: &mut &[u8]) -> Result<()>;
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
    mix(sum, rest.iter().rev().fold(0, |word, &b| word << 8 | b as u64))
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
    ($($t:ty),* $(,)?) => {$(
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
        }
    )*};
}
state_as_number!(u8, i8, u16, i16, u32, i32, u64, i64, f32, bool);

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
}
impl<T: State + Default> State for Vec<T> {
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
}
impl<T: State + Default> State for VecDeque<T> {
    fn put(&self, to: &mut Vec<u8>) {
        (self.len() as u32).put(to);
        self.iter().for_each(|it| it.put(to))
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        let length = length(from)?;
        self.clear();
        self.resize_with(length, T::default);
        self.iter_mut().try_for_each(|it| it.take(from))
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
}
impl<A: State, B: State> State for (A, B) {
    fn put(&self, to: &mut Vec<u8>) {
        self.0.put(to);
        self.1.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        self.0.take(from)?;
        self.1.take(from)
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
