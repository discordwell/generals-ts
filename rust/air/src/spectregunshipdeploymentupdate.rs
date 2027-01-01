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

//! Translated to Rust and changed: SpectreGunshipDeploymentUpdate.cpp and SpectreGunshipDeploymentUpdate.h: the command center calls a gunship, which has the same power and begins with it at once.

use crate::{findThing, spectregunshipupdate::ends};
use ai::AIUpdateInterfaceMembers;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::wwmath::WWMath;
use object::*;
use powers::{INVALID_ANGLE, ObjectObjectPowers, SpecialPowerModuleSpecialPowerRules, findClosestEdgePoint, findFarthestEdgePoint};

fields! {
    #[derive(Clone)]
    pub struct SpectreGunshipDeploymentUpdate : SpecialPowerUpdateModule, version 1 {
        m_gunshipID: ObjectID = ObjectID::INVALID_ID, save;
        m_specialPowerModule: Option<Idx<SpecialPowerModule>>, state;
        m_initialTargetPosition: Coord3D, state;
    }
}
class!(SpectreGunshipDeploymentUpdate = classes::SPECTRE_GUNSHIP_DEPLOYMENT_UPDATE, shared, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

impl SpectreGunshipDeploymentUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, _| {
            let me = &w[w.me()];
            // Abort conditions.
            let isOver = me.testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD)
                || me.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
                || me.isEffectivelyDead();
            if isOver { UPDATE_SLEEP_FOREVER } else { UPDATE_SLEEP_NONE }
        }),
        disabledTypesToProcess: Some(|_, _| ends()),
        specialPowerUpdate: Some(&SpecialPowerUpdateInterface {
            initiateIntentToDoSpecialPower: |w, this, power, target, commandOptions| Self::initiate(w, this.cast(), power, target, commandOptions).is_some(),
            getExtraRequiredScience: |w, this| data::<SpectreGunshipDeploymentUpdateModuleData>(w, this).m_extraRequiredScience,
            ..SpecialPowerUpdateModule::SPECIAL_POWER_UPDATE
        }),
        ..ModuleClass::of::<Self>()
    };

    fn initiate(w: &mut Now, this: Idx<Self>, power: SpecialPowerTemplateRef, target: &SpecialPowerTarget, commandOptions: u32) -> Option<()> {
        let (d, me) = (data::<SpectreGunshipDeploymentUpdateModuleData>(w, this), w.owner::<_, Object>(this)?);
        // Check to make sure our modules are connected.
        let module = Object::getSpecialPowerModule(w, me, d.m_specialPowerTemplate).filter(|module| SpecialPowerModule::isModuleForPower(w, *module, power))?;
        if commandOptions & CommandOption::COMMAND_FIRED_BY_SCRIPT.0 as u32 != 0 {
            let now = w.getFrame();
            SpecialPowerModule::setReadyFrame(w, module, now)
        }
        let targetPos = target.pos?;
        (w[this].m_initialTargetPosition, w[this].m_gunshipID) = (targetPos, ObjectID::INVALID_ID);
        // Lets make a gunship, since we have none.
        let template = findThing(w, &d.m_gunshipTemplateName);
        if template.is_some() {
            let team = w[me].m_team;
            let newGunship = TheThingFactory_newObject(w, template, team);
            w[this].m_gunshipID = w.getID(newGunship);
            w[newGunship].m_producerID = w.getID(me);
            Self::place(w, d, me, newGunship, &targetPos);
            // Fire the special power of the gunship
            if let Some(its) = Object::getSpecialPowerModule(w, newGunship, power) {
                SpecialPowerModule::markSpecialPowerTriggered(w, its, Some(&targetPos));
                SpecialPowerModuleInterface::doSpecialPowerAtLocation(w, its, &targetPos, INVALID_ANGLE, commandOptions)
            }
            // Make the gunship selected. The original did so on the screen of every player, whoever owns it. As in the reference, only its owner's does.
            if let Some(player) = Object::getPlayerIndex(w, me) {
                GameLogic_selectObject(w, newGunship, player)
            }
        }
        SpecialPowerModule::markSpecialPowerTriggered(w, module, Some(&targetPos));
        Some(())
    }
    fn place(w: &mut Now, d: &SpectreGunshipDeploymentUpdateModuleData, me: Obj, newGunship: Obj, targetPos: &Coord3D) {
        let mine = *w[me].getPosition();
        let mut creationCoord = match d.m_createLoc {
            GunshipCreateLocType::CREATE_GUNSHIP_AT_EDGE_NEAR_SOURCE => findClosestEdgePoint(w, &mine),
            GunshipCreateLocType::CREATE_GUNSHIP_AT_EDGE_FARTHEST_FROM_SOURCE => findFarthestEdgePoint(w, &mine),
            GunshipCreateLocType::CREATE_GUNSHIP_AT_EDGE_NEAR_TARGET => findClosestEdgePoint(w, targetPos),
            _ => findFarthestEdgePoint(w, targetPos),
        };
        // Here we need to create the point further off the map so we cant see the lame hover and accellerate behavior
        let mut delta = *targetPos - creationCoord;
        let distanceFromTarget = delta.length();
        delta.normalize();
        creationCoord.x = targetPos.x - delta.x * (distanceFromTarget + d.m_gunshipOrbitRadius);
        creationCoord.y = targetPos.y - delta.y * (distanceFromTarget + d.m_gunshipOrbitRadius);
        let mut w = w.be(newGunship);
        let ai = w[newGunship].m_ai.map(|ai| w.mine(ai));
        creationCoord.z = ai.and_then(|ai| AIUpdateInterface::getCurLocomotor(&w, ai)).map_or(0.0, |loco| loco.m_preferredHeight);
        setPosition(&mut w, &creationCoord);
        setOrientation(&mut w, WWMath::Atan2(targetPos.y - creationCoord.y, targetPos.x - creationCoord.x))
    }
}
