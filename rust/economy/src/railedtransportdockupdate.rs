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

//! Translated to Rust and changed: RailedTransportDockUpdate.cpp: the dock of a train. What drives up to it is pulled inside, and what it has brought is pushed out again, one after the other.

use crate::*;
use ai::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord2D, Coord3D, RTS, sqr};
use math::matrix3d::Matrix3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct RailedTransportDockUpdate : DockUpdate, version 1 {
        /// object docking with us
        m_dockingObjectID: ObjectID = ObjectID::INVALID_ID, save;
        /// when docking, pull object inside this much each frame
        m_pullInsideDistancePerFrame: Real, save;
        /// object that is currently unloading
        m_unloadingObjectID: ObjectID = ObjectID::INVALID_ID, save;
        /// when unloading, push object outside this much frame
        m_pushOutsideDistancePerFrame: Real, save;
        /// count used to govern unloading 1 or all objects
        m_unloadCount: i32 = UNLOAD_ALL, save;
    }
}
class!(RailedTransportDockUpdate = classes::RAILED_TRANSPORT_DOCK_UPDATE, shared, is DockUpdate UpdateModule BehaviorModule);

const UNLOAD_ALL: i32 = -1;
/// So near to the middle of the train he is inside, and so near to the exit outside.
const INSIDE: Real = 6.0;
const OUTSIDE: Real = 3.0;

