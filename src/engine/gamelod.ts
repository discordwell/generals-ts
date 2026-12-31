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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/GameLOD.h. Take this line away when the file is translated.

import { ChipsetType, CpuType, DynamicGameLODLevel, type FieldParse, INI, ParticlePriorityType, type Ref, StaticGameLODLevel, StaticGameLODNames, blank, untranslated } from './all.ts'

export class StaticGameLODInfo {
  m_minFPS: number = 0
  m_minProcessorFPS: number = 0
  m_sampleCount2D: number = 0
  m_sampleCount3D: number = 0
  m_streamCount: number = 0
  m_maxParticleCount: number = 0
  m_useShadowVolumes: boolean = false
  m_useShadowDecals: boolean = false
  m_useCloudMap: boolean = false
  m_useLightMap: boolean = false
  m_showSoftWaterEdge: boolean = false
  m_maxTankTrackEdges: number = 0
  m_maxTankTrackOpaqueEdges: number = 0
  m_maxTankTrackFadeDelay: number = 0
  m_useBuildupScaffolds: boolean = false
  m_useTreeSway: boolean = false
  m_useEmissiveNightMaterials: boolean = false
  m_useHeatEffects: boolean = false
  m_textureReduction: number = 0
  m_useFpsLimit: boolean = false
  m_enableDynamicLOD: boolean = false
  m_useTrees: boolean = false
  constructor() {  }
}

export class DynamicGameLODInfo {
  m_minFPS: number = 0
  m_dynamicParticleSkipMask: number = 0
  m_dynamicDebrisSkipMask: number = 0
  m_slowDeathScale: number = 0
  m_minDynamicParticlePriority: ParticlePriorityType = 0 as ParticlePriorityType
  m_minDynamicParticleSkipPriority: ParticlePriorityType = 0 as ParticlePriorityType
  constructor() {  }
}

export class LODPresetInfo {
  m_cpuType: CpuType = 0 as CpuType
  m_mhz: number = 0
  m_cpuPerfIndex: number = 0
  m_videoType: ChipsetType = 0 as ChipsetType
  m_memory: number = 0
  constructor() {  }
}

export class BenchProfile {
  m_cpuType: CpuType = 0 as CpuType
  m_mhz: number = 0
  m_intBenchIndex: number = 0
  m_floatBenchIndex: number = 0
  m_memBenchIndex: number = 0
  constructor() {  }
}

