//! What stands in two places has to say the same in both: who sits where, who belongs to which team, how much power a player has, what is being researched. And nobody points to a row that nobody has any more.

use bitflags::UpgradeMaskType;
use economy::{BuildAssistant, ProductionUpdate};
use enums::*;
use math::basetype::RTS;
use object::*;
use players::ObjectObjectUpgrades;
use std::collections::{BTreeMap, BTreeSet};
use world::{Now, World};

/// Whose each thing was when it was seen first: whoever is captured or given away has the upgrades of his new player only when that one gets his next one, as in the original.
pub type Owners = BTreeMap<u32, Option<u8>>;
/// What does not fit together, between two frames
pub fn faults(w: &mut World, owners: &mut Owners) -> Vec<String> {
    // These are only held against others, as in the original.
    const COMPARED: [&str; 3] = ["m_lockedWeaponOnEnter", "m_victimTeam", "m_victimInitialTeam"];
    let dangling = w.dangling().into_iter().filter(|(.., field)| !COMPARED.iter().any(|it| field.ends_with(it)));
    let mut all: Vec<String> = dangling.map(|(part, whose, field)| format!("{part}.{field} of {} points to nobody", named(w, whose))).collect();
    all.extend(partition::looksOfNobody(w).into_iter().map(|(player, what, count)| format!("player {player}: a {what} of nobody in {count} cells")));
    w.now_nobody(|w| {
        let objects = w.the::<GameLogic>().objects.clone();
        let mut executed = Executed::new();
        for module in objects.iter().flat_map(|it| w[*it].m_behaviors.to_vec()).collect::<Vec<_>>() {
            if moduleClass(w, module).upgradeMux.is_some_and(|mux| (mux.mux)(w, module).m_upgradeExecuted) {
                executed.insert(module.bits());
            }
        }
        whoSitsWhere(w, &objects, &mut all);
        whoseTheyAre(w, &objects, &mut all);
        whatPlayersHave(w, &objects, &executed, &mut all);
        for it in objects.iter().copied() {
            owners.entry(w.number(it)).or_insert(Object::getPlayerIndex(w, it));
        }
        let stayed: Vec<Obj> = objects.iter().copied().filter(|it| owners[&w.number(*it)] == Object::getPlayerIndex(w, *it)).collect();
        upgradesThatNobodyGot(w, &stayed, &executed, &mut all);
        howTheyAre(w, &objects, &mut all);
        whoseChildrenTheyAre(w, &objects, &mut all)
    });
    all
}
/// The modules whose upgrade has been carried out
type Executed = BTreeSet<u32>;
fn named(w: &World, number: u32) -> String {
    w.find::<Object>(number).map_or(number.to_string(), |it| format!("{number} {}", w.rules::<Rules>().thing(w[it].m_template).m_nameString))
}
fn name(w: &Now, it: Obj) -> String {
    let me = &w[it];
    let dead = if me.isEffectivelyDead() { " (dead)" } else { "" };
    format!("{} {}{dead}", w.getID(it).0, Object::getTemplate(w, it).m_nameString)
}
fn count(w: &Now, it: Obj, class: u16, executed: &Executed) -> i32 {
    w[it].m_behaviors.iter().filter(|module| module.class() == class && executed.contains(&module.bits())).count() as i32
}

