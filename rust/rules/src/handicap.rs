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

//! Translated to Rust and changed: Handicap.h and Handicap.cpp: what a player has cheaper or sooner than others.

use crate::*;
use enums::*;

const HANDICAPS: usize = Handicap_HandicapType::HANDICAP_TYPE_COUNT.0 as usize;
const THINGS: usize = Handicap_ThingType::THING_TYPE_COUNT.0 as usize;

#[derive(Clone, PartialEq, Debug)]
pub struct Handicap {
    pub m_handicaps: [[Real; THINGS]; HANDICAPS],
}
impl Default for Handicap {
    fn default() -> Self {
        Handicap { m_handicaps: [[1.0; THINGS]; HANDICAPS] }
    }
}
impl Handicap {
    /// For each of its numbers the name that it has in the Dict of a side: only what the Dict has is set.
    pub fn readFromDict(&mut self, get: impl Fn(&str) -> Option<Real>) {
        for (i, ht) in Handicap_htNames.iter().enumerate() {
            for (j, tt) in Handicap_ttNames.iter().enumerate() {
                if let Some(r) = get(&format!("HANDICAP_{ht}_{tt}")) {
                    self.m_handicaps[i][j] = r
                }
            }
        }
    }
    pub fn getHandicap(&self, ht: Handicap_HandicapType, tmpl: &ThingTemplate) -> Real {
        let tt = if tmpl.isKindOf(KindOfType::KINDOF_STRUCTURE) { Handicap_ThingType::BUILDINGS } else { Handicap_ThingType::GENERIC };
        self.m_handicaps[ht.0 as usize][tt.0 as usize]
    }
}
impl xfer::State for Handicap {
    fn put(&self, to: &mut Vec<u8>) {
        self.m_handicaps.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.m_handicaps.take(from)
    }
}