export class GameLODManager {
  m_staticGameLODInfo: (StaticGameLODInfo)[] = Array.from({ length: 4 }, () => blank(() => new StaticGameLODInfo()))
  m_dynamicGameLODInfo: (DynamicGameLODInfo)[] = Array.from({ length: 4 }, () => blank(() => new DynamicGameLODInfo()))
  m_lodPresets: ((LODPresetInfo)[])[] = Array.from({ length: 3 }, () => Array.from({ length: 32 }, () => blank(() => new LODPresetInfo())))
  m_benchProfiles: (BenchProfile)[] = Array.from({ length: 16 }, () => blank(() => new BenchProfile()))
  static m_staticGameLODFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_currentStaticLOD: StaticGameLODLevel = 0 as StaticGameLODLevel
  m_currentDynamicLOD: DynamicGameLODLevel = 0 as DynamicGameLODLevel
  m_numParticleGenerations: number = 0
  m_dynamicParticleSkipMask: number = 0
  m_numDebrisGenerations: number = 0
  m_dynamicDebrisSkipMask: number = 0
  m_slowDeathScale: number = 0
  m_minDynamicParticlePriority: ParticlePriorityType = 0 as ParticlePriorityType
  m_minDynamicParticleSkipPriority: ParticlePriorityType = 0 as ParticlePriorityType
  m_videoPassed: boolean = false
  m_cpuPassed: boolean = false
  m_memPassed: boolean = false
  m_numLevelPresets: (number)[] = Array.from({ length: 3 }, () => 0)
  m_numBenchProfiles: number = 0
  m_idealDetailLevel: StaticGameLODLevel = 0 as StaticGameLODLevel
  m_videoChipType: ChipsetType = 0 as ChipsetType
  m_cpuType: CpuType = 0 as CpuType
  m_numRAM: number = 0
  m_cpuFreq: number = 0
  m_intBenchIndex: number = 0
  m_floatBenchIndex: number = 0
  m_memBenchIndex: number = 0
  m_compositeBenchIndex: number = 0
  m_currentTextureReduction: number = 0
  m_reallyLowMHz: number = 0
  constructor() {  }
  destroy(): void { return untranslated('GameLODManager::~GameLODManager') }
  getStaticGameLODLevelName(level: StaticGameLODLevel): string | null { return untranslated('GameLODManager::getStaticGameLODLevelName') }
  getDynamicGameLODLevelName(level: DynamicGameLODLevel): string | null { return untranslated('GameLODManager::getDynamicGameLODLevelName') }
  findStaticLODLevel(): StaticGameLODLevel { return untranslated('GameLODManager::findStaticLODLevel') }
  setStaticLODLevel(level: StaticGameLODLevel): boolean { return untranslated('GameLODManager::setStaticLODLevel') }
  getStaticLODLevel(): StaticGameLODLevel { return untranslated('GameLODManager::getStaticLODLevel') }
  findDynamicLODLevel(averageFPS: number): DynamicGameLODLevel { return untranslated('GameLODManager::findDynamicLODLevel') }
  setDynamicLODLevel(level: DynamicGameLODLevel): boolean { return untranslated('GameLODManager::setDynamicLODLevel') }
  getDynamicLODLevel(): DynamicGameLODLevel { return untranslated('GameLODManager::getDynamicLODLevel') }
  init(): void { return untranslated('GameLODManager::init') }
  setCurrentTextureReduction(val: number): void { return untranslated('GameLODManager::setCurrentTextureReduction') }
  getCurrentTextureReduction(): number { return untranslated('GameLODManager::getCurrentTextureReduction') }
  getStaticGameLODIndex(name: string): number { return untranslated('GameLODManager::getStaticGameLODIndex') }
  getDynamicGameLODIndex(name: string): number { return untranslated('GameLODManager::getDynamicGameLODIndex') }
  isParticleSkipped(): boolean { return untranslated('GameLODManager::isParticleSkipped') }
  isDebrisSkipped(): boolean { return untranslated('GameLODManager::isDebrisSkipped') }
  getSlowDeathScale(): number { return untranslated('GameLODManager::getSlowDeathScale') }
  getMinDynamicParticlePriority(): ParticlePriorityType { return untranslated('GameLODManager::getMinDynamicParticlePriority') }
  getMinDynamicParticleSkipPriority(): ParticlePriorityType { return untranslated('GameLODManager::getMinDynamicParticleSkipPriority') }
  getRecommendedTextureReduction(): number { return untranslated('GameLODManager::getRecommendedTextureReduction') }
  getLevelTextureReduction(level: StaticGameLODLevel): number { return untranslated('GameLODManager::getLevelTextureReduction') }
  newLODPreset(index: StaticGameLODLevel): LODPresetInfo | null { return untranslated('GameLODManager::newLODPreset') }
  newBenchProfile(): BenchProfile | null { return untranslated('GameLODManager::newBenchProfile') }
  didMemPass(): boolean { return untranslated('GameLODManager::didMemPass') }
  setReallyLowMHz(mhz: number): void { return untranslated('GameLODManager::setReallyLowMHz') }
  isReallyLowMHz(): boolean { return untranslated('GameLODManager::isReallyLowMHz') }
  applyStaticLODLevel(level: StaticGameLODLevel): void { return untranslated('GameLODManager::applyStaticLODLevel') }
  applyDynamicLODLevel(level: DynamicGameLODLevel): void { return untranslated('GameLODManager::applyDynamicLODLevel') }
  refreshCustomStaticLODLevel(): void { return untranslated('GameLODManager::refreshCustomStaticLODLevel') }
}

/** INI::parseStaticGameLODLevel */
export function parseStaticGameLODLevel(ini: INI, instance: unknown, store: Ref<StaticGameLODLevel>): void {
  store.value = INI.scanIndexList(ini.getNextToken(), StaticGameLODNames) as StaticGameLODLevel
}