fn whoSitsWhere(w: &Now, objects: &[Obj], all: &mut Vec<String>) {
    for it in objects.iter().copied() {
        if let Some(contain) = w[it].m_contain {
            let inside = ContainModuleInterface::getContainedItemsList(w, contain);
            if ContainModuleInterface::getContainCount(w, contain) as usize != inside.len() {
                all.push(format!("{} counts other riders than it has", name(w, it)))
            }
            for rider in inside {
                if w[rider].m_containedBy.is_none() {
                    all.push(format!("{} sits in {} and does not know it", name(w, rider), name(w, it)))
                }
            }
        }
        // What an Overlord carries on its back says who sits in the Overlord.
        if let Some(around) = w[it].m_containedBy.filter(|_| !Object::isKindOf(w, it, KindOfType::KINDOF_PORTABLE_STRUCTURE)) {
            let inside = w[around].m_contain.map(|contain| ContainModuleInterface::getContainedItemsList(w, contain)).unwrap_or_default();
            if !inside.contains(&it) {
                all.push(format!("{} thinks that it sits in {}", name(w, it), name(w, around)))
            }
        }
    }
}
fn whoseTheyAre(w: &Now, objects: &[Obj], all: &mut Vec<String>) {
    let mut members: BTreeMap<u32, Idx<Team>> = BTreeMap::new();
    for player in w.the::<PlayerList>().m_players.clone() {
        for team in Player::teams(w, player) {
            if w[team].m_player != w[player].m_playerIndex {
                all.push(format!("team {} is not its player's", w[team].m_id))
            }
            for it in &w[team].m_members {
                if let Some(other) = members.insert(it.bits(), team) {
                    all.push(format!("{} is in two teams, {} and {}", name(w, *it), w[other].m_id, w[team].m_id))
                }
            }
        }
    }
    for it in objects.iter().copied() {
        if members.remove(&it.bits()) != w[it].m_team {
            all.push(format!("{} has another team than that which has it", name(w, it)))
        }
    }
    all.extend(members.values().map(|team| format!("team {} has somebody who is not there", w[*team].m_id)))
}
fn whatPlayersHave(w: &Now, objects: &[Obj], executed: &Executed, all: &mut Vec<String>) {
    for player in w.the::<PlayerList>().m_players.iter().copied() {
        let mine: Vec<Obj> = objects.iter().copied().filter(|it| Object::getControllingPlayer(w, *it) == Some(player)).collect();
        let (mut made, mut used, mut radars, mut researched) = (0, 0, 0, UpgradeMaskType::default());
        for it in mine.iter().copied() {
            let (template, me) = (Object::getTemplate(w, it), &w[it]);
            if !me.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
                let bonuses = count(w, it, classes::POWER_PLANT_UPGRADE, executed) + OverchargeBehavior_isOverchargeActive(w, it) as i32;
                match template.m_energyProduction {
                    power if power < 0 => used -= power,
                    power if !me.isDisabled() => made += power + bonuses * template.m_energyBonus,
                    _ => {}
                }
            }
            if !me.isDisabled() {
                radars += count(w, it, classes::RADAR_UPGRADE, executed)
            }
            for module in me.m_behaviors.iter().filter_map(|module| module.down::<ProductionUpdate>()) {
                for entry in w[module].m_productionQueue.iter().filter(|entry| entry.m_type == ProductionType::PRODUCTION_UPGRADE) {
                    let upgrade = &rules(w).TheUpgradeCenter[entry.m_upgradeToResearch];
                    if upgrade.m_type == UpgradeType::UPGRADE_TYPE_PLAYER {
                        researched.set_BitFlags(upgrade.m_upgradeMask)
                    }
                }
            }
        }
        let he = &w[player];
        let who = format!("player {} ({})", he.m_playerIndex, he.m_side);
        // By the rules Original some of it is lost or made when something is off.
        if w.isOptimized() && (made, used) != (he.m_energy.m_energyProduction, he.m_energy.m_energyConsumption) {
            all.push(format!(
                "{who} has power {} and uses {}, and his buildings {made} and {used}",
                he.m_energy.m_energyProduction, he.m_energy.m_energyConsumption
            ))
        }
        if radars != he.m_radarCount {
            all.push(format!("{who} has {} radars, and his things {radars}", he.m_radarCount))
        }
        // An upgrade of a single thing stands there too, for ever, as in the original. Nobody asks for it.
        for (_, upgrade) in rules(w).TheUpgradeCenter.iter().filter(|(_, it)| it.m_type == UpgradeType::UPGRADE_TYPE_PLAYER) {
            if he.m_upgradesInProgress.testForAny(upgrade.m_upgradeMask) != researched.testForAny(upgrade.m_upgradeMask) {
                all.push(format!("{who} waits for {}, or somebody researches it and he does not know it", upgrade.m_name))
            }
        }
        let counts = [he.m_bombardBattlePlans, he.m_holdTheLineBattlePlans, he.m_searchAndDestroyBattlePlans];
        let plans = mine.iter().flat_map(|it| w[*it].m_behaviors.iter()).filter_map(|module| module.down::<powers::BattlePlanUpdate>());
        let plans: Vec<BattlePlanStatus> = plans.map(|module| w[module].m_planAffectingArmy).collect();
        let kinds = [BattlePlanStatus::PLANSTATUS_BOMBARDMENT, BattlePlanStatus::PLANSTATUS_HOLDTHELINE, BattlePlanStatus::PLANSTATUS_SEARCHANDDESTROY];
        if counts != kinds.map(|kind| plans.iter().filter(|it| **it == kind).count() as i32) {
            all.push(format!("{who} has battle plans {counts:?}, and his centers {plans:?}"))
        }
    }
}
fn upgradesThatNobodyGot(w: &Now, objects: &[Obj], executed: &Executed, all: &mut Vec<String>) {
    for it in objects.iter().copied() {
        let me = &w[it];
        // The first game gives a building what comes with an upgrade while it is still being built.
        if !RTS::GENERALS() && me.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            for module in me.m_behaviors.iter().copied().filter(|module| executed.contains(&module.bits())) {
                // Some are turned on from the beginning.
                if moduleClass(w, module).upgradeMux.is_none_or(|mux| (mux.data)(w, module).m_activationUpgradeNames.is_empty()) {
                    continue;
                }
                all.push(format!("{} is built to {} and has an upgrade: {}", name(w, it), me.m_constructionPercent, module.class()))
            }
        }
        if me.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) || me.isEffectivelyDead() || me.isDestroyed() || me.m_team.is_none() {
            continue;
        }
        let mask = Object::upgradesThatCount(w, it);
        for module in me.m_behaviors.iter().copied() {
            let Some(mux) = moduleClass(w, module).upgradeMux else { continue };
            let data = (mux.data)(w, module);
            let wanted = maskOf(w, &data.m_activationUpgradeNames);
            // Who has lost his driver has lost what comes with his rank, and keeps its upgrade.
            if data.m_activationUpgradeNames.iter().any(|it| it.starts_with(b"Upgrade_Veterancy")) {
                continue;
            }
            let isTriggered = if data.m_requiresAllTriggers { mask.testForAll(wanted) } else { mask.testForAny(wanted) };
            if wanted.any() && isTriggered && !mask.testForAny(maskOf(w, &data.m_conflictingUpgradeNames)) && !executed.contains(&module.bits()) {
                let names: Vec<String> = data.m_activationUpgradeNames.iter().map(|it| it.to_string()).collect();
                all.push(format!("{} has not got what comes with {}: {}", name(w, it), names.join(" "), module.class()))
            }
        }
    }
}

