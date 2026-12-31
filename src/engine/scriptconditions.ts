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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/ScriptConditions.h. Take this line away when the file is translated.

import { Condition, ObjectTypes, Parameter, Player, SubsystemInterface, untranslated } from './all.ts'

export class ScriptConditionsInterface extends SubsystemInterface {
  override destroy(): void { return untranslated('ScriptConditionsInterface::~ScriptConditionsInterface') }
  override init(): void { return untranslated('ScriptConditionsInterface::init = 0') }
  override reset(): void { return untranslated('ScriptConditionsInterface::reset = 0') }
  override update(): void { return untranslated('ScriptConditionsInterface::update = 0') }
  evaluateCondition(pCondition: Condition | null): boolean { return untranslated('ScriptConditionsInterface::evaluateCondition = 0') }
  evaluateSkirmishCommandButtonIsReady(pSkirmishPlayerParm: Parameter | null, pTeamParm: Parameter | null, pCommandButtonParm: Parameter | null, allReady: boolean): boolean { return untranslated('ScriptConditionsInterface::evaluateSkirmishCommandButtonIsReady = 0') }
  evaluateTeamIsContained(pTeamParm: Parameter | null, allContained: boolean): boolean { return untranslated('ScriptConditionsInterface::evaluateTeamIsContained = 0') }
}

