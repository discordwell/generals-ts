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

//! Translated to Rust and changed: DeliverPayloadAIUpdate.cpp and DeliverPayloadAIUpdate.h, and of ObjectCreationList.cpp the nugget that calls it: a plane that comes over the edge of the map, lets go what it carries, and goes.

use crate::findThing;
use ai::*;
use damage::SpecialPowerCompletionDie;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, PI, RTS, sqr};
use math::matrix3d::Matrix3D;
use math::real::toInt;
use math::trig::{Cos, Sin, Sqrt};
use math::wwmath::WWMath;
use moving::{LocomotorMembers, PhysicsBehaviorMembers};
use object::*;
use powers::GenerateMinefieldBehavior;
use rules::DeliverPayloadNugget;
use text::AsciiString;
use weapons::{ObjectWeapons, SmartBombTargetHomingUpdate};
use xfer::{Saved, Snapshot, Xfer, ofGame, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct DeliverPayloadData, state {
        /// Where the payload is created (offset by current bone number 01-xx)
        m_visibleDropBoneName: AsciiString, state;
        /// Visible subobject to show or hide (offset by current drop number 01-xx)
        m_visibleSubObjectName: AsciiString, state;
        m_visiblePayloadTemplateName: AsciiString, state;
        m_distToTarget: Real, state;
        m_preOpenDistance: Real, state;
        m_maxAttempts: i32 = 1, state;
        m_dropOffset: Coord3D, state;
        m_dropVariance: Coord3D, state;
        m_dropDelay: u32, state;
        m_fireWeapon: bool, state;
        m_selfDestructObject: bool, state;
        /// The number of visible bones to process.
        m_visibleNumBones: i32, state;
        m_diveStartDistance: Real, state;
        m_diveEndDistance: Real, state;
        m_strafingWeaponSlot: WeaponSlotType = WeaponSlotType(-1), state;
        m_visibleItemsDroppedPerInterval: i32, state;
        m_inheritTransportVelocity: bool, state;
        /// Instead of parachuting to below the point of exit, go ahead and bunch up on the target
        m_isParachuteDirectly: bool, state;
        m_exitPitchRate: Real, state;
        m_strafeFX: FXListRef, state;
        m_strafeLength: Real, state;
        m_visiblePayloadWeaponTemplate: WeaponTemplateRef, state;
        m_deliveryDecalTemplate: RadiusDecalTemplate, state;
        m_deliveryDecalRadius: Real, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct DeliverPayloadStateMachine : StateMachine, state {
        /// DeliveringState's
        m_dropDelayLeft: u32, state;
        m_didOpen: bool, state;
        /// ConsiderNewApproachState's
        m_numberEntriesToState: i32, state;
        /// RecoverFromOffMapState's
        m_reEntryFrame: u32, state;
        /// HeadOffMapState's. The original does not save it, so who turns after loading blows up.
        m_facingDirectionUponDelivery: Coord3D, state;
    }
}
impl Snapshot for DeliverPayloadStateMachine {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        let (dropDelayLeft, didOpen, entries, reEntryFrame) =
            (&mut self.m_dropDelayLeft, &mut self.m_didOpen, &mut self.m_numberEntriesToState, &mut self.m_reEntryFrame);
        self.base.xferWith(xfer, |state, xfer| {
            xferVersion(xfer, 1)?;
            match state as i32 {
                DELIVERING => {
                    dropDelayLeft.xfer(xfer)?;
                    didOpen.xfer(xfer)
                }
                CONSIDER_NEW_APPROACH => entries.xfer(xfer),
                RECOVER_FROM_OFF_MAP => reEntryFrame.xfer(xfer),
                _ => Ok(()),
            }
        })
    }
}
fields! {
    #[derive(Clone)]
    pub struct DeliverPayloadAIUpdate : AIUpdateInterface, state {
        /// Where I plan to deliver my little friends, if obj is null
        m_targetPos: Coord3D, state;
        /// Where I am moving to.
        m_moveToPos: Coord3D, state;
        m_visibleItemsDelivered: i32, state;
        m_diveState: DeliverPayloadAIUpdate_DiveState = DeliverPayloadAIUpdate_DiveState::DIVESTATE_PREDIVE, state;
        m_deliveryDecal: RadiusDecal, state;
        m_freeToExit: bool, state;
        m_acceptingCommands: bool = true, state;
        m_previousDistanceSqr: Real, state;
        /// Controls my special logic
        m_deliverPayloadStateMachine: Option<DeliverPayloadStateMachine>, state;
        m_data: DeliverPayloadData, state;
    }
}
impl Snapshot for DeliverPayloadAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, ofGame(5, 3))?;
        self.base.xfer(xfer)?;
        self.m_targetPos.xfer(xfer)?;
        self.m_moveToPos.xfer(xfer)?;
        self.m_visibleItemsDelivered.xfer(xfer)?;
        self.m_diveState.xfer(xfer)?;
        let data = &mut self.m_data;
        data.m_visibleDropBoneName.xfer(xfer)?;
        data.m_visibleSubObjectName.xfer(xfer)?;
        data.m_visiblePayloadTemplateName.xfer(xfer)?;
        data.m_distToTarget.xfer(xfer)?;
        if version >= 5 {
            data.m_preOpenDistance.xfer(xfer)?
        }
        data.m_maxAttempts.xfer(xfer)?;
        data.m_dropOffset.xfer(xfer)?;
        data.m_dropVariance.xfer(xfer)?;
        data.m_dropDelay.xfer(xfer)?;
        data.m_fireWeapon.xfer(xfer)?;
        data.m_selfDestructObject.xfer(xfer)?;
        data.m_visibleNumBones.xfer(xfer)?;
        data.m_diveStartDistance.xfer(xfer)?;
        data.m_diveEndDistance.xfer(xfer)?;
        data.m_strafingWeaponSlot.xfer(xfer)?;
        data.m_visibleItemsDroppedPerInterval.xfer(xfer)?;
        data.m_inheritTransportVelocity.xfer(xfer)?;
        data.m_isParachuteDirectly.xfer(xfer)?;
        data.m_exitPitchRate.xfer(xfer)?;
        data.m_strafeLength.xfer(xfer)?;
        data.m_visiblePayloadWeaponTemplate.xfer(xfer)?;
        data.m_deliveryDecalTemplate.xfer(xfer)?;
        data.m_deliveryDecalRadius.xfer(xfer)?;
        xfer::present(&mut self.m_deliverPayloadStateMachine, xfer)?;
        Snapshot::xfer(&mut self.m_deliveryDecal, xfer)?;
        if version >= 2 {
            self.m_freeToExit.xfer(xfer)?
        }
        if version >= 3 {
            self.m_acceptingCommands.xfer(xfer)?
        }
        if version >= 4 { self.m_previousDistanceSqr.xfer(xfer) } else { Ok(()) }
    }
}
class!(DeliverPayloadAIUpdate = classes::DELIVER_PAYLOAD_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

type Plane = Mine<DeliverPayloadAIUpdate>;
type Own = State<DeliverPayloadAIUpdate>;
const AI: CommandSourceType = CommandSourceType::CMD_FROM_AI;
const DECAL: u8 = 0;

/// What the nugget says, or the module of a plane that a script sends.
impl From<&rules::DeliverPayloadData> for DeliverPayloadData {
    fn from(that: &rules::DeliverPayloadData) -> Self {
        macro_rules! same {
            ($($field:ident)*) => { DeliverPayloadData { $($field: that.$field.clone()),* } };
        }
        same!(m_visibleDropBoneName m_visibleSubObjectName m_visiblePayloadTemplateName m_distToTarget m_preOpenDistance m_maxAttempts m_dropOffset m_dropVariance
            m_dropDelay m_fireWeapon m_selfDestructObject m_visibleNumBones m_diveStartDistance m_diveEndDistance m_strafingWeaponSlot
            m_visibleItemsDroppedPerInterval m_inheritTransportVelocity m_isParachuteDirectly m_exitPitchRate m_strafeFX m_strafeLength
            m_visiblePayloadWeaponTemplate m_deliveryDecalTemplate m_deliveryDecalRadius)
    }
}

fn machineOf<'a>(w: &'a mut W, this: Plane) -> &'a mut DeliverPayloadStateMachine {
    w[this].m_deliverPayloadStateMachine.as_mut().unwrap()
}
fn setLocomotorFlag(w: &mut W, this: Plane, flag: Locomotor_LocoFlag, set: bool) {
    AIUpdateInterface::withCurLocomotor(w, this.up(), |loco, _| loco.setFlag(flag, set));
}
fn setDoor(w: &mut W, isOpening: bool) {
    // for now, this assumes at most one door
    let (me, [opening, closing]) = (w.me(), [ModelConditionFlagType::MODELCONDITION_DOOR_1_OPENING, ModelConditionFlagType::MODELCONDITION_DOOR_1_CLOSING]);
    let shown = &mut w[me].m_modelCondition;
    shown.set(opening, isOpening);
    shown.set(closing, !isOpening)
}
fn unitSoundOf(w: &W, name: &str) -> Option<AsciiString> {
    Object::getTemplate(w, w.me().idx()).getPerUnitSound(name.as_bytes()).filter(|it| !it.is_empty()).cloned()
}

