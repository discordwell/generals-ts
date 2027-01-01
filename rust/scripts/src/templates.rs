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

//! Translated to Rust and changed: of ScriptEngine.cpp, `init`: every condition that a script can ask and every action that it can do, by its name, with the types of its arguments and the function that answers or does it. What has no
//! function yet says its name once when a script comes to it, a condition is then false, and the script goes on.
//!
//! This is the one list of them: the events of packs (docs/packs.md) will be made of it too.

use crate::actions::*;
use crate::conditions::*;
use crate::page::*;
use crate::scripts::{Condition, Parameter};
use enums::*;
use world::Now;

/// What a script can do
#[derive(Clone, Copy)]
pub struct ActionTemplate {
    pub m_internalName: &'static str,
    pub m_parameters: &'static [Parameter_ParameterType],
    pub does: Option<Does>,
}
/// Who does it
#[derive(Clone, Copy)]
pub enum Does {
    Here(fn(&mut Now, &[Parameter])),
    /// Nothing in the world changes by it: camera, films, sounds, texts, what the screen shows. It goes to the page as it stands.
    Page,
    /// It changes something in the world, and the page does it too with what it has.
    Both(fn(&mut Now, &[Parameter])),
}
use Does::*;
/// What a script can ask
#[derive(Clone, Copy)]
pub struct ConditionTemplate {
    pub m_internalName: &'static str,
    pub m_parameters: &'static [Parameter_ParameterType],
    pub asks: Option<fn(&mut Now, &Condition, &[Parameter]) -> bool>,
}

macro_rules! some {
    () => {
        None
    };
    ($it:expr) => {
        Some($it)
    };
}
macro_rules! table {
    ($(#[$meta:meta])* $name:ident: [$template:ident; $type:ident] $does:ident; $($item:ident($($parameter:ident),*) $(=> $function:expr)?;)*) => {
        $(#[$meta])*
        pub static $name: [$template; $type::NUM_ITEMS.0 as usize] = {
            let mut all = [$template { m_internalName: "", m_parameters: &[], $does: None }; $type::NUM_ITEMS.0 as usize];
            $(all[$type::$item.0 as usize] = $template { m_internalName: stringify!($item), m_parameters: &[$(Parameter_ParameterType::$parameter),*], $does: some!($($function)?) };)*
            all
        };
    };
}

/// An unknown number is that of the first.
pub fn actionTemplate(number: ScriptAction_ScriptActionType) -> &'static ActionTemplate {
    ACTIONS.get(number.0 as usize).unwrap_or(&ACTIONS[0])
}
pub fn conditionTemplate(number: Condition_ConditionType) -> &'static ConditionTemplate {
    CONDITIONS.get(number.0 as usize).unwrap_or(&CONDITIONS[0])
}