export class ScriptConditions extends ScriptConditionsInterface {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ScriptConditionsInterface>));  }
  override destroy(): void { return untranslated('ScriptConditions::~ScriptConditions') }
  override init(): void { return untranslated('ScriptConditions::init') }
  override reset(): void { return untranslated('ScriptConditions::reset') }
  override update(): void { return untranslated('ScriptConditions::update') }
  override evaluateCondition(pCondition: Condition | null): boolean { return untranslated('ScriptConditions::evaluateCondition') }
  playerFromParam(pSideParm: Parameter | null): Player | null { return untranslated('ScriptConditions::playerFromParam') }
  objectTypesFromParam(pTypeParm: Parameter | null, outObjectTypes: ObjectTypes | null): void { return untranslated('ScriptConditions::objectTypesFromParam') }
  evaluateAllDestroyed(pSideParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateAllDestroyed') }
  evaluateAllBuildFacilitiesDestroyed(pSideParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateAllBuildFacilitiesDestroyed') }
  evaluateIsDestroyed(pTeamParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateIsDestroyed') }
  evaluateBridgeBroken(pBridgeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateBridgeBroken') }
  evaluateBridgeRepaired(pBridgeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateBridgeRepaired') }
  evaluateNamedUnitDestroyed(pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedUnitDestroyed') }
  evaluateNamedUnitExists(pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedUnitExists') }
  evaluateNamedUnitDying(pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedUnitDying') }
  evaluateNamedUnitTotallyDead(pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedUnitTotallyDead') }
  evaluateHasUnits(pTeamParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateHasUnits') }
  evaluateTeamEnteredAreaEntirely(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamEnteredAreaEntirely') }
  evaluateTeamEnteredAreaPartially(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamEnteredAreaPartially') }
  evaluateTeamExitedAreaEntirely(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamExitedAreaEntirely') }
  evaluateTeamExitedAreaPartially(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamExitedAreaPartially') }
  evaluateTeamInsideAreaEntirely(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamInsideAreaEntirely') }
  evaluateTeamInsideAreaPartially(pUnitParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamInsideAreaPartially') }
  evaluateTeamOutsideAreaEntirely(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamOutsideAreaEntirely') }
  evaluateNamedEnteredArea(pUnitParm: Parameter | null, pTriggerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedEnteredArea') }
  evaluateNamedExitedArea(pUnitParm: Parameter | null, pTriggerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedExitedArea') }
  evaluateNamedInsideArea(pUnitParm: Parameter | null, pTriggerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedInsideArea') }
  evaluateNamedOutsideArea(pUnitParm: Parameter | null, pTriggerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedOutsideArea') }
  evaluateTeamStateIs(pTeamParm: Parameter | null, pStateParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamStateIs') }
  evaluateTeamStateIsNot(pTeamParm: Parameter | null, pStateParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamStateIsNot') }
  evaluatePlayerHasCredits(pCreditsParm: Parameter | null, pComparisonParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerHasCredits') }
  evaluateNamedCreated(pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedCreated') }
  evaluateTeamCreated(pTeamParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamCreated') }
  evaluateNamedOwnedByPlayer(pUnitParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedOwnedByPlayer') }
  evaluateTeamOwnedByPlayer(pTeamParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamOwnedByPlayer') }
  evaluateMultiplayerAlliedVictory(): boolean { return untranslated('ScriptConditions::evaluateMultiplayerAlliedVictory') }
  evaluateMultiplayerAlliedDefeat(): boolean { return untranslated('ScriptConditions::evaluateMultiplayerAlliedDefeat') }
  evaluateMultiplayerPlayerDefeat(): boolean { return untranslated('ScriptConditions::evaluateMultiplayerPlayerDefeat') }
  evaluateNamedAttackedByType(pUnitParm: Parameter | null, pTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedAttackedByType') }
  evaluateTeamAttackedByType(pTeamParm: Parameter | null, pTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamAttackedByType') }
  evaluateNamedAttackedByPlayer(pUnitParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedAttackedByPlayer') }
  evaluateTeamAttackedByPlayer(pTeamParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamAttackedByPlayer') }
  evaluateBuiltByPlayer(pCondition: Condition | null, pTypeParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateBuiltByPlayer') }
  evaluatePlayerHasNOrFewerBuildings(pBuildingCountParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerHasNOrFewerBuildings') }
  evaluatePlayerHasNOrFewerFactionBuildings(pBuildingCountParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerHasNOrFewerFactionBuildings') }
  evaluatePlayerHasPower(pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerHasPower') }
  evaluateNamedReachedWaypointsEnd(pUnitParm: Parameter | null, pWaypointPathParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedReachedWaypointsEnd') }
  evaluateTeamReachedWaypointsEnd(pTeamParm: Parameter | null, pWaypointPathParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamReachedWaypointsEnd') }
  evaluateNamedSelected(pCondition: Condition | null, pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedSelected') }
  evaluateVideoHasCompleted(pVideoParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateVideoHasCompleted') }
  evaluateSpeechHasCompleted(pSpeechParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSpeechHasCompleted') }
  evaluateAudioHasCompleted(pAudioParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateAudioHasCompleted') }
  evaluateNamedDiscovered(pItemParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedDiscovered') }
  evaluateTeamDiscovered(pTeamParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTeamDiscovered') }
  evaluateBuildingEntered(pItemParm: Parameter | null, pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateBuildingEntered') }
  evaluateIsBuildingEmpty(pItemParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateIsBuildingEmpty') }
  evaluateEnemySighted(pItemParm: Parameter | null, pAllianceParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateEnemySighted') }
  evaluateTypeSighted(pItemParm: Parameter | null, pTypeParm: Parameter | null, pPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateTypeSighted') }
  evaluateUnitHealth(pItemParm: Parameter | null, pComparisonParm: Parameter | null, pHealthPercent: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateUnitHealth') }
  evaluatePlayerUnitCondition(pCondition: Condition | null, pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null, pUnitTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerUnitCondition') }
  evaluatePlayerSpecialPowerFromUnitTriggered(pPlayerParm: Parameter | null, pSpecialPowerParm: Parameter | null, pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerSpecialPowerFromUnitTriggered') }
  evaluatePlayerSpecialPowerFromUnitMidway(pPlayerParm: Parameter | null, pSpecialPowerParm: Parameter | null, pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerSpecialPowerFromUnitMidway') }
  evaluatePlayerSpecialPowerFromUnitComplete(pPlayerParm: Parameter | null, pSpecialPowerParm: Parameter | null, pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerSpecialPowerFromUnitComplete') }
  evaluateUpgradeFromUnitComplete(pPlayerParm: Parameter | null, pUpgradeParm: Parameter | null, pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateUpgradeFromUnitComplete') }
  evaluateScienceAcquired(pPlayerParm: Parameter | null, pScienceParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateScienceAcquired') }
  evaluateCanPurchaseScience(pPlayerParm: Parameter | null, pScienceParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateCanPurchaseScience') }
  evaluateSciencePurchasePoints(pPlayerParm: Parameter | null, pSciencePointParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSciencePurchasePoints') }
  evaluateNamedHasFreeContainerSlots(pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateNamedHasFreeContainerSlots') }
  evaluatePlayerDestroyedNOrMoreBuildings(pPlayerParm: Parameter | null, pNumParm: Parameter | null, pOppenentParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerDestroyedNOrMoreBuildings') }
  evaluateUnitHasObjectStatus(pUnitParm: Parameter | null, pObjectStatus: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateUnitHasObjectStatus') }
  evaluateTeamHasObjectStatus(pTeamParm: Parameter | null, pObjectStatus: Parameter | null, entireTeam: boolean): boolean { return untranslated('ScriptConditions::evaluateTeamHasObjectStatus') }
  evaluatePlayerHasComparisonPercentPower(pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pPercent: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerHasComparisonPercentPower') }
  evaluatePlayerHasComparisonValueExcessPower(pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pKWHParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerHasComparisonValueExcessPower') }
  evaluatePlayerHasUnitTypeInArea(pCondition: Condition | null, pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null, pTypeParm: Parameter | null, pTriggerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerHasUnitTypeInArea') }
  evaluatePlayerHasUnitKindInArea(pCondition: Condition | null, pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null, pKindParm: Parameter | null, pTriggerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerHasUnitKindInArea') }
  evaluateUnitHasEmptied(pUnitParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateUnitHasEmptied') }
  override evaluateTeamIsContained(pTeamParm: Parameter | null, allContained: boolean): boolean { return untranslated('ScriptConditions::evaluateTeamIsContained') }
  evaluateMusicHasCompleted(pMusicParm: Parameter | null, pIntParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateMusicHasCompleted') }
  evaluatePlayerLostObjectType(pPlayerParm: Parameter | null, pTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluatePlayerLostObjectType') }
  evaluateSkirmishSpecialPowerIsReady(pSkirmishPlayerParm: Parameter | null, pPower: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishSpecialPowerIsReady') }
  evaluateSkirmishValueInArea(pCondition: Condition | null, pSkirmishPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pMoneyParm: Parameter | null, pTriggerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishValueInArea') }
  evaluateSkirmishPlayerIsFaction(pSkirmishPlayerParm: Parameter | null, pFactionParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishPlayerIsFaction') }
  evaluateSkirmishSuppliesWithinDistancePerimeter(pSkirmishPlayerParm: Parameter | null, pDistanceParm: Parameter | null, pLocationParm: Parameter | null, pValueParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishSuppliesWithinDistancePerimeter') }
  evaluateSkirmishPlayerTechBuildingWithinDistancePerimeter(pCondition: Condition | null, pSkirmishPlayerParm: Parameter | null, pDistanceParm: Parameter | null, pLocationParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishPlayerTechBuildingWithinDistancePerimeter') }
  override evaluateSkirmishCommandButtonIsReady(pSkirmishPlayerParm: Parameter | null, pTeamParm: Parameter | null, pCommandButtonParm: Parameter | null, allReady: boolean): boolean { return untranslated('ScriptConditions::evaluateSkirmishCommandButtonIsReady') }
  evaluateSkirmishUnownedFactionUnitComparison(pSkirmishPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishUnownedFactionUnitComparison') }
  evaluateSkirmishPlayerHasPrereqsToBuild(pSkirmishPlayerParm: Parameter | null, pObjectTypeParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishPlayerHasPrereqsToBuild') }
  evaluateSkirmishPlayerHasComparisonGarrisoned(pSkirmishPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishPlayerHasComparisonGarrisoned') }
  evaluateSkirmishPlayerHasComparisonCapturedUnits(pSkirmishPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishPlayerHasComparisonCapturedUnits') }
  evaluateSkirmishNamedAreaExists(pSkirmishPlayerParm: Parameter | null, pTriggerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishNamedAreaExists') }
  evaluateSkirmishPlayerHasUnitsInArea(pCondition: Condition | null, pSkirmishPlayerParm: Parameter | null, pTriggerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishPlayerHasUnitsInArea') }
  evaluateSkirmishPlayerHasBeenAttackedByPlayer(pSkirmishPlayerParm: Parameter | null, pAttackedByParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishPlayerHasBeenAttackedByPlayer') }
  evaluateSkirmishPlayerIsOutsideArea(pCondition: Condition | null, pSkirmishPlayerParm: Parameter | null, pTriggerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishPlayerIsOutsideArea') }
  evaluateSkirmishPlayerHasDiscoveredPlayer(pSkirmishPlayerParm: Parameter | null, pDiscoveredByParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishPlayerHasDiscoveredPlayer') }
  evaluateSkirmishSupplySourceSafe(pCondition: Condition | null, pSkirmishPlayerParm: Parameter | null, pMinAmountOfSupplies: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishSupplySourceSafe') }
  evaluateSkirmishSupplySourceAttacked(pSkirmishPlayerParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishSupplySourceAttacked') }
  evaluateSkirmishStartPosition(pSkirmishPlayerParm: Parameter | null, startNdx: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateSkirmishStartPosition') }
  evaluateMissionAttempts(pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pAttemptsParm: Parameter | null): boolean { return untranslated('ScriptConditions::evaluateMissionAttempts') }
}
