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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/SpecialPower.h. Take this line away when the file is translated.

import { AcademyClassificationType, type AudioEventRTS, type FieldParse, INI, Object, Overridable, ScienceType, SpecialPowerMaskType, SpecialPowerType, SubsystemInterface, untranslated } from './all.ts'

export class SpecialPowerTemplate extends Overridable {
  m_name: string = ''
  m_id: number = 0
  m_type: SpecialPowerType = 0 as SpecialPowerType
  m_reloadTime: number = 0
  m_requiredScience: ScienceType = 0 as ScienceType
  m_initiateSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_initiateAtLocationSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_academyClassificationType: AcademyClassificationType = 0 as AcademyClassificationType
  m_detectionTime: number = 0
  m_viewObjectDuration: number = 0
  m_viewObjectRange: number = 0
  m_radiusCursorRadius: number = 0
  m_publicTimer: boolean = false
  m_sharedNSync: boolean = false
  m_shortcutPower: boolean = false
  static m_specialPowerFieldParse: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Overridable>));  }
  override destroy(): void { return untranslated('SpecialPowerTemplate::~SpecialPowerTemplate') }
  static getFieldParse(): FieldParse | null { return untranslated('SpecialPowerTemplate::getFieldParse') }
  friend_setNameAndID(name: string, id: number): void { return untranslated('SpecialPowerTemplate::friend_setNameAndID') }
  getName(): string { return untranslated('SpecialPowerTemplate::getName') }
  getID(): number { return untranslated('SpecialPowerTemplate::getID') }
  getSpecialPowerType(): SpecialPowerType { return untranslated('SpecialPowerTemplate::getSpecialPowerType') }
  getReloadTime(): number { return untranslated('SpecialPowerTemplate::getReloadTime') }
  getRequiredScience(): ScienceType { return untranslated('SpecialPowerTemplate::getRequiredScience') }
  getInitiateSound(): AudioEventRTS | null { return untranslated('SpecialPowerTemplate::getInitiateSound') }
  getInitiateAtTargetSound(): AudioEventRTS | null { return untranslated('SpecialPowerTemplate::getInitiateAtTargetSound') }
  hasPublicTimer(): boolean { return untranslated('SpecialPowerTemplate::hasPublicTimer') }
  isSharedNSync(): boolean { return untranslated('SpecialPowerTemplate::isSharedNSync') }
  getDetectionTime(): number { return untranslated('SpecialPowerTemplate::getDetectionTime') }
  getViewObjectDuration(): number { return untranslated('SpecialPowerTemplate::getViewObjectDuration') }
  getViewObjectRange(): number { return untranslated('SpecialPowerTemplate::getViewObjectRange') }
  getRadiusCursorRadius(): number { return untranslated('SpecialPowerTemplate::getRadiusCursorRadius') }
  isShortcutPower(): boolean { return untranslated('SpecialPowerTemplate::isShortcutPower') }
  getAcademyClassificationType(): AcademyClassificationType { return untranslated('SpecialPowerTemplate::getAcademyClassificationType') }
  getFO(): SpecialPowerTemplate | null { return untranslated('SpecialPowerTemplate::getFO') }
}

export class SpecialPowerStore extends SubsystemInterface {
  m_specialPowerTemplates: (SpecialPowerTemplate | null)[] = []
  m_nextSpecialPowerID: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('SpecialPowerStore::~SpecialPowerStore') }
  override init(): void { return untranslated('SpecialPowerStore::init') }
  override update(): void { return untranslated('SpecialPowerStore::update') }
  override reset(): void { return untranslated('SpecialPowerStore::reset') }
  findSpecialPowerTemplate(name: string): SpecialPowerTemplate | null { return untranslated('SpecialPowerStore::findSpecialPowerTemplate') }
  findSpecialPowerTemplateByID(id: number): SpecialPowerTemplate | null { return untranslated('SpecialPowerStore::findSpecialPowerTemplateByID') }
  getSpecialPowerTemplateByIndex(index: number): SpecialPowerTemplate | null { return untranslated('SpecialPowerStore::getSpecialPowerTemplateByIndex') }
  canUseSpecialPower(obj: Object | null, specialPowerTemplate: SpecialPowerTemplate | null): boolean { return untranslated('SpecialPowerStore::canUseSpecialPower') }
  getNumSpecialPowers(): number { return untranslated('SpecialPowerStore::getNumSpecialPowers') }
  static parseSpecialPowerDefinition(ini: INI | null): void { return untranslated('SpecialPowerStore::parseSpecialPowerDefinition') }
  findSpecialPowerTemplatePrivate(name: string): SpecialPowerTemplate | null { return untranslated('SpecialPowerStore::findSpecialPowerTemplatePrivate') }
}

export function TEST_SPECIALPOWERMASK(m: SpecialPowerMaskType, t: SpecialPowerType): boolean { return untranslated('TEST_SPECIALPOWERMASK') }

export function TEST_SPECIALPOWERMASK_ANY(m: SpecialPowerMaskType, mask: SpecialPowerMaskType): boolean { return untranslated('TEST_SPECIALPOWERMASK_ANY') }

export function TEST_SPECIALPOWERMASK_MULTI(m: SpecialPowerMaskType, mustBeSet: SpecialPowerMaskType, mustBeClear: SpecialPowerMaskType): boolean { return untranslated('TEST_SPECIALPOWERMASK_MULTI') }

export function SPECIALPOWERMASK_ANY_SET(m: SpecialPowerMaskType): boolean { return untranslated('SPECIALPOWERMASK_ANY_SET') }

export function CLEAR_SPECIALPOWERMASK(m: SpecialPowerMaskType): void { return untranslated('CLEAR_SPECIALPOWERMASK') }

export function SET_SPECIALPOWERMASK(m: SpecialPowerMaskType, t: SpecialPowerType, val?: number): void { return untranslated('SET_SPECIALPOWERMASK') }

export function SET_ALL_SPECIALPOWERMASK_BITS(m: SpecialPowerMaskType): void { return untranslated('SET_ALL_SPECIALPOWERMASK_BITS') }

export function FLIP_SPECIALPOWERMASK(m: SpecialPowerMaskType): void { return untranslated('FLIP_SPECIALPOWERMASK') }
