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

//! Translated to Rust and changed: SpecialPowerUpdateModule.cpp and SpecialPowerUpdateModule.h: a power that takes its time, and what the other modules of its object ask of it.

use crate::*;
use enums::{ScienceType, WaypointID};
use fields::fields;
use math::basetype::Coord3D;

fields! {
    #[derive(Clone)]
    pub struct SpecialPowerUpdateModule : UpdateModule, state {

    }
}
impl xfer::Snapshot for SpecialPowerUpdateModule {
    /// It has none of its own, so it is that of UpdateModule, without a version more.
    fn xfer(&mut self, xfer: &mut dyn xfer::Xfer) -> xfer::Result<()> {
        self.base.xfer(xfer)
    }
}
class!(SpecialPowerUpdateModule = classes::SPECIAL_POWER_UPDATE_MODULE, shared, open, is UpdateModule BehaviorModule);

/// Against whom or what a power is used: one of the three, or nothing.
#[derive(Clone, Copy, Default, Debug)]
pub struct SpecialPowerTarget {
    pub obj: Option<Obj>,
    pub pos: Option<Coord3D>,
    /// The first waypoint of a way
    pub way: Option<WaypointID>,
}

fn specialPowerUpdateClass(w: &W, this: Idx<SpecialPowerUpdateModule>) -> &'static SpecialPowerUpdateInterface {
    w.the::<ModuleClasses>().get(this.class()).specialPowerUpdate.unwrap_or_else(|| panic!("{this:?} is no update of a special power"))
}
virtuals! {
    pub struct SpecialPowerUpdateInterface by specialPowerUpdateClass;
    /// Whether it has begun.
    fn initiateIntentToDoSpecialPower(w: &mut Now, this: Idx<SpecialPowerUpdateModule>, power: SpecialPowerTemplateRef, target: &SpecialPowerTarget, commandOptions: u32) -> bool;
    /// An object may have several such modules for one power, each for another science.
    fn getExtraRequiredScience(w: &W, this: Idx<SpecialPowerUpdateModule>) -> ScienceType;
    fn isSpecialAbility(w: &W, this: Idx<SpecialPowerUpdateModule>) -> bool;
    fn isActive(w: &W, this: Idx<SpecialPowerUpdateModule>) -> bool;
    /// CommandOption: which button of the control bar is pressed down meanwhile
    fn getCommandOption(w: &W, this: Idx<SpecialPowerUpdateModule>) -> u32;
    /// The player may say anew where it goes, while it is at work.
    fn doesSpecialPowerHaveOverridableDestinationActive(w: &W, this: Idx<SpecialPowerUpdateModule>) -> bool;
    /// Does it have it, even if it's not active?
    fn doesSpecialPowerHaveOverridableDestination(w: &W, this: Idx<SpecialPowerUpdateModule>) -> bool;
    fn setSpecialPowerOverridableDestination(w: &mut Now, this: Idx<SpecialPowerUpdateModule>, loc: &Coord3D);
    fn isPowerCurrentlyInUse(w: &W, this: Idx<SpecialPowerUpdateModule>, command: Option<&CommandButton>) -> bool;
}

impl SpecialPowerUpdateModule {
    pub const MODULE: ModuleClass = ModuleClass { specialPowerUpdate: Some(&Self::SPECIAL_POWER_UPDATE), ..ModuleClass::of::<Self>() };
    /// What a class need not say itself
    pub const SPECIAL_POWER_UPDATE: SpecialPowerUpdateInterface = SpecialPowerUpdateInterface {
        initiateIntentToDoSpecialPower: |_, _, _, _, _| {
            notYet("SpecialPowerUpdateInterface.initiateIntentToDoSpecialPower");
            false
        },
        getExtraRequiredScience: |_, _| ScienceType::SCIENCE_INVALID,
        isSpecialAbility: |_, _| false,
        isActive: |_, _| false,
        getCommandOption: |_, _| 0,
        doesSpecialPowerHaveOverridableDestinationActive: |_, _| false,
        doesSpecialPowerHaveOverridableDestination: |_, _| false,
        setSpecialPowerOverridableDestination: |_, _, _| {},
        isPowerCurrentlyInUse: |_, _, _| false,
    };
    pub fn doesSpecialPowerUpdatePassScienceTest(w: &W, this: Idx<SpecialPowerUpdateModule>) -> bool {
        // An additional optional check for objects with multiple SpecialPowerModules referencing the same SpecialPowerTemplate but with special ScienceType checks.
        // An example are three gunships of one command center, each larger one for a higher science.
        let science = SpecialPowerUpdateInterface::getExtraRequiredScience(w, this);
        let player = w.owner::<_, Object>(this).and_then(|me| Object::getControllingPlayer(w, me));
        science == ScienceType::SCIENCE_INVALID || player.is_some_and(|player| w[player].hasScience(science))
    }
}
