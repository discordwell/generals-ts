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

//! Translated to Rust and changed: of ProductionUpdate.cpp and ProductionUpdate.h what a module has and what the original saves of it.

use bitflags::ModelConditionFlags;
use enums::*;
use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

const DOOR_COUNT_MAX: usize = ExitDoorType::DOOR_COUNT_MAX.0 as usize;

fields! {
    #[derive(Clone)]
    pub struct ProductionUpdate_DoorInfo, state {
        /// for producer objects that have a door open/close animation when they make something
        m_doorOpenedFrame: u32, state;
        /// frame we entered into wait open state
        m_doorWaitOpenFrame: u32, state;
        /// frame any door was closed on
        m_doorClosedFrame: u32, state;
        /// if T, don't allow door to close
        m_holdOpen: bool, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct ProductionEntry, state {
        m_type: ProductionType, state;
        /// One of these two, by the type
        m_objectToProduce: ThingTemplateRef, state;
        m_upgradeToResearch: UpgradeTemplateRef, state;
        /// our very own production ID!
        m_productionID: ProductionID = ProductionID(1), state;
        /// percent our construction is complete
        m_percentComplete: Real, state;
        /// counter for how many frames we've been under construction (incremented once per update)
        m_framesUnderConstruction: i32, state;
        /// it is now possible to construct multiple units simultaneously.
        m_productionQuantityTotal: i32, state;
        /// And we need to allow pausing within an entry, so we keep track of number of sub-successes
        m_productionQuantityProduced: i32, state;
        m_exitDoor: ExitDoorType = ExitDoorType::DOOR_1, state;
    }
}
impl Saved for ProductionEntry {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        self.m_type.xfer(xfer)?;
        if self.m_type == ProductionType::PRODUCTION_UNIT {
            self.m_objectToProduce.xfer(xfer)?
        } else {
            self.m_upgradeToResearch.xfer(xfer)?
        }
        self.m_productionID.xfer(xfer)?;
        self.m_percentComplete.xfer(xfer)?;
        self.m_framesUnderConstruction.xfer(xfer)?;
        self.m_productionQuantityTotal.xfer(xfer)?;
        self.m_productionQuantityProduced.xfer(xfer)?;
        self.m_exitDoor.xfer(xfer)
    }
}
fields! {
    #[derive(Clone)]
    pub struct ProductionUpdate : UpdateModule, state {
        /// unique ID counter for producing units
        m_uniqueID: ProductionID = ProductionID(1), state;
        /// # of things in the production queue
        m_productionCount: u32, state;
        /// frame construction was complete on
        m_constructionCompleteFrame: u32, state;
        /// flags to clear from model
        m_clearFlags: ModelConditionFlags, state;
        /// flags to set in model
        m_setFlags: ModelConditionFlags, state;
        /// clearFlags/setFlags needs to be set into the model
        m_flagsDirty: bool, state;
        /// In a mode to construct a specific building via a special power. (NO NEED TO SAVE DATA ON THIS FIELD)
        m_specialPowerConstructionCommandButton: CommandButtonRef, state;
        /// queue of things we want to build
        m_productionQueue: Vec<ProductionEntry>, state;
        m_doors: [ProductionUpdate_DoorInfo; DOOR_COUNT_MAX], state;
    }
}
impl Snapshot for ProductionUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        xfer::counted::<u16, _>(&mut self.m_productionQueue, xfer)?;
        self.m_uniqueID.xfer(xfer)?;
        self.m_productionCount.xfer(xfer)?;
        self.m_constructionCompleteFrame.xfer(xfer)?;
        // door info: 16 bytes each, of which the last 3 belong to no field
        let mut doors: Vec<u32> =
            self.m_doors.iter().flat_map(|door| [door.m_doorOpenedFrame, door.m_doorWaitOpenFrame, door.m_doorClosedFrame, door.m_holdOpen as u32]).collect();
        xfer::piece(&mut doors, xfer)?;
        for (door, it) in self.m_doors.iter_mut().zip(doors.chunks(4)) {
            (door.m_doorOpenedFrame, door.m_doorWaitOpenFrame, door.m_doorClosedFrame, door.m_holdOpen) = (it[0], it[1], it[2], it[3] & 0xff != 0)
        }
        self.m_clearFlags.xfer(xfer)?;
        self.m_setFlags.xfer(xfer)?;
        self.m_flagsDirty.xfer(xfer)
    }
}
class!(ProductionUpdate = classes::PRODUCTION_UPDATE, shared, is UpdateModule BehaviorModule);

