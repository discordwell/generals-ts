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

//! Translated to Rust and changed: GameLogicDispatch.cpp: what an order of a player does to his units, and who of them is selected. What an order does then stands with whoever does it: `object/src/calls.rs` has their names.

mod harmless;
mod networkorders;
pub use networkorders::*;

use bitflags::ObjectStatusMaskType;
use enums::*;
use math::basetype::{Coord3D, RTS};
use object::*;
use std::collections::BTreeSet;
use world::{Order, World};

type Type = GameMessage_Type;
const CMD_FROM_PLAYER: CommandSourceType = CommandSourceType::CMD_FROM_PLAYER;
const NO_MAX_SHOTS_LIMIT: i32 = 0x7fffffff;

/// GameMessageArgumentType: the words of one argument. As in the original nobody looks at what it is before he takes it.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Argument(pub [u32; 4]);
impl Argument {
    pub fn integer(self) -> i32 {
        self.0[0] as i32
    }
    pub fn real(self) -> Real {
        Real::from_bits(self.0[0])
    }
    pub fn boolean(self) -> bool {
        self.0[0] & 0xff != 0
    }
    pub fn location(self) -> Coord3D {
        let [x, y, z] = [0, 1, 2].map(|i| Real::from_bits(self.0[i]));
        Coord3D { x, y, z }
    }
}

/// GameMessage
#[derive(Clone, Default, PartialEq, Debug)]
pub struct Message {
    pub kind: Type,
    pub player: u8,
    pub arguments: Vec<Argument>,
}
impl Message {
    /// One that is not there is empty.
    fn getArgument(&self, i: usize) -> Argument {
        self.arguments.get(i).copied().unwrap_or_default()
    }
}

/// AIGroup::add: a thing without an AI takes orders only when it is one of these, such as a building that lets somebody out.
const validNonAIKindofs: [KindOfType; 2] = [KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_ALWAYS_SELECTABLE];
fn takesOrders(w: &W, it: Obj) -> bool {
    w[it].m_ai.is_some() || validNonAIKindofs.iter().any(|kind| Object::isKindOf(w, it, *kind))
}
/// Who stands in it twice is where he stands last. The list may come from anybody, and have the same one in it ten thousand times.
fn once(squad: impl DoubleEndedIterator<Item = ObjectID>) -> Squad {
    let mut met = BTreeSet::new();
    let mut all: Squad = squad.rev().filter(|id| met.insert(id.0)).collect();
    all.reverse();
    all
}
/// Squad::getLiveObjects as a group: those who are there and can be selected, in the order of the list.
fn groupOf(w: &W, squad: &Squad) -> Vec<Obj> {
    let all = once(squad.iter().copied()).into_iter().filter_map(|id| w.findObjectByID(id));
    all.filter(|it| Object::isSelectable(w, *it) && takesOrders(w, *it)).collect()
}
fn idsOf(w: &W, group: &[Obj]) -> Squad {
    group.iter().map(|it| w.getID(*it)).collect()
}
/// Player::getCurrentSelectionAsAIGroup. Whoever has gone goes from the list too.
fn currentSelection(w: &mut Now, player: Idx<Player>) -> Vec<Obj> {
    let mut selection = std::mem::take(&mut w[player].m_currentSelection);
    selection.retain(|id| w.findObjectByID(*id).is_some());
    let group = groupOf(w, &selection);
    // As in the original the same one may stand in it several times, but it does not grow with each order for ever.
    if selection.len() > w.the::<GameLogic>().objects.len() {
        selection = once(selection.into_iter())
    }
    w[player].m_currentSelection = selection;
    group
}
/// GameLogic::deselectObject, for all of them at once. Who cannot be selected now goes with them.
fn deselectObjects(w: &mut Now, objects: &[Obj], player: Idx<Player>) {
    let those: BTreeSet<u32> = objects.iter().map(|it| it.bits()).collect();
    let mut group = currentSelection(w, player);
    group.retain(|it| !those.contains(&it.bits()));
    w[player].m_currentSelection = idsOf(w, &group)
}
/// Puts what others call into its slots: whoever begins a world in which people give orders calls it once.
pub fn fill() {
    slots::GameLogic_selectObject.fill(|w, object, player| {
        // Of several who lead this army nobody loses whom he has chosen since another one has called a gunship.
        if w.the::<scripts::ScriptEngine>().m_isCrew {
            return;
        }
        let who = w.getID(object);
        if let Some(this) = w.the::<PlayerList>().m_players.get(player as usize).copied() {
            w[this].m_currentSelection = if takesOrders(w, object) { vec![who] } else { Vec::new() }
        }
        show(&mut w.be(object), Audience::Player(player), Seen::Selected { who })
    });
    slots::InGameUI_isSelected.fill(|w, player, object| {
        let list = w.the::<PlayerList>();
        let (Some(player), id) = (list.m_players.get(player as usize), w.getID(object)) else { return false };
        let player = &w[*player];
        player.m_currentSelection.contains(&id) || player.m_hands.iter().any(|hand| hand.m_currentSelection.contains(&id))
    });
    slots::GameLogic_deselectObject.fill(|w, object| {
        for player in w.the::<PlayerList>().m_players.clone() {
            for seat in 0..=w[player].m_hands.len() {
                w[player].swapHand(seat);
                deselectObjects(w, &[object], player);
                w[player].swapHand(seat)
            }
        }
        let id = w.getID(object);
        show(&mut w.be(object), Audience::All, Seen::Deselected { who: id })
    })
}