/// Approaching the drop zone
mod approach {
    use super::*;

    /// Give the move command
    pub fn onEnter(w: &mut W, this: Plane) -> StateReturn {
        if w[this].m_isAiDead {
            return Failure;
        }
        let to = w[this].m_moveToPos;
        AIUpdateInterface::aiMoveToPosition(w, this.up(), &to, AI);
        Continue
    }
    pub fn update(w: &mut W, this: Plane) -> StateReturn {
        if w[this].m_isAiDead {
            return Failure;
        }
        if DeliverPayloadAIUpdate::isCloseEnoughToTarget(w, this) {
            return Success;
        }
        if !w[this].isInState(AIStateType::AI_MOVE_TO) {
            // Because something outside us has told us to IDLE, so geez, ignore it and try our approach again
            if !RTS::GENERALS() && w[this].isInState(AIStateType::AI_IDLE) {
                return Failure;
            }
            return onEnter(w, this);
        }
        Continue
    }
}

/// Kickin' stuff out the door
mod delivering {
    use super::*;

    /// Open the pod bay doors, Hal
    pub fn onEnter(w: &mut W, this: Plane) -> StateReturn {
        setDoor(w, true);
        let m_doorDelay = data::<DeliverPayloadAIUpdateModuleData>(w, this.idx()).m_doorDelay;
        let wait = andOneFrame(w, m_doorDelay);
        let machine = machineOf(w, this);
        (machine.m_dropDelayLeft, machine.m_didOpen) = (wait, false);
        Continue
    }
    /// Kick a dude out every so often
    pub fn update(w: &mut W, this: Plane) -> StateReturn {
        let me = w.me().idx();
        // The original counts down to 0 and lets the next one go in the frame behind it, so from one to the next it takes a frame more than it says.
        let m_dropDelay = andOneFrame(w, w[this].m_data.m_dropDelay);
        let machine = machineOf(w, this);
        if machine.m_dropDelayLeft > 0 {
            machine.m_dropDelayLeft -= 1;
            return Continue;
        }
        (machine.m_dropDelayLeft, machine.m_didOpen) = (m_dropDelay, true);
        w[this].m_freeToExit = true;
        if !DeliverPayloadAIUpdate::isCloseEnoughToTarget(w, this) {
            return Failure;
        }
        let items = w[me].m_contain.map_or(Vec::new(), |contain| ContainModuleInterface::getContainedItemsList(w, contain));
        let (delivered, all) = (w[this].m_visibleItemsDelivered, w[this].m_data.m_visibleNumBones);
        if items.is_empty() && delivered == all {
            // We are out of payload to drop AND our visible payload is empty. It's possible for deliverers to have one or the other or even both.
            return Success;
        }
        let it = this.idx();
        // While there is visible payload left, the list can be empty. The C++ takes its first item all the same: NULL, and without a weapon to fire that ends the game.
        if let Some(&item) = items.first() {
            w.then(rank::CONTAIN, item, move |w| letGo(w, me, it, item))
        }
        // Handle visible payload delivery.
        let last = all.min(delivered + w[this].m_data.m_visibleItemsDroppedPerInterval);
        if delivered < last {
            w[this].m_visibleItemsDelivered = last;
            DeliverPayloadAIUpdate::showPayload(w, this, delivered..last, false);
            w.then(rank::MAKE, me, move |w| {
                for number in delivered + 1..=last {
                    dropVisible(w, me, it, number)
                }
            })
        }
        Continue
    }