use ModelConditionFlagType as Condition;
const OPENING: [Condition; DOOR_COUNT_MAX] = [
    Condition::MODELCONDITION_DOOR_1_OPENING,
    Condition::MODELCONDITION_DOOR_2_OPENING,
    Condition::MODELCONDITION_DOOR_3_OPENING,
    Condition::MODELCONDITION_DOOR_4_OPENING,
];
const CLOSING: [Condition; DOOR_COUNT_MAX] = [
    Condition::MODELCONDITION_DOOR_1_CLOSING,
    Condition::MODELCONDITION_DOOR_2_CLOSING,
    Condition::MODELCONDITION_DOOR_3_CLOSING,
    Condition::MODELCONDITION_DOOR_4_CLOSING,
];
const WAITING_OPEN: [Condition; DOOR_COUNT_MAX] = [
    Condition::MODELCONDITION_DOOR_1_WAITING_OPEN,
    Condition::MODELCONDITION_DOOR_2_WAITING_OPEN,
    Condition::MODELCONDITION_DOOR_3_WAITING_OPEN,
    Condition::MODELCONDITION_DOOR_4_WAITING_OPEN,
];

impl ProductionEntry {
    /// How many are still to be made
    fn getProductionQuantityRemaining(&self) -> i32 {
        self.m_productionQuantityTotal - self.m_productionQuantityProduced
    }
}

