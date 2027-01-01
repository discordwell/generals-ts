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

//! Translated to Rust and changed: ContainModuleInterface of ContainModule.h: what one can ask of something that holds others, and do to it, whatever class it is of. And what Object.cpp has of being inside.
//!
//! Who is inside says `getContainedItemsList`, never a field: what a tunnel holds lies with its player, and an Overlord with a bunker on its back answers for the bunker.

use crate::*;
use enums::*;
use math::basetype::{Coord3D, RTS};
use world::{Idx, Now, W};

fn containClass(w: &W, contain: Idx<OpenContain>) -> &'static ContainModuleInterface {
    w.the::<ModuleClasses>().get(contain.class()).contain.unwrap_or_else(|| panic!("{contain:?} contains nobody"))
}
virtuals! {
    /// ContainModuleInterface
    pub struct ContainModuleInterface by containClass;

    // ---- what it is

    fn isGarrisonable(w: &W, this: Idx<OpenContain>) -> bool;
    /// can this container get busted by a bunkerbuster
    fn isBustable(w: &W, this: Idx<OpenContain>) -> bool;
    /// true when container only contains units while healing (not a transport!)
    fn isHealContain(w: &W, this: Idx<OpenContain>) -> bool;
    fn isTunnelContain(w: &W, this: Idx<OpenContain>) -> bool;
    fn isRiderChangeContain(w: &W, this: Idx<OpenContain>) -> bool;
    /// It takes no room itself: a parachute counts as what hangs on it.
    fn isSpecialZeroSlotContainer(w: &W, this: Idx<OpenContain>) -> bool;
    /// It carries something on its back that carries others, or shoots.
    fn isSpecialOverlordStyleContainer(w: &W, this: Idx<OpenContain>) -> bool;
    /// Neither flash bangs nor clearing weapons touch those inside.
    fn isImmuneToClearBuildingAttacks(w: &W, this: Idx<OpenContain>) -> bool;
    /// Whoever takes it over finds it empty.
    fn isKickOutOnCapture(w: &W, this: Idx<OpenContain>) -> bool;
    /// Who is in there is neither seen nor found.
    fn isEnclosingContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj) -> bool;
    /// can this container contain this kind of object?
    /// and, if checkCapacity is TRUE, does this container have enough space left to hold the given unit?
    fn isValidContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj, checkCapacity: bool) -> bool;
    /// Hey, can I shoot out of this container? `None` stands for whoever might be inside.
    fn isPassengerAllowedToFire(w: &W, this: Idx<OpenContain>, who: Option<Obj>) -> bool;
    /// return the player that *appears* to control this unit, as this one sees it. With `None` it is whose it is.
    fn getApparentControllingPlayer(w: &W, this: Idx<OpenContain>, observingPlayer: u8) -> Option<u8>;
    /// the garrison point that is closest to the target
    fn calcBestGarrisonPosition(w: &W, this: Idx<OpenContain>, targetPos: &Coord3D) -> Option<Coord3D>;

    // ---- who is inside

    fn getContainedItemsList(w: &W, this: Idx<OpenContain>) -> Vec<Obj>;
    fn getContainCount(w: &W, this: Idx<OpenContain>) -> u32;
    /// How many there is room for, or -1
    fn getContainMax(w: &W, this: Idx<OpenContain>) -> i32;
    /// What big ones take beside the one place that everybody has
    fn getExtraSlotsInUse(w: &W, this: Idx<OpenContain>) -> i32;
    /// Who rides on it for all to see, and is disabled with it
    fn friend_getRider(w: &W, this: Idx<OpenContain>) -> Option<Obj>;

    // ---- in and out

    fn addToContain(w: &mut Now, this: Idx<OpenContain>, rider: Obj);
    /// The part of it that says which list he comes into
    fn addToContainList(w: &mut Now, this: Idx<OpenContain>, rider: Obj);
    fn removeFromContain(w: &mut Now, this: Idx<OpenContain>, rider: Obj, exposeStealthUnits: bool);
    fn removeAllContained(w: &mut Now, this: Idx<OpenContain>, exposeStealthUnits: bool);
    fn killAllContained(w: &mut Now, this: Idx<OpenContain>);
    /// Everybody gets out at once, and this on the way.
    fn harmAndForceExitAllContained(w: &mut Now, this: Idx<OpenContain>, info: &DamageInfo);
    /// Of those inside everybody gets this share of his health as damage.
    fn processDamageToContained(w: &mut Now, this: Idx<OpenContain>, percentDamage: Real);
    /// Whether he could stand where he would come out
    fn isSpecificRiderFreeToExit(w: &mut Now, this: Idx<OpenContain>, specificObject: Obj) -> bool;
    /// Whoever could not get out on his own feet dies with it.
    fn killRidersWhoAreNotFreeToExit(w: &mut Now, this: Idx<OpenContain>);
    /// object now contains 'rider'
    fn onContaining(w: &mut Now, this: Idx<OpenContain>, rider: Obj);
    /// object no longer contains 'rider'
    fn onRemoving(w: &mut Now, this: Idx<OpenContain>, rider: Obj);
    /// Somebody is on his way in or out, or has given up: a helicopter lands for him.
    fn onObjectWantsToEnterOrExit(w: &mut Now, this: Idx<OpenContain>, who: Obj, wants: ObjectEnterExitType);
    fn orderAllPassengersToExit(w: &mut Now, this: Idx<OpenContain>, commandSource: CommandSourceType, instantly: bool);
    fn onSelling(w: &mut Now, this: Idx<OpenContain>);
    fn setEvacDisposition(w: &mut Now, this: Idx<OpenContain>, disp: EvacDisposition);

    // ---- where they are

    /// It has moved or turned: of whose turn it is.
    fn containReactToTransformChange(w: &mut W, this: Mine<OpenContain>);
    /// Everybody anew to the places from which one shoots
    fn redeployOccupants(w: &mut Now, this: Idx<OpenContain>);
    /// 'source' wants a place from which it can shoot at the target. If he cannot reach it from there he is not given one: he sees it by his place in his next turn.
    fn attemptBestFirePointPosition(w: &mut Now, this: Idx<OpenContain>, source: Obj, target: Target);
    /// Instead of falling peacefully towards a clear spot, I will now aim here
    fn setOverrideDestination(w: &mut Now, this: Idx<OpenContain>, pos: &Coord3D);
}

