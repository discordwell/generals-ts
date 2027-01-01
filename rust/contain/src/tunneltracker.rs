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

//! Translated to Rust and changed: TunnelTracker.cpp and CaveSystem.cpp: who sits in the tunnels of a player, which are one, or in all caves of one number.

use enums::*;
use object::*;

/// Whose list it is
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Tunnels {
    OfPlayer(Idx<Player>),
    /// All caves with this number
    OfCaves(i32),
}
impl Tunnels {
    pub fn of(w: &W, player: Idx<Player>) -> Tunnels {
        Tunnels::OfPlayer(keeperOfTunnels(w, player))
    }
    pub fn get<'a>(self, w: &'a W) -> Option<&'a TunnelTracker> {
        match self {
            Tunnels::OfPlayer(player) => Some(&w[player].m_tunnelSystem),
            Tunnels::OfCaves(index) => w.the::<GameLogic>().m_tunnelTrackerVector.get(usize::try_from(index).ok()?),
        }
    }
    pub fn get_mut<'a>(self, w: &'a mut Now) -> Option<&'a mut TunnelTracker> {
        match self {
            Tunnels::OfPlayer(player) => Some(&mut w[player].m_tunnelSystem),
            Tunnels::OfCaves(index) => w.the_mut::<GameLogic>().m_tunnelTrackerVector.get_mut(usize::try_from(index).ok()?),
        }
    }

    pub fn getContainCount(self, w: &W) -> u32 {
        self.get(w).map_or(0, |it| it.m_containList.len() as u32)
    }
    pub fn getContainMax(self, w: &W) -> i32 {
        // As many people have room in it as in the nets that each of them would have alone.
        let nets = match self {
            Tunnels::OfPlayer(player) => ScriptEngine_getParty(w, w[player].m_playerIndex).map_or(1, |(_, count)| count as i32),
            Tunnels::OfCaves(_) => 1,
        };
        rules(w).TheGlobalData.m_maxTunnelCapacity as i32 * nets
    }
    pub fn getContainedItemsList(self, w: &W) -> Vec<Obj> {
        self.get(w).map_or(Vec::new(), |it| it.m_containList.iter().filter_map(|id| w.findObjectByID(*id)).collect())
    }
    pub fn isValidContainerFor(self, w: &W, obj: Obj, checkCapacity: bool) -> bool {
        // October 11, 2002 -- Kris : Dustin wants ALL units to be able to use tunnels! srj sez: um, except aircraft.
        !Object::isKindOf(w, obj, KindOfType::KINDOF_AIRCRAFT) && (!checkCapacity || (self.getContainCount(w) as i32) < self.getContainMax(w))
    }
    pub fn addToContainList(self, w: &mut Now, obj: Obj) {
        let id = w.getID(obj);
        if let Some(it) = self.get_mut(w) {
            it.m_containList.push(id)
        }
    }
    pub fn isInContainer(self, w: &W, obj: Obj) -> bool {
        self.get(w).is_some_and(|it| it.m_containList.contains(&w.getID(obj)))
    }
    pub fn removeFromContain(self, w: &mut Now, obj: Obj) {
        let id = w.getID(obj);
        if let Some(it) = self.get_mut(w) {
            it.m_containList.retain(|inside| *inside != id)
        }
    }
    /// A tunnel was made
    pub fn onTunnelCreated(self, w: &mut Now, newTunnel: Obj) {
        let id = w.getID(newTunnel);
        if let Some(it) = self.get_mut(w) {
            it.m_tunnelCount += 1;
            it.m_tunnelIDs.push(id)
        }
    }
    /// A tunnel was destroyed
    pub fn onTunnelDestroyed(self, w: &mut Now, deadTunnel: Obj) {
        let deadID = w.getID(deadTunnel);
        let Some(it) = self.get_mut(w) else { return };
        it.m_tunnelCount = it.m_tunnelCount.wrapping_sub(1);
        it.m_tunnelIDs.retain(|id| *id != deadID);
        let (isLast, first) = (it.m_tunnelCount == 0, it.m_tunnelIDs.first().copied());
        let inside = self.getContainedItemsList(w);
        if isLast {
            // Kill everyone in our contain list.  Cave in!
            for obj in inside {
                // Now that tunnels consider ContainedBy to be "the tunnel you entered", I need to say goodbye like other contain types so they don't look us up on their deletion and crash
                Object::onRemovedFrom(w, obj);
                TheGameLogic_destroyObject(w, obj)
            }
            if let Some(it) = self.get_mut(w) {
                it.m_containList.clear()
            }
        } else {
            // Otherwise, make sure nobody inside remembers the dead tunnel as the one they entered (scripts need to use so there must be something valid here)
            let validTunnel = first.and_then(|id| w.findObjectByID(id));
            for obj in inside {
                if w[obj].m_containedBy == Some(deadTunnel) {
                    Object::onContainedBy(w, obj, validTunnel)
                }
            }
        }
    }

    /// Whom teams that guard the tunnels go for
    pub fn updateNemesis(self, w: &mut Now, target: Obj) {
        const KINDS: [KindOfType; 4] = [KindOfType::KINDOF_VEHICLE, KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_INFANTRY, KindOfType::KINDOF_AIRCRAFT];
        let (id, now) = (w.getID(target), w.getFrame());
        self.forgetNemesis(w);
        let isNew = match self.getCurNemesis(w) {
            None => KINDS.iter().any(|kind| Object::isKindOf(w, target, *kind)),
            Some(current) => current == target,
        };
        if isNew && let Some(it) = self.get_mut(w) {
            (it.m_curNemesisID, it.m_nemesisTimestamp) = (id, now)
        }
    }
    /// In the original each question for him does this, when the answer is nobody.
    pub fn forgetNemesis(self, w: &mut Now) {
        if self.getCurNemesis(w).is_none()
            && let Some(it) = self.get_mut(w)
        {
            it.m_curNemesisID = ObjectID::INVALID_ID
        }
    }
    pub fn getCurNemesis(self, w: &W) -> Option<Obj> {
        let it = self.get(w)?;
        if it.m_curNemesisID == ObjectID::INVALID_ID || it.m_nemesisTimestamp + 4 * w.steps() < w.getFrame() {
            return None;
        }
        let target = w.findObjectByID(it.m_curNemesisID)?;
        // If the enemy unit is stealthed and not detected, then we can't attack it!
        let has = |status| w[target].testStatus(status);
        let isHidden = has(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
            && !has(ObjectStatusTypes::OBJECT_STATUS_DETECTED)
            && !has(ObjectStatusTypes::OBJECT_STATUS_DISGUISED);
        (!isHidden && !w[target].isEffectivelyDead()).then_some(target)
    }
}

/// All Caves are born with a default index, which could be new
pub fn registerNewCave(w: &mut Now, theIndex: i32) {
    const MOST: usize = 1 << 16;
    let Some(index) = usize::try_from(theIndex).ok().filter(|index| *index < MOST) else { return };
    let all = &mut w.the_mut::<GameLogic>().m_tunnelTrackerVector;
    if all.len() <= index {
        all.resize_with(index + 1, TunnelTracker::default)
    }
}