    /// One of those inside
    fn letGo(w: &mut Now, me: Obj, this: Idx<DeliverPayloadAIUpdate>, item: Obj) {
        let (d, m_targetPos, m_moveToPos) = (w[this].m_data.clone(), w[this].m_targetPos, w[this].m_moveToPos);
        if d.m_fireWeapon {
            let pos = m_targetPos + d.m_dropOffset;
            Object::fireCurrentWeapon(&mut w.be(me), Target::Pos(pos));
            TheGameLogic_destroyObject(w, item);
            return;
        }
        tellAI(w, item, |w, ai| AIUpdateInterface::aiExit(w, ai, None, AI));
        let mut pos = *w[item].getPosition();
        for (at, variance) in [(&mut pos.x, d.m_dropVariance.x), (&mut pos.y, d.m_dropVariance.y), (&mut pos.z, d.m_dropVariance.z)] {
            if variance > 0.0 {
                *at += w.real(-variance, variance)
            }
        }
        pos += d.m_dropOffset;
        setPosition(&mut w.be(item), &pos);
        match w[item].m_contain.filter(|_| d.m_isParachuteDirectly) {
            Some(contain) => ContainModuleInterface::setOverrideDestination(w, contain, &m_targetPos),
            // This will most likely be ignored, as the item is still in the transport, and therefore Held.
            None => tellAI(w, item, move |w, ai| AIUpdateInterface::aiMoveToPosition(w, ai, &m_moveToPos, AI)),
        }
        if let Some(mines) = Object::findModule::<GenerateMinefieldBehavior>(w, item) {
            GenerateMinefieldBehavior::setMinefieldTarget(w, mines, Some(m_moveToPos))
        }
        SmartBombTargetHomingUpdate::SetTargetPosition(w, item, &m_moveToPos);
        if let (true, Some(mine), Some(physics)) = (d.m_inheritTransportVelocity, w[me].m_physics, w[item].m_physics) {
            let velocity = w[mine].m_vel;
            let mut him = w.be(item);
            let physics = him.mine(physics);
            PhysicsBehavior::applyForce(&mut him, physics, &velocity)
        }
    }

    /// One of those under the wings: a part of the model until now, and from now on a thing
    fn dropVisible(w: &mut Now, me: Obj, this: Idx<DeliverPayloadAIUpdate>, number: i32) {
        let thing = findThing(w, &w[this].m_data.m_visiblePayloadTemplateName);
        if thing.is_none() {
            return;
        }
        let (d, m_targetPos, m_moveToPos) = (w[this].m_data.clone(), w[this].m_targetPos, w[this].m_moveToPos);
        let team = Object::getControllingPlayer(w, me).and_then(|player| w[player].m_defaultTeam);
        let payload = TheThingFactory_newObject(w, thing, team);
        w[payload].m_producerID = w.getID(me);
        let bone = if d.m_visibleDropBoneName.is_empty() { None } else { Object::getPristineBonePositions(w, me, &d.m_visibleDropBoneName, number, 1).pop() };
        let mut pos = match bone {
            Some(bone) => {
                let at = Matrix3D::Transform_Vector(w[me].getTransformMatrix(), &bone.Get_Translation());
                Coord3D { x: at.X, y: at.Y, z: at.Z }
            }
            None => *w[me].getPosition(),
        };
        let angle = w[me].getOrientation();
        let velocity = w[me].m_physics.filter(|_| d.m_inheritTransportVelocity).map(|physics| w[physics].m_vel);
        {
            let mut w = w.be(payload);
            setPosition(&mut w, &pos);
            setOrientation(&mut w, angle);
            // If we want the payload to inherit the transport's velocity, do so now.
            if let (Some(velocity), Some(physics)) = (velocity, w[payload].m_physics) {
                let physics = w.mine(physics);
                let mass = PhysicsBehavior::getMass(&w, physics);
                PhysicsBehavior::applyMotiveForce(&mut w, physics, &Coord3D { x: velocity.x * mass, y: velocity.y * mass, z: velocity.z * mass });
                pos -= velocity;
                setPosition(&mut w, &pos)
            }
        }
        // Are we firing a missile?
        if let Some((module, missile)) = Object::getProjectileUpdateInterface(w, payload).filter(|_| d.m_visiblePayloadWeaponTemplate.is_some()) {
            let weapon = d.m_visiblePayloadWeaponTemplate;
            let exhaust = Object::getProjectileExhaust(w, me, weapon);
            return (missile.projectileFireAtObjectOrPosition)(w, module, None, &m_targetPos, weapon, exhaust);
        }
        // If not, are we dropping a bomb? If the payload needs to pitch, do so now.
        if let Some(physics) = w[payload].m_physics.filter(|_| d.m_exitPitchRate != 0.0) {
            let pitchRate = data::<PhysicsBehaviorModuleData>(w, physics).m_centerOfMassOffset * d.m_exitPitchRate;
            w[physics].setPitchRate(pitchRate)
        }
        // If payload can move independently, order the move. A lot of bombs don't have locomotors, in which case the "start move sound" is played, but nothing else actually happens.
        tellAI(w, payload, move |w, ai| AIUpdateInterface::aiMoveToPosition(w, ai, &m_moveToPos, AI))
    }

