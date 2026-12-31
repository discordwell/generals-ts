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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/StealthDetectorUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, DisabledMaskType, INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, ParticleSystemTemplate, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class StealthDetectorUpdateModuleData extends UpdateModuleData {
  m_updateRate: number = 0
  m_detectionRange: number = 0
  m_initiallyDisabled: boolean = false
  m_pingSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_loudPingSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_IRBeaconParticleSysTmpl: ParticleSystemTemplate | null = null
  m_IRParticleSysTmpl: ParticleSystemTemplate | null = null
  m_IRBrightParticleSysTmpl: ParticleSystemTemplate | null = null
  m_IRGridParticleSysTmpl: ParticleSystemTemplate | null = null
  m_IRParticleSysBone: string = ''
  m_extraDetectKindof: KindOfMaskType = null as unknown as KindOfMaskType
  m_extraDetectKindofNot: KindOfMaskType = null as unknown as KindOfMaskType
  m_canDetectWhileGarrisoned: boolean = false
  m_canDetectWhileTransported: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('StealthDetectorUpdateModuleData::buildFieldParse') }
}

export class StealthDetectorUpdate extends UpdateModule {
  m_enabled: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('StealthDetectorUpdate::StealthDetectorUpdate') }
  override destroy(): void { return untranslated('StealthDetectorUpdate::~StealthDetectorUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('StealthDetectorUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('StealthDetectorUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('StealthDetectorUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('StealthDetectorUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('StealthDetectorUpdate::loadPostProcess') }
  getStealthDetectorUpdateModuleData(): StealthDetectorUpdateModuleData | null { return untranslated('StealthDetectorUpdate::getStealthDetectorUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('StealthDetectorUpdate::friend_newModuleData') }
  isSDEnabled(): boolean { return untranslated('StealthDetectorUpdate::isSDEnabled') }
  setSDEnabled(enabled: boolean): void { return untranslated('StealthDetectorUpdate::setSDEnabled') }
  override update(): UpdateSleepTime { return untranslated('StealthDetectorUpdate::update') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('StealthDetectorUpdate::getDisabledTypesToProcess') }
}