impl ProductionUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        disabledTypesToProcess: Some(|w, this| data::<ProductionUpdateModuleData>(w, this).m_disabledTypesToProcess),
        // we need to cancel all of our production on death
        onDie: Some(|w, this, _| Self::cancelAndRefundAllProduction(w, own(this))),
        ..ModuleClass::of::<Self>()
    };

    /// getProductionUpdateInterface
    pub fn of(w: &W, object: Obj) -> Option<Idx<ProductionUpdate>> {
        w[object].m_behaviors.iter().find_map(|module| module.down())
    }
    pub fn countUnitTypeInQueue(w: &W, this: Idx<ProductionUpdate>, unitType: ThingTemplateRef) -> u32 {
        w[this].m_productionQueue.iter().filter(|it| it.m_type == ProductionType::PRODUCTION_UNIT && it.m_objectToProduce == unitType).count() as u32
    }
    fn isFull(w: &W, this: Idx<ProductionUpdate>) -> bool {
        w[this].m_productionCount >= data::<ProductionUpdateModuleData>(w, this).m_maxQueueEntries as u32
    }

    // ---- orders

    /// Each unit in the making has a number of its own.
    pub fn requestUniqueUnitID(w: &mut Now, this: Idx<ProductionUpdate>) -> ProductionID {
        let id = w[this].m_uniqueID;
        w[this].m_uniqueID = ProductionID(id.0.wrapping_add(1));
        id
    }
    pub fn canQueueCreateUnit(w: &W, this: Idx<ProductionUpdate>, unitType: ThingTemplateRef) -> CanMakeType {
        if let Some(pp) = needsParkingPlace(w, buildingOf(w, this.up()), unitType)
            && !ParkingPlaceBehaviorInterface::hasAvailableSpaceFor(w, pp, unitType)
        {
            return CanMakeType::CANMAKE_PARKING_PLACES_FULL;
        }
        if Self::isFull(w, this) { CanMakeType::CANMAKE_QUEUE_FULL } else { CanMakeType::CANMAKE_OK }
    }
    /// Queue the prodcution of a unit.  Returns TRUE if unit was added to queue, FALSE if it was not
    pub fn queueCreateUnit(w: &mut Now, this: Idx<ProductionUpdate>, unitType: ThingTemplateRef, productionID: ProductionID) -> bool {
        let building = buildingOf(w, this.up());
        let Some(player) = Object::getControllingPlayer(w, building) else { return false };
        // if we can't create the unit do nothing
        if BuildAssistant::canMakeUnit(w, Some(building), unitType) != CanMakeType::CANMAKE_OK {
            return false;
        }
        // An airfield keeps a place for it from now on.
        let mut m_exitDoor = ExitDoorType::DOOR_NONE_AVAILABLE;
        if needsParkingPlace(w, building, unitType).is_some() {
            if let Some(exit) = Object::getObjectExitInterface(w, building) {
                m_exitDoor = ExitInterface::reserveDoorForExit(w, exit, unitType, None)
            }
            if m_exitDoor == ExitDoorType::DOOR_NONE_AVAILABLE {
                return false;
            }
        }
        // take the cost for the build away from the player
        let cost = ThingTemplate::calcCostToBuild(w, unitType, Some(player));
        Money::withdraw(w, player, cost as u32);

        // Check to see if there is a quantity modifier entry. What this means is if we are building a particular unit and it has a modifier, we build that number of objects instead of just one. A good example is the
        // Chinese barracks building redguards -- they are built 4 at a time, but the user or script only pays for one and builds four for that price!
        let isIt = |it: &&QuantityModifier| {
            let all = &rules(w).TheThingFactory;
            equalNoCase(&it.m_templateName, &all[unitType].m_nameString)
                || all.iter().any(|(at, one)| one.m_nameString == it.m_templateName && rules(w).isEquivalentTo(at, unitType))
        };
        let quantity = data::<ProductionUpdateModuleData>(w, this).m_quantityModifiers.iter().find(isIt).map_or(1, |it| it.m_quantity);
        let production = ProductionEntry {
            m_type: ProductionType::PRODUCTION_UNIT,
            m_objectToProduce: unitType,
            m_productionID: productionID,
            m_productionQuantityTotal: quantity,
            m_exitDoor,
            ..Default::default()
        };
        Self::addToProductionQueue(w, this, production);
        true
    }
    /// Cancel the construction of the unit with the matching production ID. An upgrade has none: what comes as its number is no unit.
    pub fn cancelUnitCreate(w: &mut Now, this: Idx<ProductionUpdate>, productionID: ProductionID) {
        let isIt = |it: &ProductionEntry| it.m_type == ProductionType::PRODUCTION_UNIT && it.m_productionID == productionID;
        let Some(at) = w[this].m_productionQueue.iter().position(isIt) else { return };
        if let Some(player) = Object::getControllingPlayer(w, buildingOf(w, this.up())) {
            let production = &w[this].m_productionQueue[at];
            let cost = ThingTemplate::calcCostToBuild(w, production.m_objectToProduce, Some(player));
            let quantity = production.m_productionQuantityTotal;
            // A closed fault: for those that have come out already nothing is given back.
            let back = if w.isOptimized() && quantity > 0 { cost * production.getProductionQuantityRemaining() / quantity } else { cost };
            // give the player the cost of the object back
            Money::deposit(w, player, back as u32)
        }
        Self::removeFromProductionQueue(w, this, at)
    }

    /// Queue an upgrade to be produced
    pub fn queueUpgrade(w: &mut Now, this: Idx<ProductionUpdate>, upgrade: UpgradeTemplateRef) -> bool {
        let building = buildingOf(w, this.up());
        let Some(player) = Object::getControllingPlayer(w, building) else { return false };
        let template = &rules(w).TheUpgradeCenter[upgrade];
        let isPlayers = template.m_type == UpgradeType::UPGRADE_TYPE_PLAYER;
        // Not in the C++: by the pro rules. Scripts press a button without the question whether it may be pressed.
        if isUpgradeForbidden(w, building, upgrade) {
            return false;
        }
        // sanity check to make sure we can build this upgrade
        let isWanted = if isPlayers {
            Player::canAffordUpgrade(w, player, upgrade)
        } else {
            !Object::hasUpgrade(w, building, upgrade) && Object::affectedByUpgrade(w, building, upgrade)
        };
        if !isWanted || !canProduceUpgrade(w, building, upgrade) {
            return false;
        }
        // you cannot queue the production of an upgrade twice in this queue, and not a player's if you are producing one already somewhere else
        let mask = template.m_upgradeMask;
        if Self::isUpgradeInQueue(w, this, upgrade)
            || isPlayers && (w[player].hasUpgradeComplete(mask) || w[player].hasUpgradeInProduction(mask))
            || Self::isFull(w, this)
        {
            return false;
        }
        // take the cost for the build away from the player
        Money::withdraw(w, player, template.m_cost as u32);
        // An upgrade has no number: you can only have one of this type in the queue.
        let production = ProductionEntry {
            m_type: ProductionType::PRODUCTION_UPGRADE,
            m_upgradeToResearch: upgrade,
            m_productionID: ProductionID::PRODUCTIONID_INVALID,
            ..Default::default()
        };
        Self::addToProductionQueue(w, this, production);
        // add this upgrade as in progress in the player
        Player::addUpgrade(w, player, upgrade, UpgradeStatusType::UPGRADE_STATUS_IN_PRODUCTION);
        true
    }
    /// Is the upgrade already in the production queue.  Note that you can only have one production entry for any given upgrade in the queue
    pub fn isUpgradeInQueue(w: &W, this: Idx<ProductionUpdate>, upgrade: UpgradeTemplateRef) -> bool {
        Self::placeOfUpgrade(w, this, upgrade).is_some()
    }
    fn placeOfUpgrade(w: &W, this: Idx<ProductionUpdate>, upgrade: UpgradeTemplateRef) -> Option<usize> {
        w[this].m_productionQueue.iter().position(|it| it.m_type == ProductionType::PRODUCTION_UPGRADE && it.m_upgradeToResearch == upgrade)
    }
    /// Cancel an upgrade being produced here
    pub fn cancelUpgrade(w: &mut Now, this: Idx<ProductionUpdate>, upgrade: UpgradeTemplateRef) {
        let (template, player) = (&rules(w).TheUpgradeCenter[upgrade], Object::getControllingPlayer(w, buildingOf(w, this.up())));
        let isPlayers = template.m_type == UpgradeType::UPGRADE_TYPE_PLAYER;
        // sanity, you can't cancel it if the player isn't actually building one
        let (Some(player), Some(at)) = (player, Self::placeOfUpgrade(w, this, upgrade)) else { return };
        if isPlayers && !w[player].hasUpgradeInProduction(template.m_upgradeMask) {
            return;
        }
        // refund money back to the player
        Money::deposit(w, player, template.m_cost as u32);
        Self::removeFromProductionQueue(w, this, at);
        // remove the IN_PRODUCTION status of this upgrade from the player, object upgrades don't have any other IN_PRODUCTION status other than their existence in the build queue
        if isPlayers {
            Player::removeUpgrade(w, player, upgrade)
        }
    }

    /// Cancel each of the production items in the queue.  By going through the actual cancel methods, the cost of each of those items will be refunded to the player
    pub fn cancelAndRefundAllProduction(w: &mut Now, this: Idx<ProductionUpdate>) {
        // Empirically, in release the code can loop forever.  So we limit to 100 passes. jba. [8/31/2003]
        for _ in 0..100 {
            let Some(production) = w[this].m_productionQueue.first().cloned() else { return };
            if production.m_type == ProductionType::PRODUCTION_UNIT {
                Self::cancelUnitCreate(w, this, production.m_productionID)
            } else {
                Self::cancelUpgrade(w, this, production.m_upgradeToResearch)
            }
        }
    }

    /// Add the production entry to the *END* of the production queue list
    fn addToProductionQueue(w: &mut Now, this: Idx<ProductionUpdate>, production: ProductionEntry) {
        let isShown = w[buildingOf(w, this.up())].m_modelCondition.test(Condition::MODELCONDITION_ACTIVELY_CONSTRUCTING);
        let this = &mut w[this];
        this.m_productionQueue.push(production);
        this.m_productionCount += 1;
        // when something is in the queue ... we are in the actively constructing state
        if !isShown {
            this.setFlag(Condition::MODELCONDITION_ACTIVELY_CONSTRUCTING)
        }
    }
    fn removeFromProductionQueue(w: &mut Now, this: Idx<ProductionUpdate>, at: usize) {
        let building = buildingOf(w, this.up());
        let production = &w[this].m_productionQueue[at];
        let (isUnit, door) = (production.m_type == ProductionType::PRODUCTION_UNIT, production.m_exitDoor);
        if isUnit
            && door != ExitDoorType::DOOR_NONE_AVAILABLE
            && let Some(exit) = Object::getObjectExitInterface(w, building)
        {
            ExitInterface::unreserveDoorForExit(w, exit, door)
        }
        let isShown = w[building].m_modelCondition.test(Condition::MODELCONDITION_ACTIVELY_CONSTRUCTING);
        let this = &mut w[this];
        this.m_productionQueue.remove(at);
        this.m_productionCount -= 1;
        // when we go back to zero things in our queue, we clear the constructing state
        if this.m_productionCount == 0 && isShown {
            this.clearFlag(Condition::MODELCONDITION_ACTIVELY_CONSTRUCTING)
        }
    }

    // ---- what is seen of it: set all at once when its turn comes

    fn setFlag(&mut self, flag: Condition) {
        self.m_setFlags.set(flag, true);
        self.m_flagsDirty = true
    }
    fn clearFlag(&mut self, flag: Condition) {
        self.m_clearFlags.set(flag, true);
        self.m_setFlags.set(flag, false);
        self.m_flagsDirty = true
    }

    /// Update the door behavior: an open door closes after a while, and a closed one is no longer seen to move.
    /// Its doors are shut, and nothing is to be shown or is over after a while.
    fn isAtRest(&self) -> bool {
        let isShut = |door: &ProductionUpdate_DoorInfo| door.m_doorOpenedFrame == 0 && door.m_doorWaitOpenFrame == 0 && door.m_doorClosedFrame == 0;
        self.m_constructionCompleteFrame == 0 && !self.m_flagsDirty && self.m_doors.iter().all(isShut)
    }
    fn updateDoors(&mut self, d: &ProductionUpdateModuleData, now: u32) {
        for i in 0..DOOR_COUNT_MAX {
            let door = self.m_doors[i].clone();
            if door.m_doorOpenedFrame != 0 {
                if now - door.m_doorOpenedFrame > d.m_doorOpeningTime {
                    (self.m_doors[i].m_doorOpenedFrame, self.m_doors[i].m_doorWaitOpenFrame) = (0, now);
                    self.clearFlag(OPENING[i]);
                    self.setFlag(WAITING_OPEN[i])
                }
            } else if door.m_doorWaitOpenFrame != 0 {
                if now - door.m_doorWaitOpenFrame > d.m_doorWaitOpenTime && !door.m_holdOpen {
                    (self.m_doors[i].m_doorWaitOpenFrame, self.m_doors[i].m_doorClosedFrame) = (0, now);
                    self.clearFlag(WAITING_OPEN[i]);
                    self.setFlag(CLOSING[i])
                }
            } else if door.m_doorClosedFrame != 0 && !door.m_holdOpen && now - door.m_doorClosedFrame > d.m_doorClosingTime {
                self.m_doors[i].m_doorClosedFrame = 0;
                self.clearFlag(CLOSING[i])
            }
        }
    }
    /// The door that somebody new wants to go through opens, or stays open. Says whether he can.
    fn openDoor(&mut self, i: usize, now: u32) -> bool {
        let door = &mut self.m_doors[i];
        if door.m_doorOpenedFrame == 0 && door.m_doorWaitOpenFrame == 0 && door.m_doorClosedFrame == 0 {
            // if the door is closed, open it
            door.m_doorOpenedFrame = now;
            self.setFlag(OPENING[i])
        } else if door.m_doorWaitOpenFrame != 0 {
            // if the door is waiting-open, keep it there
            door.m_doorWaitOpenFrame = now
        } else if door.m_doorClosedFrame != 0 {
            // if the door is closing, for now, pop it to waiting open
            door.m_doorWaitOpenFrame = now;
            self.clearFlag(OPENING[i]);
            self.clearFlag(CLOSING[i]);
            self.setFlag(WAITING_OPEN[i])
        }
        self.m_doors[i].m_doorWaitOpenFrame != 0
    }
    pub fn setHoldDoorOpen(w: &mut Now, this: Idx<ProductionUpdate>, exitDoor: ExitDoorType, holdIt: bool) {
        let now = w.getFrame();
        if (0..DOOR_COUNT_MAX as i32).contains(&exitDoor.0) {
            let (this, i) = (&mut w[this], exitDoor.0 as usize);
            let door = &mut this.m_doors[i];
            door.m_holdOpen = holdIt;
            if holdIt && door.m_doorOpenedFrame == 0 && door.m_doorWaitOpenFrame == 0 && door.m_doorClosedFrame == 0 {
                door.m_doorOpenedFrame = now;
                this.setFlag(OPENING[i])
            }
        }
    }

    // ---- its turn

    pub fn update(w: &mut W, this: Mine<ProductionUpdate>) -> SleepTime {
        let (d, now, me) = (data::<ProductionUpdateModuleData>(w, this.idx()), w.getFrame(), w.me());
        if d.m_numDoorAnimations > 0 {
            w[this].updateDoors(d, now)
        }
        // if we're in the construction complete state ... get out of it when the time is up
        let since = w[this].m_constructionCompleteFrame;
        if since != 0 && now - since > d.m_constructionCompleteDuration {
            w[this].m_constructionCompleteFrame = 0;
            w[this].clearFlag(Condition::MODELCONDITION_CONSTRUCTION_COMPLETE)
        }
        // if we have dirty bits that need to be set and cleared, do it here all at once
        if std::mem::take(&mut w[this].m_flagsDirty) {
            let (clear, set) = (std::mem::take(&mut w[this].m_clearFlags), std::mem::take(&mut w[this].m_setFlags));
            w[me].m_modelCondition.clearAndSet(clear, set)
        }

        // Actually, there will be nothing in the queue since everything gets cancel/refunded at the start of sell, but we still don't want to do anything here.
        let Some(production) = w[this].m_productionQueue.first() else {
            return if w[this].isAtRest() { w.dozes(UPDATE_SLEEP_FOREVER) } else { UPDATE_SLEEP_NONE };
        };
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD) {
            return UPDATE_SLEEP_NONE;
        }
        let (kind, thing, upgrade, number) = (production.m_type, production.m_objectToProduce, production.m_upgradeToResearch, production.m_productionID);
        let isUnit = kind == ProductionType::PRODUCTION_UNIT;
        let (this, Some(player)) = (this.idx(), Object::getControllingPlayer(w, me.idx())) else { return UPDATE_SLEEP_NONE };
        // you can disallow types of units on the fly in scripts, so if there is something in the queue that suddenly can't be build then get rid of it. Don't cancel dozers in the queue.  jba.
        if isUnit && !Player::allowedToBuild(w, player, thing) && !rules(w).TheThingFactory[thing].m_kindof.test(KindOfType::KINDOF_DOZER) {
            w.then(rank::MONEY, me.idx(), move |w| Self::cancelUnitCreate(w, this, number));
            return UPDATE_SLEEP_NONE;
        }

        // how many total logic frames does it take to produce this unit
        let totalProductionFrames = if isUnit {
            ThingTemplate::calcTimeToBuild(w, thing, player)
        } else {
            math::basetype::REAL_TO_INT(rules(w).TheUpgradeCenter[upgrade].m_buildTime * stepsPerSecond(w) as Real)
        };
        let mine = w.mine(this);
        let production = &mut w[mine].m_productionQueue[0];
        production.m_framesUnderConstruction += 1;
        production.m_percentComplete = production.m_framesUnderConstruction as Real / totalProductionFrames as Real * 100.0;

        // if we've reached 100% or more we're done, tada!
        if production.m_percentComplete >= 100.0 {
            if isUnit {
                w.then(rank::MAKE, me.idx(), move |w| Self::makeUnits(w, this))
            } else {
                w.then(rank::ORDER, me.idx(), move |w| Self::giveUpgrade(w, this))
            }
        }
        UPDATE_SLEEP_NONE
    }

    /// What the first of the queue has waited for comes out, if the door lets it. If it can't we'll just keep this unit in the production and keep "overbuilding" it, every frame we will check to see if we can exit and then
    /// move onto production of the next one.
    fn makeUnits(w: &mut Now, this: Idx<ProductionUpdate>) {
        let (d, now, building) = (data::<ProductionUpdateModuleData>(w, this), w.getFrame(), buildingOf(w, this.up()));
        let Some(production) = w[this].m_productionQueue.first().cloned() else { return };
        let (thing, Some(player)) = (production.m_objectToProduce, Object::getControllingPlayer(w, building)) else { return };
        let Some(exit) = Object::getObjectExitInterface(w, building) else {
            // there is no exit interface, this is an error
            return Self::removeFromProductionQueue(w, this, 0);
        };
        for _ in 0..production.getProductionQuantityRemaining() {
            if w[this].m_productionQueue[0].m_exitDoor == ExitDoorType::DOOR_NONE_AVAILABLE {
                w[this].m_productionQueue[0].m_exitDoor = ExitInterface::reserveDoorForExit(w, exit, thing, None)
            }
            let exitDoor = w[this].m_productionQueue[0].m_exitDoor;
            if exitDoor == ExitDoorType::DOOR_NONE_AVAILABLE {
                continue;
            }
            // note, could be DOOR_NONE_NEEDED! so door could be null. (srj)
            // For production buildings that have door animations we will not make the object until the door has been totally opened.
            let isOpen =
                if d.m_numDoorAnimations > 0 && (0..DOOR_COUNT_MAX as i32).contains(&exitDoor.0) { w[this].openDoor(exitDoor.0 as usize, now) } else { true };
            // we now go into the construction complete condition for a while
            if w[this].m_constructionCompleteFrame == 0 {
                w[this].m_constructionCompleteFrame = now;
                w[this].setFlag(Condition::MODELCONDITION_CONSTRUCTION_COMPLETE)
            }
            if isOpen {
                let isFirst = w[this].m_productionQueue[0].m_productionQuantityProduced == 0;
                let newObj = Self::makeUnit(w, player, building, thing, exit, exitDoor);
                showDone(w, Done::Made, newObj, Some(building), isFirst as i32);
                // since we successfully exited via this door, we should NOT call unreserveDoorForExit when we toss this production entry, and the next one needs a door anew.
                let production = &mut w[this].m_productionQueue[0];
                production.m_exitDoor = ExitDoorType::DOOR_NONE_AVAILABLE;
                production.m_productionQuantityProduced += 1
            }
        }
        if w[this].m_productionQueue[0].getProductionQuantityRemaining() == 0 {
            Self::removeFromProductionQueue(w, this, 0)
        }
    }
    fn makeUnit(w: &mut Now, player: Idx<Player>, building: Obj, thing: ThingTemplateRef, exit: Idx<BehaviorModule>, exitDoor: ExitDoorType) -> Obj {
        let team = w[player].m_defaultTeam;
        let newObj = TheThingFactory_newObject(w, thing, team);
        w[newObj].m_producerID = w.getID(building);
        // call the exit interface to do the rally point and position stuff
        ExitInterface::exitObjectViaDoor(w, exit, newObj, exitDoor);
        Player::onUnitCreated(w, player, Some(building), newObj);
        // onCreates have been called on newObj, and after that the owner was set, so now is the time to call the game side of CreateModules
        onBuildComplete(w, newObj);
        AcademyStats::recordProduction(w, player, newObj);
        newObj
    }
    fn giveUpgrade(w: &mut Now, this: Idx<ProductionUpdate>) {
        let building = buildingOf(w, this.up());
        let Some(upgrade) = w[this].m_productionQueue.first().map(|it| it.m_upgradeToResearch) else { return };
        let template = &rules(w).TheUpgradeCenter[upgrade];
        if let Some(player) = Object::getControllingPlayer(w, building) {
            // we finished an upgrade, lets add that money spent on it to the scorekeeper
            ScoreKeeper::addMoneySpent(w, player, template.m_cost);
            AcademyStats::recordUpgrade(w, player, template, false);
            let (index, id) = (w[player].m_playerIndex, w.getID(building));
            ScriptEngine_notifyOfCompletedUpgrade(w, index, &template.m_name, id);
            // update the upgrade status in the player or give the upgrade to the object
            if template.m_type == UpgradeType::UPGRADE_TYPE_PLAYER {
                Player::addUpgrade(w, player, upgrade, UpgradeStatusType::UPGRADE_STATUS_COMPLETE)
            } else {
                Object::giveUpgrade(w, building, upgrade)
            }
        }
        showDone(w, Done::Researched, building, None, upgrade.index() as i32);
        Self::removeFromProductionQueue(w, this, 0)
    }
}

/// The game side of what is made: each module that wants to know hears that its object is finished.
pub fn onBuildComplete(w: &mut Now, object: Obj) {
    for module in w[object].m_behaviors.clone().iter().copied() {
        if let Some(onBuildComplete) = moduleClass(w, module).onBuildComplete {
            onBuildComplete(&mut w.be(object), module)
        }
    }
}
/// The parking places of a building, if whoever is made there has to have one
fn needsParkingPlace(w: &W, building: Obj, unitType: ThingTemplateRef) -> Option<Idx<BehaviorModule>> {
    Object::getParkingPlaceBehaviorInterface(w, building).filter(|pp| ParkingPlaceBehaviorInterface::shouldReserveDoorWhenQueued(w, *pp, unitType))
}

use crate::*;
use players::*;
use text::equalNoCase;
