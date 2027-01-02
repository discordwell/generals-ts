//! Where the rows lie.

use crate::class::ClassInfo;
use std::alloc::{Layout, alloc, dealloc, handle_alloc_error};

/// Where a class's rows begin, whose they are, how far one lies from the next, and whether others read them.
#[derive(Clone, Copy)]
pub(crate) struct Raw {
    pub rows: *mut u8,
    /// Of each place whose row it is.
    pub owners: *const u32,
    pub stride: u32,
    pub shared: bool,
}
impl Raw {
    pub const NONE: Raw = Raw { rows: std::ptr::null_mut(), owners: std::ptr::null(), stride: 0, shared: false };
}

/// All rows of a class. There is a row in each place, also where nobody owns one.
pub(crate) struct Pool {
    pub info: &'static ClassInfo,
    rows: *mut u8,
    room: usize,
    /// Of each place whose row it is, as a reference. 0: nobody's.
    pub owners: Vec<u32>,
    pub free: Vec<u32>,
}

// SAFETY: it owns its rows, and `Class` asks that they are Send and Sync.
unsafe impl Send for Pool {}
// SAFETY: as above.
unsafe impl Sync for Pool {}

impl Pool {
    pub fn new(info: &'static ClassInfo) -> Pool {
        crate::handles::knows(info.number, info.bases);
        Pool { info, rows: std::ptr::null_mut(), room: 0, owners: Vec::new(), free: Vec::new() }
    }
    pub fn raw(&self) -> Raw {
        Raw { rows: self.rows, owners: self.owners.as_ptr(), stride: self.info.size as u32, shared: self.info.shared }
    }
    fn layout(&self, room: usize) -> Layout {
        // One row more: a class may have no fields, and memory of no size cannot be asked for.
        Layout::from_size_align((room + 1) * self.info.size.max(1), self.info.align.max(64)).expect("so much memory there is not")
    }
    #[inline(always)]
    pub fn at(&self, place: usize) -> *mut u8 {
        assert!(place < self.room);
        // SAFETY: inside of the memory.
        unsafe { self.rows.add(place * self.info.size) }
    }

    /// A place with a new row in it.
    pub fn take(&mut self, owner: u32) -> usize {
        let place = self.free.pop().map_or(self.owners.len(), |place| place as usize);
        if place == self.owners.len() {
            self.reserve(place + 1);
            self.owners.push(0)
        }
        self.owners[place] = owner;
        place
    }
    /// The row is as new when the next one gets it.
    pub fn give_back(&mut self, place: usize) {
        // Or two would get it. Players go on without the second time.
        if self.owners[place] == 0 {
            debug_assert!(false, "a row of {} is given back twice", self.info.name);
            return;
        }
        self.owners[place] = 0;
        self.renew(place);
        self.free.push(place as u32)
    }
    pub fn renew(&mut self, place: usize) {
        let at = self.at(place);
        // SAFETY: there is a row in every place, and nobody holds a reference to it: that would need the world.
        unsafe {
            if let Some(drop) = self.info.drop {
                drop(at)
            }
            (self.info.new)(at)
        }
    }

    pub fn reserve(&mut self, rows: usize) {
        if rows <= self.room {
            return;
        }
        let room = rows.next_power_of_two().max(64);
        let layout = self.layout(room);
        // SAFETY: rows are moved as bytes, as Rust moves everything, and the old memory is given back without looking at them again.
        unsafe {
            let new = alloc(layout);
            if new.is_null() {
                handle_alloc_error(layout)
            }
            if self.room > 0 {
                new.copy_from_nonoverlapping(self.rows, self.room * self.info.size);
                dealloc(self.rows, self.layout(self.room))
            }
            for place in self.room..room {
                (self.info.new)(new.add(place * self.info.size))
            }
            self.rows = new
        }
        if cfg!(debug_assertions) && self.room == 0 {
            let (mut bytes, mut names) = (Vec::new(), xfer::Names::default());
            // SAFETY: the first row has just been made.
            unsafe { (self.info.show)(self.rows, &mut bytes, &mut names) };
            let leadsOut = |at: &usize| bytes[*at..at + 4] == u32::MAX.to_le_bytes();
            assert!(!names.references.iter().any(leadsOut), "a new {} leads out of all rows: Idx::first()", self.info.name)
        }
        self.room = room
    }

    pub fn bytes(&self) -> usize {
        self.room * self.info.size + self.owners.capacity() * 4
    }
}

impl Drop for Pool {
    fn drop(&mut self) {
        if let Some(drop) = self.info.drop {
            // SAFETY: there is a row in every place.
            (0..self.room).for_each(|place| unsafe { drop(self.at(place)) })
        }
        if self.room > 0 {
            // SAFETY: it came from `reserve` with the same layout.
            unsafe { dealloc(self.rows, self.layout(self.room)) }
        }
    }
}
