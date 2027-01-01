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

//! Translated to Rust and changed: of AIUpdate.cpp and AIUpdate.h what INI files say.

use super::*;

const MAX_TURRETS: usize = WhichTurretType::MAX_TURRETS.0 as usize;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct AIUpdateModuleData : UpdateModuleData {
        m_locomotorTemplates: Vec<(LocomotorSetType, Vec<LocomotorTemplateRef>)>;
        m_turretData: [Option<Box<TurretAIData>>; MAX_TURRETS], "Turret": place(0, parseTurret), "AltTurret": place(1, parseTurret);
        m_moodAttackCheckRate: u32 = LOGICFRAMES_PER_SECOND as u32 * 2, "MoodAttackCheckRate": INI::parseDurationUnsignedInt;
        m_forbidPlayerCommands: bool, "ForbidPlayerCommands": INI::parseBool;
        m_turretsLinked: bool, "TurretsLinked": INI::parseBool;
        m_autoAcquireEnemiesWhenIdle: u32, "AutoAcquireEnemiesWhenIdle": INI::parseBitString32(TheAutoAcquireEnemiesNames);
    }
}
module_data!(AIUpdateModuleData: UpdateModuleData);

impl AIUpdateModuleData {
    pub fn getLocomotorSet(&self, set: LocomotorSetType) -> Option<&Vec<LocomotorTemplateRef>> {
        self.m_locomotorTemplates.iter().find(|(it, _)| *it == set).map(|(_, templates)| templates)
    }
    /// The locomotors of a thing stand outside of its AI's block.
    pub fn parseLocomotorSet(ini: &mut INI, thing: &mut ThingTemplate, rules: &mut Rules) -> Result<()> {
        let Some(ai) = thing.friend_getAIModuleInfo(rules) else { return error("INI_INVALID_DATA", "a locomotor for an object without an AIUpdate block") };
        let set = LocomotorSetType(INI::scanIndexList(ini.getNextToken()?, TheLocomotorSetNames)?);
        let known = rules.moduleDatas.get::<AIUpdateModuleData>(ai).getLocomotorSet(set);
        if known.is_some_and(|templates| !templates.is_empty()) && ini.getLoadType() != INILoadType::INI_LOAD_CREATE_OVERRIDES {
            return error("INI_INVALID_DATA", "re-specifying a LocomotorSet is no longer allowed");
        }
        let mut templates = Vec::new();
        eachToken(ini, |name| {
            if isNone(name) {
                return Ok(());
            }
            let found = rules.TheLocomotorStore.find(rules.TheNameKeyGenerator.nameToKey(name));
            if found.is_none() {
                return error("INI_INVALID_DATA", format!("Locomotor {} not found!", text::shown(name)));
            }
            templates.push(found);
            Ok(())
        })?;
        // The data belong to every template that has this module, as in the original.
        let all = &mut rules.moduleDatas.get_mut::<AIUpdateModuleData>(ai).m_locomotorTemplates;
        match all.iter_mut().find(|(it, _)| *it == set) {
            Some(known) => known.1 = templates,
            None => all.push((set, templates)),
        }
        Ok(())
    }
}
fn parseTurret(ini: &mut INI, turret: &mut Option<Box<TurretAIData>>, rules: &mut Rules) -> Result<()> {
    if turret.is_some() {
        return error("INI_INVALID_DATA", "only one turret to a customer, for now");
    }
    let mut td = TurretAIData::default();
    ini.initFromINI(&mut td, rules)?;
    *turret = Some(Box::new(td));
    Ok(())
}
