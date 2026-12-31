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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/PlayerTemplate.h. Take this line away when the file is translated.

import { type FieldParse, Handicap, INI, Image, Money, NameKeyType, RGBColor, ScienceType, SubsystemInterface, VeterancyLevel, blank, untranslated } from './all.ts'

export class PlayerTemplate {
  m_nameKey: NameKeyType = 0 as NameKeyType
  m_displayName: string = ''
  m_side: string = ''
  m_baseSide: string = ''
  m_handicap: Handicap = blank(() => new Handicap())
  m_money: Money = blank(() => new Money())
  m_preferredColor: RGBColor = blank(() => new RGBColor())
  m_startingBuilding: string = ''
  m_startingUnits: (string)[] = Array.from({ length: 10 }, () => '')
  m_productionCostChanges: Map<NameKeyType, number> = new Map()
  m_productionTimeChanges: Map<NameKeyType, number> = new Map()
  m_productionVeterancyLevels: Map<NameKeyType, VeterancyLevel> = new Map()
  m_intrinsicSciences: (ScienceType)[] = []
  m_purchaseScienceCommandSetRank1: string = ''
  m_purchaseScienceCommandSetRank3: string = ''
  m_purchaseScienceCommandSetRank8: string = ''
  m_specialPowerShortcutCommandSet: string = ''
  m_specialPowerShortcutWinName: string = ''
  m_specialPowerShortcutButtonCount: number = 0
  m_loadScreenMusic: string = ''
  m_scoreScreenMusic: string = ''
  m_tooltip: string = ''
  m_observer: boolean = false
  m_playableSide: boolean = false
  m_oldFaction: boolean = false
  m_intrinsicSPP: number = 0
  m_scoreScreenImage: string = ''
  m_loadScreenImage: string = ''
  m_headWaterMark: string = ''
  m_flagWaterMark: string = ''
  m_enabledImage: string = ''
  m_sideIconImage: string = ''
  m_generalImage: string = ''
  m_beaconTemplate: string = ''
  m_strGeneralFeatures: string = ''
  m_strMedallionNormal: string = ''
  m_strMedallionHilite: string = ''
  m_strMedallionSelected: string = ''
  constructor() {  }
  setNameKey(namekey: NameKeyType): void { return untranslated('PlayerTemplate::setNameKey') }
  getNameKey(): NameKeyType { return untranslated('PlayerTemplate::getNameKey') }
  getName(): string { return untranslated('PlayerTemplate::getName') }
  getDisplayName(): string { return untranslated('PlayerTemplate::getDisplayName') }
  getSide(): string { return untranslated('PlayerTemplate::getSide') }
  getBaseSide(): string { return untranslated('PlayerTemplate::getBaseSide') }
  getHandicap(): Handicap | null { return untranslated('PlayerTemplate::getHandicap') }
  getMoney(): Money | null { return untranslated('PlayerTemplate::getMoney') }
  getPreferredColor(): RGBColor | null { return untranslated('PlayerTemplate::getPreferredColor') }
  getStartingBuilding(): string { return untranslated('PlayerTemplate::getStartingBuilding') }
  getStartingUnit(i: number): string { return untranslated('PlayerTemplate::getStartingUnit') }
  getProductionCostChanges(): Map<NameKeyType, number> { return untranslated('PlayerTemplate::getProductionCostChanges') }
  getProductionTimeChanges(): Map<NameKeyType, number> { return untranslated('PlayerTemplate::getProductionTimeChanges') }
  getProductionVeterancyLevels(): Map<NameKeyType, VeterancyLevel> { return untranslated('PlayerTemplate::getProductionVeterancyLevels') }
  isObserver(): boolean { return untranslated('PlayerTemplate::isObserver') }
  isPlayableSide(): boolean { return untranslated('PlayerTemplate::isPlayableSide') }
  getScoreScreen(): string { return untranslated('PlayerTemplate::getScoreScreen') }
  getLoadScreen(): string { return untranslated('PlayerTemplate::getLoadScreen') }
  getBeaconTemplate(): string { return untranslated('PlayerTemplate::getBeaconTemplate') }
  getHeadWaterMarkImage(): Image | null { return untranslated('PlayerTemplate::getHeadWaterMarkImage') }
  getFlagWaterMarkImage(): Image | null { return untranslated('PlayerTemplate::getFlagWaterMarkImage') }
  getEnabledImage(): Image | null { return untranslated('PlayerTemplate::getEnabledImage') }
  getSideIconImage(): Image | null { return untranslated('PlayerTemplate::getSideIconImage') }
  getGeneralImage(): Image | null { return untranslated('PlayerTemplate::getGeneralImage') }
  getTooltip(): string { return untranslated('PlayerTemplate::getTooltip') }
  getGeneralFeatures(): string { return untranslated('PlayerTemplate::getGeneralFeatures') }
  getMedallionNormal(): string { return untranslated('PlayerTemplate::getMedallionNormal') }
  getMedallionHilite(): string { return untranslated('PlayerTemplate::getMedallionHilite') }
  getMedallionSelected(): string { return untranslated('PlayerTemplate::getMedallionSelected') }
  getIntrinsicSciences(): (ScienceType)[] { return untranslated('PlayerTemplate::getIntrinsicSciences') }
  getIntrinsicSciencePurchasePoints(): number { return untranslated('PlayerTemplate::getIntrinsicSciencePurchasePoints') }
  getPurchaseScienceCommandSetRank1(): string { return untranslated('PlayerTemplate::getPurchaseScienceCommandSetRank1') }
  getPurchaseScienceCommandSetRank3(): string { return untranslated('PlayerTemplate::getPurchaseScienceCommandSetRank3') }
  getPurchaseScienceCommandSetRank8(): string { return untranslated('PlayerTemplate::getPurchaseScienceCommandSetRank8') }
  getSpecialPowerShortcutCommandSet(): string { return untranslated('PlayerTemplate::getSpecialPowerShortcutCommandSet') }
  getSpecialPowerShortcutWinName(): string { return untranslated('PlayerTemplate::getSpecialPowerShortcutWinName') }
  getSpecialPowerShortcutButtonCount(): number { return untranslated('PlayerTemplate::getSpecialPowerShortcutButtonCount') }
  getLoadScreenMusic(): string { return untranslated('PlayerTemplate::getLoadScreenMusic') }
  getScoreScreenMusic(): string { return untranslated('PlayerTemplate::getScoreScreenMusic') }
  isOldFaction(): boolean { return untranslated('PlayerTemplate::isOldFaction') }
  static getFieldParse(): FieldParse | null { return untranslated('PlayerTemplate::getFieldParse') }
  static parseStartMoney(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('PlayerTemplate::parseStartMoney') }
  static parseProductionCostChange(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('PlayerTemplate::parseProductionCostChange') }
  static parseProductionTimeChange(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('PlayerTemplate::parseProductionTimeChange') }
  static parseProductionVeterancyLevel(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('PlayerTemplate::parseProductionVeterancyLevel') }
}

export class PlayerTemplateStore extends SubsystemInterface {
  m_playerTemplates: (PlayerTemplate)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('PlayerTemplateStore::~PlayerTemplateStore') }
  override init(): void { return untranslated('PlayerTemplateStore::init') }
  override reset(): void { return untranslated('PlayerTemplateStore::reset') }
  override update(): void { return untranslated('PlayerTemplateStore::update') }
  static parsePlayerTemplateDefinition(ini: INI | null): void { return untranslated('PlayerTemplateStore::parsePlayerTemplateDefinition') }
  getNthPlayerTemplate(i: number): PlayerTemplate | null { return untranslated('PlayerTemplateStore::getNthPlayerTemplate') }
  findPlayerTemplate(namekey: NameKeyType): PlayerTemplate | null { return untranslated('PlayerTemplateStore::findPlayerTemplate') }
  getPlayerTemplateCount(): number { return untranslated('PlayerTemplateStore::getPlayerTemplateCount') }
  getTemplateNumByName(name: string): number { return untranslated('PlayerTemplateStore::getTemplateNumByName') }
  getAllSideStrings(outStringList: (string)[] | null): void { return untranslated('PlayerTemplateStore::getAllSideStrings') }
}
