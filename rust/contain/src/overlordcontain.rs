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

//! Translated to Rust and changed: OverlordContain.cpp: a tank with something on its back. Contain module that acts as transport normally, but when full it redirects queries to the first passenger: with a bunker on it it answers as
//! the bunker does. So whoever asks the class itself, and not for what it answers, has to say `OpenContain::` or `TransportContain::`.

use crate::opencontain::{of, owner};
use crate::others::*;
use crate::*;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;

use ContainModuleInterface as Contain;

fields! {
    #[derive(Clone)]
    pub struct OverlordContain : TransportContain, version 1 {
        m_redirectionActivated: bool, save;
    }
}
class!(OverlordContain = classes::OVERLORD_CONTAIN, shared, is TransportContain OpenContain UpdateModule BehaviorModule);

impl OverlordContain {
    pub const MODULE: ModuleClass = ModuleClass {
        // In Generals a transport gets its passengers with its first update.
        onObjectCreated: Some(|w, this| {
            if !RTS::GENERALS() {
                let this = own::<Self>(this);
                createPayload(w, this.up(), &data::<OverlordContainModuleData>(w, this).m_payloadTemplateNameData)
            }
        }),
        onDelete: Some(|w, this| Self::onDelete(w, own(this))),
        onDie: Some(|w, this, damageInfo| Self::onDie(w, own(this), damageInfo)),
        // I can't use any convienience functions, as they will all get routed to the bunker I may carry. I want just me. Oh, and I don't want this function trying to do death.  That is more complicated and will be handled on my death.
        onBodyDamageStateChange: Some(|w, this, _, _, newState| {
            if let [myGuy] = w[own::<OpenContain>(this)].m_containList[..]
                && newState != BodyDamageType::BODY_RUBBLE
            {
                setDamageState(w, myGuy, newState)
            }
        }),
        // Need to capture our specific rider.  He will then kick passengers out if he is a Transport
        onCapture: Some(|w, this, _, newOwner| {
            if let Some(myGuy) = OpenContain::getFirstContained(w, own(this)) {
                giveTo(w, myGuy, newOwner)
            }
        }),
        contain: Some(&Self::CONTAIN),
        ..ModuleClass::of::<Self>()
    };
    const CONTAIN: Contain = Contain {
        isBustable: |_, _| false,
        isSpecialOverlordStyleContainer: |_, _| true,
        isGarrisonable: |w, this| Self::getRedirectedContain(w, this).is_some_and(|it| Contain::isGarrisonable(w, it)),
        // The bunker may want to, but we certainly don't
        isKickOutOnCapture: |w, this| Self::getRedirectedContain(w, this).is_some_and(|it| Contain::isKickOutOnCapture(w, it)),
        // All of this redirection stuff makes it so that while I am normally a transport for Overlord subObjects, once I have a passenger, _I_ become a transport of their type. So, the answer to this question depends on if it is my
        // passenger asking, or theirs.
        isEnclosingContainerFor: |w, this, obj| OpenContain::getFirstContained(w, this) != Some(obj),
        isValidContainerFor: |w, this, obj, checkCapacity| match Self::getRedirectedContain(w, this) {
            None => TransportContain::isValidContainerFor(w, this, obj, checkCapacity),
            Some(it) => Contain::isValidContainerFor(w, it, obj, checkCapacity),
        },
        isPassengerAllowedToFire: |w, this, who| {
            if RTS::GENERALS() {
                return TransportContain::isPassengerAllowedToFire(w, this, who);
            }
            // only allow infantry, and turrets and such.  no vehicles.
            let may = |who: Obj| Object::isKindOf(w, who, KindOfType::KINDOF_INFANTRY) || Object::isKindOf(w, who, KindOfType::KINDOF_PORTABLE_STRUCTURE);
            // nested containment voids firing, always
            who.is_none_or(may) && w[owner(w, this)].m_containedBy.is_none() && TransportContain::isPassengerAllowedToFire(w, this, None)
        },
        getContainedItemsList: |w, this| match Self::getRedirectedContain(w, this) {
            None => w[this].m_containList.clone(),
            Some(it) => Contain::getContainedItemsList(w, it),
        },
        getContainCount: |w, this| match Self::getRedirectedContain(w, this) {
            None => w[this].getContainCount(),
            Some(it) => Contain::getContainCount(w, it),
        },
        getContainMax: |w, this| match Self::getRedirectedContain(w, this) {
            None => (TransportContain::CONTAIN.getContainMax)(w, this),
            Some(it) => Contain::getContainMax(w, it),
        },
        friend_getRider: OpenContain::getFirstContained,
        addToContain: |w, this, obj| match Self::getRedirectedContain(w, this) {
            None => OpenContain::addToContain(w, this, obj),
            Some(it) => Contain::addToContain(w, it, obj),
        },
        removeFromContain: |w, this, obj, exposeStealthUnits| match Self::getRedirectedContain(w, this) {
            None => OpenContain::removeFromContain(w, this, obj, exposeStealthUnits),
            Some(it) => Contain::removeFromContain(w, it, obj, exposeStealthUnits),
        },
        removeAllContained: |w, this, exposeStealthUnits| match Self::getRedirectedContain(w, this) {
            None => OpenContain::removeAllContained(w, this, exposeStealthUnits),
            Some(it) => {
                for obj in Contain::getContainedItemsList(w, it) {
                    Contain::removeFromContain(w, it, obj, exposeStealthUnits)
                }
            }
        },
        // This is a game call meant to clear actual passengers.  We don't want it to kill our turret.  That'd be wierd.
        killAllContained: |w, this| {
            if let Some(it) = Self::getRedirectedContain(w, this) {
                Contain::killAllContained(w, it)
            }
        },
        onContaining: Self::onContaining,
        onRemoving: |w, this, obj| match Self::getRedirectedContain(w, this) {
            None => TransportContain::onRemoving(w, this, obj),
            Some(it) => {
                OpenContain::onRemoving(w, this, obj);
                Contain::onRemoving(w, it, obj)
            }
        },
        ..TransportContain::CONTAIN
    };