    /// Close the doors
    pub fn onExit(w: &mut W, this: Plane, _: StateExitType) {
        w[this].m_freeToExit = false;
        setDoor(w, false)
    }
}

/// Should I try again?  Has own data to keep track.
mod considerNewApproach {
    use super::*;

    /// Increment local counter o' futility
    pub fn onEnter(w: &mut W, this: Plane) -> StateReturn {
        let m_maxAttempts = w[this].m_data.m_maxAttempts;
        let machine = machineOf(w, this);
        machine.m_numberEntriesToState += 1;
        if machine.m_numberEntriesToState > m_maxAttempts {
            return Failure;
        }
        // ok, play some games here... the pathfinder is pretty dumb about things with big turning radii, so we have to force the issue here... basically, estimate our necessary turning radius based on loco values, move off far enough so we can
        // turn, then head back. (if we just say "head back directly", the code will just keep turning in circles, not realizing that our turning radius is too large for that ever to work.)
        // how far is "far enough"? we must be at least 2*radius dist away from our target. (we add a little fudge since we may not be able to travel our max speed while turning.)
        const DIST_FUDGE: Real = 2.2;
        let minReApproachDist = DeliverPayloadAIUpdate::calcMinTurnRadius(w, this).0 * DIST_FUDGE;
        let me = w.me();
        let (dir, pos) = (w[me].getUnitDirectionVector2D(), *w[me].getPosition());
        let reApproachPoint = Coord3D { x: pos.x + dir.x * minReApproachDist, y: pos.y + dir.y * minReApproachDist, z: 0.0 };
        AIUpdateInterface::aiMoveToPosition(w, this.up(), &reApproachPoint, AI);
        // we allow these guys to go to invalid (ie, off-map) positions
        setLocomotorFlag(w, this, Locomotor_LocoFlag::ALLOW_INVALID_POSITION, true);
        Continue
    }
    /// Success if we should try again, failure if we should give up
    pub fn update(w: &mut W, this: Plane) -> StateReturn {
        // stay in this state 'till we reach our goal.
        if w[this].isInState(AIStateType::AI_MOVE_TO) { Continue } else { Success }
    }
    pub fn onExit(w: &mut W, this: Plane, _: StateExitType) {
        // "go back to normal", says the original, and yet allows it again.
        setLocomotorFlag(w, this, Locomotor_LocoFlag::ALLOW_INVALID_POSITION, true)
    }
}

mod recoverFromOffMap {
    use super::*;

    fn stop(w: &mut W) {
        if let Some(physics) = w[w.me()].m_physics {
            let physics = w.mine(physics);
            PhysicsBehavior::resetDynamicPhysics(w, physics)
        }
    }
    pub fn onEnter(w: &mut W, this: Plane) -> StateReturn {
        let me = w.me().idx();
        // have him hold in place, if possible.
        let pos = *w[me].getPosition();
        AIUpdateInterface::aiMoveToPosition(w, this.up(), &pos, AI);
        // a little cheesy... make a delay based on turn-radius time to simulate offscreen maneuvering.
        let (time, now) = (DeliverPayloadAIUpdate::calcMinTurnRadius(w, this).1, w.getFrame());
        machineOf(w, this).m_reEntryFrame = now.wrapping_add(toInt(time.ceil()) as u32);
        // kill its momentum
        stop(w);
        w.then(rank::MAKE, me, move |w| PartitionManager_unRegisterObject(w, me));
        show(w, Audience::All, Seen::Hidden { who: w.getID(me), isHidden: true });
        Continue
    }
    /// Success if we should try again, failure if we should give up
    pub fn update(w: &mut W, this: Plane) -> StateReturn {
        if w.getFrame() < machineOf(w, this).m_reEntryFrame {
            return Continue;
        }
        let me = w.me().idx();
        w.then(rank::MAKE, me, move |w| PartitionManager_registerObject(w, me));
        show(w, Audience::All, Seen::Hidden { who: w.getID(me), isHidden: false });
        let (pos, to) = (*w[me].getPosition(), w[this].m_moveToPos);
        let mut enterCoord = powers::findClosestEdgePoint(w, &pos);
        if Object::isAboveTerrain(w, me) {
            enterCoord.z = pos.z
        }
        setPosition(w, &enterCoord);
        setOrientation(w, WWMath::Atan2(to.y - enterCoord.y, to.x - enterCoord.x));
        stop(w);
        Success
    }
}

/// I'm outta here
mod headOffMap {
    use super::*;

