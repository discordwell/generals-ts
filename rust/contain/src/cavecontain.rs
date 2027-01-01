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

//! Translated to Rust and changed: CaveContain.cpp: caves with the same number are one, like tunnels, and belong to whoever is inside, like a house.

use crate::opencontain::{of, owner};
use crate::*;
use damage::isDieApplicable;
use enums::*;
use fields::fields;
use object::*;

use ContainModuleInterface as Contain;

fields! {
    #[derive(Clone)]
    pub struct CaveContain : OpenContain, version 1 {
        m_needToRunOnBuildComplete: bool = true, save;
        m_caveIndex: i32, save;
        m_originalTeam: Option<Idx<Team>>, save;
    }
}
class!(CaveContain = classes::CAVE_CONTAIN, shared, is OpenContain UpdateModule BehaviorModule);

impl CaveContain {
    pub const MODULE: ModuleClass = ModuleClass {
        onCreate: Some(|w, this| {
            let this = own::<Self>(this);
            w[this].m_caveIndex = data::<CaveContainModuleData>(w, this).m_caveIndexData
        }),
        onBuildComplete: Some(|w, this| {
            let this = own::<Self>(this);
            if std::mem::take(&mut w[this].m_needToRunOnBuildComplete) {
                Self::register(w, this)
            }
        }),
        // override the onDie we inherit from OpenContain. no super call.
        onDie: Some(|w, this, damageInfo| {
            let this = own::<Self>(this);
            let me = owner(w, this.up());
            let isApplicable = isDieApplicable(w, &data::<OpenContainModuleData>(w, this).m_dieMuxData, me, damageInfo);
            // under construction: it never registered itself as a tunnel
            if isApplicable && !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
                Self::tunnels(w, this.up()).onTunnelDestroyed(w, me)
            }
        }),
        contain: Some(&Self::CONTAIN),
        ..ModuleClass::of::<Self>()
    };
    const CONTAIN: Contain = Contain {
        isBustable: |_, _| true,
        isKickOutOnCapture: |_, _| false, // Caves and Tunnels don't kick out on capture.
        isValidContainerFor: |w, this, rider, checkCapacity| Self::tunnels(w, this).isValidContainerFor(w, rider, checkCapacity),
        getContainedItemsList: |w, this| Self::tunnels(w, this).getContainedItemsList(w),
        getContainCount: |w, this| Self::tunnels(w, this).getContainCount(w),
        getContainMax: |w, this| Self::tunnels(w, this).getContainMax(w),
        addToContainList: |w, this, rider| Self::tunnels(w, this).addToContainList(w, rider),
        removeFromContain: |w, this, rider, _| Self::removeFromContain(w, this, rider),
        removeAllContained: |w, this, _| {
            for rider in Self::tunnels(w, this).getContainedItemsList(w) {
                Self::removeFromContain(w, this, rider)
            }
        },
        onContaining: |w, this, rider| {
            OpenContain::onContaining(w, this, rider);
            // objects inside a building are held
            hold(w, rider);
            // the team of the building is now the same as those that have garrisoned it, be sure to save our original team tho so that we can revert back to it when all the occupants are gone
            Self::recalcApparentControllingPlayer(w, of(this))
        },
        onRemoving: |w, this, rider| {
            OpenContain::onRemoving(w, this, rider);
            backIntoWorld(w, this, rider);
            OpenContain::doUnloadSound(w, this);
            let me = owner(w, this);
            if Contain::getContainCount(w, this) == 0 && w[me].m_team.is_some() {
                // put us back on our original team
                let team = w[of::<Self>(this)].m_originalTeam;
                Self::changeTeamOnAllConnectedCaves(w, of(this), team, false);
                w[of::<Self>(this)].m_originalTeam = None
            }
        },
        ..OpenContain::CONTAIN
    };

    fn tunnels(w: &W, this: Idx<OpenContain>) -> Tunnels {
        Tunnels::OfCaves(w[of::<Self>(this)].m_caveIndex)
    }
    fn register(w: &mut Now, this: Idx<CaveContain>) {
        let (me, index) = (owner(w, this.up()), w[this].m_caveIndex);
        registerNewCave(w, index);
        Tunnels::OfCaves(index).onTunnelCreated(w, me)
    }
    fn removeFromContain(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        // we can only remove this object from the contains list of this module if it is actually contained by this module
        let myTracker = Self::tunnels(w, this);
        if !myTracker.isInContainer(w, rider) {
            return;
        }
        // This must come before the onRemov*, because CaveContain's version has a edge-0 triggered event. If that were to go first, the number would still be 1 at that time.
        myTracker.removeFromContain(w, rider);
        Contain::onRemoving(w, this, rider);
        Object::onRemovedFrom(w, rider)
    }
    /// Called by script as an alternative to instancing separate objects.  'Try', because can fail: not while somebody is in one of the two.
    pub fn tryToSetCaveIndex(w: &mut Now, this: Idx<CaveContain>, newIndex: i32) {
        let isEmpty = |w: &Now, index| Tunnels::OfCaves(index).getContainCount(w) == 0;
        let oldIndex = w[this].m_caveIndex;
        if isEmpty(w, oldIndex) && isEmpty(w, newIndex) {
            let me = owner(w, this.up());
            Tunnels::OfCaves(oldIndex).onTunnelDestroyed(w, me);
            w[this].m_caveIndex = newIndex;
            Self::register(w, this)
        }
    }
    pub fn recalcApparentControllingPlayer(w: &mut Now, this: Idx<CaveContain>) {
        let me = owner(w, this.up());
        // Record original team first time through. (hokey trick: if our team is null, nuke originalTeam)
        if w[this].m_originalTeam.is_none() || w[me].m_team.is_none() {
            w[this].m_originalTeam = w[me].m_team
        }
        let inside = Self::tunnels(w, this.up()).getContainedItemsList(w);
        match inside[..] {
            // And a 0 is the edge trigger to do uncapture stuff
            [] => {
                let team = w[this].m_originalTeam;
                Self::changeTeamOnAllConnectedCaves(w, this, team, false)
            }
            // This is called from onContaining, so a one is the edge trigger to do capture stuff
            [rider] => {
                let team = defaultTeamOf(w, rider);
                Self::changeTeamOnAllConnectedCaves(w, this, team, true)
            }
            _ => {}
        }
    }
    /// When one gets captured, all connected ones get captured.  DistributedGarrison.
    fn changeTeamOnAllConnectedCaves(w: &mut Now, this: Idx<CaveContain>, newTeam: Option<Idx<Team>>, setOriginalTeams: bool) {
        let allCaves = Self::tunnels(w, this.up()).get(w).map_or(Vec::new(), |it| it.m_tunnelIDs.clone());
        for currentCave in allCaves.into_iter().filter_map(|id| w.findObjectByID(id)).collect::<Vec<_>>() {
            // This is a distributed Garrison in terms of capturing, so when one node triggers the change, he needs to tell everyone, so anyone can do the un-change.
            let Some(caveModule) = Object::findModule::<CaveContain>(w, currentCave) else { continue };
            w[caveModule].m_originalTeam = if setOriginalTeams { w[currentCave].m_team } else { None };
            // Now do the actual switch for this one.
            Object_defect(w, currentCave, newTeam, 0)
        }
    }
}
