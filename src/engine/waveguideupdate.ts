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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/WaveGuideUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ParticleSystemID, ParticleSystemTemplate, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class WaveGuideUpdateModuleData extends UpdateModuleData {
  m_waveDelay: number = 0
  m_ySize: number = 0
  m_linearWaveSpacing: number = 0
  m_waveBendMagnitude: number = 0
  m_waterVelocity: number = 0
  m_preferredHeight: number = 0
  m_shorelineEffectDistance: number = 0
  m_damageRadius: number = 0
  m_damageAmount: number = 0
  m_toppleForce: number = 0
  m_randomSplashSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_randomSplashSoundFrequency: number = 0
  m_bridgeParticle: ParticleSystemTemplate | null = null
  m_bridgeParticleAngleFudge: number = 0
  m_loopingSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('WaveGuideUpdateModuleData::buildFieldParse') }
}

export class WaveGuideUpdate extends UpdateModule {
  m_activeFrame: number = 0
  m_needDisable: boolean = false
  m_initialized: boolean = false
  m_shapePoints: (Coord3D)[] = Array.from({ length: 64 }, () => blank(() => new Coord3D()))
  m_transformedShapePoints: (Coord3D)[] = Array.from({ length: 64 }, () => blank(() => new Coord3D()))
  m_shapeEffects: ((ParticleSystemID)[])[] = Array.from({ length: 64 }, () => Array.from({ length: 3 }, () => 0 as ParticleSystemID))
  m_shapePointCount: number = 0
  m_splashSoundFrame: number = 0
  m_finalDestination: Coord3D = blank(() => new Coord3D())
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('WaveGuideUpdate::WaveGuideUpdate') }
  override destroy(): void { return untranslated('WaveGuideUpdate::~WaveGuideUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('WaveGuideUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('WaveGuideUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('WaveGuideUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('WaveGuideUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('WaveGuideUpdate::loadPostProcess') }
  getWaveGuideUpdateModuleData(): WaveGuideUpdateModuleData | null { return untranslated('WaveGuideUpdate::getWaveGuideUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('WaveGuideUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('WaveGuideUpdate::update') }
  initWaveGuide(): boolean { return untranslated('WaveGuideUpdate::initWaveGuide') }
  startMoving(): boolean { return untranslated('WaveGuideUpdate::startMoving') }
  computeWaveShapePoints(): void { return untranslated('WaveGuideUpdate::computeWaveShapePoints') }
  transformWaveShape(): void { return untranslated('WaveGuideUpdate::transformWaveShape') }
  doShapeEffects(): void { return untranslated('WaveGuideUpdate::doShapeEffects') }
  doWaterMotion(): void { return untranslated('WaveGuideUpdate::doWaterMotion') }
  doShoreEffects(): void { return untranslated('WaveGuideUpdate::doShoreEffects') }
  doDamage(): void { return untranslated('WaveGuideUpdate::doDamage') }
}