    /// Give move order out of town
    pub fn onEnter(w: &mut W, this: Plane) -> StateReturn {
        let me = w.me().idx();
        DeliverPayloadAIUpdate::withDecal(w, this, |decal, w| decal.clear(w, DECAL));
        // this makes delivery unit pop away like a bubble...
        if w[this].m_data.m_selfDestructObject {
            w.then(rank::DAMAGE, me, move |w| TheGameLogic_destroyObject(w, me));
            return Continue;
        }
        // just keep moving straight ahead till we exit the map.
        const FUDGE: Real = 1.2;
        let (pos, dir, extent) = (*w[me].getPosition(), w[me].getUnitDirectionVector2D(), TerrainLogic_getExtent(w));
        let HUGE_DIST = FUDGE * Sqrt(sqr(extent.hi.x - extent.lo.x) + sqr(extent.hi.y - extent.lo.y));
        setLocomotorFlag(w, this, Locomotor_LocoFlag::ALLOW_INVALID_POSITION, true);
        setLocomotorFlag(w, this, Locomotor_LocoFlag::ULTRA_ACCURATE, true);
        let exitCoord = Coord3D { x: pos.x + dir.x * HUGE_DIST, y: pos.y + dir.y * HUGE_DIST, z: pos.z };
        AIUpdateInterface::aiMoveToPosition(w, this.up(), &exitCoord, AI);
        // once we get into head-off-map state, we're done... don't respond to anything else. this addresses the bug where a plane delivering team "foo" hasn't made it off the map before all of team "foo" lands, whereupon team "foo" is given a
        // script command to (say) move to a given point... and since the cargo plane might be a member of "foo" it would respond to said command, which sucks and is confusing.
        w[this].m_acceptingCommands = false;
        machineOf(w, this).m_facingDirectionUponDelivery = w[me].getUnitDirectionVector3D();
        Continue
    }
    pub fn update(w: &mut W, this: Plane) -> StateReturn {
        let me = w.me().idx();
        if isOffMap(w, this) {
            return Success;
        }
        // greasy as this hack seems... if terrain or objects or whatever have turned me away from the map-edge that I had first headed for,... I blow up, rather than face eternally spinning on the point of a mineret or derrick or something
        // awful.
        if !RTS::GENERALS() && w[me].m_physics.is_some_and(|physics| w[physics].m_turning != PhysicsTurningType::TURN_NONE) {
            let (now, then) = (w[me].getUnitDirectionVector3D(), machineOf(w, this).m_facingDirectionUponDelivery);
            if then.x * now.x + then.y * now.y + then.z * now.z < 0.3 {
                w.then(rank::DAMAGE, me, move |w| Object_kill(w, me))
            }
        }
        Continue
    }
}

fn isOffMap(w: &W, _: Plane) -> bool {
    !TerrainLogic_getExtentIncludingBorder(w).isInRegionNoZ(w[w.me()].getPosition())
}

/// DeliverPayloadStateMachine
static MACHINE: Machine<DeliverPayloadAIUpdate> = Machine {
    machine: |this| &this.m_deliverPayloadStateMachine.as_ref().unwrap().base,
    machine_mut: |this| &mut this.m_deliverPayloadStateMachine.as_mut().unwrap().base,
    // order matters: first state is the default state.
    states: &[
        Own { onEnter: approach::onEnter, update: approach::update, ..Own::waits(APPROACH as u32, DELIVERING as u32, CONSIDER_NEW_APPROACH as u32) },
        Own {
            onEnter: delivering::onEnter,
            update: delivering::update,
            onExit: delivering::onExit,
            ..Own::waits(DELIVERING as u32, HEAD_OFF_MAP as u32, CONSIDER_NEW_APPROACH as u32)
        },
        Own {
            onEnter: considerNewApproach::onEnter,
            update: considerNewApproach::update,
            onExit: considerNewApproach::onExit,
            conditions: &[(isOffMap, RECOVER_FROM_OFF_MAP as u32)],
            ..Own::waits(CONSIDER_NEW_APPROACH as u32, APPROACH as u32, HEAD_OFF_MAP as u32)
        },
        Own {
            onEnter: recoverFromOffMap::onEnter,
            update: recoverFromOffMap::update,
            ..Own::waits(RECOVER_FROM_OFF_MAP as u32, APPROACH as u32, APPROACH as u32)
        },
        Own { onEnter: headOffMap::onEnter, update: headOffMap::update, ..Own::waits(HEAD_OFF_MAP as u32, CLEAN_UP as u32, CLEAN_UP as u32) },
        // Made it off map, delete ourselves
        Own {
            onEnter: |w, _| {
                let me = w.me().idx();
                w.then(rank::DAMAGE, me, move |w| TheGameLogic_destroyObject(w, me));
                Continue
            },
            ..Own::waits(CLEAN_UP as u32, object::INVALID_STATE_ID, object::INVALID_STATE_ID)
        },
    ],
};

