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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Upgrade.h. Take this line away when the file is translated.

import { AcademyClassificationType, AudioEventRTS, type FieldParse, INI, Image, NameKeyType, Player, Snapshot, SubsystemInterface, UpgradeMaskType, UpgradeStatusType, UpgradeType, VeterancyLevel, Xfer, blank, untranslated } from './all.ts'

export class Upgrade extends Snapshot {
  m_template: UpgradeTemplate | null = null
  m_status: UpgradeStatusType = 0 as UpgradeStatusType
  m_next: Upgrade | null = null
  m_prev: Upgrade | null = null
  constructor(upgradeTemplate: UpgradeTemplate | null) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('Upgrade::Upgrade') }
  override destroy(): void { return untranslated('Upgrade::~Upgrade') }
  getTemplate(): UpgradeTemplate | null { return untranslated('Upgrade::getTemplate') }
  getStatus(): UpgradeStatusType { return untranslated('Upgrade::getStatus') }
  setStatus(status: UpgradeStatusType): void { return untranslated('Upgrade::setStatus') }
  friend_setNext(next: Upgrade | null): void { return untranslated('Upgrade::friend_setNext') }
  friend_setPrev(prev: Upgrade | null): void { return untranslated('Upgrade::friend_setPrev') }
  friend_getNext(): Upgrade | null { return untranslated('Upgrade::friend_getNext') }
  friend_getPrev(): Upgrade | null { return untranslated('Upgrade::friend_getPrev') }
  override crc(xfer: Xfer | null): void { return untranslated('Upgrade::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Upgrade::xfer') }
  override loadPostProcess(): void { return untranslated('Upgrade::loadPostProcess') }
}

export class UpgradeTemplate {
  m_type: UpgradeType = 0 as UpgradeType
  m_name: string = ''
  m_nameKey: NameKeyType = 0 as NameKeyType
  m_displayNameLabel: string = ''
  m_buildTime: number = 0
  m_cost: number = 0
  m_upgradeMask: UpgradeMaskType = null as unknown as UpgradeMaskType
  m_researchSound: AudioEventRTS = blank(() => new AudioEventRTS())
  m_unitSpecificSound: AudioEventRTS = blank(() => new AudioEventRTS())
  m_academyClassificationType: AcademyClassificationType = 0 as AcademyClassificationType
  m_next: UpgradeTemplate | null = null
  m_prev: UpgradeTemplate | null = null
  m_buttonImageName: string = ''
  m_buttonImage: Image | null = null
  static m_upgradeFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() {  }
  destroy(): void { return untranslated('UpgradeTemplate::~UpgradeTemplate') }
  calcTimeToBuild(player: Player | null): number { return untranslated('UpgradeTemplate::calcTimeToBuild') }
  calcCostToBuild(player: Player | null): number { return untranslated('UpgradeTemplate::calcCostToBuild') }
  setUpgradeName(name: string): void { return untranslated('UpgradeTemplate::setUpgradeName') }
  getUpgradeName(): string { return untranslated('UpgradeTemplate::getUpgradeName') }
  setUpgradeNameKey(key: NameKeyType): void { return untranslated('UpgradeTemplate::setUpgradeNameKey') }
  getUpgradeNameKey(): NameKeyType { return untranslated('UpgradeTemplate::getUpgradeNameKey') }
  getDisplayNameLabel(): string { return untranslated('UpgradeTemplate::getDisplayNameLabel') }
  getUpgradeMask(): UpgradeMaskType { return untranslated('UpgradeTemplate::getUpgradeMask') }
  getUpgradeType(): UpgradeType { return untranslated('UpgradeTemplate::getUpgradeType') }
  getResearchCompleteSound(): AudioEventRTS | null { return untranslated('UpgradeTemplate::getResearchCompleteSound') }
  getUnitSpecificSound(): AudioEventRTS | null { return untranslated('UpgradeTemplate::getUnitSpecificSound') }
  getAcademyClassificationType(): AcademyClassificationType { return untranslated('UpgradeTemplate::getAcademyClassificationType') }
  cacheButtonImage(): void { return untranslated('UpgradeTemplate::cacheButtonImage') }
  getButtonImage(): Image | null { return untranslated('UpgradeTemplate::getButtonImage') }
  getFieldParse(): FieldParse | null { return untranslated('UpgradeTemplate::getFieldParse') }
  friend_setNext(next: UpgradeTemplate | null): void { return untranslated('UpgradeTemplate::friend_setNext') }
  friend_setPrev(prev: UpgradeTemplate | null): void { return untranslated('UpgradeTemplate::friend_setPrev') }
  friend_getNext(): UpgradeTemplate | null { return untranslated('UpgradeTemplate::friend_getNext') }
  friend_getPrev(): UpgradeTemplate | null { return untranslated('UpgradeTemplate::friend_getPrev') }
  friend_setUpgradeMask(mask: UpgradeMaskType): void { return untranslated('UpgradeTemplate::friend_setUpgradeMask') }
  friend_makeVeterancyUpgrade(v: VeterancyLevel): void { return untranslated('UpgradeTemplate::friend_makeVeterancyUpgrade') }
}

