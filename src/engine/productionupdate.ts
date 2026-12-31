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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ProductionUpdate.h. Take this line away when the file is translated.

import { CanMakeType, CommandButton, DamageInfo, DieModuleInterface, DisabledMaskType, ExitDoorType, INI, ModelConditionFlags, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ProductionID, ProductionType, Thing, ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, type UpgradeTemplate, Xfer, blank, untranslated } from './all.ts'

export class ProductionEntry {
  m_type: ProductionType = 0 as ProductionType
  m_productionID: ProductionID = 0 as ProductionID
  m_percentComplete: number = 0
  m_framesUnderConstruction: number = 0
  m_productionQuantityTotal: number = 0
  m_productionQuantityProduced: number = 0
  m_exitDoor: ExitDoorType = 0 as ExitDoorType
  m_next: ProductionEntry | null = null
  m_prev: ProductionEntry | null = null
  constructor() {  }
  destroy(): void { return untranslated('ProductionEntry::~ProductionEntry') }
  getProductionObject(): ThingTemplate | null { return untranslated('ProductionEntry::getProductionObject') }
  getProductionUpgrade(): UpgradeTemplate | null { return untranslated('ProductionEntry::getProductionUpgrade') }
  getProductionType(): ProductionType { return untranslated('ProductionEntry::getProductionType') }
  getPercentComplete(): number { return untranslated('ProductionEntry::getPercentComplete') }
  getProductionID(): ProductionID { return untranslated('ProductionEntry::getProductionID') }
  getProductionQuantity(): number { return untranslated('ProductionEntry::getProductionQuantity') }
  getProductionQuantityRemaining(): number { return untranslated('ProductionEntry::getProductionQuantityRemaining') }
  oneProductionSuccessful(): void { return untranslated('ProductionEntry::oneProductionSuccessful') }
  getExitDoor(): ExitDoorType { return untranslated('ProductionEntry::getExitDoor') }
  setExitDoor(exitDoor: ExitDoorType): void { return untranslated('ProductionEntry::setExitDoor') }
}

export class QuantityModifier {
  m_templateName: string = ''
  m_quantity: number = 0
}

