//! Translated to Rust and changed: isOrderHarmless of src/engine/networkorders.ts. An order may be well formed and still be one that the client would not let its player give. Most of them the logic refuses by itself, as in the
//! original. The others are left out here, right before they would be carried out, by everybody alike and also when a recording of the game is played.

use crate::Message;
use economy::buttonsOf;
use enums::*;
use math::basetype::RTS;
use object::*;

type Type = GameMessage_Type;

/// `chosen`: who of his is selected
pub(crate) fn isHarmless(w: &Now, msg: &Message, chosen: &[Obj]) -> bool {
    let argument = |i: usize| msg.getArgument(i).integer();
    let objectOf = |i: usize| w.find::<Object>(argument(i) as u32);
    let isOwn = |object: Option<Obj>| object.is_some_and(|object| Object::getPlayerIndex(w, object) == Some(msg.player));
    // The building or unit that uses its power is named or, with no such object, the chosen ones do.
    let isOwnOrNobody = |object: Option<Obj>| object.is_none() || isOwn(object);
    match msg.kind {
        Type::MSG_ENABLE_RETALIATION_MODE => argument(0) == msg.player as i32,
        Type::MSG_SET_RALLY_POINT => isOwn(objectOf(0)),
        Type::MSG_DO_SPECIAL_POWER | Type::MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION => isOwnOrNobody(objectOf(2)),
        Type::MSG_DO_SPECIAL_POWER_AT_OBJECT => isOwnOrNobody(objectOf(3)),
        Type::MSG_DO_SPECIAL_POWER_AT_LOCATION => isOwnOrNobody(objectOf(msg.arguments.len().max(1) - 1)),
        // Who guards somebody goes wherever he goes, also where his player sees nobody. No button of the game guards an enemy.
        Type::MSG_DO_GUARD_OBJECT
            if w.the::<PlayerList>().m_players.get(msg.player as usize).is_some_and(|player| goesByWhatItSees(w, *player))
                && objectOf(0)
                    .and_then(|it| Object::getPlayerIndex(w, it))
                    .is_some_and(|his| w.the::<PlayerList>().getRelationship(msg.player, his) == Relationship::ENEMIES) =>
        {
            false
        }
        Type::MSG_DO_GUARD_POSITION | Type::MSG_DO_GUARD_OBJECT => {
            (GuardMode::GUARDMODE_NORMAL.0..=GuardMode::GUARDMODE_GUARD_FLYING_UNITS_ONLY.0).contains(&argument(1))
        }
        // What has no button for it, such as a building of nobody's that was captured, would be sold for money too.
        Type::MSG_SELL => chosen.iter().all(|it| isForSale(w, *it)),
        // A weapon that an upgrade brings is there from the start, and only its button is not.
        Type::MSG_DO_WEAPON | Type::MSG_DO_WEAPON_AT_OBJECT | Type::MSG_DO_WEAPON_AT_LOCATION => {
            !w.isOptimized() || chosen.iter().all(|it| hasWeapon(w, *it, WeaponSlotType(argument(0))))
        }
        // Whatever else is chosen would have it at once and for nothing.
        Type::MSG_DOZER_CONSTRUCT | Type::MSG_DOZER_CONSTRUCT_LINE => {
            let what = rules(w).TheThingFactory.iter().find(|(_, it)| it.m_templateID as i32 == argument(0) & 0xffff);
            let isLine = what.is_some_and(|(_, it)| it.m_kindof.test(KindOfType::KINDOF_LINEBUILD));
            let isDozer = chosen.first().is_some_and(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_DOZER));
            isLine == (msg.kind == Type::MSG_DOZER_CONSTRUCT_LINE) && isDozer
        }
        _ => true,
    }
}
/// ControlBar shows one of two buttons: that of the window with the timer, for what makes something every so often, such as a supply drop zone, which has no other buttons; or that of its command set.
fn isForSale(w: &Now, object: Obj) -> bool {
    if w[object].m_behaviors.iter().any(|module| module.class() == classes::OCL_UPDATE) {
        return RTS::GENERALS() || !Object::isKindOf(w, object, KindOfType::KINDOF_TECH_BUILDING);
    }
    buttonsOf(w, object).any(|button| button.m_command == GUICommandType::GUI_COMMAND_SELL)
        && w[object].m_scriptStatus & ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_UNSELLABLE.0 as u8 == 0
}
fn hasWeapon(w: &Now, object: Obj, slot: WeaponSlotType) -> bool {
    let needs = |button: &&CommandButton| {
        button.m_upgradeTemplate.is_some()
            && button.m_command == GUICommandType::GUI_COMMAND_FIRE_WEAPON
            && button.m_weaponSlot == slot
            && button.m_options & CommandOption::NEED_UPGRADE.0 as u32 != 0
    };
    let Some(button) = buttonsOf(w, object).find(needs) else { return true };
    let upgrade = &rules(w).TheUpgradeCenter[button.m_upgradeTemplate];
    if upgrade.m_type == UpgradeType::UPGRADE_TYPE_PLAYER {
        Object::getControllingPlayer(w, object).is_some_and(|player| w[player].hasUpgradeComplete(upgrade.m_upgradeMask))
    } else {
        w[object].m_objectUpgradesCompleted.testForAll(upgrade.m_upgradeMask)
    }
}
