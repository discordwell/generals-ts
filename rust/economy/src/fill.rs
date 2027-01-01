//! What others call of this crate who lie below it, and the orders of players that build, make and sell.

use crate::*;
use ai::AIUpdateInterfaceMembers;
use enums::{CommandSourceType, ProductionID};
use moving::LocomotorMembers;
use object::*;
use players::PlayerPlayerUpgrades;
use weapons::ObjectWeapons;

/// Puts the functions of this crate into the slots of those who lie below it, and of those who bring the orders of players.
pub fn fill() {
    slots::Player_countForbidden.fill(countForbidden);
    slots::RebuildHoleBehavior_startRebuildProcess.fill(RebuildHoleBehavior::startRebuildProcess);
    slots::SpawnBehavior_orderSlavesDisabledUntil.fill(SpawnBehavior::orderSlavesDisabledUntil);
    slots::SpawnBehavior_orderSlavesToClearDisabled.fill(SpawnBehavior::orderSlavesToClearDisabled);
    slots::SpawnBehavior_slaves.fill(SpawnBehavior::whoObey);
    slots::SpawnBehavior_canAnySlavesAttack.fill(|w, spawner| SpawnBehavior::slaves(w, spawner).iter().any(|slave| Object::isAbleToAttack(w, *slave)));
    slots::SpawnBehavior_getCanAnySlavesUseWeaponAgainstTarget.fill(SpawnBehavior::getCanAnySlavesUseWeaponAgainstTarget);
    slots::SpawnBehavior_onSpawnDeath.fill(SpawnBehavior::onSpawnDeath);
    slots::SpawnBehavior_getClosestSlave.fill(SpawnBehavior::getClosestSlave);
    slots::SpawnBehavior_maySpawnSelfTaskAI.fill(SpawnBehavior::maySpawnSelfTaskAI);
    slots::ProductionUpdate_countUnitTypeInQueue
        .fill(|w, producer, unitType| ProductionUpdate::of(w, producer).map_or(0, |it| ProductionUpdate::countUnitTypeInQueue(w, it, unitType)));
    slots::BuildAssistant_sellObject.fill(BuildAssistant::sellObject);
    slots::AIUpdateInterface_aiIdle.fill(|w, this, source| {
        let mut w = w.be(this);
        if let Some(ai) = w[this].m_ai.map(|ai| w.mine(ai)) {
            AIUpdateInterface::aiIdle(&mut w, ai, source)
        }
    });
    slots::ProductionUpdate_queueCreateUnit.fill(|w, producer, unitType, productionID| {
        if let Some(it) = ProductionUpdate::of(w, producer) {
            ProductionUpdate::queueCreateUnit(w, it, unitType, ProductionID(productionID));
        }
    });
    slots::ProductionUpdate_cancelUnitCreate.fill(|w, producer, productionID| {
        if let Some(it) = ProductionUpdate::of(w, producer) {
            ProductionUpdate::cancelUnitCreate(w, it, ProductionID(productionID))
        }
    });
    slots::ProductionUpdate_cancelUpgrade.fill(|w, producer, upgrade| {
        let upgrade = rules(w).findUpgradeByKey(upgrade);
        if let (Some(it), true) = (ProductionUpdate::of(w, producer), upgrade.is_some()) {
            ProductionUpdate::cancelUpgrade(w, it, upgrade)
        }
    });
    slots::AIGroup_queueUpgrade.fill(|w, group, upgrade| {
        let upgrade = rules(w).findUpgradeByKey(upgrade);
        for producer in group.iter().filter(|_| upgrade.is_some()) {
            // Also for an upgrade of one's own, which queueUpgrade gives to whoever has nothing.
            let canAfford = Object::getControllingPlayer(w, *producer).is_some_and(|player| Player::canAffordUpgrade(w, player, upgrade));
            if let Some(it) = ProductionUpdate::of(w, *producer).filter(|_| canAfford) {
                ProductionUpdate::queueUpgrade(w, it, upgrade);
            }
        }
    });
    slots::BuildAssistant_buildObjectNow.fill(|w, constructor, what, pos, angle| {
        if let Some(player) = Object::getControllingPlayer(w, constructor) {
            BuildAssistant::buildObjectNow(w, Some(constructor), what, pos, angle, player);
        }
    });
    slots::BuildAssistant_buildObjectLineNow.fill(|w, constructor, what, start, end, angle| {
        if let Some(player) = Object::getControllingPlayer(w, constructor) {
            BuildAssistant::buildObjectLineNow(w, constructor, what, start, end, angle, player)
        }
    });
    slots::GameLogic_cancelConstruct.fill(BuildAssistant::cancelConstruct);
    slots::AIGroup_groupSell.fill(|w, group, _| group.iter().for_each(|it| BuildAssistant::sellObject(w, *it)));
    slots::AIGroup_groupRepair.fill(|w, group, target, source| order(w, group, enums::AICommandType::AICMD_REPAIR, target, source));
    slots::AIGroup_groupResumeConstruction.fill(|w, group, target, source| order(w, group, enums::AICommandType::AICMD_RESUME_CONSTRUCTION, target, source));
    slots::AIGroup_groupDock.fill(|w, group, target, source| order(w, group, enums::AICommandType::AICMD_DOCK, target, source));
    slots::SpawnBehavior_orderSlavesDisabledUntil.fill(SpawnBehavior::orderSlavesDisabledUntil);
    slots::SpawnBehavior_orderSlavesToClearDisabled.fill(SpawnBehavior::orderSlavesToClearDisabled);
    slots::ResourceGatheringManager_addSupplyDock.fill(addSupplyDock);
    slots::Object_outOfWalls.fill(outOfWalls);
    slots::Object_setRallyPoint.fill(setRallyPoint)
}
/// The same order to each of a group
fn order(w: &mut Now, group: &[Obj], what: enums::AICommandType, target: Obj, source: CommandSourceType) {
    for who in group {
        let mut w = w.be(*who);
        if let Some(ai) = w[*who].m_ai.map(|ai| w.mine(ai)) {
            AIInterface::aiDoCommand(&mut w, ai, &AICommandParms { m_obj: Some(target), ..AICommandParms::new(what, source) })
        }
    }
}
/// doSetRallyPoint. Where nobody can get on foot there is none, and the page says so to the player.
fn setRallyPoint(w: &mut Now, building: Obj, pos: &math::basetype::Coord3D) {
    let rules = rules(w);
    let onFoot = rules.TheNameKeyGenerator.findKey(b"BasicHumanLocomotor").map(|key| rules.TheLocomotorStore.find(key)).filter(|it| it.is_some());
    // The original makes a locomotor for the question, which draws its random numbers.
    let onFoot = onFoot.map_or(0, |it| Locomotor::new(w, it).template(w).m_surfaces);
    if !Pathfinder_doesPathExistOn(w, onFoot, w[building].getPosition(), pos) {
        return;
    }
    if let Some(exit) = Object::getObjectExitInterface(w, building) {
        ExitInterface::setRallyPoint(w, exit, pos)
    }
}