impl RailedTransportDockUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        loadPostProcess: Some(loadPostProcessDock),
        dock: Some(&DockInterface {
            action: |w, this, docker, _| Self::action(w, this.cast(), docker),
            // we have additional requirements, we are a transporting dock so we can't be full
            isClearToEnter: |w, this, docker| {
                let contain = w[buildingOf(w, this.up())].m_contain;
                (DOCK.isClearToEnter)(w, this, docker) && contain.is_none_or(|contain| ContainModuleInterface::isValidContainerFor(w, contain, docker, true))
            },
            ..DOCK
        }),
        ..ModuleClass::of::<Self>()
    };

    /// getRailedTransportDockUpdateInterface, as its train finds it
    pub fn of(w: &W, object: Obj) -> Option<Idx<RailedTransportDockUpdate>> {
        w[object].m_behaviors.iter().find_map(|module| module.down())
    }
    /// Is anything currently loading or unloading
    pub fn isLoadingOrUnloading(&self) -> bool {
        self.m_unloadingObjectID != ObjectID::INVALID_ID || self.m_dockingObjectID != ObjectID::INVALID_ID
    }

    fn update(w: &mut W, this: Mine<RailedTransportDockUpdate>) -> SleepTime {
        updateDock(w, this.up());
        if w[this].isLoadingOrUnloading() {
            let me = w.me().idx();
            w.then(rank::CONTAIN, me, move |w| {
                Self::doPullInDocking(w, this.idx());
                Self::doPushOutDocking(w, this.idx())
            })
        }
        UPDATE_SLEEP_NONE
    }
    /// The dock action callback, return false when done docking
    fn action(w: &mut Now, this: Idx<RailedTransportDockUpdate>, docker: Obj) -> bool {
        // set this object as docking with us if not already done so
        let id = w.getID(docker);
        if w[this].m_dockingObjectID == id {
            return true;
        }
        // given the amount of time we want it to take to "pull" the object inside, figure out how much distance it should traverse towards our center every frame
        let us = buildingOf(w, this.up());
        let v = *w[us].getPosition() - *w[docker].getPosition();
        let (mag, d) = (v.length(), data::<RailedTransportDockUpdateModuleData>(w, this));
        // Are we close enough to even be able to get sucked in?
        if !RTS::GENERALS() && mag > d.m_toleranceDistance {
            return true;
        }
        w[this].m_dockingObjectID = id;
        // don't let the user interact with this object anymore
        GameLogic_deselectObject(w, docker);
        w[docker].setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, true);
        // hold the object so physics doesn't mess with it anymore
        Object_setDisabledUntil(w, docker, DisabledType::DISABLED_HELD, UPDATE_SLEEP_FOREVER);
        // now that we know how far we must go, now much distance should we travel every frame
        w[this].m_pullInsideDistancePerFrame = mag / d.m_pullInsideDurationInFrames as Real;
        // orient docker so its facing toward the transport
        setOrientation(&mut w.be(docker), Coord2D { x: v.x, y: v.y }.toAngle());
        true
    }
    /// One step along the ground. He is seen to walk or drive, although it isn't moving in the traditional sense, but we don't want them to slide into the transport and look wierd
    fn push(w: &mut Now, it: Obj, to: &Coord3D, distance: Real, z: Option<Real>) -> Coord3D {
        let from = *w[it].getPosition();
        let mut v = *to - from;
        v.normalize();
        let at = Coord3D { x: v.x * distance + from.x, y: v.y * distance + from.y, z: z.unwrap_or(from.z) };
        setPosition(&mut w.be(it), &at);
        w[it].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_MOVING, true);
        at
    }
    fn stop(w: &mut Now, it: Obj) {
        w[it].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_MOVING, false);
        AIUpdateInterface_aiIdle(w, it, CommandSourceType::CMD_FROM_AI)
    }
    /// If we have an object recorded as currently docking with us, pull that object inside and when it is inside, contain it. Typically those objects can only drive on land and have a hard time driving "inside" the railed transport.
    fn doPullInDocking(w: &mut Now, this: Idx<RailedTransportDockUpdate>) {
        if w[this].m_dockingObjectID == ObjectID::INVALID_ID {
            return;
        }
        let us = buildingOf(w, this.up());
        let Some(docker) = w.findObjectByID(w[this].m_dockingObjectID) else {
            w[this].m_dockingObjectID = ObjectID::INVALID_ID;
            return;
        };
        let (dockPos, distance) = (*w[us].getPosition(), w[this].m_pullInsideDistancePerFrame);
        Self::push(w, docker, &dockPos, distance, None);
        // if we're at the destination then stop and put is inside the dock object
        if getDistanceSquared(w, docker, us, DistanceCalculationType::FROM_CENTER_2D) <= sqr(INSIDE) {
            // the object is now no longer "moving", and the dock action is over
            DockInterface::cancelDock(w, this.up(), docker);
            Self::stop(w, docker);
            // put object inside us
            if let Some(contain) = w[us].m_contain {
                ContainModuleInterface::addToContain(w, contain, docker)
            }
            w[this].m_dockingObjectID = ObjectID::INVALID_ID
        }
    }
    /// If we have an object recorded as being pushed out of us then do that here
    fn doPushOutDocking(w: &mut Now, this: Idx<RailedTransportDockUpdate>) {
        if w[this].m_unloadingObjectID == ObjectID::INVALID_ID {
            return;
        }
        // if unloader is not found (like they got destroyed) unload the next object inside
        let Some(unloader) = w.findObjectByID(w[this].m_unloadingObjectID) else { return Self::unloadNext(w, this) };
        // get the destination point as the DOCKEND
        let mut destPos = DockInterface::getExitPosition(w, this.up(), unloader);
        destPos.z = getGroundHeight(w, destPos.x, destPos.y);
        let distance = w[this].m_pushOutsideDistancePerFrame;
        let at = Self::push(w, unloader, &destPos, distance, Some(destPos.z));
        // if we're at the destination then stop and unload the next object if present
        if (destPos - at).lengthSqr() > sqr(OUTSIDE) {
            return;
        }
        Self::stop(w, unloader);
        // clear the held status from this unloading object, and it can be selected by the player again
        Object_clearDisabled(w, unloader, DisabledType::DISABLED_HELD);
        w[unloader].setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, false);
        // tell the unloader to move to one of the dock positions and out of the way. The original does not ask whether there is such a bone.
        let us = buildingOf(w, this.up());
        let bone = Object::getPristineBonePosition(w, us, b"DOCKWAITING07").unwrap_or_default();
        let to = Matrix3D::Transform_Vector(w[us].getTransformMatrix(), &vector(&bone));
        if let Some(ai) = w[unloader].m_ai {
            let mut w = w.be(unloader);
            let ai = w.mine(ai);
            AIUpdateInterface::aiMoveToPosition(&mut w, ai, &Coord3D { x: to.X, y: to.Y, z: to.Z }, CommandSourceType::CMD_FROM_AI)
        }
        // unload the next object
        Self::unloadNext(w, this)
    }

    /// Start the unload process
    pub fn unloadAll(w: &mut Now, this: Idx<RailedTransportDockUpdate>) {
        // sanity, if we're already unloading, ignore this command and just allow us to finish
        if w[this].m_unloadingObjectID == ObjectID::INVALID_ID {
            w[this].m_unloadCount = UNLOAD_ALL;
            Self::unloadNext(w, this)
        }
    }
    /// Start the next object contained by us as "unloading and coming out"
    fn unloadNext(w: &mut Now, this: Idx<RailedTransportDockUpdate>) {
        // by default, setup our unloading process to be done with no objects being considered
        w[this].m_unloadingObjectID = ObjectID::INVALID_ID;
        // if our unload count is zero we can't unload any more until we receive a command to unload another one or everything we've got
        let us = buildingOf(w, this.up());
        let Some(contain) = w[us].m_contain.filter(|_| w[this].m_unloadCount != 0) else { return };
        // get the first contained object
        let Some(unloader) = ContainModuleInterface::getContainedItemsList(w, contain).first().copied() else { return };
        // remove us from the container
        ContainModuleInterface::removeFromContain(w, contain, unloader, false);
        // set position of the loader to our position, and orient it to the same angle as us so we can drive out the front
        let (pos, angle) = (*w[us].getPosition(), w[us].getOrientation());
        {
            let mut him = w.be(unloader);
            setPosition(&mut him, &pos);
            setOrientation(&mut him, angle)
        }
        // mark us as HELD so physics or anything else can't mess with our position
        Object_setDisabledUntil(w, unloader, DisabledType::DISABLED_HELD, UPDATE_SLEEP_FOREVER);
        if !w[this].m_positionsLoaded {
            loadDockPositions(w, this.up())
        }
        // how far is it from our current position to the dock position, that is where we came in at the DOCKEND point
        let mag = (DockInterface::getExitPosition(w, this.up(), unloader) - *w[unloader].getPosition()).length();
        let (id, frames) = (w.getID(unloader), data::<RailedTransportDockUpdateModuleData>(w, this).m_pushOutsideDurationInFrames);
        let it = &mut w[this];
        it.m_pushOutsideDistancePerFrame = mag / frames as Real;
        it.m_unloadingObjectID = id;
        // we've now used an unload (if we're keeping count for single exits)
        if it.m_unloadCount != UNLOAD_ALL {
            it.m_unloadCount -= 1
        }
    }
}