table! {
    /// What has no template cannot stand in a map: seven conditions.
    CONDITIONS: [ConditionTemplate; Condition_ConditionType] asks;
    CONDITION_FALSE() => |_,_,_|false;
    COUNTER(COUNTER, COMPARISON, INT) => evaluateCounter;
    UNIT_HEALTH(UNIT, COMPARISON, INT) => evaluateUnitHealth;
    FLAG(FLAG, BOOLEAN) => evaluateFlag;
    TEAM_STATE_IS(TEAM, TEAM_STATE) => evaluateTeamStateIs;
    TEAM_STATE_IS_NOT(TEAM, TEAM_STATE) => evaluateTeamStateIsNot;
    CONDITION_TRUE() => |_,_,_|true;
    TIMER_EXPIRED(COUNTER) => evaluateTimer;
    PLAYER_ALL_DESTROYED(SIDE) => evaluateAllDestroyed;
    PLAYER_ALL_BUILDFACILITIES_DESTROYED(SIDE) => evaluateAllBuildFacilitiesDestroyed;
    TEAM_INSIDE_AREA_PARTIALLY(TEAM, TRIGGER_AREA, SURFACES_ALLOWED) => evaluateTeamInsideAreaPartially;
    NAMED_INSIDE_AREA(UNIT, TRIGGER_AREA) => evaluateNamedInsideArea;
    TEAM_DESTROYED(TEAM) => evaluateIsDestroyed;
    NAMED_DESTROYED(UNIT) => evaluateNamedUnitDestroyed;
    NAMED_DYING(UNIT) => evaluateNamedUnitDying;
    NAMED_TOTALLY_DEAD(UNIT) => evaluateNamedUnitTotallyDead;
    BRIDGE_BROKEN(BRIDGE) => evaluateBridgeBroken;
    BRIDGE_REPAIRED(BRIDGE) => evaluateBridgeRepaired;
    NAMED_NOT_DESTROYED(UNIT) => evaluateNamedUnitExists;
    TEAM_HAS_UNITS(TEAM) => evaluateHasUnits;
    CAMERA_MOVEMENT_FINISHED() => isCameraMovementFinished;
    NAMED_OUTSIDE_AREA(UNIT, TRIGGER_AREA) => evaluateNamedOutsideArea;
    TEAM_INSIDE_AREA_ENTIRELY(TEAM, TRIGGER_AREA, SURFACES_ALLOWED) => evaluateTeamInsideAreaEntirely;
    TEAM_OUTSIDE_AREA_ENTIRELY(TEAM, TRIGGER_AREA, SURFACES_ALLOWED) => evaluateTeamOutsideAreaEntirely;
    NAMED_ATTACKED_BY_OBJECTTYPE(UNIT, OBJECT_TYPE) => evaluateNamedAttackedByType;
    TEAM_ATTACKED_BY_OBJECTTYPE(TEAM, OBJECT_TYPE) => evaluateTeamAttackedByType;
    NAMED_ATTACKED_BY_PLAYER(UNIT, SIDE) => evaluateNamedAttackedByPlayer;
    TEAM_ATTACKED_BY_PLAYER(TEAM, SIDE) => evaluateTeamAttackedByPlayer;
    BUILT_BY_PLAYER(OBJECT_TYPE, SIDE) => evaluateBuiltByPlayer;
    NAMED_CREATED(UNIT) => evaluateNamedCreated;
    TEAM_CREATED(TEAM) => evaluateTeamCreated;
    PLAYER_HAS_CREDITS(INT, COMPARISON, SIDE) => evaluatePlayerHasCredits;
    NAMED_DISCOVERED(UNIT, SIDE) => evaluateNamedDiscovered;
    NAMED_BUILDING_IS_EMPTY(UNIT) => evaluateIsBuildingEmpty;
    BUILDING_ENTERED_BY_PLAYER(SIDE, UNIT) => evaluateBuildingEntered;
    ENEMY_SIGHTED(UNIT, RELATION, SIDE) => evaluateEnemySighted;
    TYPE_SIGHTED(UNIT, OBJECT_TYPE, SIDE) => evaluateTypeSighted;
    TEAM_DISCOVERED(TEAM, SIDE) => evaluateTeamDiscovered;
    MISSION_ATTEMPTS(SIDE, COMPARISON, INT) => |_,_,_|false;
    NAMED_OWNED_BY_PLAYER(UNIT, SIDE) => evaluateNamedOwnedByPlayer;
    TEAM_OWNED_BY_PLAYER(TEAM, SIDE) => evaluateTeamOwnedByPlayer;
    PLAYER_HAS_N_OR_FEWER_BUILDINGS(SIDE, INT) => evaluatePlayerHasNOrFewerBuildings;
    PLAYER_HAS_N_OR_FEWER_FACTION_BUILDINGS(SIDE, INT) => evaluatePlayerHasNOrFewerFactionBuildings;
    PLAYER_HAS_POWER(SIDE) => evaluatePlayerHasPower;
    PLAYER_HAS_NO_POWER(SIDE) => evaluatePlayerHasNoPower;
    NAMED_REACHED_WAYPOINTS_END(UNIT, WAYPOINT_PATH) => evaluateNamedReachedWaypointsEnd;
    TEAM_REACHED_WAYPOINTS_END(TEAM, WAYPOINT_PATH) => evaluateTeamReachedWaypointsEnd;
    NAMED_SELECTED(UNIT) => isNamedSelected;
    NAMED_ENTERED_AREA(UNIT, TRIGGER_AREA) => evaluateNamedEnteredArea;
    NAMED_EXITED_AREA(UNIT, TRIGGER_AREA) => evaluateNamedExitedArea;
    TEAM_ENTERED_AREA_ENTIRELY(TEAM, TRIGGER_AREA, SURFACES_ALLOWED) => evaluateTeamEnteredAreaEntirely;
    TEAM_ENTERED_AREA_PARTIALLY(TEAM, TRIGGER_AREA, SURFACES_ALLOWED) => evaluateTeamEnteredAreaPartially;
    TEAM_EXITED_AREA_ENTIRELY(TEAM, TRIGGER_AREA, SURFACES_ALLOWED) => evaluateTeamExitedAreaEntirely;
    TEAM_EXITED_AREA_PARTIALLY(TEAM, TRIGGER_AREA, SURFACES_ALLOWED) => evaluateTeamExitedAreaPartially;
    MULTIPLAYER_ALLIED_VICTORY() => isLocalAlliedVictory;
    MULTIPLAYER_ALLIED_DEFEAT() => isLocalAlliedDefeat;
    MULTIPLAYER_PLAYER_DEFEAT() => isLocalDefeat;
    HAS_FINISHED_VIDEO(MOVIE) => hasFinishedVideo;
    HAS_FINISHED_SPEECH(DIALOG) => hasFinishedSpeech;
    HAS_FINISHED_AUDIO(SOUND) => hasFinishedAudio;
    PLAYER_TRIGGERED_SPECIAL_POWER(SIDE, SPECIAL_POWER) => evaluateSpecialPowerTriggered;
    PLAYER_TRIGGERED_SPECIAL_POWER_FROM_NAMED(SIDE, SPECIAL_POWER, UNIT) => evaluateSpecialPowerTriggered;
    PLAYER_MIDWAY_SPECIAL_POWER(SIDE, SPECIAL_POWER) => evaluateSpecialPowerMidway;
    PLAYER_MIDWAY_SPECIAL_POWER_FROM_NAMED(SIDE, SPECIAL_POWER, UNIT) => evaluateSpecialPowerMidway;
    PLAYER_COMPLETED_SPECIAL_POWER(SIDE, SPECIAL_POWER) => evaluateSpecialPowerComplete;
    PLAYER_COMPLETED_SPECIAL_POWER_FROM_NAMED(SIDE, SPECIAL_POWER, UNIT) => evaluateSpecialPowerComplete;
    PLAYER_ACQUIRED_SCIENCE(SIDE, SCIENCE) => evaluateScienceAcquired;
    PLAYER_CAN_PURCHASE_SCIENCE(SIDE, SCIENCE) => evaluateCanPurchaseScience;
    PLAYER_HAS_SCIENCEPURCHASEPOINTS(SIDE, INT) => evaluateSciencePurchasePoints;
    NAMED_HAS_FREE_CONTAINER_SLOTS(UNIT) => evaluateNamedHasFreeContainerSlots;
    PLAYER_BUILT_UPGRADE(SIDE, UPGRADE) => evaluateUpgradeComplete;
    PLAYER_BUILT_UPGRADE_FROM_NAMED(SIDE, UPGRADE, UNIT) => evaluateUpgradeComplete;
    PLAYER_DESTROYED_N_BUILDINGS_PLAYER(SIDE, INT, SIDE) => |_,_,_|false;
    PLAYER_HAS_OBJECT_COMPARISON(SIDE, COMPARISON, INT, OBJECT_TYPE) => evaluatePlayerUnitCondition;
    PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA(SIDE, COMPARISON, INT, OBJECT_TYPE, TRIGGER_AREA) => evaluatePlayerHasUnitTypeInArea;
    PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA(SIDE, COMPARISON, INT, KIND_OF_PARAM, TRIGGER_AREA) => evaluatePlayerHasUnitKindInArea;
    PLAYER_POWER_COMPARE_PERCENT(SIDE, COMPARISON, INT) => evaluatePlayerHasComparisonPercentPower;
    PLAYER_EXCESS_POWER_COMPARE_VALUE(SIDE, COMPARISON, INT) => evaluatePlayerHasComparisonValueExcessPower;
    UNIT_EMPTIED(UNIT) => evaluateUnitHasEmptied;
    SKIRMISH_SPECIAL_POWER_READY(SIDE, SPECIAL_POWER) => evaluateSkirmishSpecialPowerIsReady;
    UNIT_HAS_OBJECT_STATUS(UNIT, OBJECT_STATUS) => evaluateUnitHasObjectStatus;
    TEAM_ALL_HAS_OBJECT_STATUS(TEAM, OBJECT_STATUS) => evaluateTeamAllHasObjectStatus;
    TEAM_SOME_HAVE_OBJECT_STATUS(TEAM, OBJECT_STATUS) => evaluateTeamSomeHaveObjectStatus;
    SKIRMISH_VALUE_IN_AREA(SIDE, COMPARISON, INT, TRIGGER_AREA) => evaluateSkirmishValueInArea;
    SKIRMISH_PLAYER_FACTION(SIDE, FACTION_NAME) => evaluateSkirmishPlayerIsFaction;
    SKIRMISH_SUPPLIES_VALUE_WITHIN_DISTANCE(SIDE, REAL, TRIGGER_AREA, REAL) => evaluateSkirmishSuppliesWithinDistancePerimeter;
    SKIRMISH_TECH_BUILDING_WITHIN_DISTANCE(SIDE, REAL, TRIGGER_AREA) => evaluateSkirmishPlayerTechBuildingWithinDistancePerimeter;
    SKIRMISH_COMMAND_BUTTON_READY_ALL(SIDE, TEAM, COMMANDBUTTON_ALL_ABILITIES) => evaluateSkirmishCommandButtonIsReadyAll;
    SKIRMISH_COMMAND_BUTTON_READY_PARTIAL(SIDE, TEAM, COMMANDBUTTON_ALL_ABILITIES) => evaluateSkirmishCommandButtonIsReadyPartial;
    SKIRMISH_UNOWNED_FACTION_UNIT_EXISTS(SIDE, COMPARISON, INT) => evaluateSkirmishUnownedFactionUnitComparison;
    SKIRMISH_PLAYER_HAS_PREREQUISITE_TO_BUILD(SIDE, OBJECT_TYPE) => evaluateSkirmishPlayerHasPrereqsToBuild;
    SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED(SIDE, COMPARISON, INT) => evaluateSkirmishPlayerHasComparisonGarrisoned;
    SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS(SIDE, COMPARISON, INT) => evaluateSkirmishPlayerHasComparisonCapturedUnits;
    SKIRMISH_NAMED_AREA_EXIST(SIDE, TRIGGER_AREA) => evaluateSkirmishNamedAreaExists;
    SKIRMISH_PLAYER_HAS_UNITS_IN_AREA(SIDE, TRIGGER_AREA) => evaluateSkirmishPlayerHasUnitsInArea;
    SKIRMISH_PLAYER_HAS_BEEN_ATTACKED_BY_PLAYER(SIDE, SIDE) => evaluateSkirmishPlayerHasBeenAttackedByPlayer;
    SKIRMISH_PLAYER_IS_OUTSIDE_AREA(SIDE, TRIGGER_AREA) => evaluateSkirmishPlayerIsOutsideArea;
    SKIRMISH_PLAYER_HAS_DISCOVERED_PLAYER(SIDE, SIDE) => evaluateSkirmishPlayerHasDiscoveredPlayer;
    MUSIC_TRACK_HAS_COMPLETED(MUSIC, INT) => hasMusicTrackCompleted;
    SUPPLY_SOURCE_SAFE(SIDE, INT) => evaluateSkirmishSupplySourceSafe;
    SUPPLY_SOURCE_ATTACKED(SIDE) => evaluateSkirmishSupplySourceAttacked;
    START_POSITION_IS(SIDE, INT) => evaluateSkirmishStartPosition;
    PLAYER_LOST_OBJECT_TYPE(SIDE, OBJECT_TYPE) => evaluatePlayerLostObjectType;
}