impl DeliverPayloadAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        onEnd: Some(|w, this| {
            let Some(me) = w.owner::<_, Object>(this) else { return };
            let mut w = w.be(me);
            let this = w.mine(own::<Self>(this));
            Self::withDecal(&mut w, this, |decal, w| decal.clear(w, DECAL))
        }),
        ai: Some(&AIInterface {
            getAiFreeToExit: |w, this, _| {
                let isDead = w.owner::<_, Object>(this).is_none_or(|me| w[me].isEffectivelyDead());
                let isFree = !isDead && w[this.cast::<Self>()].m_freeToExit;
                if isFree { AIFreeToExitType::FREE_TO_EXIT } else { AIFreeToExitType::NOT_FREE_TO_EXIT }
            },
            isAllowedToRespondToAiCommands: |w, this, parms| {
                w[this.cast::<Self>()].m_acceptingCommands && AIUpdateInterface::isAllowedToRespondToAiCommands(w, this, parms)
            },
            ..AIUpdateInterface::AI
        }),
        ..ModuleClass::of::<Self>()
    };

    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |_| true,
            |w, this: Plane| {
                let (template, radius) = (w[this].m_data.m_deliveryDecalTemplate.clone(), w[this].m_data.m_deliveryDecalRadius);
                let player = Object::getPlayerIndex(w, w.me().idx());
                w[this].m_deliveryDecal.clone().again(w, DECAL, &template, radius, player)
            },
        )
    }
    fn withDecal(w: &mut W, this: Plane, does: impl FnOnce(&mut RadiusDecal, &mut W)) {
        let mut decal = std::mem::take(&mut w[this].m_deliveryDecal);
        does(&mut decal, w);
        w[this].m_deliveryDecal = decal
    }
    /// What hangs under it, of the numbers from 0, is seen from now on or not.
    fn showPayload(w: &mut W, this: Plane, numbers: std::ops::Range<i32>, isThere: bool) {
        let name = &w[this].m_data.m_visibleSubObjectName;
        if name.is_empty() || numbers.is_empty() {
            return;
        }
        let names = numbers.map(|it| [&name[..], format!("{:02}", it + 1).as_bytes()].concat().into()).collect();
        let (who, none) = (w.getID(w.me().idx()), Vec::new());
        let (on, off) = if isThere { (names, none) } else { (none, names) };
        show(w, Audience::Thing, Seen::SubObjects { who, show: on, hide: off })
    }

    pub fn update(w: &mut W, this: Plane) -> SleepTime {
        if !w[this].m_isAiDead && w[this].m_deliverPayloadStateMachine.is_some() {
            MACHINE.updateStateMachine(w, this);
        }
        // Handling diving logic (regardless of state)
        Self::dive(w, this);
        // A closed fault: a plane that comes to a hill from below drops its load into the slope, or drags it along the ground. It flies as high as it will above its target.
        if w.isOptimized() {
            let target = w[this].m_targetPos;
            let ground = TerrainLogic_getLayerHeight(w, target.x, target.y, PathfindLayerEnum::LAYER_GROUND);
            AIUpdateInterface::withCurLocomotor(w, this.up(), |loco, _| loco.m_leastSurface = ground);
        }
        AIUpdateInterface::update(w, this.up());
        UPDATE_SLEEP_NONE
    }
    fn dive(w: &mut W, this: Plane) {
        let (me, m_targetPos) = (w.me().idx(), w[this].m_targetPos);
        let (start, end) = (w[this].m_data.m_diveStartDistance, w[this].m_data.m_diveEndDistance);
        match w[this].m_diveState {
            // Check to see if we are close enough to start diving.
            DeliverPayloadAIUpdate_DiveState::DIVESTATE_PREDIVE => {
                if getDistanceSquaredToPos(w, me, &m_targetPos, DistanceCalculationType::FROM_CENTER_2D) <= sqr(start) {
                    w[this].m_diveState = DeliverPayloadAIUpdate_DiveState::DIVESTATE_DIVING;
                    setLocomotorFlag(w, this, Locomotor_LocoFlag::PRECISE_Z_POS, true);
                    if let Some(soundDive) = unitSoundOf(w, "StartDive") {
                        let pos = *w[me].getPosition();
                        soundAt(w, &soundDive, &pos)
                    }
                }
            }
            DeliverPayloadAIUpdate_DiveState::DIVESTATE_DIVING => {
                // Check to see when we shall end diving
                let distanceSquared = getDistanceSquaredToPos(w, me, &m_targetPos, DistanceCalculationType::FROM_CENTER_3D);
                if distanceSquared <= sqr(end) {
                    w[this].m_diveState = DeliverPayloadAIUpdate_DiveState::DIVESTATE_POSTDIVE;
                    setLocomotorFlag(w, this, Locomotor_LocoFlag::PRECISE_Z_POS, false)
                }
                let slot = w[this].m_data.m_strafingWeaponSlot;
                let Some(velocity) = w[me].m_physics.map(|physics| w[physics].m_vel).filter(|it| slot != WeaponSlotType(-1) && it.z < perStep(w, 5.0)) else {
                    return;
                };
                // SHOOT!! Calc strafe ratio
                let endDiveDistance = Sqrt(sqr(end));
                let diveRatio = (start - Sqrt(distanceSquared)) / (start - endDiveDistance);
                let mut ahead = Coord3D { z: 0.0, ..velocity };
                ahead.normalize();
                ahead.scale(diveRatio * 100.0);
                let mut backwards = ahead;
                backwards.scale(0.33);
                let mut strafePoint = m_targetPos - backwards + ahead;
                strafePoint.z = TerrainLogic_getLayerHeight(w, strafePoint.x, strafePoint.y, PathfindLayerEnum::LAYER_GROUND);
                // lock it just till the weapon is empty or the attack is "done"
                let it = w.me();
                w[it].m_weaponSet.setWeaponLock(slot, WeaponLockType::LOCKED_TEMPORARILY);
                Object::fireCurrentWeapon(w, Target::Pos(strafePoint));
                if beginsFrame(w, 0) {
                    let fx = w[this].m_data.m_strafeFX;
                    effectAt(w, fx, &strafePoint)
                }
            }
            _ => {}
        }
    }

    /// This gets called via object creation lists only.
    pub fn deliverPayload(w: &mut W, this: Plane, moveToPos: &Coord3D, targetPos: &Coord3D, data: DeliverPayloadData) {
        let player = Object::getPlayerIndex(w, w.me().idx());
        Self::withDecal(w, this, |decal, w| decal.createRadiusDecal(w, DECAL, &data.m_deliveryDecalTemplate, targetPos, data.m_deliveryDecalRadius, player));
        // We can't dive, so setting it to post-dive will prevent dive logic from being processed.
        let cannotDive = data.m_diveStartDistance <= 0.0;
        let all = data.m_visibleNumBones;
        let it = &mut w[this];
        it.m_diveState = if cannotDive { DeliverPayloadAIUpdate_DiveState::DIVESTATE_POSTDIVE } else { DeliverPayloadAIUpdate_DiveState::DIVESTATE_PREDIVE };
        (it.m_moveToPos, it.m_targetPos, it.m_data, it.m_visibleItemsDelivered) = (*moveToPos, *targetPos, data, 0);
        it.m_deliverPayloadStateMachine = Some(DeliverPayloadStateMachine::default());
        // If we have visible bones, then show each of those subobjects.
        Self::showPayload(w, this, 0..all, true);
        MACHINE.initDefaultState(w, this);
    }
    /// This gets called for scripted reinforcements only. These don't and can't use object creation lists.
    pub fn deliverPayloadViaModuleData(w: &mut W, this: Plane, moveToPos: &Coord3D) {
        let d = data::<DeliverPayloadAIUpdateModuleData>(w, this.idx());
        let dpData = DeliverPayloadData {
            m_dropOffset: d.m_dropOffset,
            m_dropVariance: d.m_dropVariance,
            m_distToTarget: d.m_maxDistanceToTarget,
            m_maxAttempts: d.m_maxNumberAttempts,
            m_dropDelay: d.m_dropDelay,
            m_deliveryDecalTemplate: d.m_deliveryDecalTemplate.clone(),
            m_deliveryDecalRadius: d.m_deliveryDecalRadius,
            ..Default::default()
        };
        Self::deliverPayload(w, this, moveToPos, moveToPos, dpData)
    }

    /// And the time to travel that distance
    fn calcMinTurnRadius(w: &W, this: Plane) -> (Real, Real) {
        let condition = damageState(w, w.me().idx());
        let Some(loco) = AIUpdateInterface::getCurLocomotor(w, this.up()) else { return (0.0, 0.0) };
        let (maxSpeed, maxTurnRate) = (loco.getMaxSpeedForCondition(w, condition), loco.getMaxTurnRate(w, condition));
        // our minimum circumference will be like so: Real minTurnCircum = maxSpeed * (2*PI / maxTurnRate); so therefore our minimum turn radius is: Real minTurnRadius = minTurnCircum / 2*PI; so we just eliminate the middleman:
        let minTurnRadius = if maxTurnRate > 0.0 { maxSpeed / maxTurnRate } else { 999999.0 };
        (minTurnRadius, minTurnRadius / maxSpeed)
    }
    /// In addition to testing distance, it is also sensitive to being in/outward bound: the deliver state may begin early, but only if inbound, so the doors can open and payload can get ready...
    fn isCloseEnoughToTarget(w: &mut W, this: Plane) -> bool {
        let currentDistanceSqr = getDistanceSquaredToPos(w, w.me().idx(), &w[this].m_targetPos, DistanceCalculationType::FROM_CENTER_2D);
        let inBound = w[this].m_previousDistanceSqr > currentDistanceSqr;
        w[this].m_previousDistanceSqr = currentDistanceSqr;
        let d = &w[this].m_data;
        sqr(if inBound { d.m_distToTarget + d.m_preOpenDistance } else { d.m_distToTarget }) > currentDistanceSqr
    }
}

