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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/EMPUpdate.h. Take this line away when the file is translated.

import { DamageInfo, DieModuleInterface, INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, ParticleSystemTemplate, RGBColor, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class EMPUpdateModuleData extends UpdateModuleData {
  m_lifeFrames: number = 0
  m_startFadeFrame: number = 0
  m_disabledDuration: number = 0
  m_startScale: number = 0
  m_targetScaleMin: number = 0
  m_targetScaleMax: number = 0
  m_startColor: RGBColor = blank(() => new RGBColor())
  m_endColor: RGBColor = blank(() => new RGBColor())
  m_disableFXParticleSystem: ParticleSystemTemplate | null = null
  m_sparksPerCubicFoot: number = 0
  m_effectRadius: number = 0
  m_rejectMask: number = 0
  m_victimKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_victimKindOfNot: KindOfMaskType = null as unknown as KindOfMaskType
  m_doesNotAffectMyOwnBuildings: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('EMPUpdateModuleData::buildFieldParse') }
}

export class EMPUpdate extends UpdateModule {
  m_dieFrame: number = 0
  m_tintEnvFadeFrames: number = 0
  m_tintEnvPlayFrame: number = 0
  m_targetScale: number = 0
  m_currentScale: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('EMPUpdate::EMPUpdate') }
  override destroy(): void { return untranslated('EMPUpdate::~EMPUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('EMPUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('EMPUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('EMPUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('EMPUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('EMPUpdate::loadPostProcess') }
  getEMPUpdateModuleData(): EMPUpdateModuleData | null { return untranslated('EMPUpdate::getEMPUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('EMPUpdate::friend_newModuleData') }
  getDieFrame(): number { return untranslated('EMPUpdate::getDieFrame') }
  override update(): UpdateSleepTime { return untranslated('EMPUpdate::update') }
  doDisableAttack(): void { return untranslated('EMPUpdate::doDisableAttack') }
}

export class LeafletDropBehaviorModuleData extends UpdateModuleData {
  m_delayFrames: number = 0
  m_disabledDuration: number = 0
  m_radius: number = 0
  m_leafletFXParticleSystem: ParticleSystemTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('LeafletDropBehaviorModuleData::buildFieldParse') }
}

export class LeafletDropBehavior extends UpdateModule implements DieModuleInterface {
  m_startFrame: number = 0
  m_fxFired: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('LeafletDropBehavior::LeafletDropBehavior') }
  override destroy(): void { return untranslated('LeafletDropBehavior::~LeafletDropBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('LeafletDropBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('LeafletDropBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('LeafletDropBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('LeafletDropBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('LeafletDropBehavior::loadPostProcess') }
  getLeafletDropBehaviorModuleData(): LeafletDropBehaviorModuleData | null { return untranslated('LeafletDropBehavior::getLeafletDropBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('LeafletDropBehavior::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('LeafletDropBehavior::update') }
  doDisableAttack(): void { return untranslated('LeafletDropBehavior::doDisableAttack') }
  override getDie(): DieModuleInterface | null { return untranslated('LeafletDropBehavior::getDie') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('LeafletDropBehavior::onDie') }
}