/// Ranks, harm, and what somebody is kept from
fn howTheyAre(w: &Now, objects: &[Obj], all: &mut Vec<String>) {
    type Bonus = WeaponBonusConditionType;
    let now = w.getFrame();
    let sold = &w.the::<BuildAssistant>().m_sellList;
    for it in objects.iter().copied() {
        let me = &w[it];
        for (at, till) in me.m_disabledTillFrame.iter().enumerate() {
            let is = me.isDisabledByType(DisabledType(at as i32));
            if is && *till < now || !is && *till > now {
                all.push(format!("{} is disabled, {at}: {is}, until {till}, and now is {now}", name(w, it)))
            }
        }
        if me.testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD) != sold.iter().any(|(id, _)| *id == w.getID(it)) {
            all.push(format!("{} is sold, or it is not, and the list says otherwise", name(w, it)))
        }
        if let Some(body) = Object::getActiveBody(w, it) {
            let (body, t) = (&w[body], &rules(w).TheGlobalData);
            let part = body.m_currentHealth / body.m_maxHealth;
            let state = [t.m_unitDamagedThresh, t.m_unitReallyDamagedThresh, 0.0].iter().filter(|it| part <= **it).count() as i32;
            if state != body.m_curDamageState.0 && !me.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
                all.push(format!("{} has {} of {} and is in state {:?}", name(w, it), body.m_currentHealth, body.m_maxHealth, body.m_curDamageState))
            }
            if (body.m_currentHealth <= 0.0) != me.isEffectivelyDead() {
                all.push(format!("{} has {} and lives or not", name(w, it), body.m_currentHealth))
            }
        }
        let level = me.m_experienceTracker.m_currentLevel.0;
        let bonuses = [Bonus::WEAPONBONUSCONDITION_VETERAN, Bonus::WEAPONBONUSCONDITION_ELITE, Bonus::WEAPONBONUSCONDITION_HERO];
        // In the first game who is born with a rank has the weapons of one only after his next promotion: its Object::initObject clears them.
        let isBornSo = RTS::GENERALS() && !bonuses.iter().any(|it| me.testWeaponBonusCondition(*it));
        for (at, bonus) in bonuses.into_iter().enumerate().filter(|_| !isBornSo) {
            if me.testWeaponBonusCondition(bonus) != (level == at as i32 + 1) {
                all.push(format!("{} has rank {level} and the weapons of another: {:b}, {:?}", name(w, it), me.m_weaponBonusCondition, me.m_curWeaponSetFlags))
            }
        }
        // What is only begun hears of it when it is whole.
        let needsPower = Object::isKindOf(w, it, KindOfType::KINDOF_POWERED) && !me.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        if let Some(player) = Object::getControllingPlayer(w, it).filter(|_| needsPower) {
            let isDark = !w[player].m_energy.hasSufficientPower(now);
            if isDark != me.isDisabledByType(DisabledType::DISABLED_UNDERPOWERED) {
                all.push(format!("{} is off for want of power: {}, and its player has none: {isDark}", name(w, it), !isDark))
            }
        }
        if let Some(contain) = me.m_contain.filter(|contain| w.is::<OpenContain>(*contain)) {
            let hides = |rider: &&Obj| Object::isKindOf(w, **rider, KindOfType::KINDOF_STEALTH_GARRISON);
            let hidden = w[contain].m_containList.iter().filter(hides).count();
            if hidden != w[contain].m_stealthUnitsContained as usize {
                all.push(format!("{} has {hidden} riders who can hide and counts {}", name(w, it), w[contain].m_stealthUnitsContained))
            }
        }
    }
}
/// Who was made by whom, and who has a place somewhere
fn whoseChildrenTheyAre(w: &Now, objects: &[Obj], all: &mut Vec<String>) {
    for it in objects.iter().copied() {
        for module in w[it].m_behaviors.iter().copied() {
            if let Some(spawns) = module.down::<economy::SpawnBehavior>() {
                let spawns = &w[spawns];
                let there: Vec<Option<Obj>> = spawns.m_spawnIDs.iter().map(|id| w.findObjectByID(*id)).collect();
                if there.iter().any(Option::is_none) {
                    all.push(format!("{} has sent out somebody who is not there", name(w, it)))
                }
                if spawns.m_spawnCount >= 0 && spawns.m_spawnCount as usize != there.len() {
                    all.push(format!("{} has sent out {} and counts {}", name(w, it), there.len(), spawns.m_spawnCount))
                }
            }
            if let Some(dock) = Object::getDockUpdateInterface(w, it).filter(|dock| dock.bits() == module.bits()) {
                for id in w[dock].m_approachPositionOwners.iter().chain([&w[dock].m_activeDocker]).filter(|id| **id != ObjectID::INVALID_ID) {
                    if w.findObjectByID(*id).is_none() {
                        all.push(format!("{} waits for somebody who is not there", name(w, it)))
                    }
                }
            }
        }
    }
    for player in w.the::<PlayerList>().m_players.iter().copied() {
        let (he, tunnels) = (&w[player], &w[player].m_tunnelSystem);
        let isMine = |id: &ObjectID| w.findObjectByID(*id).is_some_and(|it| Object::getControllingPlayer(w, it) == Some(player) && !w[it].isEffectivelyDead());
        if tunnels.m_tunnelCount as usize != tunnels.m_tunnelIDs.len() || !tunnels.m_tunnelIDs.iter().all(isMine) {
            all.push(format!("player {} ({}) has {} tunnels: {:?}", he.m_playerIndex, he.m_side, tunnels.m_tunnelCount, tunnels.m_tunnelIDs))
        }
    }
}
