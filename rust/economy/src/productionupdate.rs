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

use bitflags::{DisabledMaskType, ModelConditionFlags};
use enums::*;
use fields::fields;
use object::*;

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
class!(ProductionUpdate = classes::PRODUCTION_UPDATE, shared, is UpdateModule BehaviorModule);
// XFER 1

impl ProductionUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("ProductionUpdate.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::NONE),
        onDie: Some(|_, _, _| notYet("ProductionUpdate.onDie")),
        ..ModuleClass::unsaved::<Self>()
    };
}
