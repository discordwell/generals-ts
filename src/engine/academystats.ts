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

// Translated to TypeScript and changed: AcademyStats.h and AcademyStats.cpp.

import { AcademyClassificationType, type CommandSet, G, GameClientRandomValue, KindOfType, LOGICFRAMES_PER_SECOND, MAX_ADVICE_TIPS, MAX_COMMANDS_PER_SET, type Object, type Player, Snapshot, type SpecialPowerTemplate, type ThingTemplate, type UpgradeTemplate, type Xfer, compareNoCase, ref, refTo } from './all.ts'

const FRAMES_BETWEEN_UPDATES = 30

export class AcademyAdviceInfo {
  advice: string[] = Array.from({ length: MAX_ADVICE_TIPS }, () => '')
  numTips = 0
}

/** Sets only its own copy of the pointer, so no command set is ever found: a supply center always costs 1000 here, and there is no template of a command center. */
function findDozerCommandSet(object: Object | null, userData: CommandSet | null): void {
  let dozerCommandSet = userData
  if (dozerCommandSet) return
  if (object && object.isKindOf(KindOfType.KINDOF_DOZER)) {
    dozerCommandSet = G.TheControlBar!.findCommandSet(object.getCommandSetString())
  }
}

function updateAcademyStats(obj: Object | null, academy: AcademyStats | null): void {
  if (!obj || !academy) return

  if (academy.isFirstUpdate()) academy.recordProduction(obj, null)
}

/** Keeps track of various statistics in order to provide advice to the player about how to improve playing. */
export class AcademyStats extends Snapshot {
  m_player: Player | null = null
  m_nextUpdateFrame = 0
  m_firstUpdate = false
  m_dozerCommandSet: CommandSet | null = null
  m_unknownSide = false
  m_commandCenterTemplate: ThingTemplate | null = null

  // Tier 1 (basic advice)
  m_spentCashBeforeBuildingSupplyCenter = false
  m_supplyCentersBuilt = 0
  m_supplyCenterTemplate: ThingTemplate | null = null
  m_supplyCenterCost = 0
  m_researchedRadar = false
  m_peonsBuilt = 0
  m_structuresCaptured = 0
  m_generalsPointsSpent = 0
  m_specialPowersUsed = 0
  m_structuresGarrisoned = 0
  m_idleBuildingUnitsMaxFrames = 0
  m_lastUnitBuiltFrame = 0
  m_dragSelectUnits = 0
  m_upgradesPurchased = 0
  m_powerOutMaxFrames = 0
  m_oldestPowerOutFrame = 0
  m_hadPowerLastCheck = false
  m_gatherersBuilt = 0
  m_heroesBuilt = 0

  // Tier 2 (intermediate advice)
  m_hadAStrategyCenter = false
  m_choseAStrategyForCenter = false
  m_unitsEnteredTunnelNetwork = 0
  m_hadATunnelNetwork = false
  m_controlGroupsUsed = 0
  m_secondaryIncomeUnitsBuilt = 0
  m_clearedGarrisonedBuildings = 0
  m_salvageCollected = 0
  m_guardAbilityUsedCount = 0

  // Tier 3 (advanced advice)
  m_doubleClickAttackMoveOrdersGiven = 0
  m_builtBarracksWithinFiveMinutes = false
  m_builtWarFactoryWithinTenMinutes = false
  m_builtTechStructureWithinFifteenMinutes = false
  m_lastIncomeFrame = 0
  m_maxFramesBetweenIncome = 0
  /** Counted for the neutral player. */
  m_mines = 0
  m_minesCleared = 0
  /** Never counted. */
  m_vehiclesRecovered = 0
  /** Counted for the neutral player. */
  m_vehiclesSniped = 0
  m_disguisableVehiclesBuilt = 0
  m_vehiclesDisguised = 0
  m_firestormsCreated = 0