    /// An empty overlord is a conatiner, but a full one redirects calls to its passengers. If this returns None, we are either empty or carrying a non container.
    /// Shut off early to allow death to happen without my bunker having trouble finding me to say goodbye as messages get sucked up the pipe to him.
    fn getRedirectedContain(w: &W, this: Idx<OpenContain>) -> Option<Idx<OpenContain>> {
        let myGuy = OpenContain::getFirstContained(w, this).filter(|_| w[of::<Self>(this)].m_redirectionActivated)?;
        w[myGuy].m_contain
    }
    /// Everything is fine if I am empty or carrying a regular guy.  If I have a redirected contain set up, then I need to handle the order of death explicitly, or things will become confused when I stop redirecting in the middle of the
    /// process.  Or I will get confused as my commands get sucked up the pipe.
    fn onDie(w: &mut Now, this: Idx<OverlordContain>, damageInfo: &DamageInfo) {
        if Self::getRedirectedContain(w, this.up()).is_some() {
            w[this].m_redirectionActivated = false;
            if let Some(myGuy) = OpenContain::getFirstContained(w, this.up()) {
                Object_kill(w, myGuy)
            }
        }
        OpenContain::onDie(w, this.up(), damageInfo)
    }
    /// Last possible moment cleanup. Without my throwing the redirect switch, teardown deletion will get confused
    fn onDelete(w: &mut Now, this: Idx<OverlordContain>) {
        if let Some(it) = Self::getRedirectedContain(w, this.up()) {
            Contain::removeAllContained(w, it, false);
            w[this].m_redirectionActivated = false;
            OpenContain::removeAllContained(w, this.up(), false)
        }
        OpenContain::onDelete(w, this.up())
    }
    fn onContaining(w: &mut Now, this: Idx<OpenContain>, obj: Obj) {
        // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
        if let Some(it) = Self::getRedirectedContain(w, this) {
            OpenContain::onContaining(w, this, obj);
            return Contain::onContaining(w, it, obj);
        }
        TransportContain::onContaining(w, this, obj);
        if RTS::GENERALS() {
            w[of::<Self>(this)].m_redirectionActivated = true
        } else if Object::isKindOf(w, obj, KindOfType::KINDOF_PORTABLE_STRUCTURE) {
            w[of::<Self>(this)].m_redirectionActivated = true; // Am now carrying something
            let me = owner(w, this);
            // And this contain style explicitly sucks XP from our little friend.
            if data::<OverlordContainModuleData>(w, this).m_experienceSinkForRider {
                w[obj].m_experienceTracker.m_experienceSink = w.getID(me)
            }
            hideWith(w, me, obj)
        }
    }
}

/// Any number of different passengers can be loaded here at init time: of an Overlord and of a Helix, with the team of the whole
pub(crate) fn createPayload(w: &mut Now, this: Idx<TransportContain>, names: &[AsciiString]) {
    let object = owner(w, this.up());
    if let Some(contain) = w[object].m_contain {
        let (templates, team) = (names.iter().filter_map(|name| findTemplate(w, name)).collect::<Vec<_>>(), w[object].m_team);
        loadAll(w, contain, templates.into_iter(), team);
        // This happens before it has a picture, so it does not look loaded.
        w[object].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_LOADED, false)
    }
    w[this].m_payloadCreated = true
}
/// What is on the back of somebody who hides can hide too. note to anyone... once stealth is granted to this gattlingcannon ( or such ) let its own stealthupdate govern the allowedtostealth cases. a portable structure never gets removed, so...
pub(crate) fn hideWith(w: &mut Now, me: Obj, obj: Obj) {
    if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && w[obj].m_stealth.is_some() {
        StealthUpdate_receiveGrant(w, obj, true, 0)
    }
}
/// setTeam(newOwner->getDefaultTeam())
pub(crate) fn giveTo(w: &mut Now, it: Obj, newOwner: u8) {
    let team = w[w.the::<PlayerList>().getNthPlayer(newOwner)].m_defaultTeam;
    Object_setTeam(w, it, team)
}