/// The squads on the number keys: Player::processCreateTeamGameMessage and the two that follow it. After such an order the player's window says nothing more: who is in the squad is selected.
fn squadOrder(w: &mut Now, msg: &Message, player: Idx<Player>) -> bool {
    let number = |first: Type| usize::try_from(msg.kind.0 - first.0).ok().filter(|number| *number < NUM_HOTKEY_SQUADS);
    if let Some(at) = number(Type::MSG_CREATE_TEAM0) {
        let mut ids = once(msg.arguments.iter().map(|it| ObjectID(it.integer())));
        ids.retain(|id| w.findObjectByID(*id).is_some());
        // first, remove them from any other hotkey squads they are in.
        let those: BTreeSet<i32> = ids.iter().map(|id| id.0).collect();
        for squad in &mut w[player].m_squads {
            squad.retain(|id| !those.contains(&id.0))
        }
        w[player].m_squads[at] = ids
    } else if let Some((at, isNew)) = number(Type::MSG_SELECT_TEAM0).map(|at| (at, true)).or(number(Type::MSG_ADD_TEAM0).map(|at| (at, false))) {
        // Squad::getLiveObjects: whoever has gone goes from the list too.
        let mut squad = std::mem::take(&mut w[player].m_squads[at]);
        squad.retain(|id| w.findObjectByID(*id).is_some());
        let live: Squad = squad.iter().copied().filter(|id| w.findObjectByID(*id).is_some_and(|it| Object::isSelectable(w, it))).collect();
        w[player].m_squads[at] = squad;
        if isNew {
            w[player].m_currentSelection.clear()
        }
        w[player].m_currentSelection.extend(live)
    } else {
        return false;
    }
    true
}

/// So many seats a room has at most.
const MOST_SEATS: usize = 63;
/// No order of a player's, and nobody can send it: from here on chance decides otherwise, by this number. Whoever plays many matches from one beginning gives it first, and so it stands in the recording.
pub const NEW_CHANCE: i32 = 3100;

/// What scripts wait for and only a page knows comes as an order too, with a number behind all of GameMessage::Type: src/rust/scripts.ts has the same. A name lies in the bytes of the arguments, with zeros behind it.
fn answerOf(msg: &Message) -> Option<scripts::Answer> {
    let name = || -> text::AsciiString {
        let bytes: Vec<u8> = msg.arguments.iter().flat_map(|it| it.0).flat_map(u32::to_le_bytes).take_while(|byte| *byte != 0).collect();
        bytes[..].into()
    };
    match msg.kind.0 {
        3000 => {
            // Of several who lead an army each says which way of the camera it was. One who plays alone says only the rest.
            let (number, frozen) =
                if let [number, frozen] = msg.arguments[..] { (Some(number.0[0]), Some(frozen)) } else { (None, msg.arguments.first().copied()) };
            Some(scripts::Answer::CameraMovementFinished { isTimeFrozen: frozen.is_some_and(|it| it.0[0] != 0), number })
        }
        3001 => Some(scripts::Answer::VideoCompleted(name())),
        3002 => Some(scripts::Answer::UIInteract(name())),
        3003 => {
            let text = name();
            let space = text.iter().position(|byte| *byte == b' ')?;
            let times = std::str::from_utf8(&text[..space]).ok()?.parse().ok()?;
            Some(scripts::Answer::MusicTrack(text[space + 1..].into(), times))
        }
        3004 => Some(scripts::Answer::SoundLengths(msg.arguments.iter().map(|it| it.integer()).collect())),
        3005 => Some(scripts::Answer::PopupRead(msg.getArgument(0).0[0])),
        _ => None,
    }
}

