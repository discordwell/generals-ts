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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/AcademyStats.h. Take this line away when the file is translated.

import { CommandSet, Object, Player, Snapshot, SpecialPowerTemplate, ThingTemplate, type UpgradeTemplate, Xfer, untranslated } from './all.ts'

export class AcademyAdviceInfo {
  advice: (string)[] = Array.from({ length: 1 }, () => '')
  numTips: number = 0
}

export class AcademyStats extends Snapshot {
  m_player: Player | null = null
  m_nextUpdateFrame: number = 0
  m_firstUpdate: boolean = false
  m_dozerCommandSet: CommandSet | null = null
  m_unknownSide: boolean = false
  m_commandCenterTemplate: ThingTemplate | null = null
  m_spentCashBeforeBuildingSupplyCenter: boolean = false
  m_supplyCentersBuilt: number = 0
  m_supplyCenterTemplate: ThingTemplate | null = null
  m_supplyCenterCost: number = 0
  m_researchedRadar: boolean = false
  m_peonsBuilt: number = 0
  m_structuresCaptured: number = 0
  m_generalsPointsSpent: number = 0
  m_specialPowersUsed: number = 0
  m_structuresGarrisoned: number = 0
  m_idleBuildingUnitsMaxFrames: number = 0
  m_lastUnitBuiltFrame: number = 0
  m_dragSelectUnits: number = 0
  m_upgradesPurchased: number = 0
  m_powerOutMaxFrames: number = 0
  m_oldestPowerOutFrame: number = 0
  m_hadPowerLastCheck: boolean = false
  m_gatherersBuilt: number = 0
  m_heroesBuilt: number = 0
  m_hadAStrategyCenter: boolean = false
  m_choseAStrategyForCenter: boolean = false
  m_unitsEnteredTunnelNetwork: number = 0
  m_hadATunnelNetwork: boolean = false
  m_controlGroupsUsed: number = 0
  m_secondaryIncomeUnitsBuilt: number = 0
  m_clearedGarrisonedBuildings: number = 0
  m_salvageCollected: number = 0
  m_guardAbilityUsedCount: number = 0
  m_doubleClickAttackMoveOrdersGiven: number = 0
  m_builtBarracksWithinFiveMinutes: boolean = false
  m_builtWarFactoryWithinTenMinutes: boolean = false
  m_builtTechStructureWithinFifteenMinutes: boolean = false
  m_lastIncomeFrame: number = 0
  m_maxFramesBetweenIncome: number = 0
  m_mines: number = 0
  m_minesCleared: number = 0
  m_vehiclesRecovered: number = 0
  m_vehiclesSniped: number = 0
  m_disguisableVehiclesBuilt: number = 0
  m_vehiclesDisguised: number = 0
  m_firestormsCreated: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  init(player: Player | null): void { return untranslated('AcademyStats::init') }
  update(): void { return untranslated('AcademyStats::update') }
  isFirstUpdate(): boolean { return untranslated('AcademyStats::isFirstUpdate') }
  setFirstUpdate(set: boolean): void { return untranslated('AcademyStats::setFirstUpdate') }
  recordProduction(obj: Object | null, constructer: Object | null): void { return untranslated('AcademyStats::recordProduction') }
  recordUpgrade(upgrade: UpgradeTemplate | null, granted: boolean): void { return untranslated('AcademyStats::recordUpgrade') }
  recordSpecialPowerUsed(spTemplate: SpecialPowerTemplate | null): void { return untranslated('AcademyStats::recordSpecialPowerUsed') }
  recordIncome(): void { return untranslated('AcademyStats::recordIncome') }
  recordBuildingCapture(): void { return untranslated('AcademyStats::recordBuildingCapture') }
  recordGeneralsPointsSpent(points: number): void { return untranslated('AcademyStats::recordGeneralsPointsSpent') }
  recordBuildingGarrisoned(): void { return untranslated('AcademyStats::recordBuildingGarrisoned') }
  recordDragSelection(): void { return untranslated('AcademyStats::recordDragSelection') }
  recordStrategyCenter(): void { return untranslated('AcademyStats::recordStrategyCenter') }
  recordBattlePlanSelected(): void { return untranslated('AcademyStats::recordBattlePlanSelected') }
  recordUnitEnteredTunnelNetwork(): void { return untranslated('AcademyStats::recordUnitEnteredTunnelNetwork') }
  recordControlGroupsUsed(): void { return untranslated('AcademyStats::recordControlGroupsUsed') }
  recordClearedGarrisonedBuilding(): void { return untranslated('AcademyStats::recordClearedGarrisonedBuilding') }
  recordVehicleDisguised(): void { return untranslated('AcademyStats::recordVehicleDisguised') }
  recordFirestormCreated(): void { return untranslated('AcademyStats::recordFirestormCreated') }
  recordGuardAbilityUsed(): void { return untranslated('AcademyStats::recordGuardAbilityUsed') }
  recordSalvageCollected(): void { return untranslated('AcademyStats::recordSalvageCollected') }
  recordDoubleClickAttackMoveOrderGiven(): void { return untranslated('AcademyStats::recordDoubleClickAttackMoveOrderGiven') }
  recordMineCleared(): void { return untranslated('AcademyStats::recordMineCleared') }
  getCommandCenterTemplate(): ThingTemplate | null { return untranslated('AcademyStats::getCommandCenterTemplate') }
  recordVehicleSniped(): void { return untranslated('AcademyStats::recordVehicleSniped') }
  getVehiclesSniped(): number { return untranslated('AcademyStats::getVehiclesSniped') }
  recordMine(): void { return untranslated('AcademyStats::recordMine') }
  getMines(): number { return untranslated('AcademyStats::getMines') }
  getPlayer(): Player | null { return untranslated('AcademyStats::getPlayer') }
  hadASupplyCenter(): boolean { return untranslated('AcademyStats::hadASupplyCenter') }
  calculateAcademyAdvice(info: AcademyAdviceInfo | null): boolean { return untranslated('AcademyStats::calculateAcademyAdvice') }
  override crc(xfer: Xfer | null): void { return untranslated('AcademyStats::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AcademyStats::xfer') }
  override loadPostProcess(): void { return untranslated('AcademyStats::loadPostProcess') }
  evaluateTier1Advice(info: AcademyAdviceInfo | null, numAvailableTips?: number): void { return untranslated('AcademyStats::evaluateTier1Advice') }
  evaluateTier2Advice(info: AcademyAdviceInfo | null, numAvailableTips?: number): void { return untranslated('AcademyStats::evaluateTier2Advice') }
  evaluateTier3Advice(info: AcademyAdviceInfo | null, numAvailableTips?: number): void { return untranslated('AcademyStats::evaluateTier3Advice') }
}