table! {
    /// The first parameter of CAMERA_BW_MODE_END and of CAMERA_MOTION_BLUR_FOLLOW is not set in the C++, and so 0, INT. TEAM_ALL_USE_COMMANDBUTTON_ON_NAMED sets three and counts two. PLAYER_RECEIVE_UPGRADE is ours, for the events of packs: in the original a unit's would have its number, and no map can have it, since it has no template there.
    ACTIONS: [ActionTemplate; ScriptAction_ScriptActionType] does;
    DEBUG_MESSAGE_BOX(TEXT_STRING) => Here(noOp);
    DEBUG_STRING(TEXT_STRING) => Here(noOp);
    DEBUG_CRASH_BOX(TEXT_STRING) => Here(noOp);
    SET_FLAG(FLAG, BOOLEAN) => Here(setFlag);
    SET_COUNTER(COUNTER, INT) => Here(setCounter);
    SET_TREE_SWAY(ANGLE, ANGLE, ANGLE, INT, REAL) => Both(setSway);
    SET_INFANTRY_LIGHTING_OVERRIDE(REAL) => Page;
    RESET_INFANTRY_LIGHTING_OVERRIDE() => Page;
    QUICKVICTORY() => Both(doQuickVictory);
    VICTORY() => Both(doVictory);
    DEFEAT() => Both(doVictory);
    NO_OP() => Here(noOp);
    SET_TIMER(COUNTER, INT) => Here(setTimer);
    SET_RANDOM_TIMER(COUNTER, INT, INT) => Here(setRandomTimer);
    STOP_TIMER(COUNTER) => Here(pauseTimer);
    RESTART_TIMER(COUNTER) => Here(restartTimer);
    PLAY_SOUND_EFFECT(SOUND) => Both(playSoundEffect);
    ENABLE_SCRIPT(SCRIPT) => Here(enableScript);
    DISABLE_SCRIPT(SCRIPT) => Here(disableScript);
    CALL_SUBROUTINE(SCRIPT_SUBROUTINE) => Here(callSubroutine);
    PLAY_SOUND_EFFECT_AT(SOUND, WAYPOINT) => Both(playSoundEffectAt);
    DAMAGE_MEMBERS_OF_TEAM(TEAM, REAL) => Here(doDamageTeamMembers);
    MOVE_TEAM_TO(TEAM, WAYPOINT) => Here(doMoveToWaypoint);
    TEAM_FOLLOW_WAYPOINTS(TEAM, WAYPOINT_PATH, BOOLEAN) => Here(doTeamFollowWaypoints);
    TEAM_FOLLOW_WAYPOINTS_EXACT(TEAM, WAYPOINT_PATH, BOOLEAN) => Here(doTeamFollowWaypointsExact);
    TEAM_WANDER_IN_PLACE(TEAM) => Here(doTeamWanderInPlace);
    TEAM_INCREASE_PRIORITY(TEAM) => Here(doTeamIncreasePriority);
    TEAM_DECREASE_PRIORITY(TEAM) => Here(doTeamDecreasePriority);
    TEAM_WANDER(TEAM, WAYPOINT_PATH) => Here(doTeamWander);
    TEAM_PANIC(TEAM, WAYPOINT_PATH) => Here(doTeamPanic);
    MOVE_NAMED_UNIT_TO(UNIT, WAYPOINT) => Here(doNamedMoveToWaypoint);
    TEAM_SET_STATE(TEAM, TEAM_STATE) => Here(doSetTeamState);
    CREATE_REINFORCEMENT_TEAM(TEAM, WAYPOINT) => Here(doCreateReinforcements);
    SKIRMISH_BUILD_BUILDING(OBJECT_TYPE) => Here(doBuildBuilding);
    AI_PLAYER_BUILD_SUPPLY_CENTER(SIDE, OBJECT_TYPE, INT) => Here(doBuildSupplyCenter);
    AI_PLAYER_BUILD_TYPE_NEAREST_TEAM(SIDE, OBJECT_TYPE, TEAM) => Here(doBuildObjectNearestTeam);
    TEAM_GUARD_SUPPLY_CENTER(TEAM, INT) => Here(doGuardSupplyCenter);
    AI_PLAYER_BUILD_UPGRADE(SIDE, UPGRADE) => Here(doBuildUpgrade);
    SKIRMISH_FOLLOW_APPROACH_PATH(TEAM, SKIRMISH_WAYPOINT_PATH, BOOLEAN) => Here(doTeamFollowSkirmishApproachPath);
    SKIRMISH_MOVE_TO_APPROACH_PATH(TEAM, SKIRMISH_WAYPOINT_PATH) => Here(doTeamMoveToSkirmishApproachPath);
    SKIRMISH_BUILD_BASE_DEFENSE_FRONT() => Here(doBuildBaseDefenseFront);
    SKIRMISH_BUILD_BASE_DEFENSE_FLANK() => Here(doBuildBaseDefenseFlank);
    SKIRMISH_BUILD_STRUCTURE_FRONT(OBJECT_TYPE) => Here(doBuildBaseStructureFront);
    SKIRMISH_BUILD_STRUCTURE_FLANK(OBJECT_TYPE) => Here(doBuildBaseStructureFlank);
    RECRUIT_TEAM(TEAM, REAL) => Here(doRecruitTeam);
    MOVE_CAMERA_TO(WAYPOINT, REAL, REAL, REAL, REAL) => Page;
    ZOOM_CAMERA(REAL, REAL, REAL, REAL) => Page;
    CAMERA_FADE_ADD(REAL, REAL, INT, INT, INT) => Both(setFadeAdd);
    CAMERA_FADE_SUBTRACT(REAL, REAL, INT, INT, INT) => Both(setFadeSubtract);
    CAMERA_FADE_MULTIPLY(REAL, REAL, INT, INT, INT) => Both(setFadeMultiply);
    CAMERA_FADE_SATURATE(REAL, REAL, INT, INT, INT) => Both(setFadeSaturate);
    PITCH_CAMERA(REAL, REAL, REAL, REAL) => Page;
    CAMERA_FOLLOW_NAMED(UNIT, BOOLEAN) => Page;
    CAMERA_STOP_FOLLOW() => Page;
    SETUP_CAMERA(WAYPOINT, REAL, REAL, WAYPOINT) => Page;
    INCREMENT_COUNTER(INT, COUNTER) => Here(addCounter);
    DECREMENT_COUNTER(INT, COUNTER) => Here(subCounter);
    MOVE_CAMERA_ALONG_WAYPOINT_PATH(WAYPOINT, REAL, REAL, REAL, REAL) => Page;
    ROTATE_CAMERA(REAL, REAL, REAL, REAL) => Page;
    RESET_CAMERA(WAYPOINT, REAL, REAL, REAL) => Page;
    MOVE_CAMERA_TO_SELECTION() => Page;
    SET_MILLISECOND_TIMER(COUNTER, REAL) => Here(setMillisecondTimer);
    SET_RANDOM_MSEC_TIMER(COUNTER, REAL, REAL) => Here(setRandomMsecTimer);
    ADD_TO_MSEC_TIMER(REAL, COUNTER) => Here(addToMsecTimer);
    SUB_FROM_MSEC_TIMER(REAL, COUNTER) => Here(subFromMsecTimer);
    CAMERA_MOD_FREEZE_TIME() => Page;
    CAMERA_MOD_FREEZE_ANGLE() => Page;
    SUSPEND_BACKGROUND_SOUNDS() => Page;
    RESUME_BACKGROUND_SOUNDS() => Page;
    CAMERA_MOD_SET_FINAL_ZOOM(REAL, PERCENT, PERCENT) => Page;
    CAMERA_MOD_SET_FINAL_PITCH(REAL, PERCENT, PERCENT) => Page;
    SET_VISUAL_SPEED_MULTIPLIER(INT) => Page;
    CAMERA_MOD_SET_FINAL_SPEED_MULTIPLIER(INT) => Page;
    CAMERA_MOD_SET_ROLLING_AVERAGE(INT) => Page;
    CAMERA_MOD_FINAL_LOOK_TOWARD(WAYPOINT) => Page;
    CAMERA_MOD_LOOK_TOWARD(WAYPOINT) => Page;
    CREATE_OBJECT(OBJECT_TYPE, TEAM, COORD3D, ANGLE) => Here(doCreateObject);
    TEAM_ATTACK_TEAM(TEAM, TEAM) => Here(doAttack);
    NAMED_ATTACK_NAMED(UNIT, UNIT) => Here(doNamedAttack);
    CREATE_NAMED_ON_TEAM_AT_WAYPOINT(UNIT, OBJECT_TYPE, TEAM, WAYPOINT) => Here(createNamedOnTeamAt);
    CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT(OBJECT_TYPE, TEAM, WAYPOINT) => Here(createUnnamedOnTeamAt);
    NAMED_APPLY_ATTACK_PRIORITY_SET(UNIT, ATTACK_PRIORITY_SET) => Here(updateNamedAttackPrioritySet);
    TEAM_APPLY_ATTACK_PRIORITY_SET(TEAM, ATTACK_PRIORITY_SET) => Here(updateTeamAttackPrioritySet);
    SET_ATTACK_PRIORITY_THING(ATTACK_PRIORITY_SET, OBJECT_TYPE, INT) => Here(setPriorityThing);
    SET_ATTACK_PRIORITY_KIND_OF(ATTACK_PRIORITY_SET, KIND_OF_PARAM, INT) => Here(setPriorityKind);
    SET_DEFAULT_ATTACK_PRIORITY(ATTACK_PRIORITY_SET, INT) => Here(setPriorityDefault);
    PLAYER_ADD_SKILLPOINTS(SIDE, INT) => Here(doPlayerAddSkillPoints);
    PLAYER_ADD_RANKLEVEL(SIDE, INT) => Here(doPlayerAddRankLevels);
    PLAYER_SET_RANKLEVEL(SIDE, INT) => Here(doPlayerSetRankLevel);
    PLAYER_SET_RANKLEVELLIMIT(INT) => Here(doMapSetRankLevelLimit);
    PLAYER_GRANT_SCIENCE(SIDE, SCIENCE) => Here(doPlayerGrantScience);
    PLAYER_RECEIVE_UPGRADE(SIDE, UPGRADE) => Here(doPlayerReceiveUpgrade);
    PLAYER_PURCHASE_SCIENCE(SIDE, SCIENCE) => Here(doPlayerPurchaseScience);
    PLAYER_SCIENCE_AVAILABILITY(SIDE, SCIENCE, SCIENCE_AVAILABILITY) => Here(doPlayerSetScienceAvailability);
    SET_BASE_CONSTRUCTION_SPEED(SIDE, INT) => Here(updateBaseConstructionSpeed);
    NAMED_SET_ATTITUDE(UNIT, AI_MOOD) => Here(updateNamedSetAttitude);
    TEAM_SET_ATTITUDE(TEAM, AI_MOOD) => Here(updateTeamSetAttitude);
    NAMED_SET_REPULSOR(UNIT, BOOLEAN) => Here(doNamedSetRepulsor);
    TEAM_SET_REPULSOR(TEAM, BOOLEAN) => Here(doTeamSetRepulsor);
    NAMED_ATTACK_AREA(UNIT, TRIGGER_AREA) => Here(doNamedAttackArea);
    NAMED_ATTACK_TEAM(UNIT, TEAM) => Here(doNamedAttackTeam);
    TEAM_ATTACK_AREA(TEAM, TRIGGER_AREA) => Here(doTeamAttackArea);
    TEAM_ATTACK_NAMED(TEAM, UNIT) => Here(doTeamAttackNamed);
    TEAM_LOAD_TRANSPORTS(TEAM) => Here(doLoadAllTransports);
    NAMED_ENTER_NAMED(UNIT, UNIT) => Here(doNamedEnterNamed);
    TEAM_ENTER_NAMED(TEAM, UNIT) => Here(doTeamEnterNamed);
    NAMED_EXIT_ALL(UNIT) => Here(doNamedExitAll);
    TEAM_EXIT_ALL(TEAM) => Here(doTeamExitAll);
    NAMED_FOLLOW_WAYPOINTS(UNIT, WAYPOINT_PATH) => Here(doNamedFollowWaypoints);
    NAMED_FOLLOW_WAYPOINTS_EXACT(UNIT, WAYPOINT_PATH) => Here(doNamedFollowWaypointsExact);
    NAMED_GUARD(UNIT) => Here(doNamedGuard);
    TEAM_GUARD(TEAM) => Here(doTeamGuard);
    TEAM_GUARD_POSITION(TEAM, WAYPOINT) => Here(doTeamGuardPosition);
    TEAM_GUARD_OBJECT(TEAM, UNIT) => Here(doTeamGuardObject);
    TEAM_GUARD_AREA(TEAM, TRIGGER_AREA) => Here(doTeamGuardArea);
    NAMED_HUNT(UNIT) => Here(doNamedHunt);
    TEAM_HUNT_WITH_COMMAND_BUTTON(TEAM, COMMANDBUTTON_ALL_ABILITIES) => Here(doTeamHuntWithCommandButton);
    TEAM_HUNT(TEAM) => Here(doTeamHunt);
    PLAYER_HUNT(SIDE) => Here(doPlayerHunt);
    PLAYER_SELL_EVERYTHING(SIDE) => Here(doPlayerSellEverything);
    PLAYER_DISABLE_BASE_CONSTRUCTION(SIDE) => Here(doPlayerDisableBaseConstruction);
    PLAYER_DISABLE_FACTORIES(SIDE, OBJECT_TYPE) => Here(doPlayerDisableFactories);
    PLAYER_DISABLE_UNIT_CONSTRUCTION(SIDE) => Here(doPlayerDisableUnitConstruction);
    PLAYER_ENABLE_BASE_CONSTRUCTION(SIDE) => Here(doPlayerEnableBaseConstruction);
    PLAYER_ENABLE_FACTORIES(SIDE, OBJECT_TYPE) => Here(doPlayerEnableFactories);
    PLAYER_ENABLE_UNIT_CONSTRUCTION(SIDE) => Here(doPlayerEnableUnitConstruction);
    CAMERA_MOVE_HOME() => Here(noOp);
    OVERSIZE_TERRAIN(INT) => Page;
    BUILD_TEAM(TEAM) => Here(doBuildTeam);
    NAMED_DAMAGE(UNIT, INT) => Here(doNamedDamage);
    NAMED_DELETE(UNIT) => Here(doNamedDelete);
    TEAM_DELETE(TEAM) => Here(doTeamDelete);
    TEAM_DELETE_LIVING(TEAM) => Here(doTeamDeleteLiving);
    NAMED_KILL(UNIT) => Here(doNamedKill);
    TEAM_KILL(TEAM) => Here(doTeamKill);
    PLAYER_KILL(SIDE) => Here(doPlayerKill);
    DISPLAY_TEXT(LOCALIZED_TEXT) => Page;
    DISPLAY_CINEMATIC_TEXT(LOCALIZED_TEXT, FONT_NAME, INT) => Page;
    CAMEO_FLASH(COMMAND_BUTTON, INT) => Page;
    NAMED_FLASH(UNIT, INT) => Page;
    TEAM_FLASH(TEAM, INT) => Page;
    NAMED_CUSTOM_COLOR(UNIT, COLOR) => Here(doNamedCustomColor);
    NAMED_FLASH_WHITE(UNIT, INT) => Page;
    TEAM_FLASH_WHITE(TEAM, INT) => Page;
    INGAME_POPUP_MESSAGE(LOCALIZED_TEXT, INT, INT, INT, BOOLEAN) => Page;
    MOVIE_PLAY_FULLSCREEN(MOVIE) => Page;
    MOVIE_PLAY_RADAR(MOVIE) => Page;
    SOUND_PLAY_NAMED(TEXT_STRING, UNIT) => Both(soundPlayFromNamed);
    SPEECH_PLAY(DIALOG, BOOLEAN) => Page;
    PLAYER_TRANSFER_OWNERSHIP_PLAYER(SIDE, SIDE) => Here(doPlayerTransferAssetsToPlayer);
    NAMED_TRANSFER_OWNERSHIP_PLAYER(UNIT, SIDE) => Here(doNamedTransferAssetsToPlayer);
    PLAYER_EXCLUDE_FROM_SCORE_SCREEN(SIDE) => Both(excludePlayerFromScoreScreen);
    ENABLE_SCORING() => Both(enableScoring);
    DISABLE_SCORING() => Both(disableScoring);
    PLAYER_RELATES_PLAYER(SIDE, SIDE, RELATION) => Both(updatePlayerRelationTowardPlayer);
    RADAR_CREATE_EVENT(COORD3D, RADAR_EVENT_TYPE) => Page;
    OBJECT_CREATE_RADAR_EVENT(UNIT, RADAR_EVENT_TYPE) => Page;
    TEAM_CREATE_RADAR_EVENT(TEAM, RADAR_EVENT_TYPE) => Page;
    RADAR_DISABLE() => Page;
    RADAR_ENABLE() => Page;
    NAMED_SET_STEALTH_ENABLED(UNIT, BOOLEAN) => Here(doNamedEnableStealth);
    TEAM_SET_STEALTH_ENABLED(TEAM, BOOLEAN) => Here(doTeamEnableStealth);
    NAMED_SET_UNMANNED_STATUS(UNIT) => Here(doNamedSetUnmanned);
    TEAM_SET_UNMANNED_STATUS(TEAM) => Here(doTeamSetUnmanned);
    NAMED_SET_BOOBYTRAPPED(OBJECT_TYPE, UNIT) => Here(doNamedSetBoobytrapped);
    TEAM_SET_BOOBYTRAPPED(OBJECT_TYPE, TEAM) => Here(doTeamSetBoobytrapped);
    MAP_REVEAL_AT_WAYPOINT(WAYPOINT, REAL, SIDE) => Here(doRevealMapAtWaypoint);
    MAP_SHROUD_AT_WAYPOINT(WAYPOINT, REAL, SIDE) => Here(doShroudMapAtWaypoint);
    MAP_REVEAL_ALL(SIDE) => Here(doRevealMapEntire);
    MAP_REVEAL_ALL_PERM(SIDE) => Here(doRevealMapEntirePermanently);
    MAP_REVEAL_ALL_UNDO_PERM(SIDE) => Here(undoRevealMapEntirePermanently);
    MAP_SHROUD_ALL(SIDE) => Here(doShroudMapEntire);
    DISABLE_BORDER_SHROUD() => Page;
    ENABLE_BORDER_SHROUD() => Page;
    TEAM_GARRISON_SPECIFIC_BUILDING(TEAM, UNIT) => Here(doTeamGarrisonSpecificBuilding);
    EXIT_SPECIFIC_BUILDING(UNIT) => Here(doExitSpecificBuilding);
    TEAM_GARRISON_NEAREST_BUILDING(TEAM) => Here(doTeamGarrisonNearestBuilding);
    TEAM_EXIT_ALL_BUILDINGS(TEAM) => Here(doTeamExitAllBuildings);
    NAMED_GARRISON_SPECIFIC_BUILDING(UNIT, UNIT) => Here(doUnitGarrisonSpecificBuilding);
    NAMED_GARRISON_NEAREST_BUILDING(UNIT) => Here(doUnitGarrisonNearestBuilding);
    NAMED_EXIT_BUILDING(UNIT) => Here(doUnitExitBuilding);
    PLAYER_GARRISON_ALL_BUILDINGS(SIDE) => Here(doPlayerGarrisonAllBuildings);
    PLAYER_EXIT_ALL_BUILDINGS(SIDE) => Here(doPlayerExitAllBuildings);
    TEAM_AVAILABLE_FOR_RECRUITMENT(TEAM, BOOLEAN) => Here(doTeamAvailableForRecruitment);
    TEAM_COLLECT_NEARBY_FOR_TEAM(TEAM) => Here(noOp);
    TEAM_MERGE_INTO_TEAM(TEAM, TEAM) => Here(doMergeTeamIntoTeam);
    IDLE_ALL_UNITS() => Here(idleAllUnits);
    RESUME_SUPPLY_TRUCKING() => Here(resumeSupplyTrucking);
    DISABLE_INPUT() => Page;
    ENABLE_INPUT() => Page;
    SOUND_AMBIENT_PAUSE() => Page;
    SOUND_AMBIENT_RESUME() => Page;
    MUSIC_SET_TRACK(MUSIC, BOOLEAN, BOOLEAN) => Both(setCurrentTrackName);
    CAMERA_LETTERBOX_BEGIN() => Page;
    CAMERA_LETTERBOX_END() => Page;
    CAMERA_BW_MODE_BEGIN(INT) => Page;
    CAMERA_BW_MODE_END(INT) => Page;
    CAMERA_MOTION_BLUR(BOOLEAN, BOOLEAN) => Page;
    CAMERA_MOTION_BLUR_JUMP(WAYPOINT, BOOLEAN) => Page;
    CAMERA_MOTION_BLUR_FOLLOW(INT) => Page;
    CAMERA_MOTION_BLUR_END_FOLLOW() => Page;
    DRAW_SKYBOX_BEGIN() => Page;
    DRAW_SKYBOX_END() => Page;
    FREEZE_TIME() => Both(doFreezeTime);
    UNFREEZE_TIME() => Both(doUnfreezeTime);
    SHOW_MILITARY_CAPTION(TEXT_STRING, INT) => Page;
    CAMERA_SET_AUDIBLE_DISTANCE(REAL) => Here(noOp);
    NAMED_SET_HELD(UNIT, BOOLEAN) => Here(doNamedSetHeld);
    NAMED_SET_STOPPING_DISTANCE(UNIT, REAL) => Here(doNamedSetStoppingDistance);
    SET_STOPPING_DISTANCE(TEAM, REAL) => Here(doSetStoppingDistance);
    SET_FPS_LIMIT(INT) => Page;
    DISABLE_SPECIAL_POWER_DISPLAY() => Page;
    ENABLE_SPECIAL_POWER_DISPLAY() => Page;
    NAMED_HIDE_SPECIAL_POWER_DISPLAY(UNIT) => Page;
    NAMED_SHOW_SPECIAL_POWER_DISPLAY(UNIT) => Page;
    MUSIC_SET_VOLUME(REAL) => Page;
    TEAM_TRANSFER_TO_PLAYER(TEAM, SIDE) => Here(doTransferTeamToPlayer);
    PLAYER_SET_MONEY(SIDE, INT) => Here(doSetMoney);
    PLAYER_GIVE_MONEY(SIDE, INT) => Here(doGiveMoney);
    DISPLAY_COUNTER(COUNTER, LOCALIZED_TEXT) => Page;
    HIDE_COUNTER(COUNTER) => Page;
    DISPLAY_COUNTDOWN_TIMER(COUNTER, LOCALIZED_TEXT) => Page;
    HIDE_COUNTDOWN_TIMER(COUNTER) => Page;
    DISABLE_COUNTDOWN_TIMER_DISPLAY() => Page;
    ENABLE_COUNTDOWN_TIMER_DISPLAY() => Page;
    NAMED_STOP_SPECIAL_POWER_COUNTDOWN(UNIT, SPECIAL_POWER) => Here(doNamedStopSpecialPowerCountdown);
    NAMED_START_SPECIAL_POWER_COUNTDOWN(UNIT, SPECIAL_POWER) => Here(doNamedStartSpecialPowerCountdown);
    NAMED_SET_SPECIAL_POWER_COUNTDOWN(UNIT, SPECIAL_POWER, INT) => Here(doNamedSetSpecialPowerCountdown);
    NAMED_ADD_SPECIAL_POWER_COUNTDOWN(UNIT, SPECIAL_POWER, INT) => Here(doNamedAddSpecialPowerCountdown);
    SKIRMISH_FIRE_SPECIAL_POWER_AT_MOST_COST(SIDE, SPECIAL_POWER) => Here(doSkirmishFireSpecialPowerAtMostCost);
    PLAYER_REPAIR_NAMED_STRUCTURE(SIDE, UNIT) => Here(doPlayerRepairStructure);
    NAMED_FIRE_SPECIAL_POWER_AT_WAYPOINT(UNIT, SPECIAL_POWER, WAYPOINT) => Here(doNamedFireSpecialPowerAtWaypoint);
    NAMED_FIRE_SPECIAL_POWER_AT_NAMED(UNIT, SPECIAL_POWER, UNIT) => Here(doNamedFireSpecialPowerAtNamed);
    REFRESH_RADAR() => Page;
    NAMED_STOP(UNIT) => Here(doNamedStop);
    TEAM_STOP(TEAM) => Here(doTeamStop);
    TEAM_STOP_AND_DISBAND(TEAM) => Here(doTeamStopAndDisband);
    TEAM_SET_OVERRIDE_RELATION_TO_TEAM(TEAM, TEAM, RELATION) => Here(doTeamSetOverrideRelationToTeam);
    TEAM_REMOVE_OVERRIDE_RELATION_TO_TEAM(TEAM, TEAM) => Here(doTeamRemoveOverrideRelationToTeam);
    TEAM_REMOVE_ALL_OVERRIDE_RELATIONS(TEAM) => Here(doTeamRemoveAllOverrideRelations);
    CAMERA_TETHER_NAMED(UNIT, BOOLEAN, REAL) => Page;
    CAMERA_STOP_TETHER_NAMED() => Page;
    CAMERA_SET_DEFAULT(REAL, REAL, REAL) => Page;
    CAMERA_LOOK_TOWARD_OBJECT(UNIT, REAL, REAL, REAL, REAL) => Page;
    CAMERA_LOOK_TOWARD_WAYPOINT(WAYPOINT, REAL, REAL, REAL, BOOLEAN) => Page;
    UNIT_DESTROY_ALL_CONTAINED(UNIT) => Here(doDestroyAllContained);
    NAMED_FIRE_WEAPON_FOLLOWING_WAYPOINT_PATH(UNIT, WAYPOINT_PATH) => Here(doNamedFireWeaponFollowingWaypointPath);
    TEAM_SET_OVERRIDE_RELATION_TO_PLAYER(TEAM, SIDE, RELATION) => Here(doTeamSetOverrideRelationToPlayer);
    TEAM_REMOVE_OVERRIDE_RELATION_TO_PLAYER(TEAM, SIDE) => Here(doTeamRemoveOverrideRelationToPlayer);
    PLAYER_SET_OVERRIDE_RELATION_TO_TEAM(SIDE, TEAM, RELATION) => Here(doPlayerSetOverrideRelationToTeam);
    PLAYER_REMOVE_OVERRIDE_RELATION_TO_TEAM(SIDE, TEAM) => Here(doPlayerRemoveOverrideRelationToTeam);
    UNIT_EXECUTE_SEQUENTIAL_SCRIPT(UNIT, SCRIPT) => Here(doUnitStartSequentialScript);
    UNIT_EXECUTE_SEQUENTIAL_SCRIPT_LOOPING(UNIT, SCRIPT, INT) => Here(doUnitStartSequentialScript);
    TEAM_EXECUTE_SEQUENTIAL_SCRIPT(TEAM, SCRIPT) => Here(doTeamStartSequentialScript);
    TEAM_EXECUTE_SEQUENTIAL_SCRIPT_LOOPING(TEAM, SCRIPT, INT) => Here(doTeamStartSequentialScript);
    UNIT_STOP_SEQUENTIAL_SCRIPT(UNIT) => Here(doUnitStopSequentialScript);
    TEAM_STOP_SEQUENTIAL_SCRIPT(TEAM) => Here(doTeamStopSequentialScript);
    UNIT_GUARD_FOR_FRAMECOUNT(UNIT, INT) => Here(doUnitGuardForFramecount);
    UNIT_IDLE_FOR_FRAMECOUNT(UNIT, INT) => Here(doUnitIdleForFramecount);
    TEAM_GUARD_FOR_FRAMECOUNT(TEAM, INT) => Here(doTeamIdleForFramecount);
    TEAM_IDLE_FOR_FRAMECOUNT(TEAM, INT) => Here(doTeamIdleForFramecount);
    WATER_CHANGE_HEIGHT(TRIGGER_AREA, REAL) => Both(doWaterChangeHeight);
    WATER_CHANGE_HEIGHT_OVER_TIME(TRIGGER_AREA, REAL, REAL, REAL) => Both(doWaterChangeHeightOverTime);
    NAMED_USE_COMMANDBUTTON_ABILITY(UNIT, COMMANDBUTTON_ABILITY) => Here(doNamedUseCommandButtonAbility);
    NAMED_USE_COMMANDBUTTON_ABILITY_ON_NAMED(UNIT, COMMANDBUTTON_ABILITY, UNIT) => Here(doNamedUseCommandButtonAbilityOnNamed);
    NAMED_USE_COMMANDBUTTON_ABILITY_AT_WAYPOINT(UNIT, COMMANDBUTTON_ABILITY, WAYPOINT) => Here(doNamedUseCommandButtonAbilityAtWaypoint);
    NAMED_USE_COMMANDBUTTON_ABILITY_USING_WAYPOINT_PATH(UNIT, COMMANDBUTTON_ABILITY, WAYPOINT_PATH) => Here(doNamedUseCommandButtonAbilityUsingWaypointPath);
    TEAM_USE_COMMANDBUTTON_ABILITY(TEAM, COMMANDBUTTON_ALL_ABILITIES) => Here(doTeamUseCommandButtonAbility);
    TEAM_USE_COMMANDBUTTON_ABILITY_ON_NAMED(TEAM, COMMANDBUTTON_ALL_ABILITIES, UNIT) => Here(doTeamUseCommandButtonAbilityOnNamed);
    TEAM_USE_COMMANDBUTTON_ABILITY_AT_WAYPOINT(TEAM, COMMANDBUTTON_ALL_ABILITIES, WAYPOINT) => Here(doTeamUseCommandButtonAbilityAtWaypoint);
    MAP_SWITCH_BORDER(BOUNDARY) => Both(doBorderSwitch);
    OBJECT_FORCE_SELECT(TEAM, OBJECT_TYPE, BOOLEAN, DIALOG) => Page;
    RADAR_FORCE_ENABLE() => Page;
    RADAR_REVERT_TO_NORMAL() => Page;
    SCREEN_SHAKE(SHAKE_INTENSITY) => Page;
    TECHTREE_MODIFY_BUILDABILITY_OBJECT(OBJECT_TYPE, BUILDABLE) => Both(doModifyBuildableStatus);
    SET_CAVE_INDEX(UNIT, INT) => Here(doSetCaveIndex);
    WAREHOUSE_SET_VALUE(UNIT, INT) => Here(doSetWarehouseValue);
    SOUND_DISABLE_TYPE(SOUND) => Page;
    SOUND_ENABLE_TYPE(SOUND) => Page;
    SOUND_REMOVE_TYPE(SOUND) => Page;
    SOUND_REMOVE_ALL_DISABLED() => Page;
    SOUND_ENABLE_ALL() => Page;
    AUDIO_OVERRIDE_VOLUME_TYPE(SOUND, REAL) => Page;
    AUDIO_RESTORE_VOLUME_TYPE(SOUND) => Page;
    AUDIO_RESTORE_VOLUME_ALL_TYPE() => Page;
    NAMED_SET_TOPPLE_DIRECTION(UNIT, COORD3D) => Here(doSetToppleDirection);
    UNIT_MOVE_TOWARDS_NEAREST_OBJECT_TYPE(UNIT, OBJECT_TYPE, TRIGGER_AREA) => Here(doMoveUnitTowardsNearest);
    TEAM_MOVE_TOWARDS_NEAREST_OBJECT_TYPE(TEAM, OBJECT_TYPE, TRIGGER_AREA) => Here(doMoveTeamTowardsNearest);
    SKIRMISH_ATTACK_NEAREST_GROUP_WITH_VALUE(TEAM, COMPARISON, INT) => Here(doSkirmishAttackNearestGroupWithValue);
    SKIRMISH_PERFORM_COMMANDBUTTON_ON_MOST_VALUABLE_OBJECT(TEAM, COMMANDBUTTON_ALL_ABILITIES, REAL, BOOLEAN) => Here(doSkirmishCommandButtonOnMostValuable);
    SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_ALL(SIDE, TEAM, COMMANDBUTTON_ALL_ABILITIES) => Here(noOp);
    SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_PARTIAL(SIDE, TEAM, COMMANDBUTTON_ALL_ABILITIES) => Here(noOp);
    TEAM_SPIN_FOR_FRAMECOUNT(TEAM, INT) => Here(doTeamSpinForFramecount);
    CAMERA_ENABLE_SLAVE_MODE(TEXT_STRING, TEXT_STRING) => Page;
    CAMERA_DISABLE_SLAVE_MODE() => Page;
    CAMERA_ADD_SHAKER_AT(WAYPOINT, REAL, REAL, REAL) => Page;
    TEAM_ALL_USE_COMMANDBUTTON_ON_NAMED(TEAM, COMMANDBUTTON_ALL_ABILITIES) => Here(noOp);
    TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_UNIT(TEAM, COMMANDBUTTON_ALL_ABILITIES) => Here(doTeamUseCommandButtonOnNearestEnemy);
    TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_GARRISONED_BUILDING(TEAM, COMMANDBUTTON_ALL_ABILITIES) => Here(doTeamUseCommandButtonOnNearestGarrisonedBuilding);
    TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_KINDOF(TEAM, COMMANDBUTTON_ALL_ABILITIES, KIND_OF_PARAM) => Here(doTeamUseCommandButtonOnNearestKindof);
    TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_BUILDING(TEAM, COMMANDBUTTON_ALL_ABILITIES) => Here(doTeamUseCommandButtonOnNearestBuilding);
    TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_BUILDING_CLASS(TEAM, COMMANDBUTTON_ALL_ABILITIES, KIND_OF_PARAM) => Here(doTeamUseCommandButtonOnNearestBuildingClass);
    TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_OBJECTTYPE(TEAM, COMMANDBUTTON_ALL_ABILITIES, OBJECT_TYPE) => Here(doTeamUseCommandButtonOnNearestObjectType);
    TEAM_PARTIAL_USE_COMMANDBUTTON(REAL, TEAM, COMMANDBUTTON_ALL_ABILITIES) => Here(doTeamPartialUseCommandButton);
    TEAM_CAPTURE_NEAREST_UNOWNED_FACTION_UNIT(TEAM) => Here(doTeamCaptureNearestUnownedFactionUnit);
    PLAYER_CREATE_TEAM_FROM_CAPTURED_UNITS(SIDE, TEAM) => Here(noOp);
    TEAM_WAIT_FOR_NOT_CONTAINED_ALL(TEAM) => Here(noOp);
    TEAM_WAIT_FOR_NOT_CONTAINED_PARTIAL(TEAM) => Here(noOp);
    TEAM_SET_EMOTICON(TEAM, EMOTICON, REAL) => Page;
    NAMED_SET_EMOTICON(UNIT, EMOTICON, REAL) => Page;
    OBJECTLIST_ADDOBJECTTYPE(OBJECT_TYPE_LIST, OBJECT_TYPE) => Here(addObjectType);
    OBJECTLIST_REMOVEOBJECTTYPE(OBJECT_TYPE_LIST, OBJECT_TYPE) => Here(removeObjectType);
    MAP_REVEAL_PERMANENTLY_AT_WAYPOINT(WAYPOINT, REAL, SIDE, REVEALNAME) => Here(doRevealMapAtWaypointPermanent);
    MAP_UNDO_REVEAL_PERMANENTLY_AT_WAYPOINT(REVEALNAME) => Here(doUndoRevealMapAtWaypointPermanent);
    EVA_SET_ENABLED_DISABLED(BOOLEAN) => Page;
    OPTIONS_SET_OCCLUSION_MODE(BOOLEAN) => Page;
    OPTIONS_SET_DRAWICON_UI_MODE(BOOLEAN) => Page;
    OPTIONS_SET_PARTICLE_CAP_MODE(BOOLEAN) => Page;
    UNIT_AFFECT_OBJECT_PANEL_FLAGS(UNIT, OBJECT_PANEL_FLAG, BOOLEAN) => Here(doAffectObjectPanelFlagsUnit);
    TEAM_AFFECT_OBJECT_PANEL_FLAGS(TEAM, OBJECT_PANEL_FLAG, BOOLEAN) => Here(doAffectObjectPanelFlagsTeam);
    PLAYER_SELECT_SKILLSET(SIDE, INT) => Here(doAffectPlayerSkillset);
    SCRIPTING_OVERRIDE_HULK_LIFETIME(REAL) => Here(doOverrideHulkLifetime);
    NAMED_FACE_NAMED(UNIT, UNIT) => Here(doNamedFaceNamed);
    NAMED_FACE_WAYPOINT(UNIT, WAYPOINT) => Here(doNamedFaceWaypoint);
    TEAM_FACE_NAMED(TEAM, UNIT) => Here(doTeamFaceNamed);
    TEAM_FACE_WAYPOINT(TEAM, WAYPOINT) => Here(doTeamFaceWaypoint);
    COMMANDBAR_REMOVE_BUTTON_OBJECTTYPE(COMMAND_BUTTON, OBJECT_TYPE) => Both(doRemoveCommandBarButton);
    COMMANDBAR_ADD_BUTTON_OBJECTTYPE_SLOT(COMMAND_BUTTON, OBJECT_TYPE, INT) => Both(doAddCommandBarButton);
    UNIT_SPAWN_NAMED_LOCATION_ORIENTATION(UNIT, OBJECT_TYPE, TEAM, COORD3D, ANGLE) => Here(doSpawnNamed);
    PLAYER_AFFECT_RECEIVING_EXPERIENCE(SIDE, REAL) => Here(doAffectSkillPointsModifier);
    SOUND_SET_VOLUME(REAL) => Page;
    SPEECH_SET_VOLUME(REAL) => Page;
    OBJECT_ALLOW_BONUSES(BOOLEAN) => Here(doEnableOrDisableObjectDifficultyBonuses);
    TEAM_GUARD_IN_TUNNEL_NETWORK(TEAM) => Here(doTeamGuardInTunnelNetwork);
    LOCALDEFEAT() => Both(doLocalDefeat);
    RESIZE_VIEW_GUARDBAND(REAL, REAL) => Page;
    DELETE_ALL_UNMANNED() => Here(deleteAllUnmanned);
    CHOOSE_VICTIM_ALWAYS_USES_NORMAL(BOOLEAN) => Here(doChooseVictimAlwaysUsesNormal);
    SET_TRAIN_HELD(UNIT, BOOLEAN) => Here(doNamedSetTrainHeld);
    NAMED_SET_EVAC_LEFT_OR_RIGHT(UNIT, LEFT_OR_RIGHT) => Here(doNamedSetGarrisonEvacDisposition);
    ENABLE_OBJECT_SOUND(UNIT) => Page;
    DISABLE_OBJECT_SOUND(UNIT) => Page;
    SHOW_WEATHER(BOOLEAN) => Page;
}