impl ContainModuleInterface {
    pub fn orderAllPassengersToIdle(w: &mut Now, this: Idx<OpenContain>, commandSource: CommandSourceType) {
        Self::orderAll(w, this, AICommandType::AICMD_IDLE, commandSource, |_, _| true)
    }
    pub fn orderAllPassengersToHackInternet(w: &mut Now, this: Idx<OpenContain>, commandSource: CommandSourceType) {
        Self::orderAll(w, this, AICommandType::AICMD_HACK_INTERNET, commandSource, |w, rider| Object::isKindOf(w, rider, KindOfType::KINDOF_MONEY_HACKER))
    }
    fn orderAll(w: &mut Now, this: Idx<OpenContain>, order: AICommandType, commandSource: CommandSourceType, whom: fn(&W, Obj) -> bool) {
        for rider in Self::getContainedItemsList(w, this) {
            if let Some(ai) = w[rider].m_ai.filter(|_| whom(w, rider)) {
                let mut w = w.be(rider);
                let ai = w.mine(ai);
                AIInterface::aiDoCommand(&mut w, ai, &AICommandParms::new(order, commandSource))
            }
        }
    }
    /// hasObjectsWantingToEnterOrExit
    pub fn hasObjectsWantingToEnterOrExit(w: &W, this: Idx<OpenContain>) -> bool {
        !w[this].m_objectEnterExitInfo.is_empty()
    }
    pub fn isAnyRiderAttacking(w: &W, this: Idx<OpenContain>) -> bool {
        Self::getContainedItemsList(w, this).iter().any(|it| w[*it].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING))
    }
    /// Who of those inside is nearest to the place: in his own list, as the C++ has it
    pub fn getClosestRider(w: &W, this: Idx<OpenContain>, pos: &Coord3D) -> Option<Obj> {
        let mut closest: Option<(Obj, Real)> = None;
        for &rider in &w[this].m_containList {
            let distance = getDistanceSquaredToPos(w, rider, pos, DistanceCalculationType::FROM_CENTER_2D);
            if closest.is_none_or(|(_, best)| best > distance) {
                closest = Some((rider, distance))
            }
        }
        closest.map(|(rider, _)| rider)
    }
}

impl Object {
    /// Is it inside of something, itself or what carries it?
    pub fn isShutUp(w: &W, this: Obj) -> bool {
        let outside = |it: Obj| Some((it, w[it].m_containedBy?));
        std::iter::successors(outside(this), |(_, container)| outside(*container))
            .any(|(inside, container)| w[container].m_contain.is_some_and(|contain| ContainModuleInterface::isEnclosingContainerFor(w, contain, inside)))
    }
    /// It is in there now. What it saw is no longer seen by it.
    pub fn onContainedBy(w: &mut Now, this: Obj, containedBy: Option<Obj>) {
        let isEnclosing = containedBy.and_then(|it| w[it].m_contain).is_some_and(|contain| ContainModuleInterface::isEnclosingContainerFor(w, contain, this));
        let now = w.getFrame();
        let it = &mut w[this];
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, true);
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED, isEnclosing);
        (it.m_containedBy, it.m_containedByFrame) = (containedBy, now);
        if !RTS::GENERALS() {
            Object_handlePartitionCellMaintenance(w, this) // which should unlook me now that I am contained
        }
    }
    pub fn onRemovedFrom(w: &mut Now, this: Obj) {
        let it = &mut w[this];
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, false);
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED, false);
        (it.m_containedBy, it.m_containedByFrame) = (None, 0);
        if !RTS::GENERALS() {
            Object_handlePartitionCellMaintenance(w, this) // get a clean look, now that I am outdoors, again
        }
    }
    /// How many places it takes in a transport. With 0 it cannot be transported.
    pub fn getTransportSlotCount(w: &W, this: Obj) -> i32 {
        match w[this].m_contain.filter(|contain| ContainModuleInterface::isSpecialZeroSlotContainer(w, *contain)) {
            Some(contain) => ContainModuleInterface::getContainedItemsList(w, contain).iter().map(|it| Self::getTransportSlotCount(w, *it)).sum(),
            None => Self::getTemplate(w, this).m_transportSlotCount as i32,
        }
    }
}
