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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ChinookAIUpdate.h. Take this line away when the file is translated.

import { AICommandParms, AICommandParmsStorage, AIFreeToExitType, AIStateMachine, ChinookFlightStatus, CommandSourceType, Coord3D, INI, LocomotorSetType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, RGBColor, SupplyTruckAIUpdate, SupplyTruckAIUpdateModuleData, Thing, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class ChinookAIUpdateModuleData extends SupplyTruckAIUpdateModuleData {
  m_ropeName: string = ''
  m_rotorWashParticleSystem: string = ''
  m_rappelSpeed: number = 0
  m_ropeDropSpeed: number = 0
  m_ropeWidth: number = 0
  m_ropeFinalHeight: number = 0
  m_ropeWobbleLen: number = 0
  m_ropeWobbleAmp: number = 0
  m_ropeWobbleRate: number = 0
  m_ropeColor: RGBColor = blank(() => new RGBColor())
  m_numRopes: number = 0
  m_perRopeDelayMin: number = 0
  m_perRopeDelayMax: number = 0
  m_minDropHeight: number = 0
  m_waitForRopesToDrop: boolean = false
  m_upgradedSupplyBoost: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SupplyTruckAIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ChinookAIUpdateModuleData::buildFieldParse') }
}

export class ChinookAIUpdate extends SupplyTruckAIUpdate {
  m_pendingCommand: AICommandParmsStorage = blank(() => new AICommandParmsStorage())
  m_flightStatus: ChinookFlightStatus = 0 as ChinookFlightStatus
  m_airfieldForHealing: ObjectID = 0 as ObjectID
  m_originalPos: Coord3D = blank(() => new Coord3D())
  m_hasPendingCommand: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SupplyTruckAIUpdate>)); untranslated('ChinookAIUpdate::ChinookAIUpdate') }
  override destroy(): void { return untranslated('ChinookAIUpdate::~ChinookAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ChinookAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ChinookAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ChinookAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ChinookAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('ChinookAIUpdate::loadPostProcess') }
  getChinookAIUpdateModuleData(): ChinookAIUpdateModuleData | null { return untranslated('ChinookAIUpdate::getChinookAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ChinookAIUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('ChinookAIUpdate::update') }
  override aiDoCommand(parms: AICommandParms | null): void { return untranslated('ChinookAIUpdate::aiDoCommand') }
  override chooseLocomotorSet(wst: LocomotorSetType): boolean { return untranslated('ChinookAIUpdate::chooseLocomotorSet') }
  override getAiFreeToExit(exiter: Object | null): AIFreeToExitType { return untranslated('ChinookAIUpdate::getAiFreeToExit') }
  override isAllowedToAdjustDestination(): boolean { return untranslated('ChinookAIUpdate::isAllowedToAdjustDestination') }
  override getBuildingToNotPathAround(): ObjectID { return untranslated('ChinookAIUpdate::getBuildingToNotPathAround') }
  override isAvailableForSupplying(): boolean { return untranslated('ChinookAIUpdate::isAvailableForSupplying') }
  override isCurrentlyFerryingSupplies(): boolean { return untranslated('ChinookAIUpdate::isCurrentlyFerryingSupplies') }
  override isIdle(): boolean { return untranslated('ChinookAIUpdate::isIdle') }
  friend_getData(): ChinookAIUpdateModuleData | null { return untranslated('ChinookAIUpdate::friend_getData') }
  friend_setFlightStatus(a: ChinookFlightStatus): void { return untranslated('ChinookAIUpdate::friend_setFlightStatus') }
  recordOriginalPosition(pos: Coord3D): void { return untranslated('ChinookAIUpdate::recordOriginalPosition') }
  getOriginalPosition(): Coord3D | null { return untranslated('ChinookAIUpdate::getOriginalPosition') }
  override getUpgradedSupplyBoost(): number { return untranslated('ChinookAIUpdate::getUpgradedSupplyBoost') }
  override makeStateMachine(): AIStateMachine | null { return untranslated('ChinookAIUpdate::makeStateMachine') }
  override privateCombatDrop(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void { return untranslated('ChinookAIUpdate::privateCombatDrop') }
  override privateGetRepaired(repairDepot: Object | null, cmdSource: CommandSourceType): void { return untranslated('ChinookAIUpdate::privateGetRepaired') }
  override privateAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('ChinookAIUpdate::privateAttackObject') }
  override privateAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('ChinookAIUpdate::privateAttackPosition') }
  override privateForceAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('ChinookAIUpdate::privateForceAttackObject') }
  override privateIdle(cmdSource: CommandSourceType): void { return untranslated('ChinookAIUpdate::privateIdle') }
  private___TellPortableStructureToAttackWithMe(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('ChinookAIUpdate::private___TellPortableStructureToAttackWithMe') }
  setMyState(cmd: number, target: Object | null, pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('ChinookAIUpdate::setMyState') }
  setAirfieldForHealing(id: ObjectID): void { return untranslated('ChinookAIUpdate::setAirfieldForHealing') }
}