  init(player: Player | null): void {
    if (!G.TheGameLogic) return // GUIEdit crashes on this, so bail

    this.m_nextUpdateFrame = (G.TheGameLogic.getFrame() + FRAMES_BETWEEN_UPDATES) >>> 0
    this.m_firstUpdate = true
    this.m_unknownSide = false

    // Init the player and cache some important information.
    this.m_player = player
    const plyrTemplate = player!.getPlayerTemplate()

    if (
      !plyrTemplate ||
      (compareNoCase(plyrTemplate.getBaseSide(), 'USA') && compareNoCase(plyrTemplate.getBaseSide(), 'China') && compareNoCase(plyrTemplate.getBaseSide(), 'GLA'))
    ) {
      // Unknown side... don't provide ANY advice. Simplicity reasons.
      this.m_unknownSide = true
    }

    // Find the command set for our dozer... so we can extract information about things we can build.
    this.m_dozerCommandSet = null as CommandSet | null
    player!.iterateObjects(findDozerCommandSet, this.m_dozerCommandSet)

    this.m_commandCenterTemplate = null
    this.m_supplyCenterTemplate = null

    if (this.m_dozerCommandSet) {
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        const button = this.m_dozerCommandSet.getCommandButton(i)
        if (button) {
          const thing = button.getThingTemplate()
          if (thing) {
            if (thing.isKindOf(KindOfType.KINDOF_FS_SUPPLY_CENTER)) {
              this.m_supplyCenterTemplate = thing
              this.m_supplyCenterCost = this.m_supplyCenterTemplate.calcCostToBuild(player) >>> 0
            } else if (thing.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) {
              // We need this template pointer in order to fire special powers from the shortcut.
              this.m_commandCenterTemplate = thing
            }
          }
        }
      }
    }

