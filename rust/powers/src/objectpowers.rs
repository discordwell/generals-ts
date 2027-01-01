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

//! Translated to Rust and changed: of Object.cpp and AIGroup.cpp what has to do with special powers: who has which, and the order to use one; traps, and who changes sides.

use crate::*;
use contain::OpenContainMembers;
use economy::ProductionUpdate;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use players::ObjectObjectOwner;

const BOOBY_TRAP_SCAN_RANGE: Real = 50.0;

/// All modules of special powers that he has
pub fn specialPowers(w: &W, this: Obj) -> Vec<Idx<SpecialPowerModule>> {
    w[this].m_behaviors.iter().filter_map(|module| w.down(*module)).collect()
}
/// All that take their time over one
pub fn specialPowerUpdates(w: &W, this: Obj) -> Vec<Idx<SpecialPowerUpdateModule>> {
    w[this].m_behaviors.iter().filter_map(|module| w.down(*module)).collect()
}

#[members::members(ObjectPowers)]
impl Object {
    /// Given a special power template, find the module in the object that can implement it. There can be at most one
    pub fn getSpecialPowerModule(w: &W, this: Obj, power: SpecialPowerTemplateRef) -> Option<Idx<SpecialPowerModule>> {
        specialPowers(w, this).into_iter().find(|it| SpecialPowerModule::isModuleForPower(w, *it, power))
    }
    /// The first one of this kind, or the first of all for SPECIAL_INVALID
    pub fn findSpecialPowerModuleInterface(w: &W, this: Obj, kind: SpecialPowerType) -> Option<Idx<SpecialPowerModule>> {
        let isIt = |it: &Idx<SpecialPowerModule>| SpecialPowerModule::getSpecialPowerTemplate(w, *it).is_some_and(|power| power.m_type == kind);
        specialPowers(w, this).into_iter().find(|it| kind == SpecialPowerType::SPECIAL_INVALID || isIt(it))
    }
    pub fn hasSpecialPower(w: &W, this: Obj, kind: SpecialPowerType) -> bool {
        w[this].m_specialPowerBits.test(kind)
    }
    pub fn findSpecialAbilityUpdate(w: &W, this: Obj, kind: SpecialPowerType) -> Option<Idx<SpecialAbilityUpdate>> {
        let mut all = w[this].m_behaviors.iter().filter_map(|module| module.down::<SpecialAbilityUpdate>());
        all.find(|it| SpecialAbilityUpdate::getSpecialPowerType(w, *it) == kind)
    }
    /// Simply find the special power module that is currently allowing plotting of positions to target.
    pub fn findSpecialPowerWithOverridableDestinationActive(w: &W, this: Obj) -> Option<Idx<SpecialPowerUpdateModule>> {
        specialPowerUpdates(w, this).into_iter().find(|it| SpecialPowerUpdateInterface::doesSpecialPowerHaveOverridableDestinationActive(w, *it))
    }
    /// Simply find the special power module that is potentially allowed to plot positions to target.
    pub fn findSpecialPowerWithOverridableDestination(w: &W, this: Obj) -> Option<Idx<SpecialPowerUpdateModule>> {
        specialPowerUpdates(w, this).into_iter().find(|it| SpecialPowerUpdateInterface::doesSpecialPowerHaveOverridableDestination(w, *it))
    }
    /// SpecialPowerStore::canUseSpecialPower: he has it, and his player the science for it.
    pub fn canUseSpecialPower(w: &W, this: Obj, power: SpecialPowerTemplateRef) -> bool {
        Self::getSpecialPowerModule(w, this, power).is_some() && hasScienceFor(w, this, power)
    }

    /// Object::doSpecialPower, doSpecialPowerAtObject, AtLocation and UsingWaypoints: `forced` by a script, which needs no science.
    pub fn usePower(w: &mut Now, this: Obj, power: SpecialPowerTemplateRef, at: Use, commandOptions: u32, forced: bool) {
        if w[this].isDisabled() || !forced && !Self::canUseSpecialPower(w, this, power) {
            return;
        }
        // get the module and execute
        if let Some(module) = Self::getSpecialPowerModule(w, this, power) {
            at.with(&mut w.be(this), module, commandOptions)
        }
    }