/// DeliverPayloadNugget::create: planes for the target, loaded and on their way. Without `createOwner` it is `primaryObj` itself that flies.
pub fn DeliverPayloadNugget_create(
    w: &mut Now,
    d: &DeliverPayloadNugget,
    primaryObj: Obj,
    primary: &Coord3D,
    secondary: &Coord3D,
    createOwner: bool,
) -> Option<Obj> {
    // Not in the C++: a plane whose whole load its owner may not have by the pro rules, or has enough of, does not come.
    let player = Object::getControllingPlayer(w, primaryObj);
    if proRules(w).isOn()
        && !d.m_payload.is_empty()
        && player.is_some_and(|player| d.m_payload.iter().all(|it| isOutOfReach(w, player, findThing(w, &it.m_payloadName))))
    {
        return None;
    }
    let owner = player.and_then(|player| w[player].m_defaultTeam);
    // What I'm doing for the purposes of the formations is to calculate the relative positions of each member of the formation. To do so, we take the vector from the target location to the lead plane location, normalize it, then rotate it 90
    // degrees (CW and CCW). When we add the resultant vectors to the initial vectors, we can calculate the delta positions for each plane.
    let sides = if d.m_formationSize > 1 {
        let (dx, dy) = (primary.x - secondary.x, primary.y - secondary.y);
        let length = Sqrt(dx * dx + dy * dy);
        let (dx, dy) = (dx / length, dy / length);
        let radians = 90.0 * PI / 180.0;
        // CW for the even ones, and CCW for the odd ones
        [-radians, radians].map(|angle| {
            let (s, c) = (Sin(angle), Cos(angle));
            (dx * c + dy * -s + dx, dx * s + dy * c + dy)
        })
    } else {
        [(0.0, 0.0); 2]
    };
    // Notify special power tracking: of each kind the first one says when it is over.
    let creatorID = w.getID(primaryObj);
    let track = |w: &mut Now, it: Obj, isFirst: bool| {
        if let Some(die) = Object::findModule::<SpecialPowerCompletionDie>(w, it) {
            SpecialPowerCompletionDie::setCreator(w, die, if isFirst { creatorID } else { ObjectID::INVALID_ID })
        }
    };
    let mut firstTransport = None;
    for formationIndex in 0..d.m_formationSize {
        let offsetMultiplier = toInt(formationIndex.div_ceil(2) as Real * d.m_formationSpacing) as Real;
        let side = sides[formationIndex as usize % 2];
        let offset = Coord3D { x: side.0 * offsetMultiplier, y: side.1 * offsetMultiplier, z: 0.0 };
        // Also give our moveToPos the same offset to maintain perfect formation.
        let (mut startPos, moveToPos) = (*primary + offset, *secondary + offset);
        // Our target position only applies when using fireweapon and when we have multiple planes, as is the case with the napalm strike. The target position either be somewhere between the moveToPos of the lead plane and that of the relative
        // offset -- determined by the convergenceFactor.
        let mut targetPos = *secondary;
        targetPos.x += offset.x * (1.0 - d.m_convergenceFactor);
        targetPos.y += offset.y * (1.0 - d.m_convergenceFactor);
        // first guy in each formation is always spot-on (to keep targeting cursor well-matched)
        if d.m_errorRadius > 1.0 && formationIndex > 0 {
            let randomRadius = w.real(0.0, d.m_errorRadius);
            let randomAngle = w.real(0.0, PI * 2.0);
            targetPos.x += randomRadius * Cos(randomAngle);
            targetPos.y += randomRadius * Sin(randomAngle)
        }
        let orient = WWMath::Atan2(moveToPos.y - startPos.y, moveToPos.x - startPos.x);
        if d.m_data.m_distToTarget > 0.0 {
            const SLOP: Real = 1.5;
            startPos.x -= Cos(orient) * d.m_data.m_distToTarget * SLOP;
            startPos.y -= Sin(orient) * d.m_data.m_distToTarget * SLOP
        }
        let transport = if createOwner {
            let transport = TheThingFactory_newObject(w, Some(findThing(w, &d.m_transportName)).filter(|it| it.is_some())?, owner);
            firstTransport = firstTransport.or(Some(transport));
            {
                let mut him = w.be(transport);
                setPosition(&mut him, &startPos);
                setOrientation(&mut him, orient)
            }
            w[transport].m_producerID = creatorID;
            // Adding this nifty flag allows enemy players to target it manually with weapons :)
            w[transport].m_scriptStatus |= ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_TARGETABLE.0 as u8;
            if d.m_delayDeliveryFramesMax > 0 {
                let until = w.getFrame() + w.int(0, d.m_delayDeliveryFramesMax as i32) as u32;
                Object_setDisabledUntil(w, transport, DisabledType::DISABLED_DEFAULT, until)
            }
            transport
        } else {
            primaryObj
        };
        track(w, transport, formationIndex == 0);
        let Some(ai) = Object::findModule::<DeliverPayloadAIUpdate>(w, transport) else { continue };
        {
            let mut w = w.be(transport);
            let ai = w.mine(ai);
            if d.m_startAtMaxSpeed
                && createOwner
                && let Some(physics) = w[transport].m_physics
            {
                let physics = w.mine(physics);
                let condition = damageState(&w, transport);
                let maxSpeed = AIUpdateInterface::getCurLocomotor(&w, ai.up()).map_or(0.0, |loco| loco.getMaxSpeedForCondition(&w, condition));
                let mut startingForce = w[transport].getUnitDirectionVector2D();
                startingForce.scale(maxSpeed * PhysicsBehavior::getMass(&w, physics));
                PhysicsBehavior::applyMotiveForce(&mut w, physics, &startingForce)
            }
            // only the first guy in each formation gets a delivery decal
            let mut data = DeliverPayloadData::from(&d.m_data);
            if formationIndex != 0 {
                data.m_deliveryDecalRadius = 0.0
            }
            DeliverPayloadAIUpdate::deliverPayload(&mut w, ai, &moveToPos, &targetPos, data);
            if d.m_startAtPreferredHeight && createOwner {
                let above = AIUpdateInterface::getCurLocomotor(&w, ai.up()).map_or(0.0, |loco| loco.m_preferredHeight);
                startPos.z = TerrainLogic_getLayerHeight(&w, startPos.x, startPos.y, PathfindLayerEnum::LAYER_GROUND) + above;
                setPosition(&mut w, &startPos)
            }
        }
        let putInContainer = findThing(w, &d.m_putInContainerName);
        let transportID = w.getID(transport);
        let make = |w: &mut Now, template: ThingTemplateRef, isFirst: bool| {
            let made = TheThingFactory_newObject(w, template, owner);
            setPosition(&mut w.be(made), &startPos);
            w[made].m_producerID = transportID;
            track(w, made, isFirst);
            made
        };
        let putInto = |w: &mut Now, container: Obj, rider: Obj| {
            let contain = w[container].m_contain.filter(|it| ContainModuleInterface::isValidContainerFor(w, *it, rider, true));
            if let Some(contain) = contain {
                ContainModuleInterface::addToContain(w, contain, rider)
            }
            contain.is_some()
        };
        for it in &d.m_payload {
            let template = Some(findThing(w, &it.m_payloadName)).filter(|it| it.is_some())?;
            for i in 0..it.m_payloadCount {
                let isFirst = formationIndex == 0 && i == 0;
                let mut payload = make(w, template, isFirst);
                if putInContainer.is_some() {
                    let container = make(w, putInContainer, isFirst);
                    if putInto(w, container, payload) {
                        payload = container
                    }
                }
                putInto(w, transport, payload);
            }
        }
    }
    firstTransport
}
