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

//! Of Overridable.h what a map's own rules do to those of the files, for all kinds of templates at once.

use std::fmt;
use std::marker::PhantomData;
use std::ops::{Index, IndexMut};
use text::NameKeyType;

/// A template, or none: what is a pointer in the C++. It stays the same whatever is added to its store.
pub struct Ref<T>(u32, PhantomData<fn() -> T>);
impl<T> Ref<T> {
    pub const NONE: Self = Ref(u32::MAX, PhantomData);
    pub fn new(index: usize) -> Self {
        Ref(index as u32, PhantomData)
    }
    pub fn is_some(self) -> bool {
        self.0 != u32::MAX
    }
    pub fn is_none(self) -> bool {
        self.0 == u32::MAX
    }
    pub fn index(self) -> usize {
        self.0 as usize
    }
}
impl<T> Default for Ref<T> {
    fn default() -> Self {
        Self::NONE
    }
}
impl<T> Clone for Ref<T> {
    fn clone(&self) -> Self {
        *self
    }
}
impl<T> Copy for Ref<T> {}
impl<T> PartialEq for Ref<T> {
    fn eq(&self, that: &Self) -> bool {
        self.0 == that.0
    }
}
impl<T> fmt::Debug for Ref<T> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let kind = std::any::type_name::<T>().rsplit("::").next().unwrap_or("");
        if self.is_some() { write!(f, "{kind}#{}", self.0) } else { f.write_str("None") }
    }
}

impl<T> xfer::State for Ref<T> {
    fn put(&self, to: &mut Vec<u8>) {
        self.0.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.0.take(from)
    }
}

struct Entry<T> {
    key: NameKeyType,
    template: T,
    m_nextOverride: Ref<T>,
    m_isOverride: bool,
    /// It was a map's, and that game is over. Whoever still refers to it finds it, as in the original.
    isGone: bool,
}

/// Templates by the keys of their names, with overrides. As in the C++ a reference to a template goes on to its last override only where one asks for that.
pub struct Overridables<T> {
    all: Vec<Entry<T>>,
    byKey: Vec<Ref<T>>,
}
impl<T> Default for Overridables<T> {
    fn default() -> Self {
        Overridables { all: Vec::new(), byKey: Vec::new() }
    }
}
impl<T> Overridables<T> {
    /// The template of this name as the files have it, without its overrides.
    pub fn find(&self, key: NameKeyType) -> Ref<T> {
        self.byKey.get(key.0 as usize).copied().unwrap_or_default()
    }
    pub fn getFinalOverride(&self, mut at: Ref<T>) -> Ref<T> {
        while self.all[at.index()].m_nextOverride.is_some() {
            at = self.all[at.index()].m_nextOverride
        }
        at
    }
    /// So many places there are, also for those who are gone.
    pub fn room(&self) -> usize {
        self.all.len()
    }
    pub fn iter_mut(&mut self) -> impl Iterator<Item = &mut T> {
        self.all.iter_mut().map(|entry| &mut entry.template)
    }
    /// Under which name it was put here
    pub fn keyOf(&self, at: Ref<T>) -> NameKeyType {
        self.all[at.index()].key
    }
    pub fn isOverride(&self, at: Ref<T>) -> bool {
        self.all[at.index()].m_isOverride
    }
    /// All, in the order in which they were made, overrides too.
    pub fn iter(&self) -> impl Iterator<Item = (Ref<T>, &T)> {
        self.all.iter().enumerate().filter(|(_, entry)| !entry.isGone).map(|(i, entry)| (Ref::new(i), &entry.template))
    }

    /// Under its name, in the place of the one that is there, or as its override.
    pub fn put(&mut self, key: NameKeyType, template: T, isOverride: bool) -> Ref<T> {
        let known = self.find(key);
        if known.is_some() && !isOverride {
            self.all[known.index()].template = template;
            return known;
        }
        let new = Ref::new(self.all.len());
        if known.is_some() {
            let last = self.getFinalOverride(known);
            self.all[last.index()].m_nextOverride = new;
        } else {
            if self.byKey.len() <= key.0 as usize {
                self.byKey.resize(key.0 as usize + 1, Ref::NONE)
            }
            self.byKey[key.0 as usize] = new;
        }
        self.all.push(Entry { key, template, m_nextOverride: Ref::NONE, m_isOverride: isOverride, isGone: false });
        new
    }

    /// Takes the overrides away, and what only a map has.
    pub fn reset(&mut self) {
        for at in 0..self.all.len() {
            let next = self.all[at].m_nextOverride;
            if next.is_some() && self.all[next.index()].m_isOverride {
                self.all[at].m_nextOverride = Ref::NONE
            }
            if self.all[at].m_isOverride && !self.all[at].isGone {
                self.all[at].isGone = true;
                let key = self.all[at].key.0 as usize;
                if self.byKey[key] == Ref::new(at) {
                    self.byKey[key] = Ref::NONE
                }
            }
        }
    }
}
impl<T> Index<Ref<T>> for Overridables<T> {
    type Output = T;
    fn index(&self, at: Ref<T>) -> &T {
        &self.all[at.index()].template
    }
}
impl<T> IndexMut<Ref<T>> for Overridables<T> {
    fn index_mut(&mut self, at: Ref<T>) -> &mut T {
        &mut self.all[at.index()].template
    }
}