    /// Whether one has gone off. Who is no enemy of whoever has put it there does not touch it: `victim`.
    pub fn checkAndDetonateBoobyTrap(w: &mut Now, this: Obj, victim: Option<Obj>) -> bool {
        if !w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_BOOBY_TRAPPED) {
            return false;
        }
        let (pos, range) = (*w[this].getPosition(), BOOBY_TRAP_SCAN_RANGE + w[this].m_geometryInfo.getBoundingCircleRadius());
        let id = w.getID(this);
        // Sticky bombs call the thing they are on their producer for just such an occasion
        let isOurs = |w: &W, other: Obj| Object::isKindOf(w, other, KindOfType::KINDOF_BOOBY_TRAP) && w[other].m_producerID == id;
        let found = iterateObjectsNearToFar(w, Around::Pos(pos), range, DistanceCalculationType::FROM_CENTER_2D, |other| isOurs(w, other));
        let Some(trap) = found.first().map(|(trap, _)| *trap) else { return false };
        let Some(update) = Object::findModule::<StickyBombUpdate>(w, trap) else { return false };
        if victim.is_some_and(|victim| Object::getRelationship(w, trap, victim) == Relationship::ALLIES) {
            return false; // Friends don't touch friends boobies.
        }
        StickyBombUpdate::detonate(w, update);
        true // Booby Trapped status will be cleared by stickybomb, as they set it
    }

    /// He belongs to somebody else from now on: a building that was captured, a unit that was talked over. For `detectionTime` frames his old comrades do not see it.
    pub fn defect(w: &mut Now, this: Obj, newTeam: Option<Idx<Team>>, detectionTime: u32) {
        let (Some(player), Some(newTeam)) = (Object::getControllingPlayer(w, this), newTeam) else { return };
        // A unit inside of somebody does not; can't defect from my own team, that would be silly.
        let myTeam = w[player].m_defaultTeam;
        if w[this].m_containedBy.is_some() || myTeam == Some(newTeam) {
            return;
        }
        // things that are under construction, or sold, cannot defect.
        if w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) || w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD) {
            return;
        }
        if let Some(production) = ProductionUpdate::of(w, this) {
            ProductionUpdate::cancelAndRefundAllProduction(w, production)
        }
        // pop it up on the radar, so as to warn those who care. do this first, since after setTeam() the infiltrator becomes the controllingplayer, not me. But don't do this is if the new team is not a real team.
        let newPlayer = Team::getControllingPlayer(w, newTeam);
        if w[newPlayer].m_isPlayableSide && w[player].m_isPlayableSide {
            infiltration(&mut w.be(this), this)
        }
        setUndetectedDefector(w, this, detectionTime > 0);
        damage::ObjectDefectionHelper::startDefectionTimer(w, this, detectionTime, true);

        Object::setTeam(w, this, Some(newTeam));

        Object_handlePartitionCellMaintenance(w, this); // to clear the shoud for my new master
        AIUpdateInterface_aiIdle(w, this, CommandSourceType::CMD_FROM_AI);
        // Play our sound indicating we've been defected. (weird verbage, but true.)
        let voice = Object::getTemplate(w, this).getAudio(ThingTemplateAudioType::TTAUDIO_voiceDefect).clone();
        sound(&mut w.be(this), &voice);
        // Caves really really don't want to do this.
        if let Some(contain) = w[this].m_contain.filter(|contain| ContainModuleInterface::isKickOutOnCapture(w, *contain)) {
            OpenContain::removeAllContained(w, contain, true)
        }
        // if it has parking places, defect anything parked there.
        if let Some(parking) = Object::getParkingPlaceBehaviorInterface(w, this) {
            ParkingPlaceBehaviorInterface::defectAllParkedUnits(w, parking, newTeam, detectionTime)
        }
        // defect any mines that are owned by this structure, right now. unfortunately, structures don't keep list of mines they own
        let id = w.getID(this);
        let isMine = |w: &W, it: Obj| w[it].m_producerID == id && Object::isKindOf(w, it, KindOfType::KINDOF_MINE);
        let mut mines: Vec<Obj> = w.all::<Object>().filter(|it| isMine(w, *it)).collect();
        mines.sort_unstable_by_key(|it| w.number(*it));
        for mine in mines {
            Object::setTeam(w, mine, Some(newTeam))
        }
    }
}