/// It says to the scripts what they wait for, and is no order of a player's.
pub fn isAnswer(msg: &Message) -> bool {
    answerOf(msg).is_some()
}

/// GameLogic::logicMessageDispatcher
pub fn dispatch(w: &mut World, msg: &Message) {
    carryOut(w, msg, false)
}
/// An order of one of those who lead an army together: he has chosen whom he has chosen.
pub fn dispatchOf(w: &mut World, msg: &Message, seat: u8) {
    let Some(this) = w.the::<PlayerList>().m_players.get(msg.player as usize).copied().filter(|_| seat > 0) else { return dispatch(w, msg) };
    let seat = (seat as usize).min(MOST_SEATS);
    w[this].swapHand(seat);
    dispatch(w, msg);
    w[this].swapHand(seat)
}
/// The same for a war that lasts (`start::keepAlive`): there computers lead the armies of people who give orders too.
pub fn dispatchBesideComputer(w: &mut World, msg: &Message) {
    carryOut(w, msg, true)
}
fn carryOut(w: &mut World, msg: &Message, isBesideComputer: bool) {
    if msg.kind.0 == NEW_CHANCE {
        return w.stir(msg.getArgument(0).0[0]);
    }
    if let Some(answer) = answerOf(msg) {
        return w.now_nobody(|w| scripts::ScriptEngine::hear(w, answer));
    }
    let player = msg.player;
    let Some(this) = w.the::<PlayerList>().m_players.get(player as usize).copied() else { return };
    if !isBesideComputer && w.ask(|w| scripts::isOrderOfAbsent(w, player, msg.kind)) {
        return;
    }
    let find = |w: &World, i: usize| w.find::<Object>(msg.getArgument(i).0[0]);

    // We can't issue commands to groups that contain units that don't belong the issuing player.
    let mut group = w.now_nobody(|w| currentSelection(w, this));
    let isToOpen = matches!(msg.kind, Type::MSG_EVACUATE | Type::MSG_EXIT);
    w.ask(|w| group.retain(|it| Object::getPlayerIndex(w, *it) == Some(player) || isToOpen && opensTunnel(w, player, *it)));
    // A closed fault: what is still being built can only be cancelled, and does nothing at any other order.
    if w.ask(|w| w.isOptimized()) && msg.kind != Type::MSG_DOZER_CANCEL_CONSTRUCT {
        let underConstruction = ObjectStatusMaskType::of([ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION]);
        group.retain(|it| w[*it].m_status.testForNone(underConstruction))
    }
    if w.now_nobody(|w| squadOrder(w, msg, this)) {
        return;
    }
    let group = &group[..];
    // By the rules Original only among others, where not every machine is honest.
    let isChecked = w.order() != Order::Exact || w.the::<scripts::ScriptEngine>().isAmongOthers();
    if isChecked && !w.now_nobody(|w| harmless::isHarmless(w, msg, group)) {
        return;
    }
    let single = group.first().copied();
    let toGroup = |w: &mut World, does: &dyn Fn(&mut Now)| {
        if let Some(first) = single {
            w.now(first, |w| AIGroup_give(w, group, does))
        }
    };
    // Many orders release any temporary locks.
    let unlocked = |w: &mut World, does: &dyn Fn(&mut Now)| {
        toGroup(w, &|w| {
            AIGroup_releaseWeaponLockForGroup(w, group, WeaponLockType::LOCKED_TEMPORARILY);
            does(w)
        })
    };
    // lock it just till the weapon is empty or the attack is "done"
    let locked = |w: &mut World, does: &dyn Fn(&mut Now)| {
        let slot = WeaponSlotType(msg.getArgument(0).integer());
        toGroup(w, &|w| {
            if AIGroup_setWeaponLockForGroup(w, group, slot, WeaponLockType::LOCKED_TEMPORARILY) {
                does(w)
            }
        })
    };
    let at = |i: usize| msg.getArgument(i).location();

    match msg.kind {
        Type::MSG_CREATE_SELECTED_GROUP | Type::MSG_CREATE_SELECTED_GROUP_NO_SOUND => {
            // selectObject: the first one begins a new selection, and only then a building can be selected.
            let mut createNewSelection = msg.getArgument(0).boolean();
            for i in 1..msg.arguments.len() {
                let Some(object) = find(w, i) else { continue };
                if createNewSelection {
                    w[this].m_currentSelection.clear()
                }
                if w.ask(|w| (createNewSelection || Object::isMassSelectable(w, object)) && takesOrders(w, object)) {
                    w[this].m_currentSelection.push(ObjectID(msg.getArgument(i).integer()))
                }
                createNewSelection = false
            }
        }
        Type::MSG_REMOVE_FROM_SELECTED_GROUP => {
            let those: Vec<Obj> = (0..msg.arguments.len()).filter_map(|i| find(w, i)).collect();
            if !those.is_empty() {
                w.now_nobody(|w| deselectObjects(w, &those, this))
            }
        }
        Type::MSG_DESTROY_SELECTED_GROUP => w[this].m_currentSelection.clear(),

        Type::MSG_DO_MOVETO | Type::MSG_DO_FORCEMOVETO | Type::MSG_DO_SALVAGE => {
            unlocked(w, &|w| AIGroup_groupMoveToPosition(w, group, &at(0), false, CMD_FROM_PLAYER))
        }
        Type::MSG_ADD_WAYPOINT => unlocked(w, &|w| AIGroup_groupMoveToPosition(w, group, &at(0), true, CMD_FROM_PLAYER)),
        Type::MSG_DO_ATTACKMOVETO => unlocked(w, &|w| AIGroup_groupAttackMoveToPosition(w, group, &at(0), NO_MAX_SHOTS_LIMIT, CMD_FROM_PLAYER)),
        Type::MSG_DO_STOP => toGroup(w, &|w| AIGroup_groupIdle(w, group, CMD_FROM_PLAYER)),
        Type::MSG_DO_SCATTER => toGroup(w, &|w| AIGroup_groupScatter(w, group, CMD_FROM_PLAYER)),
        Type::MSG_CREATE_FORMATION => toGroup(w, &|w| AIGroup_groupCreateFormation(w, group, CMD_FROM_PLAYER)),
        Type::MSG_DO_CHEER => toGroup(w, &|w| AIGroup_groupCheer(w, group, CMD_FROM_PLAYER)),
        Type::MSG_DO_GUARD_POSITION => toGroup(w, &|w| AIGroup_groupGuardPosition(w, group, &at(0), GuardMode(msg.getArgument(1).integer()), CMD_FROM_PLAYER)),
        Type::MSG_DO_GUARD_OBJECT => {
            if let Some(guarded) = find(w, 0) {
                toGroup(w, &|w| AIGroup_groupGuardObject(w, group, guarded, GuardMode(msg.getArgument(1).integer()), CMD_FROM_PLAYER))
            }
        }

        Type::MSG_DO_ATTACK_OBJECT => {
            // Check enemy, as it is possible that he died this frame.
            if let Some(enemy) = find(w, 0) {
                unlocked(w, &|w| AIGroup_groupAttackObject(w, group, enemy, NO_MAX_SHOTS_LIMIT, CMD_FROM_PLAYER))
            }
        }
        Type::MSG_DO_FORCE_ATTACK_OBJECT => {
            if let Some(enemy) = find(w, 0) {
                unlocked(w, &|w| AIGroup_groupForceAttackObject(w, group, enemy, NO_MAX_SHOTS_LIMIT, CMD_FROM_PLAYER))
            }
        }
        Type::MSG_DO_FORCE_ATTACK_GROUND => toGroup(w, &|w| {
            // This allows the toxin tractor to force attack while contaminating. The temporary lock fails whenever a permanent one is in effect, so rangers and scud launchers keep their weapon.
            let forceAttackRequiresPrimaryWeapon = !AIGroup_isIdle(w, group);
            if forceAttackRequiresPrimaryWeapon {
                AIGroup_setWeaponLockForGroup(w, group, WeaponSlotType::PRIMARY_WEAPON, WeaponLockType::LOCKED_TEMPORARILY);
            } else {
                AIGroup_releaseWeaponLockForGroup(w, group, WeaponLockType::LOCKED_TEMPORARILY)
            }
            AIGroup_groupAttackPosition(w, group, Some(at(0)), NO_MAX_SHOTS_LIMIT, CMD_FROM_PLAYER);
            if forceAttackRequiresPrimaryWeapon {
                AIGroup_releaseWeaponLockForGroup(w, group, WeaponLockType::LOCKED_TEMPORARILY)
            }
        }),
        Type::MSG_DO_WEAPON => locked(w, &|w| AIGroup_groupAttackPosition(w, group, None, msg.getArgument(1).integer(), CMD_FROM_PLAYER)),
        Type::MSG_DO_WEAPON_AT_LOCATION => locked(w, &|w| AIGroup_groupAttackPosition(w, group, Some(at(1)), msg.getArgument(2).integer(), CMD_FROM_PLAYER)),
        Type::MSG_DO_WEAPON_AT_OBJECT => {
            if let Some(target) = find(w, 1) {
                locked(w, &|w| AIGroup_groupAttackObject(w, group, target, msg.getArgument(2).integer(), CMD_FROM_PLAYER))
            }
        }
        Type::MSG_SWITCH_WEAPONS => toGroup(w, &|w| {
            // lock until un-switched, or switched to something else.
            AIGroup_setWeaponLockForGroup(w, group, WeaponSlotType(msg.getArgument(0).integer()), WeaponLockType::LOCKED_PERMANENTLY);
        }),
        Type::MSG_SET_MINE_CLEARING_DETAIL => toGroup(w, &|w| AIGroup_setMineClearingDetail(w, group, true)),
        Type::MSG_ENABLE_RETALIATION_MODE if !RTS::GENERALS() => {
            let (whose, set) = (msg.getArgument(0).integer(), msg.getArgument(1).boolean());
            if (0..w.the::<PlayerList>().getPlayerCount() as i32).contains(&whose) {
                w.now_nobody(|w| Player_setLogicalRetaliationModeEnabled(w, whose as u8, set))
            }
        }

        Type::MSG_ENTER => {
            if let Some(enter) = find(w, 1) {
                unlocked(w, &|w| AIGroup_groupEnter(w, group, enter, CMD_FROM_PLAYER))
            }
        }
        Type::MSG_EXIT => {
            // sanity, the player must actually control this object
            if let (Some(who), Some(container)) = (find(w, 0), single)
                && w.ask(|w| areTogether(w, Object::getPlayerIndex(w, who), Some(player)))
            {
                w.now(who, |w| {
                    AIGroup_releaseWeaponLockForGroup(w, &[who], WeaponLockType::LOCKED_TEMPORARILY);
                    AIUpdateInterface_aiExit(w, who, container, CMD_FROM_PLAYER)
                })
            }
        }
        Type::MSG_EVACUATE => unlocked(w, &|w| AIGroup_groupEvacuate(w, group, CMD_FROM_PLAYER)),
        Type::MSG_EXECUTE_RAILED_TRANSPORT => toGroup(w, &|w| AIGroup_groupExecuteRailedTransport(w, group, CMD_FROM_PLAYER)),
        Type::MSG_COMBATDROP_AT_OBJECT => {
            if let Some(target) = find(w, 0) {
                let pos = *w[target].getPosition();
                toGroup(w, &|w| AIGroup_groupCombatDrop(w, group, Some(target), &pos, CMD_FROM_PLAYER))
            }
        }
        Type::MSG_COMBATDROP_AT_LOCATION => toGroup(w, &|w| AIGroup_groupCombatDrop(w, group, None, &at(0), CMD_FROM_PLAYER)),

        Type::MSG_INTERNET_HACK => unlocked(w, &|w| AIGroup_groupHackInternet(w, group, CMD_FROM_PLAYER)),
        Type::MSG_GET_REPAIRED | Type::MSG_DOCK | Type::MSG_GET_HEALED | Type::MSG_DO_REPAIR | Type::MSG_RESUME_CONSTRUCTION => {
            if let Some(target) = find(w, 0) {
                toGroup(w, &|w| match msg.kind {
                    Type::MSG_GET_REPAIRED => AIGroup_groupGetRepaired(w, group, target, CMD_FROM_PLAYER),
                    Type::MSG_DOCK => AIGroup_groupDock(w, group, target, CMD_FROM_PLAYER),
                    // tell the currently selected group to enter the building for healing
                    Type::MSG_GET_HEALED => AIGroup_groupGetHealed(w, group, target, CMD_FROM_PLAYER),
                    // only one of the group will actually go ahead and do the repair
                    Type::MSG_DO_REPAIR => AIGroup_groupRepair(w, group, target, CMD_FROM_PLAYER),
                    _ => AIGroup_groupResumeConstruction(w, group, target, CMD_FROM_PLAYER),
                })
            }
        }
        Type::MSG_SELL => toGroup(w, &|w| AIGroup_groupSell(w, group, CMD_FROM_PLAYER)),
        Type::MSG_TOGGLE_OVERCHARGE => toGroup(w, &|w| AIGroup_groupToggleOvercharge(w, group, CMD_FROM_PLAYER)),
        Type::MSG_SET_RALLY_POINT => {
            if let Some(building) = find(w, 0) {
                w.now(building, |w| Object_setRallyPoint(w, building, &at(1)))
            }
        }

        Type::MSG_QUEUE_UPGRADE => toGroup(w, &|w| AIGroup_queueUpgrade(w, group, NameKeyType(msg.getArgument(1).integer()))),
        Type::MSG_CANCEL_UPGRADE => toGroup(w, &|w| ProductionUpdate_cancelUpgrade(w, group[0], NameKeyType(msg.getArgument(0).integer()))),
        Type::MSG_QUEUE_UNIT_CREATE => {
            let what = findByTemplateID(w, msg.getArgument(0).integer());
            if what.is_some() {
                toGroup(w, &|w| ProductionUpdate_queueCreateUnit(w, group[0], what, msg.getArgument(1).integer()))
            }
        }
        Type::MSG_CANCEL_UNIT_CREATE => toGroup(w, &|w| ProductionUpdate_cancelUnitCreate(w, group[0], msg.getArgument(0).integer())),
        Type::MSG_DOZER_CONSTRUCT | Type::MSG_DOZER_CONSTRUCT_LINE => {
            let (what, angle) = (findByTemplateID(w, msg.getArgument(0).integer()), msg.getArgument(2).real());
            // These are not crashes, as the object may have died before this message came in
            if what.is_some() {
                toGroup(w, &|w| {
                    match msg.kind {
                        Type::MSG_DOZER_CONSTRUCT => BuildAssistant_buildObjectNow(w, group[0], what, &at(1), angle),
                        // place the line of structures, the end location being present will make it happen
                        _ => BuildAssistant_buildObjectLineNow(w, group[0], what, &at(1), &at(3), angle),
                    };
                    sound(w, &"PlaceBuilding".as_bytes().into())
                })
            }
        }
        Type::MSG_DOZER_CANCEL_CONSTRUCT => {
            // Check to make sure it is actually under construction
            if let Some(building) = single
                && w[building].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
            {
                w.now(building, |w| GameLogic_cancelConstruct(w, building))
            }
        }
        Type::MSG_PURCHASE_SCIENCE => {
            let science = ScienceType(msg.getArgument(0).integer());
            if science != ScienceType::SCIENCE_INVALID {
                w.now_nobody(|w| Player_attemptToPurchaseScience(w, player, science))
            }
        }

        Type::MSG_DO_SPECIAL_POWER
        | Type::MSG_DO_SPECIAL_POWER_AT_LOCATION
        | Type::MSG_DO_SPECIAL_POWER_AT_OBJECT
        | Type::MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION => specialPower(w, msg, group),

        Type::MSG_SELF_DESTRUCT => w.now_nobody(|w| {
            let isForAllies = msg.getArgument(0).boolean();
            let party = scripts::engine(w).m_party.clone();
            if !isForAllies || !party.contains(&player) {
                return Player_selfDestruct(w, player, isForAllies);
            }
            // In a mission that several play with an army each it goes to the first of them who has his still. Where there is none it stands, for whoever comes back.
            let hasHis = |it: &u8| !w[w.the::<PlayerList>().getNthPlayer(*it)].isPlayerDead();
            if let Some(heir) = party.into_iter().find(|it| *it != player && hasHis(it)) {
                scripts::leaveTo(w, heir, player);
                Player_selfDestruct(w, player, false)
            }
        }),
        // Somebody has gone, and is back: what the relay writes into a frame.
        scripts::MSG_TAKE_OVER | scripts::MSG_HAND_BACK => {
            let him = w.the::<PlayerList>().getNthPlayer(player);
            w.now(him, |w| if msg.kind == scripts::MSG_TAKE_OVER { scripts::takeOver(w, him, msg.getArgument(0).integer()) } else { scripts::handBack(w, him) })
        }
        Type::MSG_PLACE_BEACON => w.now_nobody(|w| Player_placeBeacon(w, player, &at(0))),
        Type::MSG_REMOVE_BEACON => toGroup(w, &|w| Player_removeBeacons(w, player, group)),
        // In the original all subjects of the plan would go now, and nobody ever becomes one: each goes as soon as he has his first waypoint.
        Type::MSG_META_BEGIN_PATH_BUILD | Type::MSG_META_END_PATH_BUILD => {}
        _ => {}
    }
}

