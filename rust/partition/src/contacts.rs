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

//! Translated to Rust and changed: of PartitionManager.cpp who touches whom, in the fast order: PartitionManager::update from where all have entered their cells.
//!
//! Whoever has moved since the last frame, or has touched somebody in it, looks who touches him now. What stands still and is touched learns of it too. Then each has his turn, side by side with the others, and hears of each who
//! touches him: by their numbers, and a shot from the nearest to the farthest, so that it hits the one whose centre is closest.

use crate::cells::NONE;
use crate::columns::{Columns, Standing, TOUCHED, each_bit, fours, placeOf, setOf};
use crate::{Contact, PartitionManager, SETS, Shape, collidesWith};
use enums::*;
use math::four::F32x4;
use math::unitrandom::mix;
use object::*;
use std::sync::atomic::Ordering::Relaxed;
use threads::Gathered;
use world::{Sees, World};

/// `me` is touched by `other`.
#[derive(Clone, Copy)]
struct Touch {
    /// The number of `me`, and what decides whom he meets first
    who: u32,
    first: (u32, u32),
    me: Obj,
    other: Obj,
    contact: Contact,
}
#[derive(Default)]
pub struct Contacts {
    found: Gathered<Touch>,
    all: Vec<Touch>,
    /// Where in `all` those of one begin and end
    turns: Vec<(u32, u32)>,
    /// Of the exact order: the pairs that may touch, the last one first
    pub exact: Vec<Option<(Obj, Obj)>>,
}
impl Contacts {
    /// PartitionContactList::removeSpecificPartitionData
    pub fn leave(&mut self, it: Obj) {
        self.exact.iter_mut().filter(|pair| pair.is_some_and(|(a, b)| a == it || b == it)).for_each(|pair| *pair = None)
    }
}

/// The number of the batch, and what the random numbers of a collision are drawn for
const TOUCH: u32 = 4;
const OCCASION: u16 = 511;
/// So many who have moved make a piece of the work.
const PIECE: usize = 64;

pub fn update(w: &mut World) {
    let threads = w.threads.clone();
    w.with(|p: &mut PartitionManager, w| {
        let mut contacts = std::mem::take(&mut p.contacts);
        let onTheMove = &p.sets[..SETS / 2];
        let small = onTheMove[0].count;
        let one = |at: usize| if at < small { (&onTheMove[0], at) } else { (&onTheMove[1], at - small) };
        threads.gather(&mut contacts.found, small + onTheMove[1].count, PIECE, |rows, found| {
            for at in rows {
                let (columns, at) = one(at);
                if columns.since.get(at) != 0 {
                    p.touching(w, columns, at, found)
                }
            }
        });
        // Whoever has moved is known now.
        for columns in onTheMove {
            columns.all().for_each(|at| columns.since.set(at, 0))
        }
        contacts.all.clear();
        contacts.all.extend(contacts.found.iter());
        // In the order of numbers. Nobody meets somebody else twice.
        contacts.all.sort_unstable_by_key(|touch| (touch.who, touch.first));
        contacts.turns.clear();
        for (i, touch) in contacts.all.iter().enumerate() {
            let entry = p.entries[touch.me.place()].load(Relaxed);
            // What is fixed looks at nobody.
            if entry != NONE && setOf(entry) < SETS / 2 {
                p.sets[setOf(entry)].since.set(placeOf(entry), TOUCHED)
            }
            match contacts.turns.last_mut() {
                Some(last) if contacts.all[last.0 as usize].who == touch.who => last.1 = i as u32 + 1,
                _ => contacts.turns.push((i as u32, i as u32 + 1)),
            }
        }
        p.contacts = contacts
    });
    w.mark("who touches whom");
    let count = w.the::<PartitionManager>().contacts.turns.len();
    // Also when there is none: what is left from before is settled here.
    w.batch(TOUCH, count, Sees::All, |w, i| {
        // They stay as they are until the next frame.
        let contacts = &w.the::<PartitionManager>().contacts;
        let (from, to) = contacts.turns[i];
        let me = contacts.all[from as usize].me;
        w.begin(me, OCCASION);
        for at in from..to {
            let Touch { other, contact, .. } = w.the::<PartitionManager>().contacts.all[at as usize];
            onCollide(w, other, &contact)
        }
    })
}

