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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/ScriptActions.h. Take this line away when the file is translated.

import { AudioAffect, Coord3D, GameWindow, Object, RGBColor, ScriptAction, SubsystemInterface, untranslated } from './all.ts'

export class ScriptActionsInterface extends SubsystemInterface {
  override destroy(): void { return untranslated('ScriptActionsInterface::~ScriptActionsInterface') }
  override init(): void { return untranslated('ScriptActionsInterface::init = 0') }
  override reset(): void { return untranslated('ScriptActionsInterface::reset = 0') }
  override update(): void { return untranslated('ScriptActionsInterface::update = 0') }
  executeAction(pAction: ScriptAction | null): void { return untranslated('ScriptActionsInterface::executeAction = 0') }
  closeWindows(suppressNewWindows: boolean): void { return untranslated('ScriptActionsInterface::closeWindows = 0') }
  doEnableOrDisableObjectDifficultyBonuses(enableBonuses: boolean): void { return untranslated('ScriptActionsInterface::doEnableOrDisableObjectDifficultyBonuses = 0') }
}

export class ScriptActions extends ScriptActionsInterface {
  static m_messageWindow: GameWindow | null = null
  m_suppressNewWindows: boolean = false
  m_unnamedUnit: string = ''
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ScriptActionsInterface>));  }
  override destroy(): void { return untranslated('ScriptActions::~ScriptActions') }
  override init(): void { return untranslated('ScriptActions::init') }
  override reset(): void { return untranslated('ScriptActions::reset') }
  override update(): void { return untranslated('ScriptActions::update') }
  override executeAction(pAction: ScriptAction | null): void { return untranslated('ScriptActions::executeAction') }
  override closeWindows(suppressNewWindows: boolean): void { return untranslated('ScriptActions::closeWindows') }
  override doEnableOrDisableObjectDifficultyBonuses(enableBonuses: boolean): void { return untranslated('ScriptActions::doEnableOrDisableObjectDifficultyBonuses') }
  static clearWindow(): void { return untranslated('ScriptActions::clearWindow') }
  changeObjectPanelFlagForSingleObject(obj: Object | null, flagToChange: string, newVal: boolean): void { return untranslated('ScriptActions::changeObjectPanelFlagForSingleObject') }
  doChooseVictimAlwaysUsesNormal(enable: boolean): void { return untranslated('ScriptActions::doChooseVictimAlwaysUsesNormal') }
  doDebugMessage(msg: string, pause: boolean): void { return untranslated('ScriptActions::doDebugMessage') }
  doPlaySoundEffect(sound: string): void { return untranslated('ScriptActions::doPlaySoundEffect') }
  doMoveCameraTo(waypoint: string, sec: number, cameraStutterSec: number, easeIn: number, easeOut: number): void { return untranslated('ScriptActions::doMoveCameraTo') }
  doSetupCamera(waypoint: string, zoom: number, pitch: number, lookAtWaypoint: string): void { return untranslated('ScriptActions::doSetupCamera') }
  doRotateCamera(rotations: number, sec: number, easeIn: number, easeOut: number): void { return untranslated('ScriptActions::doRotateCamera') }
  doRotateCameraTowardObject(unitName: string, sec: number, holdSec: number, easeIn: number, easeOut: number): void { return untranslated('ScriptActions::doRotateCameraTowardObject') }
  doRotateCameraTowardWaypoint(unitName: string, sec: number, easeIn: number, easeOut: number, reverseRotation: boolean): void { return untranslated('ScriptActions::doRotateCameraTowardWaypoint') }
  doPitchCamera(pitch: number, sec: number, easeIn: number, easeOut: number): void { return untranslated('ScriptActions::doPitchCamera') }
  doZoomCamera(zoom: number, sec: number, easeIn: number, easeOut: number): void { return untranslated('ScriptActions::doZoomCamera') }
  doResetCamera(waypoint: string, sec: number, easeIn: number, easeOut: number): void { return untranslated('ScriptActions::doResetCamera') }
  doCameraFollowNamed(unit: string, snapToUnit: boolean): void { return untranslated('ScriptActions::doCameraFollowNamed') }
  doStopCameraFollowUnit(): void { return untranslated('ScriptActions::doStopCameraFollowUnit') }
  doCameraTetherNamed(unit: string, snapToUnit: boolean, play: number): void { return untranslated('ScriptActions::doCameraTetherNamed') }
  doCameraStopTetherNamed(): void { return untranslated('ScriptActions::doCameraStopTetherNamed') }
  doCameraSetDefault(pitch: number, angle: number, maxHeight: number): void { return untranslated('ScriptActions::doCameraSetDefault') }
  doOversizeTheTerrain(amount: number): void { return untranslated('ScriptActions::doOversizeTheTerrain') }
  doMoveCameraAlongWaypointPath(waypoint: string, sec: number, cameraStutterSec: number, easeIn: number, easeOut: number): void { return untranslated('ScriptActions::doMoveCameraAlongWaypointPath') }
  doPlaySoundEffectAt(sound: string, waypoint: string): void { return untranslated('ScriptActions::doPlaySoundEffectAt') }
  doVictory(): void { return untranslated('ScriptActions::doVictory') }
  doQuickVictory(): void { return untranslated('ScriptActions::doQuickVictory') }
  doSetInfantryLightingOverride(setting: number): void { return untranslated('ScriptActions::doSetInfantryLightingOverride') }
  doDamageTeamMembers(team: string, amount: number): void { return untranslated('ScriptActions::doDamageTeamMembers') }
  doModCameraMoveToSelection(): void { return untranslated('ScriptActions::doModCameraMoveToSelection') }
  doDefeat(): void { return untranslated('ScriptActions::doDefeat') }
  doLocalDefeat(): void { return untranslated('ScriptActions::doLocalDefeat') }
  doMoveToWaypoint(team: string, waypoint: string): void { return untranslated('ScriptActions::doMoveToWaypoint') }
  doNamedMoveToWaypoint(unit: string, waypoint: string): void { return untranslated('ScriptActions::doNamedMoveToWaypoint') }
  doSetTeamState(team: string, state: string): void { return untranslated('ScriptActions::doSetTeamState') }
  doCreateReinforcements(team: string, waypoint: string): void { return untranslated('ScriptActions::doCreateReinforcements') }
  doModCameraLookToward(waypoint: string): void { return untranslated('ScriptActions::doModCameraLookToward') }
  doModCameraFinalLookToward(waypoint: string): void { return untranslated('ScriptActions::doModCameraFinalLookToward') }
  doCreateObject(objectName: string, thingName: string, team: string, pos: Coord3D | null, angle: number): void { return untranslated('ScriptActions::doCreateObject') }
  doAttack(attackerName: string, victimName: string): void { return untranslated('ScriptActions::doAttack') }
  doNamedAttack(attackerName: string, victimName: string): void { return untranslated('ScriptActions::doNamedAttack') }
  doBuildBuilding(buildingType: string): void { return untranslated('ScriptActions::doBuildBuilding') }
  doBuildSupplyCenter(playerName: string, buildingType: string, cash: number): void { return untranslated('ScriptActions::doBuildSupplyCenter') }
  doBuildObjectNearestTeam(playerName: string, buildingType: string, teamName: string): void { return untranslated('ScriptActions::doBuildObjectNearestTeam') }
  doBuildUpgrade(playerName: string, upgrade: string): void { return untranslated('ScriptActions::doBuildUpgrade') }
  doBuildBaseDefense(flank: boolean): void { return untranslated('ScriptActions::doBuildBaseDefense') }
  doBuildBaseStructure(buildingType: string, flank: boolean): void { return untranslated('ScriptActions::doBuildBaseStructure') }
  createUnitOnTeamAt(unitName: string, objType: string, teamName: string, waypoint: string): void { return untranslated('ScriptActions::createUnitOnTeamAt') }
  doNamedAttackArea(unitName: string, areaName: string): void { return untranslated('ScriptActions::doNamedAttackArea') }
  doNamedAttackTeam(unitName: string, teamName: string): void { return untranslated('ScriptActions::doNamedAttackTeam') }
  doTeamAttackArea(teamName: string, areaName: string): void { return untranslated('ScriptActions::doTeamAttackArea') }
  doTeamAttackNamed(teamName: string, unitName: string): void { return untranslated('ScriptActions::doTeamAttackNamed') }
  doNamedEnterNamed(unitSrcName: string, unitDestName: string): void { return untranslated('ScriptActions::doNamedEnterNamed') }
  doTeamEnterNamed(teamName: string, unitDestName: string): void { return untranslated('ScriptActions::doTeamEnterNamed') }
  doNamedExitAll(unitName: string): void { return untranslated('ScriptActions::doNamedExitAll') }
  doTeamExitAll(teamName: string): void { return untranslated('ScriptActions::doTeamExitAll') }
  doNamedSetGarrisonEvacDisposition(unitName: string, disp: number): void { return untranslated('ScriptActions::doNamedSetGarrisonEvacDisposition') }
  doNamedFollowWaypoints(unitName: string, waypointName: string): void { return untranslated('ScriptActions::doNamedFollowWaypoints') }
  doTeamFollowWaypoints(teamName: string, waypointName: string, asTeam: boolean): void { return untranslated('ScriptActions::doTeamFollowWaypoints') }
  doTeamFollowWaypointsExact(teamName: string, waypointName: string, asTeam: boolean): void { return untranslated('ScriptActions::doTeamFollowWaypointsExact') }
  doNamedFollowWaypointsExact(unitName: string, waypointName: string): void { return untranslated('ScriptActions::doNamedFollowWaypointsExact') }
  doTeamFollowSkirmishApproachPath(teamName: string, waypointName: string, asTeam: boolean): void { return untranslated('ScriptActions::doTeamFollowSkirmishApproachPath') }
  doTeamMoveToSkirmishApproachPath(teamName: string, waypointName: string): void { return untranslated('ScriptActions::doTeamMoveToSkirmishApproachPath') }
  doNamedHunt(unitName: string): void { return untranslated('ScriptActions::doNamedHunt') }
  doTeamHunt(teamName: string): void { return untranslated('ScriptActions::doTeamHunt') }
  doTeamHuntWithCommandButton(teamName: string, commandButton: string): void { return untranslated('ScriptActions::doTeamHuntWithCommandButton') }
  doPlayerHunt(playerName: string): void { return untranslated('ScriptActions::doPlayerHunt') }
  doNamedDelete(unitName: string): void { return untranslated('ScriptActions::doNamedDelete') }
  doTeamGarrisonSpecificBuilding(teamName: string, buildingName: string): void { return untranslated('ScriptActions::doTeamGarrisonSpecificBuilding') }
  doTeamGarrisonNearestBuilding(teamName: string): void { return untranslated('ScriptActions::doTeamGarrisonNearestBuilding') }
  doTeamExitAllBuildings(teamName: string): void { return untranslated('ScriptActions::doTeamExitAllBuildings') }
  doExitSpecificBuilding(buildingName: string): void { return untranslated('ScriptActions::doExitSpecificBuilding') }
  doUnitGarrisonSpecificBuilding(unitName: string, buildingName: string): void { return untranslated('ScriptActions::doUnitGarrisonSpecificBuilding') }
  doUnitGarrisonNearestBuilding(unitName: string): void { return untranslated('ScriptActions::doUnitGarrisonNearestBuilding') }
  doUnitExitBuilding(unitName: string): void { return untranslated('ScriptActions::doUnitExitBuilding') }
  doPlayerGarrisonAllBuildings(playerName: string): void { return untranslated('ScriptActions::doPlayerGarrisonAllBuildings') }
  doPlayerExitAllBuildings(playerName: string): void { return untranslated('ScriptActions::doPlayerExitAllBuildings') }
  doLetterBoxMode(startLetterbox: boolean): void { return untranslated('ScriptActions::doLetterBoxMode') }
  doBlackWhiteMode(startBWMode: boolean, frames: number): void { return untranslated('ScriptActions::doBlackWhiteMode') }
  doSkyBox(showSkyBox: boolean): void { return untranslated('ScriptActions::doSkyBox') }
  doWeather(showWeather: boolean): void { return untranslated('ScriptActions::doWeather') }
  doFreezeTime(): void { return untranslated('ScriptActions::doFreezeTime') }
  doUnfreezeTime(): void { return untranslated('ScriptActions::doUnfreezeTime') }
  doMilitaryCaption(briefing: string, duration: number): void { return untranslated('ScriptActions::doMilitaryCaption') }
  doCameraSetAudibleDistance(audibleDistance: number): void { return untranslated('ScriptActions::doCameraSetAudibleDistance') }
  doNamedSetHeld(unit: string, held: boolean): void { return untranslated('ScriptActions::doNamedSetHeld') }
  doNamedSetStoppingDistance(unit: string, stoppingDistance: number): void { return untranslated('ScriptActions::doNamedSetStoppingDistance') }
  doSetStoppingDistance(team: string, stoppingDistance: number): void { return untranslated('ScriptActions::doSetStoppingDistance') }
  doDisableSpecialPowerDisplay(): void { return untranslated('ScriptActions::doDisableSpecialPowerDisplay') }
  doEnableSpecialPowerDisplay(): void { return untranslated('ScriptActions::doEnableSpecialPowerDisplay') }
  doNamedHideSpecialPowerDisplay(unit: string): void { return untranslated('ScriptActions::doNamedHideSpecialPowerDisplay') }
  doNamedShowSpecialPowerDisplay(unit: string): void { return untranslated('ScriptActions::doNamedShowSpecialPowerDisplay') }
  doNamedStopSpecialPowerCountdown(unit: string, specialPower: string, stop: boolean): void { return untranslated('ScriptActions::doNamedStopSpecialPowerCountdown') }
  doNamedSetSpecialPowerCountdown(unit: string, specialPower: string, frames: number): void { return untranslated('ScriptActions::doNamedSetSpecialPowerCountdown') }
  doNamedAddSpecialPowerCountdown(unit: string, specialPower: string, frames: number): void { return untranslated('ScriptActions::doNamedAddSpecialPowerCountdown') }
  doNamedFireSpecialPowerAtWaypoint(unit: string, specialPower: string, waypoint: string): void { return untranslated('ScriptActions::doNamedFireSpecialPowerAtWaypoint') }
  doNamedFireSpecialPowerAtNamed(unit: string, specialPower: string, target: string): void { return untranslated('ScriptActions::doNamedFireSpecialPowerAtNamed') }
  doSkirmishFireSpecialPowerAtMostCost(player: string, specialPower: string): void { return untranslated('ScriptActions::doSkirmishFireSpecialPowerAtMostCost') }
  doNamedFireWeaponFollowingWaypointPath(unit: string, waypointPath: string): void { return untranslated('ScriptActions::doNamedFireWeaponFollowingWaypointPath') }
  doNamedUseCommandButtonAbility(unit: string, ability: string): void { return untranslated('ScriptActions::doNamedUseCommandButtonAbility') }
  doNamedUseCommandButtonAbilityOnNamed(unit: string, ability: string, target: string): void { return untranslated('ScriptActions::doNamedUseCommandButtonAbilityOnNamed') }
  doNamedUseCommandButtonAbilityAtWaypoint(unit: string, ability: string, waypoint: string): void { return untranslated('ScriptActions::doNamedUseCommandButtonAbilityAtWaypoint') }
  doNamedUseCommandButtonAbilityUsingWaypointPath(unit: string, ability: string, waypointPath: string): void { return untranslated('ScriptActions::doNamedUseCommandButtonAbilityUsingWaypointPath') }
  doTeamUseCommandButtonAbility(team: string, ability: string): void { return untranslated('ScriptActions::doTeamUseCommandButtonAbility') }
  doTeamUseCommandButtonAbilityOnNamed(team: string, ability: string, target: string): void { return untranslated('ScriptActions::doTeamUseCommandButtonAbilityOnNamed') }
  doTeamUseCommandButtonAbilityAtWaypoint(team: string, ability: string, waypoint: string): void { return untranslated('ScriptActions::doTeamUseCommandButtonAbilityAtWaypoint') }
  doDisplayCountdownTimer(timerName: string, timerText: string): void { return untranslated('ScriptActions::doDisplayCountdownTimer') }
  doHideCountdownTimer(timerName: string): void { return untranslated('ScriptActions::doHideCountdownTimer') }
  doDisableCountdownTimerDisplay(): void { return untranslated('ScriptActions::doDisableCountdownTimerDisplay') }
  doEnableCountdownTimerDisplay(): void { return untranslated('ScriptActions::doEnableCountdownTimerDisplay') }
  doDisplayCounter(counterName: string, counterText: string): void { return untranslated('ScriptActions::doDisplayCounter') }
  doHideCounter(counterName: string): void { return untranslated('ScriptActions::doHideCounter') }
  doAudioSetVolume(whichToAffect: AudioAffect, newVolumeLevel: number): void { return untranslated('ScriptActions::doAudioSetVolume') }
  doTransferTeamToPlayer(teamName: string, playerName: string): void { return untranslated('ScriptActions::doTransferTeamToPlayer') }
  doSetMoney(playerName: string, money: number): void { return untranslated('ScriptActions::doSetMoney') }
  doGiveMoney(playerName: string, money: number): void { return untranslated('ScriptActions::doGiveMoney') }
  updateNamedAttackPrioritySet(unitName: string, attackPrioritySet: string): void { return untranslated('ScriptActions::updateNamedAttackPrioritySet') }
  updateTeamAttackPrioritySet(teamName: string, attackPrioritySet: string): void { return untranslated('ScriptActions::updateTeamAttackPrioritySet') }
  updateBaseConstructionSpeed(playerName: string, speed: number): void { return untranslated('ScriptActions::updateBaseConstructionSpeed') }
  updateNamedSetAttitude(unitName: string, attitude: number): void { return untranslated('ScriptActions::updateNamedSetAttitude') }
  updateTeamSetAttitude(teamName: string, attitude: number): void { return untranslated('ScriptActions::updateTeamSetAttitude') }
  doNamedSetRepulsor(unitName: string, repulsor: boolean): void { return untranslated('ScriptActions::doNamedSetRepulsor') }
  doTeamSetRepulsor(teamName: string, repulsor: boolean): void { return untranslated('ScriptActions::doTeamSetRepulsor') }
  doLoadAllTransports(teamName: string): void { return untranslated('ScriptActions::doLoadAllTransports') }
  doNamedGuard(unitName: string): void { return untranslated('ScriptActions::doNamedGuard') }
  doTeamGuard(teamName: string): void { return untranslated('ScriptActions::doTeamGuard') }
  doTeamGuardPosition(teamName: string, waypointName: string): void { return untranslated('ScriptActions::doTeamGuardPosition') }
  doTeamGuardObject(teamName: string, unitName: string): void { return untranslated('ScriptActions::doTeamGuardObject') }
  doTeamGuardArea(teamName: string, areaName: string): void { return untranslated('ScriptActions::doTeamGuardArea') }
  doPlayerSellEverything(playerName: string): void { return untranslated('ScriptActions::doPlayerSellEverything') }
  doPlayerDisableBaseConstruction(playerName: string): void { return untranslated('ScriptActions::doPlayerDisableBaseConstruction') }
  doPlayerDisableFactories(playerName: string, objectName: string): void { return untranslated('ScriptActions::doPlayerDisableFactories') }
  doPlayerDisableUnitConstruction(playerName: string): void { return untranslated('ScriptActions::doPlayerDisableUnitConstruction') }
  doPlayerEnableBaseConstruction(playerName: string): void { return untranslated('ScriptActions::doPlayerEnableBaseConstruction') }
  doPlayerEnableFactories(playerName: string, objectName: string): void { return untranslated('ScriptActions::doPlayerEnableFactories') }
  doPlayerRepairStructure(playerName: string, objectName: string): void { return untranslated('ScriptActions::doPlayerRepairStructure') }
  doPlayerEnableUnitConstruction(playerName: string): void { return untranslated('ScriptActions::doPlayerEnableUnitConstruction') }
  doCameraMoveHome(): void { return untranslated('ScriptActions::doCameraMoveHome') }
  doBuildTeam(teamName: string): void { return untranslated('ScriptActions::doBuildTeam') }
  doRecruitTeam(teamName: string, recrutiRadius: number): void { return untranslated('ScriptActions::doRecruitTeam') }
  doNamedDamage(unitName: string, damageAmt: number): void { return untranslated('ScriptActions::doNamedDamage') }
  doTeamDelete(teamName: string, ignoreDead: boolean): void { return untranslated('ScriptActions::doTeamDelete') }
  doTeamIncreasePriority(teamName: string): void { return untranslated('ScriptActions::doTeamIncreasePriority') }
  doTeamDecreasePriority(teamName: string): void { return untranslated('ScriptActions::doTeamDecreasePriority') }
  doTeamWander(teamName: string, waypointName: string): void { return untranslated('ScriptActions::doTeamWander') }
  doTeamPanic(teamName: string, waypointName: string): void { return untranslated('ScriptActions::doTeamPanic') }
  doTeamWanderInPlace(teamName: string): void { return untranslated('ScriptActions::doTeamWanderInPlace') }
  doNamedKill(unitName: string): void { return untranslated('ScriptActions::doNamedKill') }
  doTeamKill(teamName: string): void { return untranslated('ScriptActions::doTeamKill') }
  doPlayerKill(playerName: string): void { return untranslated('ScriptActions::doPlayerKill') }
  doDisplayText(displayText: string): void { return untranslated('ScriptActions::doDisplayText') }
  doDisplayCinematicText(displayText: string, fontType: string, timeInSeconds: number): void { return untranslated('ScriptActions::doDisplayCinematicText') }
  doCameoFlash(cameoFlash: string, timeInSeconds: number): void { return untranslated('ScriptActions::doCameoFlash') }
  doNamedFlash(unitName: string, timeInSeconds: number, color: RGBColor | null): void { return untranslated('ScriptActions::doNamedFlash') }
  doNamedCustomColor(unitName: string, c: number): void { return untranslated('ScriptActions::doNamedCustomColor') }
  doTeamFlash(teamName: string, timeInSeconds: number, color: RGBColor | null): void { return untranslated('ScriptActions::doTeamFlash') }
  doMoviePlayFullScreen(movieName: string): void { return untranslated('ScriptActions::doMoviePlayFullScreen') }
  doMoviePlayRadar(movieName: string): void { return untranslated('ScriptActions::doMoviePlayRadar') }
  doSoundPlayFromNamed(soundName: string, unitName: string): void { return untranslated('ScriptActions::doSoundPlayFromNamed') }
  doSpeechPlay(speechName: string, allowOverlap: boolean): void { return untranslated('ScriptActions::doSpeechPlay') }
  doPlayerTransferAssetsToPlayer(playerSrcName: string, playerDstName: string): void { return untranslated('ScriptActions::doPlayerTransferAssetsToPlayer') }
  doNamedTransferAssetsToPlayer(unitName: string, playerDstName: string): void { return untranslated('ScriptActions::doNamedTransferAssetsToPlayer') }
  excludePlayerFromScoreScreen(playerName: string): void { return untranslated('ScriptActions::excludePlayerFromScoreScreen') }
  enableScoring(score: boolean): void { return untranslated('ScriptActions::enableScoring') }
  updatePlayerRelationTowardPlayer(playerSrcName: string, relationType: number, playerDestPlayer: string): void { return untranslated('ScriptActions::updatePlayerRelationTowardPlayer') }
  doRadarCreateEvent(pos: Coord3D | null, eventType: number): void { return untranslated('ScriptActions::doRadarCreateEvent') }
  doRadarDisable(): void { return untranslated('ScriptActions::doRadarDisable') }
  doRadarEnable(): void { return untranslated('ScriptActions::doRadarEnable') }
  doNamedEnableStealth(unitName: string, enabled: boolean): void { return untranslated('ScriptActions::doNamedEnableStealth') }
  doTeamEnableStealth(teamName: string, enabled: boolean): void { return untranslated('ScriptActions::doTeamEnableStealth') }
  doNamedSetUnmanned(unitName: string): void { return untranslated('ScriptActions::doNamedSetUnmanned') }
  doTeamSetUnmanned(teamName: string): void { return untranslated('ScriptActions::doTeamSetUnmanned') }
  doNamedSetBoobytrapped(thingTemplateName: string, unitName: string): void { return untranslated('ScriptActions::doNamedSetBoobytrapped') }
  doTeamSetBoobytrapped(thingTemplateName: string, teamName: string): void { return untranslated('ScriptActions::doTeamSetBoobytrapped') }
  doRevealMapAtWaypoint(waypointName: string, radiusToReveal: number, playerName: string): void { return untranslated('ScriptActions::doRevealMapAtWaypoint') }
  doShroudMapAtWaypoint(waypointName: string, radiusToShroud: number, playerName: string): void { return untranslated('ScriptActions::doShroudMapAtWaypoint') }
  doTeamAvailableForRecruitment(teamName: string, availability: boolean): void { return untranslated('ScriptActions::doTeamAvailableForRecruitment') }
  doCollectNearbyForTeam(teamName: string): void { return untranslated('ScriptActions::doCollectNearbyForTeam') }
  doMergeTeamIntoTeam(teamSrcName: string, teamDestName: string): void { return untranslated('ScriptActions::doMergeTeamIntoTeam') }
  doIdleAllPlayerUnits(playerName: string): void { return untranslated('ScriptActions::doIdleAllPlayerUnits') }
  doResumeSupplyTruckingForIdleUnits(playerName: string): void { return untranslated('ScriptActions::doResumeSupplyTruckingForIdleUnits') }
  doDisableInput(): void { return untranslated('ScriptActions::doDisableInput') }
  doEnableInput(): void { return untranslated('ScriptActions::doEnableInput') }
  doSetBorderShroud(setting: boolean): void { return untranslated('ScriptActions::doSetBorderShroud') }
  doAmbientSoundsPause(pausing: boolean): void { return untranslated('ScriptActions::doAmbientSoundsPause') }
  doMusicTrackChange(newTrackName: string, fadeout: boolean, fadein: boolean): void { return untranslated('ScriptActions::doMusicTrackChange') }
  doRevealMapEntire(playerName: string): void { return untranslated('ScriptActions::doRevealMapEntire') }
  doRevealMapEntirePermanently(reveal: boolean, playerName: string): void { return untranslated('ScriptActions::doRevealMapEntirePermanently') }
  doShroudMapEntire(playerName: string): void { return untranslated('ScriptActions::doShroudMapEntire') }
  doCameraMotionBlur(zoomIn: boolean, saturate: boolean): void { return untranslated('ScriptActions::doCameraMotionBlur') }
  doCameraMotionBlurJump(waypointName: string, saturate: boolean): void { return untranslated('ScriptActions::doCameraMotionBlurJump') }
  doRadarRefresh(): void { return untranslated('ScriptActions::doRadarRefresh') }
  doNamedStop(unitName: string): void { return untranslated('ScriptActions::doNamedStop') }
  doTeamStop(teamName: string, shouldDisband: boolean): void { return untranslated('ScriptActions::doTeamStop') }
  doTeamSetOverrideRelationToTeam(teamName: string, otherTeam: string, relation: number): void { return untranslated('ScriptActions::doTeamSetOverrideRelationToTeam') }
  doTeamRemoveOverrideRelationToTeam(teamName: string, otherTeam: string): void { return untranslated('ScriptActions::doTeamRemoveOverrideRelationToTeam') }
  doTeamSetOverrideRelationToPlayer(teamName: string, otherPlayer: string, relation: number): void { return untranslated('ScriptActions::doTeamSetOverrideRelationToPlayer') }
  doTeamRemoveOverrideRelationToPlayer(teamName: string, otherPlayer: string): void { return untranslated('ScriptActions::doTeamRemoveOverrideRelationToPlayer') }
  doPlayerSetOverrideRelationToTeam(playerName: string, otherTeam: string, relation: number): void { return untranslated('ScriptActions::doPlayerSetOverrideRelationToTeam') }
  doPlayerRemoveOverrideRelationToTeam(playerName: string, otherTeam: string): void { return untranslated('ScriptActions::doPlayerRemoveOverrideRelationToTeam') }
  doTeamRemoveAllOverrideRelations(teamName: string): void { return untranslated('ScriptActions::doTeamRemoveAllOverrideRelations') }
  doUnitStartSequentialScript(unitName: string, scriptName: string, loopVal: number): void { return untranslated('ScriptActions::doUnitStartSequentialScript') }
  doUnitStopSequentialScript(unitName: string): void { return untranslated('ScriptActions::doUnitStopSequentialScript') }
  doTeamStartSequentialScript(teamName: string, scriptName: string, loopVal: number): void { return untranslated('ScriptActions::doTeamStartSequentialScript') }
  doTeamStopSequentialScript(teamName: string): void { return untranslated('ScriptActions::doTeamStopSequentialScript') }
  doUnitGuardForFramecount(unitName: string, framecount: number): void { return untranslated('ScriptActions::doUnitGuardForFramecount') }
  doUnitIdleForFramecount(unitName: string, framecount: number): void { return untranslated('ScriptActions::doUnitIdleForFramecount') }
  doTeamGuardForFramecount(teamName: string, framecount: number): void { return untranslated('ScriptActions::doTeamGuardForFramecount') }
  doTeamIdleForFramecount(teamName: string, framecount: number): void { return untranslated('ScriptActions::doTeamIdleForFramecount') }
  doWaterChangeHeight(waterName: string, newHeight: number): void { return untranslated('ScriptActions::doWaterChangeHeight') }
  doWaterChangeHeightOverTime(waterName: string, newHeight: number, time: number, damage: number): void { return untranslated('ScriptActions::doWaterChangeHeightOverTime') }
  doBorderSwitch(borderToUse: number): void { return untranslated('ScriptActions::doBorderSwitch') }
  doForceObjectSelection(teamName: string, objectType: string, centerInView: boolean, audioToPlay: string): void { return untranslated('ScriptActions::doForceObjectSelection') }
  doDestroyAllContained(unitName: string, damageType: number): void { return untranslated('ScriptActions::doDestroyAllContained') }
  doRadarForceEnable(): void { return untranslated('ScriptActions::doRadarForceEnable') }
  doRadarRevertNormal(): void { return untranslated('ScriptActions::doRadarRevertNormal') }
  doScreenShake(intensity: number): void { return untranslated('ScriptActions::doScreenShake') }
  doModifyBuildableStatus(objectType: string, buildableStatus: number): void { return untranslated('ScriptActions::doModifyBuildableStatus') }
  doSetWarehouseValue(warehouseName: string, cashValue: number): void { return untranslated('ScriptActions::doSetWarehouseValue') }
  doSetCaveIndex(caveName: string, caveIndex: number): void { return untranslated('ScriptActions::doSetCaveIndex') }
  doObjectRadarCreateEvent(unitName: string, eventType: number): void { return untranslated('ScriptActions::doObjectRadarCreateEvent') }
  doTeamRadarCreateEvent(teamName: string, eventType: number): void { return untranslated('ScriptActions::doTeamRadarCreateEvent') }
  doSoundEnableType(soundEventName: string, enable: boolean): void { return untranslated('ScriptActions::doSoundEnableType') }
  doSoundRemoveType(soundEventName: string): void { return untranslated('ScriptActions::doSoundRemoveType') }
  doSoundRemoveAllDisabled(): void { return untranslated('ScriptActions::doSoundRemoveAllDisabled') }
  doSoundOverrideVolume(soundEventName: string, newVolume: number): void { return untranslated('ScriptActions::doSoundOverrideVolume') }
  doInGamePopupMessage(message: string, x: number, y: number, width: number, pause: boolean): void { return untranslated('ScriptActions::doInGamePopupMessage') }
  doSetToppleDirection(unitName: string, direction: Coord3D | null): void { return untranslated('ScriptActions::doSetToppleDirection') }
  doMoveUnitTowardsNearest(unitName: string, objectType: string, triggerName: string): void { return untranslated('ScriptActions::doMoveUnitTowardsNearest') }
  doMoveTeamTowardsNearest(teamName: string, objectType: string, triggerName: string): void { return untranslated('ScriptActions::doMoveTeamTowardsNearest') }
  doUnitReceiveUpgrade(unitName: string, upgradeName: string): void { return untranslated('ScriptActions::doUnitReceiveUpgrade') }
  doSkirmishAttackNearestGroupWithValue(teamName: string, comparison: number, value: number): void { return untranslated('ScriptActions::doSkirmishAttackNearestGroupWithValue') }
  doSkirmishCommandButtonOnMostValuable(teamName: string, commandButton: string, range: number, allTeamMembers: boolean): void { return untranslated('ScriptActions::doSkirmishCommandButtonOnMostValuable') }
  doTeamSpinForFramecount(teamName: string, waitForFrames: number): void { return untranslated('ScriptActions::doTeamSpinForFramecount') }
  doTeamUseCommandButtonOnNamed(teamName: string, commandAbility: string, unitName: string): void { return untranslated('ScriptActions::doTeamUseCommandButtonOnNamed') }
  doTeamUseCommandButtonOnNearestEnemy(teamName: string, commandAbility: string): void { return untranslated('ScriptActions::doTeamUseCommandButtonOnNearestEnemy') }
  doTeamUseCommandButtonOnNearestGarrisonedBuilding(teamName: string, commandAbility: string): void { return untranslated('ScriptActions::doTeamUseCommandButtonOnNearestGarrisonedBuilding') }
  doTeamUseCommandButtonOnNearestKindof(teamName: string, commandAbility: string, kindofBit: number): void { return untranslated('ScriptActions::doTeamUseCommandButtonOnNearestKindof') }
  doTeamUseCommandButtonOnNearestBuilding(teamName: string, commandAbility: string): void { return untranslated('ScriptActions::doTeamUseCommandButtonOnNearestBuilding') }
  doTeamUseCommandButtonOnNearestBuildingClass(teamName: string, commandAbility: string, kindofBit: number): void { return untranslated('ScriptActions::doTeamUseCommandButtonOnNearestBuildingClass') }
  doTeamUseCommandButtonOnNearestObjectType(teamName: string, commandAbility: string, objectType: string): void { return untranslated('ScriptActions::doTeamUseCommandButtonOnNearestObjectType') }
  doTeamPartialUseCommandButton(percentage: number, teamName: string, commandAbility: string): void { return untranslated('ScriptActions::doTeamPartialUseCommandButton') }
  doTeamCaptureNearestUnownedFactionUnit(teamName: string): void { return untranslated('ScriptActions::doTeamCaptureNearestUnownedFactionUnit') }
  doCreateTeamFromCapturedUnits(playerName: string, teamName: string): void { return untranslated('ScriptActions::doCreateTeamFromCapturedUnits') }
  doPlayerAddSkillPoints(playerName: string, delta: number): void { return untranslated('ScriptActions::doPlayerAddSkillPoints') }
  doPlayerAddRankLevels(playerName: string, delta: number): void { return untranslated('ScriptActions::doPlayerAddRankLevels') }
  doPlayerSetRankLevel(playerName: string, level: number): void { return untranslated('ScriptActions::doPlayerSetRankLevel') }
  doMapSetRankLevelLimit(level: number): void { return untranslated('ScriptActions::doMapSetRankLevelLimit') }
  doPlayerGrantScience(playerName: string, scienceName: string): void { return untranslated('ScriptActions::doPlayerGrantScience') }
  doPlayerPurchaseScience(playerName: string, scienceName: string): void { return untranslated('ScriptActions::doPlayerPurchaseScience') }
  doPlayerSetScienceAvailability(playerName: string, scienceName: string, scienceAvailability: string): void { return untranslated('ScriptActions::doPlayerSetScienceAvailability') }
  doTeamEmoticon(teamName: string, emoticonName: string, duration: number): void { return untranslated('ScriptActions::doTeamEmoticon') }
  doNamedEmoticon(unitName: string, emoticonName: string, duration: number): void { return untranslated('ScriptActions::doNamedEmoticon') }
  doObjectTypeListMaintenance(objectList: string, objectType: string, addObject: boolean): void { return untranslated('ScriptActions::doObjectTypeListMaintenance') }
  doRevealMapAtWaypointPermanent(waypointName: string, radiusToReveal: number, playerName: string, lookName: string): void { return untranslated('ScriptActions::doRevealMapAtWaypointPermanent') }
  doUndoRevealMapAtWaypointPermanent(lookName: string): void { return untranslated('ScriptActions::doUndoRevealMapAtWaypointPermanent') }
  doEvaEnabledDisabled(setEnabled: boolean): void { return untranslated('ScriptActions::doEvaEnabledDisabled') }
  doSetOcclusionMode(setEnabled: boolean): void { return untranslated('ScriptActions::doSetOcclusionMode') }
  doC3CameraEnableSlaveMode(thingTemplateName: string, boneName: string): void { return untranslated('ScriptActions::doC3CameraEnableSlaveMode') }
  doSetDrawIconUIMode(setEnabled: boolean): void { return untranslated('ScriptActions::doSetDrawIconUIMode') }
  doC3CameraDisableSlaveMode(): void { return untranslated('ScriptActions::doC3CameraDisableSlaveMode') }
  doSetDynamicLODMode(setEnabled: boolean): void { return untranslated('ScriptActions::doSetDynamicLODMode') }
  doAffectObjectPanelFlagsUnit(unitName: string, flagName: string, enable: boolean): void { return untranslated('ScriptActions::doAffectObjectPanelFlagsUnit') }
  doAffectObjectPanelFlagsTeam(teamName: string, flagName: string, enable: boolean): void { return untranslated('ScriptActions::doAffectObjectPanelFlagsTeam') }
  doGuardSupplyCenter(teamName: string, supplies: number): void { return untranslated('ScriptActions::doGuardSupplyCenter') }
  doTeamGuardInTunnelNetwork(teamName: string): void { return untranslated('ScriptActions::doTeamGuardInTunnelNetwork') }
  doAffectPlayerSkillset(playerName: string, skillset: number): void { return untranslated('ScriptActions::doAffectPlayerSkillset') }
  doC3CameraShake(waypointName: string, amplitude: number, duration_seconds: number, radius: number): void { return untranslated('ScriptActions::doC3CameraShake') }
  doOverrideHulkLifetime(seconds: number): void { return untranslated('ScriptActions::doOverrideHulkLifetime') }
  doNamedFaceNamed(unitName: string, faceUnitName: string): void { return untranslated('ScriptActions::doNamedFaceNamed') }
  doNamedFaceWaypoint(unitName: string, faceWaypointName: string): void { return untranslated('ScriptActions::doNamedFaceWaypoint') }
  doTeamFaceNamed(teamName: string, faceUnitName: string): void { return untranslated('ScriptActions::doTeamFaceNamed') }
  doTeamFaceWaypoint(teamName: string, faceWaypointName: string): void { return untranslated('ScriptActions::doTeamFaceWaypoint') }
  doRemoveCommandBarButton(commandBarButton: string, objectType: string): void { return untranslated('ScriptActions::doRemoveCommandBarButton') }
  doAddCommandBarButton(commandBarButton: string, objectType: string, slotNum: number): void { return untranslated('ScriptActions::doAddCommandBarButton') }
  doAffectSkillPointsModifier(playerName: string, newModifier: number): void { return untranslated('ScriptActions::doAffectSkillPointsModifier') }
  doResizeViewGuardband(gbx: number, gby: number): void { return untranslated('ScriptActions::doResizeViewGuardband') }
  deleteAllUnmanned(): void { return untranslated('ScriptActions::deleteAllUnmanned') }
  doNamedSetTrainHeld(locoName: string, set: boolean): void { return untranslated('ScriptActions::doNamedSetTrainHeld') }
  doEnableObjectSound(objectName: string, enable: boolean): void { return untranslated('ScriptActions::doEnableObjectSound') }
}
