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

//! Translated to Rust and changed: ThingFactory.cpp, ModuleFactory.cpp, and of Object.cpp and GameLogic.cpp how an object comes.

use bitflags::{KindOfMaskType, ModelConditionFlags, ObjectStatusMaskType, WeaponSetFlags};
use damage::ExperienceTrackerMembers;
use enums::*;
use math::basetype::RTS;
use object::*;

use crate::GameLogic;

/// ThingFactory::newObject. It is one deed: everything counts at once.
pub fn newObject(w: &mut Now, template: ThingTemplateRef, team: Option<Idx<Team>>) -> Obj {
    newObjectWithStatus(w, template, team, ObjectStatusMaskType::NONE)
}
/// The same with status bits that are set prior to the onCreate() calls: in the case of constructing.
pub fn newObjectWithStatus(w: &mut Now, template: ThingTemplateRef, team: Option<Idx<Team>>, statusBits: ObjectStatusMaskType) -> Obj {
    // Of some things there are several, which look different: it is one of them, by chance.
    let variations = &rules(w).thing(template).m_buildVariations;
    let chosen =
        if variations.is_empty() { ThingTemplateRef::NONE } else { rules(w).knownTemplate(&variations[w.int(0, variations.len() as i32 - 1) as usize]) };
    let template = if chosen.is_some() { chosen } else { template };
    let me = construct(w, template, team, statusBits);
    if let Some(team) = w[me].m_team {
        // Then I have a Player I can ask about my starting level
        let player = Team::getControllingPlayer(w, team);
        if let Some(level) = players::changeFor(w, &w[player], |side| &side.m_productionVeterancyLevels, Object::getTemplate(w, me)) {
            ExperienceTracker::setVeterancyLevelUnseen(w, me, level)
        }
    }
    let modules = w[me].m_behaviors.clone();
    // allow for inter-Module resolution
    for module in modules.iter() {
        if let Some(onObjectCreated) = moduleClass(w, *module).onObjectCreated {
            onObjectCreated(&mut w.be(me), *module)
        }
    }
    w[me].m_isSelectable = Object::isKindOf(w, me, KindOfType::KINDOF_SELECTABLE);
    // Modules have now been completely created! Only now it can be seen: what they have said of its looks before is lost in the original, as that an Avenger is loaded with its laser.
    w[me].m_modulesReady = true;
    w[me].m_modelCondition = firstLooks(w, me);

    // GameLogic::registerObject
    w.the_mut::<GameLogic>().objects.push(me);
    for (module, phase) in updateModules(w, me) {
        w.enterModule(module, phase, 0)
    }
    // disable occlusion for some time after object is created to allow them to exit the factory/building.
    w[me].m_safeOcclusionFrame = w.getFrame() + Object::getTemplate(w, me).m_occlusionDelay;

    // run the create function for the thing
    for module in modules.iter() {
        if let Some(onCreate) = moduleClass(w, *module).onCreate {
            onCreate(&mut w.be(me), *module)
        }
    }
    PartitionManager_registerObject(w, me);
    initObject(w, me);
    me
}
/// Object::initObject
fn initObject(w: &mut Now, me: Obj) {
    if RTS::GENERALS() {
        // It clears them once more, so an object that is born as a veteran has the weapons of one only after its next promotion.
        w[me].m_curWeaponSetFlags = WeaponSetFlags::NONE;
        Object_updateWeaponSet(w, me);
        w[me].m_weaponBonusCondition = 0
    }
    w[me].m_lastWeaponCondition = [WeaponSetConditionType::WSF_INVALID; WEAPONSLOT_COUNT];
    let hasUpgrades = w[me].m_behaviors.clone().iter().any(|module| moduleClass(w, *module).upgradeMux.is_some());
    if hasUpgrades {
        Object_updateUpgradeModules(w, me)
    }
    // If the player has battle plans (America Strategy Center), then apply those bonuses to this object if applicable.
    if let Some(player) = Object::getControllingPlayer(w, me).filter(|player| w[*player].getNumBattlePlansActive() > 0) {
        Player_joinBattlePlans(w, player, me, true)
    }
    if Object::getControllingPlayer(w, me).is_some() && ScriptEngine_getObjectsShouldReceiveDifficultyBonus(w) {
        scripts::setReceivingDifficultyBonus(w, me, true)
    }
    // For each special power module that we have, add it's type to the specialpower bits. This is for optimal access later.
    for power in powers::specialPowers(w, me) {
        if let Some(power) = SpecialPowerModule::getSpecialPowerTemplate(w, power) {
            w[me].m_specialPowerBits.set(power.m_type, true)
        }
    }
    tellScripts(w, me);
    hasCome(w, me);
    // Everything (like weaponSet flags) is inited, so check if the WeaponSet needs to change. Also of who has no weapon: that is a set too.
    if !RTS::GENERALS() {
        Object_updateWeaponSet(w, me)
    }
    if [KindOfType::KINDOF_MINE, KindOfType::KINDOF_BOOBY_TRAP, KindOfType::KINDOF_DEMOTRAP].into_iter().any(|kind| Object::isKindOf(w, me, kind)) {
        academyOfNobody(w, |it| it.m_mines += 1)
    }
}