export class ProductionUpdateModuleData extends UpdateModuleData {
  m_numDoorAnimations: number = 0
  m_doorOpeningTime: number = 0
  m_doorWaitOpenTime: number = 0
  m_doorClosingTime: number = 0
  m_constructionCompleteDuration: number = 0
  m_quantityModifiers: (QuantityModifier)[] = []
  m_maxQueueEntries: number = 0
  m_disabledTypesToProcess: DisabledMaskType = null as unknown as DisabledMaskType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ProductionUpdateModuleData::buildFieldParse') }
  static parseAppendQuantityModifier(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ProductionUpdateModuleData::parseAppendQuantityModifier') }
}

export class ProductionUpdateInterface {
  canQueueCreateUnit(unitType: ThingTemplate | null): CanMakeType { return untranslated('ProductionUpdateInterface::canQueueCreateUnit = 0') }
  canQueueUpgrade(upgrade: UpgradeTemplate | null): CanMakeType { return untranslated('ProductionUpdateInterface::canQueueUpgrade = 0') }
  requestUniqueUnitID(): ProductionID { return untranslated('ProductionUpdateInterface::requestUniqueUnitID = 0') }
  queueUpgrade(upgrade: UpgradeTemplate | null): boolean { return untranslated('ProductionUpdateInterface::queueUpgrade = 0') }
  cancelUpgrade(upgrade: UpgradeTemplate | null): void { return untranslated('ProductionUpdateInterface::cancelUpgrade = 0') }
  isUpgradeInQueue(upgrade: UpgradeTemplate | null): boolean { return untranslated('ProductionUpdateInterface::isUpgradeInQueue = 0') }
  countUnitTypeInQueue(unitType: ThingTemplate | null): number { return untranslated('ProductionUpdateInterface::countUnitTypeInQueue = 0') }
  queueCreateUnit(unitType: ThingTemplate | null, productionID: ProductionID): boolean { return untranslated('ProductionUpdateInterface::queueCreateUnit = 0') }
  cancelUnitCreate(productionID: ProductionID): void { return untranslated('ProductionUpdateInterface::cancelUnitCreate = 0') }
  cancelAllUnitsOfType(unitType: ThingTemplate | null): void { return untranslated('ProductionUpdateInterface::cancelAllUnitsOfType = 0') }
  cancelAndRefundAllProduction(): void { return untranslated('ProductionUpdateInterface::cancelAndRefundAllProduction = 0') }
  getProductionCount(): number { return untranslated('ProductionUpdateInterface::getProductionCount = 0') }
  firstProduction(): ProductionEntry | null { return untranslated('ProductionUpdateInterface::firstProduction = 0') }
  nextProduction(p: ProductionEntry | null): ProductionEntry | null { return untranslated('ProductionUpdateInterface::nextProduction = 0') }
  setHoldDoorOpen(exitDoor: ExitDoorType, holdIt: boolean): void { return untranslated('ProductionUpdateInterface::setHoldDoorOpen = 0') }
  getSpecialPowerConstructionCommandButton(): CommandButton | null { return untranslated('ProductionUpdateInterface::getSpecialPowerConstructionCommandButton = 0') }
  setSpecialPowerConstructionCommandButton(commandButton: CommandButton | null): void { return untranslated('ProductionUpdateInterface::setSpecialPowerConstructionCommandButton = 0') }
}

export class ProductionUpdate extends UpdateModule implements ProductionUpdateInterface, DieModuleInterface {
  m_specialPowerConstructionCommandButton: CommandButton | null = null
  m_productionQueue: ProductionEntry | null = null
  m_productionQueueTail: ProductionEntry | null = null
  m_uniqueID: ProductionID = 0 as ProductionID
  m_productionCount: number = 0
  m_constructionCompleteFrame: number = 0
  m_doors: (ProductionUpdate_DoorInfo)[] = Array.from({ length: 4 }, () => blank(() => new ProductionUpdate_DoorInfo()))
  m_clearFlags: ModelConditionFlags = null as unknown as ModelConditionFlags
  m_setFlags: ModelConditionFlags = null as unknown as ModelConditionFlags
  m_flagsDirty: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('ProductionUpdate::ProductionUpdate') }
  override destroy(): void { return untranslated('ProductionUpdate::~ProductionUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ProductionUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ProductionUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ProductionUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ProductionUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('ProductionUpdate::loadPostProcess') }
  getProductionUpdateModuleData(): ProductionUpdateModuleData | null { return untranslated('ProductionUpdate::getProductionUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ProductionUpdate::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('ProductionUpdate::getInterfaceMask') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('ProductionUpdate::getDisabledTypesToProcess') }
  override getProductionUpdateInterface(): ProductionUpdateInterface | null { return untranslated('ProductionUpdate::getProductionUpdateInterface') }
  override getDie(): DieModuleInterface | null { return untranslated('ProductionUpdate::getDie') }
  static getProductionUpdateInterfaceFromObject(obj: Object | null): ProductionUpdateInterface | null { return untranslated('ProductionUpdate::getProductionUpdateInterfaceFromObject') }
  canQueueCreateUnit(unitType: ThingTemplate | null): CanMakeType { return untranslated('ProductionUpdate::canQueueCreateUnit') }
  canQueueUpgrade(upgrade: UpgradeTemplate | null): CanMakeType { return untranslated('ProductionUpdate::canQueueUpgrade') }
  requestUniqueUnitID(): ProductionID { return untranslated('ProductionUpdate::requestUniqueUnitID') }
  queueUpgrade(upgrade: UpgradeTemplate | null): boolean { return untranslated('ProductionUpdate::queueUpgrade') }
  cancelUpgrade(upgrade: UpgradeTemplate | null): void { return untranslated('ProductionUpdate::cancelUpgrade') }
  isUpgradeInQueue(upgrade: UpgradeTemplate | null): boolean { return untranslated('ProductionUpdate::isUpgradeInQueue') }
  countUnitTypeInQueue(unitType: ThingTemplate | null): number { return untranslated('ProductionUpdate::countUnitTypeInQueue') }
  queueCreateUnit(unitType: ThingTemplate | null, productionID: ProductionID): boolean { return untranslated('ProductionUpdate::queueCreateUnit') }
  cancelUnitCreate(productionID: ProductionID): void { return untranslated('ProductionUpdate::cancelUnitCreate') }
  cancelAllUnitsOfType(unitType: ThingTemplate | null): void { return untranslated('ProductionUpdate::cancelAllUnitsOfType') }
  cancelAndRefundAllProduction(): void { return untranslated('ProductionUpdate::cancelAndRefundAllProduction') }
  getProductionCount(): number { return untranslated('ProductionUpdate::getProductionCount') }
  firstProduction(): ProductionEntry | null { return untranslated('ProductionUpdate::firstProduction') }
  nextProduction(p: ProductionEntry | null): ProductionEntry | null { return untranslated('ProductionUpdate::nextProduction') }
  setHoldDoorOpen(exitDoor: ExitDoorType, holdIt: boolean): void { return untranslated('ProductionUpdate::setHoldDoorOpen') }
  override update(): UpdateSleepTime { return untranslated('ProductionUpdate::update') }
  getSpecialPowerConstructionCommandButton(): CommandButton | null { return untranslated('ProductionUpdate::getSpecialPowerConstructionCommandButton') }
  setSpecialPowerConstructionCommandButton(commandButton: CommandButton | null): void { return untranslated('ProductionUpdate::setSpecialPowerConstructionCommandButton') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('ProductionUpdate::onDie') }
  addToProductionQueue(production: ProductionEntry | null): void { return untranslated('ProductionUpdate::addToProductionQueue') }
  removeFromProductionQueue(production: ProductionEntry | null): void { return untranslated('ProductionUpdate::removeFromProductionQueue') }
  updateDoors(): void { return untranslated('ProductionUpdate::updateDoors') }
}

export class ProductionUpdate_DoorInfo {
  m_doorOpenedFrame: number = 0
  m_doorWaitOpenFrame: number = 0
  m_doorClosedFrame: number = 0
  m_holdOpen: boolean = false
}
