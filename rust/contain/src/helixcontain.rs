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

//! Translated to Rust and changed: HelixContain.cpp: a helicopter that carries people, and one portable structure on it, which is not in the list of what it contains.

use crate::opencontain::{of, owner};
use crate::overlordcontain::{createPayload, giveTo, hideWith};
use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

use ContainModuleInterface as Contain;

fields! {
    #[derive(Clone)]
    pub struct HelixContain : TransportContain, state {
        m_portableStructureID: ObjectID = ObjectID::INVALID_ID, state;
    }
}
impl Snapshot for HelixContain {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        // Before its base, in the C++ too
        if xferVersion(xfer, 2)? >= 2 {
            self.m_portableStructureID.xfer(xfer)?
        }
        self.base.xfer(xfer)
    }
}
class!(HelixContain = classes::HELIX_CONTAIN, shared, is TransportContain OpenContain UpdateModule BehaviorModule);

/// How far above its middle the people sit
const SEATS: Real = 8.0;

impl HelixContain {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        onObjectCreated: Some(|w, this| {
            let this = own::<Self>(this);
            createPayload(w, this.up(), &data::<HelixContainModuleData>(w, this).m_payloadTemplateNameData)
        }),
        onDelete: Some(|w, this| {
            if let Some(portable) = Self::getPortableStructure(w, own(this)) {
                TheGameLogic_destroyObject(w, portable)
            }
            OpenContain::onDelete(w, own(this))
        }),
        onDie: Some(|w, this, damageInfo| {
            if let Some(portable) = Self::getPortableStructure(w, own(this)) {
                Object_kill(w, portable)
            }
            OpenContain::onDie(w, own(this), damageInfo)
        }),
        // Need to apply state change to the portable structure
        onBodyDamageStateChange: Some(|w, this, _, _, newState| {
            if newState != BodyDamageType::BODY_RUBBLE
                && let Some(portable) = Self::getPortableStructure(w, own(this))
            {
                setDamageState(w, portable, newState)
            }
        }),
        // Need to setteam() the portable structure, that's all;
        onCapture: Some(|w, this, _, newOwner| {
            if let Some(portable) = Self::getPortableStructure(w, own(this)) {
                giveTo(w, portable, newOwner)
            }
        }),
        contain: Some(&Self::CONTAIN),
        ..ModuleClass::of::<Self>()
    };
    const CONTAIN: Contain = Contain {
        isSpecialOverlordStyleContainer: |_, _| true,
        isEnclosingContainerFor: |w, this, obj| Self::getPortableStructure(w, of(this)) != Some(obj),
        isValidContainerFor: |w, this, obj, checkCapacity| {
            let isFree = w[of::<Self>(this)].m_portableStructureID == ObjectID::INVALID_ID;
            isFree && Object::isKindOf(w, obj, KindOfType::KINDOF_PORTABLE_STRUCTURE) || TransportContain::isValidContainerFor(w, this, obj, checkCapacity)
        },
        // WHETHER WE ARE ALLOWED TO FIRE DEPENDS ON WHO WE ARE. PASSENGERS (PROPER) MAY ONLY IF THE FLAG IS TRUE. RIDERS ARE ALWAYS ALLOWED TO FIRE (GATTLING CANNONS)
        isPassengerAllowedToFire: |w, this, who| {
            // nested containment voids firing, always
            w[owner(w, this)].m_containedBy.is_none()
                && who.is_some_and(|who| {
                    Self::getPortableStructure(w, of(this)) == Some(who)
                        || Object::isKindOf(w, who, KindOfType::KINDOF_INFANTRY) && TransportContain::isPassengerAllowedToFire(w, this, Some(who))
                })
        },
        friend_getRider: |w, this| Self::getPortableStructure(w, of(this)),
        addToContain: |w, this, obj| {
            // As in the reference, without the search for an earlier portable structure to destroy: there is none when the ID is INVALID_ID.
            if Object::isKindOf(w, obj, KindOfType::KINDOF_PORTABLE_STRUCTURE) && w[of::<Self>(this)].m_portableStructureID == ObjectID::INVALID_ID {
                let me = owner(w, this);
                w[of::<Self>(this)].m_portableStructureID = w.getID(obj);
                // A closed fault: the helicopter learns nothing from what its gun kills, and a tank does.
                if w.isOptimized() {
                    w[obj].m_experienceTracker.m_experienceSink = w.getID(me)
                }
                w[obj].m_containedBy = Some(me) // fool portable into thinking my object is his container
            } else {
                OpenContain::addToContain(w, this, obj)
            }
        },
        removeFromContain: |w, this, obj, exposeStealthUnits| {
            if Self::getPortableStructure(w, of(this)) == Some(obj) {
                w[of::<Self>(this)].m_portableStructureID = ObjectID::INVALID_ID;
                if w.isOptimized() {
                    w[obj].m_experienceTracker.m_experienceSink = ObjectID::INVALID_ID
                }
            } else {
                OpenContain::removeFromContain(w, this, obj, exposeStealthUnits)
            }
        },
        redeployOccupants: |w, this| {
            let pos = *w[owner(w, this)].getPosition();
            for rider in w[this].m_containList.clone() {
                setPosition(&mut w.be(rider), &Coord3D { z: pos.z + SEATS, ..pos })
            }
        },
        onContaining: |w, this, obj| {
            // extend base class
            TransportContain::onContaining(w, this, obj);
            // give the object a garrisoned version of its weapon
            Object_setWeaponBonusCondition(w, obj, WeaponBonusConditionType::WEAPONBONUSCONDITION_GARRISONED, true);
            hold(w, obj);
            if Object::isKindOf(w, obj, KindOfType::KINDOF_PORTABLE_STRUCTURE) {
                hideWith(w, owner(w, this), obj)
            }
        },
        onRemoving: |w, this, obj| {
            // extend base class
            TransportContain::onRemoving(w, this, obj);
            // give the object back a regular weapon
            Object_setWeaponBonusCondition(w, obj, WeaponBonusConditionType::WEAPONBONUSCONDITION_GARRISONED, false);
            Object_clearDisabled(w, obj, DisabledType::DISABLED_HELD);
        },
        ..TransportContain::CONTAIN
    };

    fn getPortableStructure(w: &W, this: Idx<HelixContain>) -> Option<Obj> {
        w.findObjectByID(w[this].m_portableStructureID)
    }
    fn update(w: &mut W, this: Mine<HelixContain>) -> SleepTime {
        if let Some(portable) = Self::getPortableStructure(w, this.idx()) {
            let me = w.me().idx();
            w.then(rank::CONTAIN, portable, move |w| {
                let (pos, angle, mut w) = (*w[me].getPosition(), w[me].getOrientation(), w.be(portable));
                setPosition(&mut w, &pos);
                setOrientation(&mut w, angle)
            })
        }
        TransportContain::update(w, this.up()); // extend base
        UPDATE_SLEEP_NONE
    }
}