export class UpgradeCenter extends SubsystemInterface {
  m_upgradeList: UpgradeTemplate | null = null
  m_nextTemplateMaskBit: number = 0
  buttonImagesCached: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('UpgradeCenter::~UpgradeCenter') }
  override init(): void { return untranslated('UpgradeCenter::init') }
  override reset(): void { return untranslated('UpgradeCenter::reset') }
  override update(): void { return untranslated('UpgradeCenter::update') }
  firstUpgradeTemplate(): UpgradeTemplate | null { return untranslated('UpgradeCenter::firstUpgradeTemplate') }
  findUpgradeByKey(key: NameKeyType): UpgradeTemplate | null { return untranslated('UpgradeCenter::findUpgradeByKey') }
  findUpgrade(name: string): UpgradeTemplate | null { return untranslated('UpgradeCenter::findUpgrade') }
  findVeterancyUpgrade(level: VeterancyLevel): UpgradeTemplate | null { return untranslated('UpgradeCenter::findVeterancyUpgrade') }
  newUpgrade(name: string): UpgradeTemplate | null { return untranslated('UpgradeCenter::newUpgrade') }
  canAffordUpgrade(player: Player | null, upgradeTemplate: UpgradeTemplate | null, displayReason?: boolean): boolean { return untranslated('UpgradeCenter::canAffordUpgrade') }
  getUpgradeNames(): (string)[] { return untranslated('UpgradeCenter::getUpgradeNames') }
  static parseUpgradeDefinition(ini: INI | null): void { return untranslated('UpgradeCenter::parseUpgradeDefinition') }
  findNonConstUpgradeByKey(key: NameKeyType): UpgradeTemplate | null { return untranslated('UpgradeCenter::findNonConstUpgradeByKey') }
  linkUpgrade(upgrade: UpgradeTemplate | null): void { return untranslated('UpgradeCenter::linkUpgrade') }
  unlinkUpgrade(upgrade: UpgradeTemplate | null): void { return untranslated('UpgradeCenter::unlinkUpgrade') }
}

export function TEST_UPGRADE_MASK(m: UpgradeMaskType, index: number): boolean { return untranslated('TEST_UPGRADE_MASK') }

export function TEST_UPGRADE_MASK_ANY(m: UpgradeMaskType, mask: UpgradeMaskType): boolean { return untranslated('TEST_UPGRADE_MASK_ANY') }

export function TEST_UPGRADE_MASK_MULTI(m: UpgradeMaskType, mustBeSet: UpgradeMaskType, mustBeClear: UpgradeMaskType): boolean { return untranslated('TEST_UPGRADE_MASK_MULTI') }

export function UPGRADE_MASK_ANY_SET(m: UpgradeMaskType): boolean { return untranslated('UPGRADE_MASK_ANY_SET') }

export function CLEAR_UPGRADE_MASK(m: UpgradeMaskType): void { return untranslated('CLEAR_UPGRADE_MASK') }

export function SET_ALL_UPGRADE_MASK_BITS(m: UpgradeMaskType): void { return untranslated('SET_ALL_UPGRADE_MASK_BITS') }

export function FLIP_UPGRADE_MASK(m: UpgradeMaskType): void { return untranslated('FLIP_UPGRADE_MASK') }