/// Object::friend_setUndetectedDefector
pub fn setUndetectedDefector(w: &mut Now, this: Obj, isDefector: bool) {
    let bit = Object_ObjectPrivateStatusBits::UNDETECTED_DEFECTOR.0 as u8;
    if isDefector { w[this].m_privateStatus |= bit } else { w[this].m_privateStatus &= !bit }
}
fn hasScienceFor(w: &W, this: Obj, power: SpecialPowerTemplateRef) -> bool {
    let needed = rules(w).specialPower(power).m_requiredScience;
    needed == ScienceType::SCIENCE_INVALID || Object::getControllingPlayer(w, this).is_some_and(|player| w[player].hasScience(needed))
}

/// At whom or where a power is used
#[derive(Clone, Copy)]
pub enum Use {
    Here,
    At(Obj),
    /// With the angle that the player has turned the picture of a building to, or INVALID_ANGLE
    Place(Coord3D, Real),
    Way(WaypointID),
}
impl Use {
    pub fn with(self, w: &mut Now, module: Idx<SpecialPowerModule>, commandOptions: u32) {
        match self {
            Use::Here => SpecialPowerModuleInterface::doSpecialPower(w, module, commandOptions),
            Use::At(obj) => SpecialPowerModuleInterface::doSpecialPowerAtObject(w, module, obj, commandOptions),
            Use::Place(loc, angle) => SpecialPowerModuleInterface::doSpecialPowerAtLocation(w, module, &loc, angle, commandOptions),
            Use::Way(way) => SpecialPowerModuleInterface::doSpecialPowerUsingWaypoints(w, module, way, commandOptions),
        }
    }
}

/// AIGroup::groupDoSpecialPower, AtLocation and AtObject. The unit(s)/structure will perform it's special power -- special powers triggered by buildings don't use AIUpdateInterfaces!!!
pub fn groupDoSpecialPower(w: &mut Now, group: &[Obj], specialPowerID: u32, at: Use, objectInWay: Option<Obj>, commandOptions: u32) {
    let power = rules(w).findSpecialPowerTemplateByID(specialPowerID);
    for &object in group {
        // Have to justify the execution in case someone changed their button
        if power.is_none() || !hasScienceFor(w, object, power) {
            continue; // Nice try, smacktard.
        }
        let Some(module) = Object::getSpecialPowerModule(w, object, power) else { continue };
        SpecialPowerModule::startSharedClock(w, module);
        let source = CommandSourceType::CMD_FROM_PLAYER;
        let may = match at {
            Use::Here | Use::Way(_) => ActionManager::canDoSpecialPower(w, object, power, source, commandOptions, true),
            Use::At(target) => ActionManager::canDoSpecialPowerAtObject(w, object, target, source, power, commandOptions, true),
            Use::Place(loc, _) => ActionManager::canDoSpecialPowerAtLocation(w, object, &loc, source, power, objectInWay, commandOptions, true),
        };
        if may {
            at.with(&mut w.be(object), module, commandOptions);
            setUndetectedDefector(w, object, false) // My secret is out
        }
    }
}
/// AIGroup::groupOverrideSpecialPowerDestination
pub fn groupOverrideSpecialPowerDestination(w: &mut Now, group: &[Obj], loc: &Coord3D) {
    for &object in group {
        if let Some(update) = Object::findSpecialPowerWithOverridableDestinationActive(w, object) {
            SpecialPowerUpdateInterface::setSpecialPowerOverridableDestination(&mut w.be(object), update, loc)
        }
    }
}