impl PartitionManager {
    /// All whom the one at `at` touches: for him, and for them when they do not look themselves.
    fn touching(&self, w: &World, columns: &Columns, at: usize, found: &mut Vec<Touch>) {
        let (me, number) = (columns.place.get(at), columns.id.get(at));
        if self.standing[me as usize].isGhost {
            return;
        }
        let me: Obj = w.at_place(me as usize);
        let (x, y) = (columns.x.real(at), columns.y.real(at));
        let isSolid = |it: Obj| !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS);
        let isShot = |it: Obj| w.rules::<Rules>().TheThingFactory[w[it].m_template].m_kindof.test(KindOfType::KINDOF_PROJECTILE);
        // Most who move meet nobody, and nobody looks at their rows.
        let mut myself = None;
        let mine = columns.reach.real(at) + 1.0;
        let (fx, fy, freach) = (F32x4::splat(x), F32x4::splat(y), F32x4::splat(mine));
        for set in &self.sets {
            if set.count == 0 {
                continue;
            }
            let reach = mine + set.largestReach;
            let ((x1, y1), (x2, y2)) = self.cells.window(x, y, reach);
            for row in y1..=y2 {
                for (at, there, [xs, ys, reaches]) in fours([&set.x, &set.y, &set.reach], set.span(&self.cells, (x1, x2), row)) {
                    let (dx, dy, far) = (xs - fx, ys - fy, reaches + freach);
                    let distSqr = dx * dx + dy * dy;
                    each_bit(distSqr.le(far * far).bits() & there, |i| {
                        let (place, that) = (set.place.get(at + i), set.id.get(at + i));
                        // Two who both look: each finds the other one, and the pair is the same whoever asks.
                        if that == number || self.standing[place as usize].isGhost {
                            return;
                        }
                        let other: Obj = w.at_place(place as usize);
                        if !self.canMeet(w, me, other) {
                            return;
                        }
                        let (isHere, isMyShot, shape) = myself.get_or_insert_with(|| (isSolid(me), isShot(me), Shape::of(&w[me])));
                        if !*isHere || !isSolid(other) {
                            return;
                        }
                        let Some(contact) = collidesWith(shape, &Shape::of(&w[other])) else { return };
                        let distSqr = distSqr.to_array()[i].to_bits();
                        // A distance is never negative, so its bits have its order.
                        let first = |isShot: bool, number: u32| if isShot { (distSqr, mix(number)) } else { (number, 0) };
                        found.push(Touch { who: number, first: first(*isMyShot, that), me, other, contact });
                        if set.since.get(at + i) == 0 || !self.looksAround(set) {
                            found.push(Touch { who: that, first: first(isShot(other), number), me: other, other: me, contact: contact.flipped() })
                        }
                    })
                }
            }
        }
    }
    /// Of two units on the ground nobody has to know that they touch: the crowd of large battles keeps them apart. But one may run over the other, carry a bomb, or want to get in there.
    fn canMeet(&self, w: &World, one: Obj, other: Obj) -> bool {
        let (a, b) = (&self.standing[one.place()], &self.standing[other.place()]);
        if a.crowd & b.crowd & inCrowd::MEMBER == 0 || (a.crowd | b.crowd) & inCrowd::TOUCHES != 0 {
            return true;
        }
        let runsOver = |a: &Standing, b: &Standing| a.crusher > b.crushable || a.crusher > 0 && b.crowd & inCrowd::SQUISHABLE != 0;
        let isTarget = |of: Obj, it: Obj| w[of].m_ai.is_some_and(|ai| w[ai].m_ignoreObstacleID.0 as u32 == w.number(it));
        a.player != b.player && (runsOver(a, b) || runsOver(b, a)) || isTarget(one, other) || isTarget(other, one)
    }
    /// Do those in these columns look who touches them, when they have moved?
    fn looksAround(&self, set: &Columns) -> bool {
        self.sets[..SETS / 2].iter().any(|columns| std::ptr::eq(columns, set))
    }
}

/// Object::onCollide for the one whose turn it is
pub fn onCollide(w: &mut W, other: Obj, contact: &Contact) {
    let me = w.me();
    let (count, collides) = (w[me].m_behaviors.len(), w.the::<PartitionManager>().standing(me.idx()).collides);
    for at in (0..count).filter(|at| collides >> at.min(&63) & 1 != 0) {
        let module = w[me].m_behaviors[at];
        if let Some(onCollide) = moduleClass(w, module).onCollide {
            // check each time thru the loop, in case a collide module sets it
            if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_NO_COLLISIONS) {
                break;
            }
            let module = w.mine(module);
            onCollide(w, module, Some(other), &contact.loc, &contact.normal)
        }
    }
}