    this.m_spentCashBeforeBuildingSupplyCenter = false
    this.m_supplyCentersBuilt = 0
    if (!this.m_supplyCenterTemplate) this.m_supplyCenterCost = 1000
    this.m_researchedRadar = false
    this.m_peonsBuilt = 0
    this.m_structuresCaptured = 0
    this.m_generalsPointsSpent = 0
    this.m_specialPowersUsed = 0
    this.m_structuresGarrisoned = 0
    this.m_idleBuildingUnitsMaxFrames = 0
    this.m_lastUnitBuiltFrame = 0
    this.m_dragSelectUnits = 0
    this.m_upgradesPurchased = 0
    this.m_powerOutMaxFrames = 0
    this.m_oldestPowerOutFrame = 0
    this.m_hadPowerLastCheck = false
    this.m_gatherersBuilt = 0
    this.m_heroesBuilt = 0
    this.m_hadAStrategyCenter = false
    this.m_choseAStrategyForCenter = false
    this.m_hadATunnelNetwork = false
    this.m_unitsEnteredTunnelNetwork = 0
    this.m_controlGroupsUsed = 0
    this.m_secondaryIncomeUnitsBuilt = 0
    this.m_clearedGarrisonedBuildings = 0
    this.m_salvageCollected = 0
    this.m_guardAbilityUsedCount = 0
    this.m_doubleClickAttackMoveOrdersGiven = 0
    this.m_builtBarracksWithinFiveMinutes = false
    this.m_builtWarFactoryWithinTenMinutes = false
    this.m_builtTechStructureWithinFifteenMinutes = false
    this.m_lastIncomeFrame = 0
    this.m_maxFramesBetweenIncome = 0
    this.m_mines = 0
    this.m_minesCleared = 0
    this.m_vehiclesRecovered = 0
    this.m_vehiclesSniped = 0
    this.m_disguisableVehiclesBuilt = 0
    this.m_vehiclesDisguised = 0
    this.m_firestormsCreated = 0
  }

  update(): void {
    if (this.m_unknownSide) return

    const now = G.TheGameLogic!.getFrame()

    // The comparison is the wrong way round, as in the original: it holds for as long as this runs in every frame, and never again once the frame has jumped ahead.
    if (this.m_nextUpdateFrame >= now) {
      this.m_nextUpdateFrame = (now + FRAMES_BETWEEN_UPDATES) >>> 0
      this.m_player!.iterateObjects(updateAcademyStats, this)

      if (!this.m_supplyCentersBuilt && !this.m_spentCashBeforeBuildingSupplyCenter) {
        const money = this.m_player!.getMoney()
        if (money) {
          const amount = money.countMoney()
          if (amount < this.m_supplyCenterCost) this.m_spentCashBeforeBuildingSupplyCenter = true
        }
      }

      const power = this.m_player!.getEnergy()
      if (power) {
        const hasPower = power.hasSufficientPower()

        if (hasPower !== this.m_hadPowerLastCheck) {
          if (!hasPower) {
            // We just lost power
            this.m_oldestPowerOutFrame = now
          } else {
            // We just gained power... see how long we were without.
            const frames = (now - this.m_oldestPowerOutFrame) >>> 0
            if (frames > this.m_powerOutMaxFrames) this.m_powerOutMaxFrames = frames
          }
          this.m_hadPowerLastCheck = hasPower
        }
      }

      if (this.isFirstUpdate()) this.setFirstUpdate(false)
    }
  }

  isFirstUpdate(): boolean { return this.m_firstUpdate }
  setFirstUpdate(set: boolean): void { this.m_firstUpdate = set }

  recordProduction(obj: Object | null, _constructer: Object | null): void {
    const now = G.TheGameLogic!.getFrame()

    if (obj!.isKindOf(KindOfType.KINDOF_FS_SUPPLY_CENTER)) this.m_supplyCentersBuilt++

    if (obj!.isKindOf(KindOfType.KINDOF_DOZER)) this.m_peonsBuilt++

    if (obj!.isKindOf(KindOfType.KINDOF_INFANTRY) || obj!.isKindOf(KindOfType.KINDOF_VEHICLE)) {
      if (!obj!.isKindOf(KindOfType.KINDOF_DOZER) && !obj!.isKindOf(KindOfType.KINDOF_HARVESTER)) {
        // How long has it been since we built our last unit?
        const idleFrames = (now - this.m_lastUnitBuiltFrame) >>> 0

        // If it was longer than our max time... then record it.
        if (idleFrames > this.m_idleBuildingUnitsMaxFrames) this.m_idleBuildingUnitsMaxFrames = idleFrames

        this.m_lastUnitBuiltFrame = now
      }
    }

    if (obj!.isKindOf(KindOfType.KINDOF_HARVESTER)) this.m_gatherersBuilt++

    if (obj!.isKindOf(KindOfType.KINDOF_HERO)) this.m_heroesBuilt++

    if (obj!.isKindOf(KindOfType.KINDOF_FS_STRATEGY_CENTER)) this.m_hadAStrategyCenter = true

    if (obj!.getContain() && obj!.getContain()!.isTunnelContain()) this.m_hadATunnelNetwork = true

    if (obj!.isKindOf(KindOfType.KINDOF_MONEY_HACKER) || obj!.isKindOf(KindOfType.KINDOF_FS_BLACK_MARKET) || obj!.isKindOf(KindOfType.KINDOF_FS_SUPPLY_DROPZONE)) {
      this.m_secondaryIncomeUnitsBuilt++
    }

    if (obj!.isKindOf(KindOfType.KINDOF_FS_BARRACKS)) {
      if (G.TheGameLogic!.getFrame() <= 300 * LOGICFRAMES_PER_SECOND) this.m_builtBarracksWithinFiveMinutes = true
    }

    if (obj!.isKindOf(KindOfType.KINDOF_FS_WARFACTORY)) {
      if (G.TheGameLogic!.getFrame() <= 600 * LOGICFRAMES_PER_SECOND) this.m_builtWarFactoryWithinTenMinutes = true
    }

    if (obj!.isKindOf(KindOfType.KINDOF_FS_ADVANCED_TECH)) {
      if (G.TheGameLogic!.getFrame() <= 900 * LOGICFRAMES_PER_SECOND) this.m_builtTechStructureWithinFifteenMinutes = true
    }

    if (obj!.isKindOf(KindOfType.KINDOF_DISGUISER)) this.m_disguisableVehiclesBuilt++
  }

  recordUpgrade(upgrade: UpgradeTemplate | null, granted: boolean): void {
    if (upgrade!.getAcademyClassificationType() === AcademyClassificationType.ACT_UPGRADE_RADAR) this.m_researchedRadar = true

    if (!granted) this.m_upgradesPurchased++
  }

  recordSpecialPowerUsed(spTemplate: SpecialPowerTemplate | null): void {
    if (spTemplate!.getAcademyClassificationType() === AcademyClassificationType.ACT_SUPERPOWER) this.m_specialPowersUsed++
  }

  recordIncome(): void {
    const now = G.TheGameLogic!.getFrame()

    // The wrong way round, as in the original: any income in a later frame than the last gives a huge number.
    const delta = (this.m_lastIncomeFrame - now) >>> 0
    if (delta > this.m_maxFramesBetweenIncome) this.m_maxFramesBetweenIncome = delta

    this.m_lastIncomeFrame = now
  }

  recordBuildingCapture(): void { this.m_structuresCaptured++ }
  recordGeneralsPointsSpent(points: number): void { this.m_generalsPointsSpent = (this.m_generalsPointsSpent + points) >>> 0 }
  recordBuildingGarrisoned(): void { this.m_structuresGarrisoned++ }
  recordDragSelection(): void { this.m_dragSelectUnits++ }
  recordStrategyCenter(): void { this.m_hadAStrategyCenter = true }
  recordBattlePlanSelected(): void { this.m_choseAStrategyForCenter = true }
  recordUnitEnteredTunnelNetwork(): void { this.m_unitsEnteredTunnelNetwork++ }
  recordControlGroupsUsed(): void { this.m_controlGroupsUsed++ }
  recordClearedGarrisonedBuilding(): void { this.m_clearedGarrisonedBuildings++ }
  recordVehicleDisguised(): void { this.m_vehiclesDisguised++ }
  recordFirestormCreated(): void { this.m_firestormsCreated++ }
  recordGuardAbilityUsed(): void { this.m_guardAbilityUsedCount++ }
  recordSalvageCollected(): void { this.m_salvageCollected++ }
  recordDoubleClickAttackMoveOrderGiven(): void { this.m_doubleClickAttackMoveOrdersGiven++ }
  recordMineCleared(): void { this.m_minesCleared++ }

  /** The natural command center template (you may capture others in a game...) */
  getCommandCenterTemplate(): ThingTemplate | null { return this.m_commandCenterTemplate }

  // Use these functions for the neutral player only!
  recordVehicleSniped(): void { this.m_vehiclesSniped++ }
  getVehiclesSniped(): number { return this.m_vehiclesSniped }
  recordMine(): void { this.m_mines++ }
  getMines(): number { return this.m_mines }

  getPlayer(): Player | null { return this.m_player }
  hadASupplyCenter(): boolean { return this.m_supplyCentersBuilt > 0 }

  /**
   * Counts the tips that fit (`numAvailableTips` is -1), and then calls itself with their number to choose among them.
   * While it counts, each tip draws a number of the client too, with the bounds the wrong way round.
   */
  evaluateTier1Advice(info: AcademyAdviceInfo, numAvailableTips = -1): void {
    const maxAdviceTips = MAX_ADVICE_TIPS

    const now = G.TheGameLogic!.getFrame()

    const choosing = numAvailableTips !== -1
    let availableTips = 0

    if (this.m_spentCashBeforeBuildingSupplyCenter) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:BuildSupplyCenterEarlier')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_researchedRadar) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:TryBuildingRadar')
        info.numTips++
      }
      numAvailableTips--
    }

    if (this.m_peonsBuilt < 2) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:BuildMorePeons')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_structuresCaptured) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:TryCapturingStructures')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_generalsPointsSpent) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:SpendGeneralsPoints')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_specialPowersUsed) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:TryUsingSuperweapons')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_structuresGarrisoned) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:TryGarrisoningAStructure')
        info.numTips++
      }
      numAvailableTips--
    }

    const idleFrames = (now - this.m_lastUnitBuiltFrame) >>> 0
    if (idleFrames > this.m_idleBuildingUnitsMaxFrames) this.m_idleBuildingUnitsMaxFrames = idleFrames
    if (this.m_idleBuildingUnitsMaxFrames > 300 * LOGICFRAMES_PER_SECOND || !this.m_lastUnitBuiltFrame) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:IdleBuildingUnits')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_dragSelectUnits) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:TryDragSelectingUnits')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_upgradesPurchased) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:ResearchUpgrades')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_hadPowerLastCheck) {
      const frames = (now - this.m_oldestPowerOutFrame) >>> 0
      if (frames > this.m_powerOutMaxFrames) this.m_powerOutMaxFrames = frames
    }
    if (this.m_powerOutMaxFrames > 600 * LOGICFRAMES_PER_SECOND) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:RanOutOfPower')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_gatherersBuilt) {
      // Don't count free ones that come with supply centers!
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:BuildMoreGatherers')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_heroesBuilt) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:BuildAHero')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!choosing && availableTips > 0) {
      this.evaluateTier1Advice(info, availableTips)
    }
  }

  evaluateTier2Advice(info: AcademyAdviceInfo, numAvailableTips = -1): void {
    const maxAdviceTips = MAX_ADVICE_TIPS

    const choosing = numAvailableTips !== -1
    let availableTips = 0

    if (this.m_hadAStrategyCenter && !this.m_choseAStrategyForCenter) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:PickStrategyCenterPlan')
        info.numTips++
      }
      numAvailableTips--
    }

    if (this.m_hadATunnelNetwork && !this.m_unitsEnteredTunnelNetwork) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:UseTunnelNetwork')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_controlGroupsUsed) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:UseControlGroups')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_secondaryIncomeUnitsBuilt) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:UseSecondaryIncomeMethods')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_clearedGarrisonedBuildings) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:ClearBuildings')
        info.numTips++
      }
      numAvailableTips--
    }

    if (this.m_player!.getPlayerTemplate() && !compareNoCase(this.m_player!.getPlayerTemplate()!.getBaseSide(), 'GLA')) {
      if (!this.m_salvageCollected) {
        availableTips++
        const rand = GameClientRandomValue(0, numAvailableTips - 1)
        const limit = (maxAdviceTips - info.numTips) | 0
        if (choosing && rand < limit) {
          info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:PickUpSalvage')
          info.numTips++
        }
        numAvailableTips--
      }
    }

    if (!this.m_guardAbilityUsedCount) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:UseGuardAbility')
        info.numTips++
      }
      numAvailableTips--
    }

    if (this.m_supplyCentersBuilt < 2) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:MultipleSupplyCenters')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!choosing && availableTips > 0) {
      this.evaluateTier2Advice(info, availableTips)
    }
  }

  evaluateTier3Advice(info: AcademyAdviceInfo, numAvailableTips = -1): void {
    const maxAdviceTips = MAX_ADVICE_TIPS

    const now = G.TheGameLogic!.getFrame()

    const choosing = numAvailableTips !== -1
    let availableTips = 0

    if (!G.TheWritableGlobalData!.m_useAlternateMouse) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:AlternateMouseInterface')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_doubleClickAttackMoveOrdersGiven) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:DoubleClickAttackMoveGuard')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_builtBarracksWithinFiveMinutes) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:BuildBarracksSooner')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_builtWarFactoryWithinTenMinutes) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:BuildWarFactorySooner')
        info.numTips++
      }
      numAvailableTips--
    }

    if (!this.m_builtTechStructureWithinFifteenMinutes) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:BuildTechStructureSooner')
        info.numTips++
      }
      numAvailableTips--
    }

    const delta = (this.m_lastIncomeFrame - now) >>> 0
    if (delta > this.m_maxFramesBetweenIncome) this.m_maxFramesBetweenIncome = delta
    if (this.m_maxFramesBetweenIncome > LOGICFRAMES_PER_SECOND * 120 || !this.m_lastIncomeFrame) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:NoIncome')
        info.numTips++
      }
      numAvailableTips--
    }

    // Asks the local player, as the original does, though mines are counted for the neutral one, and shows the text about income.
    if (G.ThePlayerList!.getLocalPlayer()!.getAcademyStats()!.getMines() > 0 && !this.m_minesCleared) {
      availableTips++
      const rand = GameClientRandomValue(0, numAvailableTips - 1)
      const limit = (maxAdviceTips - info.numTips) | 0
      if (choosing && rand < limit) {
        info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:NoIncome')
        info.numTips++
      }
      numAvailableTips--
    }

    if (G.ThePlayerList!.getNeutralPlayer()!.getAcademyStats()!.getVehiclesSniped() > 0) {
      if (!this.m_vehiclesRecovered) {
        availableTips++
        const rand = GameClientRandomValue(0, numAvailableTips - 1)
        const limit = (maxAdviceTips - info.numTips) | 0
        if (choosing && rand < limit) {
          info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:UnmannedVehicles')
          info.numTips++
        }
        numAvailableTips--
      }
    }

    if (this.m_disguisableVehiclesBuilt) {
      if (!this.m_vehiclesDisguised) {
        availableTips++
        const rand = GameClientRandomValue(0, numAvailableTips - 1)
        const limit = (maxAdviceTips - info.numTips) | 0
        if (choosing && rand < limit) {
          info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:DisguisedUnits')
          info.numTips++
        }
        numAvailableTips--
      }
    }

    if (this.m_player!.getPlayerTemplate() && !compareNoCase(this.m_player!.getPlayerTemplate()!.getBaseSide(), 'China')) {
      if (!this.m_firestormsCreated) {
        availableTips++
        const rand = GameClientRandomValue(0, numAvailableTips - 1)
        const limit = (maxAdviceTips - info.numTips) | 0
        if (choosing && rand < limit) {
          info.advice[info.numTips]! += G.TheGameText!.fetch('ACADEMY:Firestorm')
          info.numTips++
        }
        numAvailableTips--
      }
    }

    if (!choosing && availableTips > 0) {
      this.evaluateTier3Advice(info, availableTips)
    }
  }

  calculateAcademyAdvice(info: AcademyAdviceInfo | null): boolean {
    const maxAdviceTips = MAX_ADVICE_TIPS

    if (this.m_unknownSide) return false

    // Sanity
    if (!info) return false

    // It's possible to play a perfect game and not need any advice.
    info.numTips = 0

    // Build the header for each string.
    for (let i = 0; i < maxAdviceTips; i++) info.advice[i] = '\n\n'

    // First look at tier 1 basic advice and pick any advice we could benefit from.
    this.evaluateTier1Advice(info)

    // Now look at tier 2 intermediate advice.
    if (info.numTips < maxAdviceTips) {
      this.evaluateTier2Advice(info)

      // Finally look at tier 3 advanced advice.
      if (info.numTips < maxAdviceTips) this.evaluateTier3Advice(info)
    }

    // Do we have any advice to give?
    return info.numTips !== 0
  }

  override crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
    xfer.xferUnsignedInt(refTo(this, 'm_nextUpdateFrame'))
    xfer.xferBool(refTo(this, 'm_firstUpdate'))
    xfer.xferBool(refTo(this, 'm_unknownSide'))
    xfer.xferBool(refTo(this, 'm_spentCashBeforeBuildingSupplyCenter'))
    xfer.xferUnsignedInt(refTo(this, 'm_supplyCentersBuilt'))
    xfer.xferUnsignedInt(refTo(this, 'm_supplyCenterCost'))
    xfer.xferBool(refTo(this, 'm_researchedRadar'))
    xfer.xferUnsignedInt(refTo(this, 'm_peonsBuilt'))
    xfer.xferUnsignedInt(refTo(this, 'm_structuresCaptured'))
    xfer.xferUnsignedInt(refTo(this, 'm_generalsPointsSpent'))
    xfer.xferUnsignedInt(refTo(this, 'm_specialPowersUsed'))
    xfer.xferUnsignedInt(refTo(this, 'm_structuresGarrisoned'))
    xfer.xferUnsignedInt(refTo(this, 'm_idleBuildingUnitsMaxFrames'))
    xfer.xferUnsignedInt(refTo(this, 'm_lastUnitBuiltFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_dragSelectUnits'))
    xfer.xferUnsignedInt(refTo(this, 'm_upgradesPurchased'))
    xfer.xferUnsignedInt(refTo(this, 'm_powerOutMaxFrames'))
    xfer.xferUnsignedInt(refTo(this, 'm_oldestPowerOutFrame'))
    xfer.xferBool(refTo(this, 'm_hadPowerLastCheck'))
    xfer.xferUnsignedInt(refTo(this, 'm_gatherersBuilt'))
    xfer.xferUnsignedInt(refTo(this, 'm_heroesBuilt'))
    xfer.xferBool(refTo(this, 'm_hadAStrategyCenter'))
    xfer.xferBool(refTo(this, 'm_choseAStrategyForCenter'))
    xfer.xferUnsignedInt(refTo(this, 'm_unitsEnteredTunnelNetwork'))
    xfer.xferBool(refTo(this, 'm_hadATunnelNetwork'))
    xfer.xferUnsignedInt(refTo(this, 'm_controlGroupsUsed'))
    xfer.xferUnsignedInt(refTo(this, 'm_secondaryIncomeUnitsBuilt'))
    xfer.xferUnsignedInt(refTo(this, 'm_clearedGarrisonedBuildings'))
    xfer.xferUnsignedInt(refTo(this, 'm_salvageCollected'))
    xfer.xferUnsignedInt(refTo(this, 'm_guardAbilityUsedCount'))
    xfer.xferUnsignedInt(refTo(this, 'm_doubleClickAttackMoveOrdersGiven'))
    xfer.xferBool(refTo(this, 'm_builtBarracksWithinFiveMinutes'))
    xfer.xferBool(refTo(this, 'm_builtWarFactoryWithinTenMinutes'))
    xfer.xferBool(refTo(this, 'm_builtTechStructureWithinFifteenMinutes'))
    xfer.xferUnsignedInt(refTo(this, 'm_lastIncomeFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_maxFramesBetweenIncome'))
    xfer.xferUnsignedInt(refTo(this, 'm_mines'))
    xfer.xferUnsignedInt(refTo(this, 'm_minesCleared'))
    xfer.xferUnsignedInt(refTo(this, 'm_vehiclesRecovered'))
    xfer.xferUnsignedInt(refTo(this, 'm_vehiclesSniped'))
    xfer.xferUnsignedInt(refTo(this, 'm_disguisableVehiclesBuilt'))
    xfer.xferUnsignedInt(refTo(this, 'm_vehiclesDisguised'))
    xfer.xferUnsignedInt(refTo(this, 'm_firestormsCreated'))
  }

  override loadPostProcess(): void {}
}