/// friend_bindToDrawable: a veteran looks like one, and by night and in the snow it looks otherwise, and its bones may lie elsewhere.
fn firstLooks(w: &W, me: Obj) -> ModelConditionFlags {
    let d = &rules(w).TheGlobalData;
    let (time, weather) = w.the::<ground::TerrainLogic>().timeAndWeather(d);
    let mut looks = weapons::looksOf(&w[me].m_curWeaponSetFlags);
    looks.set(ModelConditionFlagType::MODELCONDITION_NIGHT, d.m_forceModelsToFollowTimeOfDay && time == TimeOfDay::TIME_OF_DAY_NIGHT);
    looks.set(ModelConditionFlagType::MODELCONDITION_SNOW, d.m_forceModelsToFollowWeather && weather == Weather::WEATHER_SNOWY);
    looks
}

/// Its modules that have turns, and when in a frame
pub fn updateModules(w: &W, object: Obj) -> Vec<(Idx<BehaviorModule>, u8)> {
    let classes = w[object].m_behaviors.iter().map(|module| (*module, moduleClass(w, *module)));
    // In the first game the one that lays mines around a building has no turns: it stands nowhere in the order of the others.
    let hasTurns = |module: Idx<BehaviorModule>| !RTS::GENERALS() || module.class() != classes::GENERATE_MINEFIELD_BEHAVIOR;
    classes
        .filter(|(module, class)| class.update.is_some() && hasTurns(*module))
        .map(|(module, class)| (module, class.phase.unwrap_or(world::PHASE_NORMAL)))
        .collect()
}
/// Object's constructor up to its modules: they are all there, and nobody knows of it yet. A saved game goes on from here.
pub fn construct(w: &mut Now, template: ThingTemplateRef, team: Option<Idx<Team>>, m_status: ObjectStatusMaskType) -> Obj {
    let factory = &rules(w).TheThingFactory;
    // Force the thing template to use the most overridden version of itself - jkmcd
    let m_template = factory.getFinalOverride(template);
    let template = &factory[m_template];
    let me = w.begin(Object { m_status, base: Thing { m_template, ..Default::default() }, ..Default::default() });
    let object = &mut w[me];
    object.m_geometryInfo = template.m_geometryInfo.clone();
    object.m_visionRange = template.m_visionRange;
    // Backwards compatible, and perfectly logical default to assign
    object.m_shroudClearingRange = if template.m_shroudClearingRange == -1.0 { template.m_visionRange } else { template.m_shroudClearingRange };
    w[me].m_modelCondition = firstLooks(w, me);
    let more = w.add(ObjectMore::default(), me);
    w[me].m_more = Some(more);
    // If no team is specified in the constructor, then assign the object to the neutral team.
    let team = team.or_else(|| w[w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam);
    Object_setTeam(w, me, team);

    // the helpers are done first -- even before Behaviors! -- in case a module needs to call something that uses them.
    w[more].m_smcHelper = Some(addHelper(w, me, classes::OBJECT_SMC_HELPER));
    // Inactive bodies can't take special damage since they can't take damage
    if !RTS::GENERALS() && template.m_behaviorModuleInfo.iter().all(|info| info.class != classes::INACTIVE_BODY) {
        w[more].m_statusDamageHelper = Some(addHelper(w, me, classes::STATUS_DAMAGE_HELPER));
        w[more].m_subdualDamageHelper = Some(addHelper(w, me, classes::SUBDUAL_DAMAGE_HELPER))
    }
    // if we can ever be a temporary-repulsor, make a repulsor helper. (srj)
    if rules(w).TheAIData.m_enableRepulsors && template.m_kindof.test(KindOfType::KINDOF_CAN_BE_REPULSED) {
        w[more].m_repulsorHelper = Some(addHelper(w, me, classes::OBJECT_REPULSOR_HELPER))
    }
    // shrubbery cannot defect. no, really.
    if template.m_kindof.testForNone(KindOfMaskType::bit(KindOfType::KINDOF_SHRUBBERY.0)) {
        w[more].m_defectionHelper = Some(addHelper(w, me, classes::OBJECT_DEFECTION_HELPER))
    }
    if template.canPossiblyHaveAnyWeapon() {
        // we only need a firingtracker and wshelper if we can possibly have a weapon.
        w[more].m_wsHelper = Some(addHelper(w, me, classes::OBJECT_WEAPON_STATUS_HELPER));
        w[more].m_firingTracker = Some(addHelper(w, me, classes::FIRING_TRACKER));
        if !RTS::GENERALS() {
            w[more].m_tempWeaponBonusHelper = Some(addHelper(w, me, classes::TEMP_WEAPON_BONUS_HELPER))
        }
    }
    for info in &template.m_behaviorModuleInfo {
        addBehavior(w, me, info.class, info.data);
    }
    players::thinkAsTeam(w, me);
    me
}
/// A module that no INI file gives and that has no data
fn addHelper(w: &mut Now, me: Obj, class: u16) -> Idx<BehaviorModule> {
    addBehavior(w, me, class, u32::MAX)
}
/// ModuleFactory::newModule and Object::addBehavior: a module of any class, by its number.
fn addBehavior(w: &mut Now, me: Obj, class: u16, data: u32) -> Idx<BehaviorModule> {
    let module = newModule(w, me, class, data);
    w[me].m_behaviors.push(module);
    // getBody, getContain, getAIUpdateInterface ...: what it is one of
    let (body, contain, ai, stealth) = (w.down(module), w.down(module), w.down(module), module.down());
    let object = &mut w[me];
    object.m_body = body.or(object.m_body);
    object.m_contain = contain.or(object.m_contain);
    object.m_ai = ai.or(object.m_ai);
    object.m_stealth = stealth.or(object.m_stealth);
    // Only of its own class: a train has no m_physics.
    object.m_physics = module.down().or(object.m_physics);
    module
}
