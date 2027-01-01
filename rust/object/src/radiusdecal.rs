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

//! Translated to Rust and changed: RadiusDecal.h: a circle on the ground that shows how far something reaches. The logic keeps which one there is, and the picture draws it.

use crate::*;
use fields::fields;
use math::basetype::Coord3D;
use xfer::{Snapshot, Xfer, XferMode};

fields! {
    #[derive(Clone)]
    pub struct RadiusDecal, state {
        m_empty: bool = true, state;
        /// Where the players have it, so that only a circle that moves costs something
        m_position: Coord3D, state;
    }
}
impl Snapshot for RadiusDecal {
    /// The original saves nothing of it, and none is there after loading.
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        if xfer.getXferMode() == XferMode::XFER_LOAD {
            *self = Self::default()
        }
        Ok(())
    }
}

/// What a player sees of one: the number `place` tells the circles of a thing from each other, and `player` is whose it is.
#[derive(Clone, PartialEq, Debug)]
pub struct DecalSeen {
    pub who: ObjectID,
    pub place: u8,
    pub player: u8,
    pub template: RadiusDecalTemplate,
    pub pos: Coord3D,
    pub radius: Real,
}

impl RadiusDecal {
    /// RadiusDecalTemplate::createRadiusDecal. `place` tells the circles of one thing from each other: each has its own number there.
    pub fn createRadiusDecal(&mut self, w: &mut W, place: u8, template: &RadiusDecalTemplate, pos: &Coord3D, radius: Real, owningPlayer: Option<u8>) {
        self.clear(w, place);
        if owningPlayer.is_some() && !template.m_name.is_empty() && radius > 0.0 {
            // it is now considered nonEmpty, regardless of who sees it
            (self.m_empty, self.m_position) = (false, *pos);
            self.again(w, place, template, radius, owningPlayer)
        }
    }
    /// It is there: `sayAgain`. The rest of it is that with which it was made.
    pub fn again(&self, w: &mut W, place: u8, template: &RadiusDecalTemplate, radius: Real, owningPlayer: Option<u8>) {
        if let Some(player) = owningPlayer.filter(|_| !self.m_empty) {
            let who = w.getID(w.me().idx());
            let decal = Box::new(DecalSeen { who, place, player, template: template.clone(), pos: self.m_position, radius });
            show(w, Audience::Place, Seen::Decal { decal })
        }
    }
    pub fn setPosition(&mut self, w: &mut W, place: u8, pos: &Coord3D) {
        if !self.m_empty && self.m_position != *pos {
            self.m_position = *pos;
            let who = w.getID(w.me().idx());
            show(w, Audience::Place, Seen::DecalMoves { who, place, pos: *pos })
        }
    }
    pub fn clear(&mut self, w: &mut W, place: u8) {
        if !std::mem::replace(&mut self.m_empty, true) {
            let who = w.getID(w.me().idx());
            show(w, Audience::Place, Seen::DecalEnds { who, place })
        }
    }
}
