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

//! Translated to Rust and changed: TunnelContain.cpp: one door of a player's tunnels. Who is inside lies with the player, and comes out of each of them.

use crate::opencontain::{of, owner};
use crate::*;
use damage::isDieApplicable;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

use ContainModuleInterface as Contain;

fields! {
    #[derive(Clone)]
    pub struct TunnelContain : OpenContain, version 1 {
        m_needToRunOnBuildComplete: bool = true, save;
        m_isCurrentlyRegistered: bool, save;
    }
}
class!(TunnelContain = classes::TUNNEL_CONTAIN, shared, is OpenContain UpdateModule BehaviorModule);

impl TunnelContain {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        // The sneak attack makes a tunnel that is finished. One that is being built waits for onBuildComplete, as in Generals.
        onObjectCreated: Some(|w, this| {
            let isBeingBuilt = w[w.me()].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
            if !RTS::GENERALS() && !(w.isOptimized() && isBeingBuilt) {
                Self::register(w, own(this))
            }
        }),
        onBuildComplete: Some(|w, this| {
            if RTS::GENERALS() || w.isOptimized() {
                Self::register(w, own(this))
            }
        }),
        // Being sold is a straight up delete.  no death
        onDelete: Some(|w, this| Self::unregister(w, own(this))),
        // override the onDie we inherit from OpenContain. no super call.
        onDie: Some(|w, this, damageInfo| {
            let this = own::<Self>(this);
            if isDieApplicable(w, &data::<OpenContainModuleData>(w, this).m_dieMuxData, owner(w, this.up()), damageInfo) {
                Self::unregister(w, this)
            }
        }),
        onCapture: Some(|w, this, oldOwner, newOwner| Self::onCapture(w, own(this), oldOwner, newOwner)),
        contain: Some(&Self::CONTAIN),
        ..ModuleClass::of::<Self>()
    };
    const CONTAIN: Contain = Contain {
        isBustable: |_, _| true,
        isTunnelContain: |_, _| true,
        isKickOutOnCapture: |_, _| false, // Caves and Tunnels don't kick out on capture.
        isValidContainerFor: |w, this, rider, checkCapacity| Self::getTunnels(w, this).is_some_and(|it| it.isValidContainerFor(w, rider, checkCapacity)),
        getContainedItemsList: |w, this| Self::getTunnels(w, this).map_or(Vec::new(), |it| it.getContainedItemsList(w)),
        getContainCount: |w, this| Self::getTunnels(w, this).map_or(0, |it| it.getContainCount(w)),
        getContainMax: |w, this| Self::getTunnels(w, this).map_or(0, |it| it.getContainMax(w)),
        addToContainList: |w, this, rider| {
            if let Some(tunnels) = Self::getTunnels(w, this) {
                tunnels.addToContainList(w, rider)
            }
        },
        removeFromContain: |w, this, rider, _| Self::removeFromContain(w, this, rider),
        removeAllContained: |w, this, _| {
            for rider in Self::takeAll(w, this) {
                Self::removeFromContain(w, this, rider)
            }
        },
        // The list is emptied before the first one dies, as in the reference: an occupant whose death destroys this very tunnel would change the list that is walked here.
        killAllContained: |w, this| {
            for rider in Self::takeAll(w, this) {
                Self::removeFromContain(w, this, rider);
                Object_kill(w, rider)
            }
        },
        harmAndForceExitAllContained: |w, this, info| {
            let Some(tunnels) = Self::getTunnels(w, this) else { return };
            while let Some(rider) = tunnels.getContainedItemsList(w).first().copied() {
                Self::removeFromContain(w, this, rider);
                Object_attemptDamage(w, rider, &mut info.clone())
            }
        },
        onContaining: |w, this, rider| {
            OpenContain::onContaining(w, this, rider);
            academyOf(w, rider, |it| it.m_unitsEnteredTunnelNetwork += 1);
            // objects inside a building are held
            hold(w, rider);
            if !RTS::GENERALS() {
                Object_handlePartitionCellMaintenance(w, rider)
            }
        },
        onRemoving: |w, this, rider| {
            OpenContain::onRemoving(w, this, rider);
            Stories::leftTunnel(w, rider);
            backIntoWorld(w, this, rider);
            w[rider].m_safeOcclusionFrame = w.getFrame() + Object::getTemplate(w, rider).m_occlusionDelay;
            OpenContain::doUnloadSound(w, this)
        },
        onSelling: Self::onSelling,
        ..OpenContain::CONTAIN
    };

    /// What all tunnels of his player share. A closed fault: an unfinished tunnel is none of them, so nobody comes out of it.
    pub fn getTunnels(w: &W, this: Idx<OpenContain>) -> Option<Tunnels> {
        if w.isOptimized() && !w[of::<Self>(this)].m_isCurrentlyRegistered {
            return None;
        }
        Object::getControllingPlayer(w, owner(w, this)).map(|player| Tunnels::of(w, player))
    }
    fn takeAll(w: &mut Now, this: Idx<OpenContain>) -> Vec<Obj> {
        let Some(tunnels) = Self::getTunnels(w, this) else { return Vec::new() };
        let all = tunnels.getContainedItemsList(w);
        if let Some(it) = tunnels.get_mut(w) {
            it.m_containList.clear()
        }
        all
    }
    fn removeFromContain(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        // trigger an onRemoving event for 'm_object' no longer containing 'itemToRemove->m_object', and an onRemovedFrom event for 'remove'
        Contain::onRemoving(w, this, rider);
        Object::onRemovedFrom(w, rider);
        // we can only remove this object from the contains list of this module if it is actually contained by this module
        if let Some(tunnels) = Self::getTunnels(w, this) {
            tunnels.removeFromContain(w, rider)
        }
    }

    /// extending functionality to heal the units within the tunnel system
    pub fn update(w: &mut W, this: Mine<TunnelContain>) -> SleepTime {
        OpenContain::update(w, this.up());
        let me = w.me().idx();
        let Some(tunnels) = Self::getTunnels(w, this.up().idx()) else { return UPDATE_SLEEP_NONE };
        // Each tunnel heals all who are inside, as in the original.
        if tunnels.getContainCount(w) > 0 {
            let frames = data::<TunnelContainModuleData>(w, this.idx()).m_framesForFullHeal;
            w.then(rank::DAMAGE, me, move |w| healInside(w, tunnels.getContainedItemsList(w), frames))
        }
        // check for attacked.
        if let Some(body) = Object::getActiveBody(w, me)
            && w[body].m_lastDamageTimestamp.wrapping_add(w.steps()) > w.getFrame()
            && let Some(attacker) = w.findObjectByID(w[body].m_lastDamageInfo.in_.m_sourceID)
            && Object::getRelationship(w, me, attacker) == Relationship::ENEMIES
        {
            // winner.
            w.then(rank::COUNT, me, move |w| tunnels.updateNemesis(w, attacker))
        }
        UPDATE_SLEEP_NONE
    }

    fn register(w: &mut Now, this: Idx<TunnelContain>) {
        // Added this function to support the sneak attack (which doesn't call onBuildComplete).
        if !std::mem::take(&mut w[this].m_needToRunOnBuildComplete) {
            return;
        }
        let me = owner(w, this.up());
        if let Some(player) = Object::getControllingPlayer(w, me) {
            Tunnels::of(w, player).onTunnelCreated(w, me);
            w[this].m_isCurrentlyRegistered = true
        }
    }
    fn unregister(w: &mut Now, this: Idx<TunnelContain>) {
        let me = owner(w, this.up());
        if w[this].m_isCurrentlyRegistered
            && let Some(player) = Object::getControllingPlayer(w, me)
        {
            Tunnels::of(w, player).onTunnelDestroyed(w, me);
            w[this].m_isCurrentlyRegistered = false
        }
    }
    /// A TunnelContain tells everyone to leave if this is the last tunnel
    fn onSelling(w: &mut Now, this: Idx<OpenContain>) {
        let Some(tunnels) = Self::getTunnels(w, this) else { return };
        // We are the last tunnel, so kick everyone out.  This makes tunnels act like Palace and Bunker rather than killing the occupants as if the last tunnel died.
        if tunnels.get(w).is_some_and(|it| it.m_tunnelCount == 1) {
            // Can't be order to exit, as I have no time to organize their exits. If they don't go right now, I will delete them in a moment
            Contain::removeAllContained(w, this, false)
        }
        // Unregister after the kick out, or else the unregistering will activate a cavein-kill. We need to do this in case someone sells their last two tunnels at the same time.
        Self::unregister(w, of(this))
    }
    fn onCapture(w: &mut Now, this: Idx<TunnelContain>, oldOwner: u8, newOwner: u8) {
        if w[this].m_isCurrentlyRegistered && !RTS::GENERALS() {
            let me = owner(w, this.up());
            let [old, new] = [oldOwner, newOwner].map(|player| Tunnels::of(w, w.the::<PlayerList>().getNthPlayer(player)));
            // One of those who have one net gives it to another: it stays in it, and nobody inside is buried.
            if old != new {
                old.onTunnelDestroyed(w, me);
                new.onTunnelCreated(w, me)
            }
        }
    }
}

/// Of tunnels and caves: he is held no longer, and stands at the door by which he comes out.
pub(crate) fn backIntoWorld(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
    // object is no longer held inside a garrisoned building
    Object_clearDisabled(w, rider, DisabledType::DISABLED_HELD);
    // place the object in the world at position of the container m_object
    PartitionManager_registerObject(w, rider);
    let pos = *w[owner(w, this)].getPosition();
    setPosition(&mut w.be(rider), &pos)
}