/// The ID of a template is an UnsignedShort.
fn findByTemplateID(w: &World, id: i32) -> ThingTemplateRef {
    let all = &w.rules::<Rules>().TheThingFactory;
    all.iter().find(|(_, it)| it.m_templateID as i32 == id & 0xffff).map_or(ThingTemplateRef::NONE, |(at, _)| at)
}

/// A power that comes from no unit names its building itself, and the selection does not matter.
fn specialPower(w: &mut World, msg: &Message, group: &[Obj]) {
    let word = |i: usize| msg.getArgument(i).0[0];
    let find = |i: usize| w.find::<Object>(word(i));
    // The first game sends no angle behind the place.
    let next = if RTS::GENERALS() { 2 } else { 3 };
    let sourceAt = match msg.kind {
        Type::MSG_DO_SPECIAL_POWER | Type::MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION => 2,
        Type::MSG_DO_SPECIAL_POWER_AT_LOCATION => next + 2,
        _ => 3,
    };
    let (source, inWay, target) = (find(sourceAt), find(next), find(1));
    let group = match &source {
        Some(source) if w.ask(|w| takesOrders(w, *source)) => std::slice::from_ref(source),
        Some(_) => return,
        None => group,
    };
    let Some(&first) = group.first() else { return };
    let (id, loc) = (word(0), |i: usize| msg.getArgument(i).location());
    let angle = if RTS::GENERALS() { INVALID_ANGLE } else { msg.getArgument(2).real() };
    let order = |w: &mut Now| match msg.kind {
        Type::MSG_DO_SPECIAL_POWER => AIGroup_groupDoSpecialPower(w, group, id, word(1)),
        Type::MSG_DO_SPECIAL_POWER_AT_LOCATION => AIGroup_groupDoSpecialPowerAtLocation(w, group, id, &loc(1), angle, inWay, word(next + 1)),
        Type::MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION => {
            AIGroup_groupOverrideSpecialPowerDestination(w, group, SpecialPowerType(word(1) as i32), &loc(0), CMD_FROM_PLAYER)
        }
        _ => {
            if let Some(target) = target {
                AIGroup_groupDoSpecialPowerAtObject(w, group, id, target, word(2))
            }
        }
    };
    w.now(first, |w| AIGroup_give(w, group, &order))
}
