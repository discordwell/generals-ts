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

// Translated to TypeScript and changed: GameLOD.cpp and GameLOD.h.
//
// What the C++'s constructors set stands beside the fields here. Left out: m_staticGameLODFieldParseTable, which the header declares and nobody defines.
// The reference adds a level VeryHigh to the static ones and no longer lowers the textures by what findStaticLODLevel recommends. Both are only drawing, and the original's way is kept.

import {
  ChipsetType, compareNoCase, CPUNames, CpuType, DynamicGameLODLevel, DynamicGameLODNames, type FieldParse, File_access, format, G, INI, INILoadType, MAX_BENCH_PROFILES, MAX_LOD_PRESETS_PER_LEVEL,
  OptionPreferences, ParticlePriorityNames, ParticlePriorityType, ref, type Ref, StaticGameLODLevel, StaticGameLODNames, stricmp, theTypeTable, toInt, VideoNames,
} from './all.ts'

const fround = Math.fround

const { STATIC_GAME_LOD_UNKNOWN, STATIC_GAME_LOD_LOW, STATIC_GAME_LOD_HIGH, STATIC_GAME_LOD_CUSTOM, STATIC_GAME_LOD_COUNT } = StaticGameLODLevel
const { DYNAMIC_GAME_LOD_UNKNOWN, DYNAMIC_GAME_LOD_LOW, DYNAMIC_GAME_LOD_HIGH, DYNAMIC_GAME_LOD_VERY_HIGH, DYNAMIC_GAME_LOD_COUNT } = DynamicGameLODLevel

/** fraction of profiled result needed to get a match.  Allows some room for error/fluctuation. */
const PROFILE_ERROR_LIMIT = fround(0.94)

export const GameLODFile = {
  /**
   * W3DShaderManager.cpp: which computer this is. Whoever runs the engine can put in his own.
   * This one gives what the reference takes where it cannot find out, and for the graphics card what it says of any that it does not know and that has pixel shaders 2.0.
   */
  testMinimumRequirements(
    videoChipType: Ref<ChipsetType> | null, cpuType: Ref<CpuType> | null, cpuFreq: Ref<number> | null, numRAM: Ref<number> | null,
    intBenchIndex: Ref<number> | null, floatBenchIndex: Ref<number> | null, memBenchIndex: Ref<number> | null,
  ): boolean {
    if (videoChipType) videoChipType.value = (G.TheWritableGlobalData!.m_chipSetType || ChipsetType.DC_GENERIC_PIXEL_SHADER_2_0) as ChipsetType
    if (cpuType) cpuType.value = CpuType.P4
    if (cpuFreq) cpuFreq.value = 2000
    if (numRAM) numRAM.value = 1024 * 1024 * 1024
    if (intBenchIndex && floatBenchIndex && memBenchIndex) intBenchIndex.value = floatBenchIndex.value = memBenchIndex.value = 10
    return true
  },
}

// The last line of both tables is the reference's. Without it a field with a wrong name reads on behind the table.
const TheStaticGameLODFieldParseTable: readonly FieldParse<StaticGameLODInfo>[] = [
  ['MinimumFPS', INI.parseInt, null, 'm_minFPS'],
  ['MinimumProcessorFps', INI.parseInt, null, 'm_minProcessorFPS'],
  ['SampleCount2D', INI.parseInt, null, 'm_sampleCount2D'],
  ['SampleCount3D', INI.parseInt, null, 'm_sampleCount3D'],
  ['StreamCount', INI.parseInt, null, 'm_streamCount'],
  ['MaxParticleCount', INI.parseInt, null, 'm_maxParticleCount'],
  ['UseShadowVolumes', INI.parseBool, null, 'm_useShadowVolumes'],
  ['UseShadowDecals', INI.parseBool, null, 'm_useShadowDecals'],
  ['UseCloudMap', INI.parseBool, null, 'm_useCloudMap'],
  ['UseLightMap', INI.parseBool, null, 'm_useLightMap'],
  ['ShowSoftWaterEdge', INI.parseBool, null, 'm_showSoftWaterEdge'],
  ['MaxTankTrackEdges', INI.parseInt, null, 'm_maxTankTrackEdges'],
  ['MaxTankTrackOpaqueEdges', INI.parseInt, null, 'm_maxTankTrackOpaqueEdges'],
  ['MaxTankTrackFadeDelay', INI.parseInt, null, 'm_maxTankTrackFadeDelay'],
  ['UseBuildupScaffolds', INI.parseBool, null, 'm_useBuildupScaffolds'],
  ['UseTreeSway', INI.parseBool, null, 'm_useTreeSway'],
  ['UseEmissiveNightMaterials', INI.parseBool, null, 'm_useEmissiveNightMaterials'],
  ['UseHeatEffects', INI.parseBool, null, 'm_useHeatEffects'],
  ['TextureReductionFactor', INI.parseInt, null, 'm_textureReduction'],
  [null, null, null, 0],
]

export class StaticGameLODInfo {
  //Static LOD constants
  /** minimum fps in order to recommend this LOD. */
  m_minFPS: number = 0
  /** minimum CPU time (in ms) to recommend this LOD. */
  m_minProcessorFPS: number = 0
  /** How many 2-D (UI) samples should we allow simultaneously (Note: Hardware may support less than the desired number) */
  m_sampleCount2D: number = 6
  /** How many 3-D (World) samples should we allow simultaneously (Note: Hardware may support less than the desired number) */
  m_sampleCount3D: number = 24
  /** How many streaming audio things should we allow simultaneously (Note: Hardware may support less than the desired number) */
  m_streamCount: number = 2
  /** maximum number of particles that can exist */
  m_maxParticleCount: number = 2500
  /** use volumetric shadows if available. */
  m_useShadowVolumes: boolean = true
  /** use 2D Decal shadows. */
  m_useShadowDecals: boolean = true
  /** use cloud shadows scrolling over terrain. */
  m_useCloudMap: boolean = true
  /** use noise pattern over terrain to break up tiling. */
  m_useLightMap: boolean = true
  /** feather water edge if supported by hardware. */
  m_showSoftWaterEdge: boolean = true
  /** maximum length of tank track */
  m_maxTankTrackEdges: number = 100
  /** maximum length of tank track before it starts fading. */
  m_maxTankTrackOpaqueEdges: number = 25
  /** maximum amount of time a tank track segment remains visible. */
  m_maxTankTrackFadeDelay: number = 300000
  /** draw scaffold during structure building. */
  m_useBuildupScaffolds: boolean = true
  /** sway trees to simulate wind. */
  m_useTreeSway: boolean = true
  /** perform second lighting pass on night buildings. */
  m_useEmissiveNightMaterials: boolean = true
  /** draw heat distortion effects (i.e Microwave Tank). */
  m_useHeatEffects: boolean = true
  /** reduce texture resolution by dividing in half n times. */
  m_textureReduction: number = 0
  /** don't lock fps to 30hz */
  m_useFpsLimit: boolean = true
  /** don't do dynamic lod based on current fps. */
  m_enableDynamicLOD: boolean = true
  /** don't include trees on map. */
  m_useTrees: boolean = true

  set(that: StaticGameLODInfo): void {
    Object.assign(this, that)
  }
}

const TheDynamicGameLODFieldParseTable: readonly FieldParse<DynamicGameLODInfo>[] = [
  ['MinimumFPS', INI.parseInt, null, 'm_minFPS'],
  ['ParticleSkipMask', INI.parseUnsignedInt, null, 'm_dynamicParticleSkipMask'],
  ['DebrisSkipMask', INI.parseUnsignedInt, null, 'm_dynamicDebrisSkipMask'],
  ['SlowDeathScale', INI.parseReal, null, 'm_slowDeathScale'],
  ['MinParticlePriority', INI.parseIndexList, ParticlePriorityNames, 'm_minDynamicParticlePriority'],
  ['MinParticleSkipPriority', INI.parseIndexList, ParticlePriorityNames, 'm_minDynamicParticleSkipPriority'],
  [null, null, null, 0],
]

export class DynamicGameLODInfo {
  //Dynamic LOD constants
  /** minimum fps in order to recommend his LOD. */
  m_minFPS: number = 0
  m_dynamicParticleSkipMask: number = 0
  m_dynamicDebrisSkipMask: number = 0
  m_slowDeathScale: number = 1
  m_minDynamicParticlePriority: ParticlePriorityType = ParticlePriorityType.PARTICLE_PRIORITY_LOWEST
  m_minDynamicParticleSkipPriority: ParticlePriorityType = ParticlePriorityType.PARTICLE_PRIORITY_LOWEST
}

export class LODPresetInfo {
  m_cpuType: CpuType = CpuType.XX
  m_mhz: number = 1
  /** used to select preset for unidentified cpu's */
  m_cpuPerfIndex: number = 1
  m_videoType: ChipsetType = ChipsetType.DC_UNKNOWN
  m_memory: number = 1
}

export class BenchProfile {
  m_cpuType: CpuType = CpuType.XX
  m_mhz: number = 1
  m_intBenchIndex: number = 1
  m_floatBenchIndex: number = 1
  m_memBenchIndex: number = 1
}

function parseReallyLowMHz(ini: INI): void {
  const mhz = INI.scanInt(ini.getNextToken())
  if (G.TheGameLODManager) {
    G.TheGameLODManager.setReallyLowMHz(mhz)
  }
}
theTypeTable.ReallyLowMHz = parseReallyLowMHz

/** INI::parseBenchProfile */
function parseBenchProfile(ini: INI): void {
  if (G.TheGameLODManager) {
    const preset = G.TheGameLODManager.newBenchProfile()

    if (preset) {
      preset.m_cpuType = INI.scanIndexList(ini.getNextToken(), CPUNames) as CpuType
      preset.m_mhz = INI.scanInt(ini.getNextToken())
      preset.m_intBenchIndex = INI.scanReal(ini.getNextToken())
      preset.m_floatBenchIndex = INI.scanReal(ini.getNextToken())
      preset.m_memBenchIndex = INI.scanReal(ini.getNextToken())
    }
  }
}
theTypeTable.BenchProfile = parseBenchProfile

/** INI::parseLODPreset: Parse a description of all the LOD settings for a given detail level */
function parseLODPreset(ini: INI): void {
  // read the name
  const name = ini.getNextToken() //name of detail level - low, medium, high

  if (G.TheGameLODManager) {
    const index = G.TheGameLODManager.getStaticGameLODIndex(name)
    if (index !== STATIC_GAME_LOD_UNKNOWN) {
      const preset = G.TheGameLODManager.newLODPreset(index)

      if (preset) {
        preset.m_cpuType = INI.scanIndexList(ini.getNextToken(), CPUNames) as CpuType
        preset.m_mhz = INI.scanInt(ini.getNextToken())
        preset.m_videoType = INI.scanIndexList(ini.getNextToken(), VideoNames) as ChipsetType
        preset.m_memory = INI.scanInt(ini.getNextToken())
      }
    }
  }
}
theTypeTable.LODPreset = parseLODPreset

export class GameLODManager {
  m_staticGameLODInfo: StaticGameLODInfo[] = Array.from({ length: STATIC_GAME_LOD_COUNT }, () => new StaticGameLODInfo())
  m_dynamicGameLODInfo: DynamicGameLODInfo[] = Array.from({ length: DYNAMIC_GAME_LOD_COUNT }, () => new DynamicGameLODInfo())
  m_lodPresets: LODPresetInfo[][] = Array.from({ length: STATIC_GAME_LOD_CUSTOM }, () => Array.from({ length: MAX_LOD_PRESETS_PER_LEVEL }, () => new LODPresetInfo()))
  m_benchProfiles: BenchProfile[] = Array.from({ length: MAX_BENCH_PROFILES }, () => new BenchProfile())

  /** current value of static LOD. */
  m_currentStaticLOD: StaticGameLODLevel = STATIC_GAME_LOD_UNKNOWN
  /** current value of dynamic LOD. */
  m_currentDynamicLOD: DynamicGameLODLevel = DYNAMIC_GAME_LOD_HIGH
  /** number of particles that have been generated since dynamic LOD reduction started. */
  m_numParticleGenerations: number = 0
  /** mask used to enable rendering of every Nth particle. */
  m_dynamicParticleSkipMask: number = 0
  /** number of debris that have been generated since dynamic LOD reduction started. */
  m_numDebrisGenerations: number = 0
  /** mask used to enable rendering of every Nth debris. */
  m_dynamicDebrisSkipMask: number = 0
  /** values < 1.0f are used to accelerate deaths */
  m_slowDeathScale: number = 1
  // The C++'s constructor forgets the next two. The memory is 0, so until the dynamic level changes the first time every particle is drawn.
  /** only priorities above/including this value are allowed to render. */
  m_minDynamicParticlePriority: ParticlePriorityType = ParticlePriorityType.INVALID_PRIORITY
  /** priorities above/including this value never skip particles. */
  m_minDynamicParticleSkipPriority: ParticlePriorityType = ParticlePriorityType.INVALID_PRIORITY
  m_videoPassed: boolean = false
  m_cpuPassed: boolean = false
  m_memPassed: boolean = false
  m_numLevelPresets: number[] = Array.from({ length: STATIC_GAME_LOD_CUSTOM }, () => 0)
  m_numBenchProfiles: number = 0
  m_idealDetailLevel: StaticGameLODLevel = STATIC_GAME_LOD_UNKNOWN
  m_videoChipType: ChipsetType = ChipsetType.DC_MAX
  m_cpuType: CpuType = CpuType.XX
  m_numRAM: number = 0
  m_cpuFreq: number = 0
  m_intBenchIndex: number = 0
  m_floatBenchIndex: number = 0
  m_memBenchIndex: number = 0
  m_compositeBenchIndex: number = 0
  m_currentTextureReduction: number = 0
  m_reallyLowMHz: number = 400

  destroy(): void {}

  getStaticLODLevel(): StaticGameLODLevel {
    return this.m_currentStaticLOD
  }
  getDynamicLODLevel(): DynamicGameLODLevel {
    return this.m_currentDynamicLOD
  }
  setCurrentTextureReduction(val: number): void {
    this.m_currentTextureReduction = val
  }
  getCurrentTextureReduction(): number {
    return this.m_currentTextureReduction
  }
  setReallyLowMHz(mhz: number): void {
    this.m_reallyLowMHz = mhz
  }
  isReallyLowMHz(): boolean {
    return this.m_cpuFreq < this.m_reallyLowMHz
  }

  isParticleSkipped(): boolean {
    this.m_numParticleGenerations = (this.m_numParticleGenerations + 1) | 0
    return (this.m_numParticleGenerations & this.m_dynamicParticleSkipMask) !== this.m_dynamicParticleSkipMask
  }

  isDebrisSkipped(): boolean {
    this.m_numDebrisGenerations = (this.m_numDebrisGenerations + 1) | 0
    return (this.m_numDebrisGenerations & this.m_dynamicDebrisSkipMask) !== this.m_dynamicDebrisSkipMask
  }

  getSlowDeathScale(): number {
    return this.m_slowDeathScale
  }

  /** priority at which particles will still render at current FPS. */
  getMinDynamicParticlePriority(): ParticlePriorityType {
    return this.m_minDynamicParticlePriority
  }

  /** priority at which particles will never be skipped at any FPS. */
  getMinDynamicParticleSkipPriority(): ParticlePriorityType {
    return this.m_minDynamicParticleSkipPriority
  }

  newBenchProfile(): BenchProfile | null {
    if (this.m_numBenchProfiles < MAX_BENCH_PROFILES) {
      this.m_numBenchProfiles++
      return this.m_benchProfiles[this.m_numBenchProfiles - 1]!
    }

    return null
  }

  /** Custom has no presets. The C++ writes behind its arrays there; here it gets null. */
  newLODPreset(index: StaticGameLODLevel): LODPresetInfo | null {
    if (this.m_numLevelPresets[index]! < MAX_LOD_PRESETS_PER_LEVEL) {
      this.m_numLevelPresets[index]!++
      return this.m_lodPresets[index]![this.m_numLevelPresets[index]! - 1]!
    }

    return null
  }

  /** initialize tables of preset LOD's. */
  init(): void {
    const ini = new INI()
    //Get Presets for each LOD level.
    ini.load('Data\\INI\\GameLOD.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    //Get presets for each known hardware configuration
    ini.load('Data\\INI\\GameLODPresets.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    //Get Presets for custom LOD level by pulling them out of initial globaldata (which should
    //have all settings already applied).
    this.refreshCustomStaticLODLevel()

    //Override with user preferences
    const optionPref = new OptionPreferences()

    const userSetDetail = optionPref.getStaticGameDetail() as StaticGameLODLevel

    this.m_idealDetailLevel = optionPref.getIdealStaticGameDetail() as StaticGameLODLevel

    //always get this data in case we need it later.
    const cpuType = ref(this.m_cpuType)
    const cpuFreq = ref(this.m_cpuFreq)
    const numRAM = ref(this.m_numRAM)
    GameLODFile.testMinimumRequirements(null, cpuType, cpuFreq, numRAM, null, null, null)
    this.m_cpuType = cpuType.value
    this.m_cpuFreq = cpuFreq.value
    this.m_numRAM = numRAM.value

    if (fround(fround(this.m_numRAM) / (256 * 1024 * 1024)) >= PROFILE_ERROR_LIMIT) this.m_memPassed = true //check if they have at least 256 MB

    const TheGlobalData = G.TheWritableGlobalData!
    if (this.m_idealDetailLevel === STATIC_GAME_LOD_UNKNOWN || TheGlobalData.m_forceBenchmark) {
      if (this.m_cpuType === CpuType.XX || TheGlobalData.m_forceBenchmark) {
        //need to run the benchmark
        const intBenchIndex = ref(this.m_intBenchIndex)
        const floatBenchIndex = ref(this.m_floatBenchIndex)
        const memBenchIndex = ref(this.m_memBenchIndex)
        GameLODFile.testMinimumRequirements(null, null, null, null, intBenchIndex, floatBenchIndex, memBenchIndex)
        this.m_intBenchIndex = intBenchIndex.value
        this.m_floatBenchIndex = floatBenchIndex.value
        this.m_memBenchIndex = memBenchIndex.value

        if (TheGlobalData.m_forceBenchmark) {
          //we want to see the numbers.  So dump them to a logfile.
          const fp = G.TheFileSystem!.openFile('Benchmark.txt', File_access.WRITE | File_access.CREATE | File_access.TEXT)
          if (fp) {
            const text = format('BenchProfile = %s %d %f %f %f', CPUNames[this.m_cpuType]!, this.m_cpuFreq, this.m_intBenchIndex, this.m_floatBenchIndex, this.m_memBenchIndex)
            fp.write(Uint8Array.from(text, c => c.charCodeAt(0)), text.length)
            fp.close()
          }
        }

        this.m_compositeBenchIndex = fround(this.m_intBenchIndex + this.m_floatBenchIndex) ///@todo: Need to scale these based on our apps usage of int/float/mem ops.

        let currentLevel: StaticGameLODLevel = STATIC_GAME_LOD_LOW
        this.m_cpuType = CpuType.P3 //assume lowest spec.
        this.m_cpuFreq = 1000 //assume lowest spec.
        for (let k = 0; k < this.m_numBenchProfiles; k++) {
          const prof = this.m_benchProfiles[k]!
          //Check if we're within 5% of the performance of this cpu profile.
          if (fround(this.m_intBenchIndex / prof.m_intBenchIndex) >= PROFILE_ERROR_LIMIT && fround(this.m_floatBenchIndex / prof.m_floatBenchIndex) >= PROFILE_ERROR_LIMIT && fround(this.m_memBenchIndex / prof.m_memBenchIndex) >= PROFILE_ERROR_LIMIT) {
            for (let i: number = STATIC_GAME_LOD_HIGH; i >= STATIC_GAME_LOD_LOW; i--) {
              for (let j = 0; j < this.m_numLevelPresets[i]!; j++) {
                const preset = this.m_lodPresets[i]![j]!
                if (prof.m_cpuType === preset.m_cpuType && fround(fround(prof.m_mhz) / fround(preset.m_mhz)) >= PROFILE_ERROR_LIMIT) {
                  currentLevel = i as StaticGameLODLevel
                  this.m_cpuType = prof.m_cpuType
                  this.m_cpuFreq = prof.m_mhz
                  break
                }
              }
              if (currentLevel >= i) break //we already found a higher level than the remaining presets so no need to keep searching.
            }
          }
        }
      } //finding equivalent CPU to unkown cpu.
    } //find data needed to determine m_idealDetailLevel

    if (userSetDetail === STATIC_GAME_LOD_CUSTOM) {
      TheGlobalData.m_textureReductionFactor = optionPref.getTextureReduction()
      TheGlobalData.m_useShadowVolumes = optionPref.get3DShadowsEnabled()
      TheGlobalData.m_useShadowDecals = optionPref.get2DShadowsEnabled()
      TheGlobalData.m_enableBehindBuildingMarkers = optionPref.getBuildingOcclusionEnabled()
      TheGlobalData.m_maxParticleCount = optionPref.getParticleCap()
      TheGlobalData.m_enableDynamicLOD = optionPref.getDynamicLODEnabled()
      TheGlobalData.m_useFpsLimit = optionPref.getFPSLimitEnabled()
      TheGlobalData.m_useLightMap = optionPref.getLightmapEnabled()
      TheGlobalData.m_useCloudMap = optionPref.getCloudShadowsEnabled()
      TheGlobalData.m_showSoftWaterEdge = optionPref.getSmoothWaterEnabled()
      TheGlobalData.m_useHeatEffects = optionPref.getUseHeatEffects()
      TheGlobalData.m_useDrawModuleLOD = optionPref.getExtraAnimationsDisabled()
      TheGlobalData.m_useTreeSway = !TheGlobalData.m_useDrawModuleLOD //borrow same setting.
      TheGlobalData.m_useTrees = optionPref.getTreesEnabled()
    }

    this.setStaticLODLevel(userSetDetail)
  }

  /** grabs current globaldata values and makes them the custom detail setting. */
  refreshCustomStaticLODLevel(): void {
    const lodInfo = this.m_staticGameLODInfo[STATIC_GAME_LOD_CUSTOM]!
    const TheGlobalData = G.TheWritableGlobalData!

    lodInfo.m_maxParticleCount = TheGlobalData.m_maxParticleCount
    lodInfo.m_useShadowVolumes = TheGlobalData.m_useShadowVolumes
    lodInfo.m_useShadowDecals = TheGlobalData.m_useShadowDecals
    lodInfo.m_useCloudMap = TheGlobalData.m_useCloudMap
    lodInfo.m_useLightMap = TheGlobalData.m_useLightMap
    lodInfo.m_showSoftWaterEdge = TheGlobalData.m_showSoftWaterEdge
    lodInfo.m_maxTankTrackEdges = TheGlobalData.m_maxTankTrackEdges
    lodInfo.m_maxTankTrackOpaqueEdges = TheGlobalData.m_maxTankTrackOpaqueEdges
    lodInfo.m_maxTankTrackFadeDelay = TheGlobalData.m_maxTankTrackFadeDelay
    lodInfo.m_useBuildupScaffolds = !TheGlobalData.m_useDrawModuleLOD
    lodInfo.m_useHeatEffects = TheGlobalData.m_useHeatEffects
    lodInfo.m_useTreeSway = lodInfo.m_useBuildupScaffolds // Borrow same setting. //TheGlobalData->m_useTreeSway;
    lodInfo.m_textureReduction = TheGlobalData.m_textureReductionFactor
    lodInfo.m_useFpsLimit = TheGlobalData.m_useFpsLimit
    lodInfo.m_enableDynamicLOD = TheGlobalData.m_enableDynamicLOD
    lodInfo.m_useTrees = TheGlobalData.m_useTrees
  }

  /** Convert LOD name to an index */
  getStaticGameLODIndex(name: string): StaticGameLODLevel {
    for (let i = 0; i < STATIC_GAME_LOD_COUNT; ++i) {
      if (compareNoCase(name, StaticGameLODNames[i]!) === 0) return i as StaticGameLODLevel
    }

    return STATIC_GAME_LOD_UNKNOWN
  }

  getStaticGameLODLevelName(level: StaticGameLODLevel): string {
    return StaticGameLODNames[level]!
  }

  /**
   * Function which calculates the recommended LOD level for current hardware
   * configuration.
   */
  findStaticLODLevel(): StaticGameLODLevel {
    //Check if we have never done the test on current system
    if (this.m_idealDetailLevel === STATIC_GAME_LOD_UNKNOWN) {
      //search all our presets for matching hardware
      this.m_idealDetailLevel = STATIC_GAME_LOD_LOW

      //get system configuration - only need vide chip type, got rest in ::init().
      const videoChipType = ref(this.m_videoChipType)
      GameLODFile.testMinimumRequirements(videoChipType, null, null, null, null, null, null)
      this.m_videoChipType = videoChipType.value
      if (this.m_videoChipType === ChipsetType.DC_UNKNOWN) this.m_videoChipType = ChipsetType.DC_TNT2 //presume it's at least TNT2 level

      const numMBRam = toInt(this.m_numRAM / (1024 * 1024))

      for (let i: number = STATIC_GAME_LOD_HIGH; i >= STATIC_GAME_LOD_LOW; i--) {
        for (let j = 0; j < this.m_numLevelPresets[i]!; j++) {
          const preset = this.m_lodPresets[i]![j]!
          if (
            this.m_cpuType === preset.m_cpuType &&
            fround(fround(this.m_cpuFreq) / fround(preset.m_mhz)) >= PROFILE_ERROR_LIMIT && //make sure we're within 5% or higher
            this.m_videoChipType >= preset.m_videoType &&
            fround(fround(numMBRam) / fround(preset.m_memory)) >= PROFILE_ERROR_LIMIT
          ) {
            this.m_idealDetailLevel = i as StaticGameLODLevel
            break
          }
        }
        if (this.m_idealDetailLevel >= i) break //we already found a higher level than the remaining presets so no need to keep searching.
      }
      //Save ideal detail level for future usage
      const optionPref = new OptionPreferences()
      optionPref.setAsciiString('IdealStaticGameLOD', this.getStaticGameLODLevelName(this.m_idealDetailLevel))
      if (this.getStaticLODLevel() === STATIC_GAME_LOD_UNKNOWN) optionPref.setAsciiString('StaticGameLOD', this.getStaticGameLODLevelName(this.m_idealDetailLevel)) //save for future usage.
      optionPref.write()
    }

    return this.m_idealDetailLevel
  }

  /** Set all game systems to match the desired LOD level. */
  setStaticLODLevel(level: StaticGameLODLevel): boolean {
    if (!G.TheWritableGlobalData!.m_enableStaticLOD) {
      this.m_currentStaticLOD = STATIC_GAME_LOD_CUSTOM
      return false
    }

    if (level === STATIC_GAME_LOD_UNKNOWN || (level !== STATIC_GAME_LOD_CUSTOM && this.m_currentStaticLOD === level)) return false //level is already applied.  Custom levels are always applied since random options could change.

    this.applyStaticLODLevel(level)
    this.m_currentStaticLOD = level

    return true
  }

  applyStaticLODLevel(level: StaticGameLODLevel): void {
    ///@todo: Still need to implement these settings:
    //	m_sampleCount2D=6;
    //	m_sampleCount3D=24;
    //	m_streamCount=2;
    //	m_useEmissiveNightMaterials=TRUE;

    //save previous info for this level since it may be overwritten by refreshCustomStaticLODLevel().
    const prevLodBackup = new StaticGameLODInfo()
    if (this.m_currentStaticLOD !== STATIC_GAME_LOD_UNKNOWN) prevLodBackup.set(this.m_staticGameLODInfo[this.m_currentStaticLOD]!)

    if (level === STATIC_GAME_LOD_CUSTOM) this.refreshCustomStaticLODLevel() //store current settings into custom preset

    const lodInfo = this.m_staticGameLODInfo[level]!
    const prevLodInfo = prevLodBackup

    let requestedTextureReduction = 0
    let requestedTrees = this.m_memPassed //only use trees if memory requirement passed.
    if (level === STATIC_GAME_LOD_CUSTOM) {
      requestedTextureReduction = lodInfo.m_textureReduction
      requestedTrees = lodInfo.m_useTrees
    } else if (level >= STATIC_GAME_LOD_LOW) {
      //normal non-custom level gets texture reduction based on recommendation
      requestedTextureReduction = this.getRecommendedTextureReduction()
    }

    const TheGlobalData = G.TheWritableGlobalData
    if (TheGlobalData) {
      TheGlobalData.m_maxParticleCount = lodInfo.m_maxParticleCount
      TheGlobalData.m_useShadowVolumes = lodInfo.m_useShadowVolumes
      TheGlobalData.m_useShadowDecals = lodInfo.m_useShadowDecals

      //Check if texture resolution changed.  No need to apply when current is unknown because display will do it
      if (requestedTextureReduction !== this.m_currentTextureReduction) {
        TheGlobalData.m_textureReductionFactor = requestedTextureReduction
        if (G.TheGameClient) G.TheGameClient.adjustLOD(0) //apply the new setting stored in globaldata
      }

      //Check if shadow state changed
      if (this.m_currentStaticLOD === STATIC_GAME_LOD_UNKNOWN || lodInfo.m_useShadowVolumes !== prevLodInfo.m_useShadowVolumes || lodInfo.m_useShadowDecals !== prevLodInfo.m_useShadowDecals) {
        if (G.TheGameClient) {
          G.TheGameClient.releaseShadows() //free all shadows
          G.TheGameClient.allocateShadows() //allocate those shadows that are enabled.
        }
      }

      TheGlobalData.m_useCloudMap = lodInfo.m_useCloudMap
      TheGlobalData.m_useLightMap = lodInfo.m_useLightMap
      TheGlobalData.m_showSoftWaterEdge = lodInfo.m_showSoftWaterEdge
      //Check if shoreline blending mode has changed
      if (this.m_currentStaticLOD === STATIC_GAME_LOD_UNKNOWN || lodInfo.m_showSoftWaterEdge !== prevLodInfo.m_showSoftWaterEdge) {
        if (G.TheTerrainVisual) G.TheTerrainVisual.setShoreLineDetail()
      }

      TheGlobalData.m_maxTankTrackEdges = lodInfo.m_maxTankTrackEdges
      TheGlobalData.m_maxTankTrackOpaqueEdges = lodInfo.m_maxTankTrackOpaqueEdges
      TheGlobalData.m_maxTankTrackFadeDelay = lodInfo.m_maxTankTrackFadeDelay
      TheGlobalData.m_useTreeSway = lodInfo.m_useTreeSway
      TheGlobalData.m_useDrawModuleLOD = !lodInfo.m_useBuildupScaffolds
      TheGlobalData.m_useHeatEffects = lodInfo.m_useHeatEffects
      TheGlobalData.m_enableDynamicLOD = lodInfo.m_enableDynamicLOD
      TheGlobalData.m_useFpsLimit = lodInfo.m_useFpsLimit
      TheGlobalData.m_useTrees = requestedTrees

      if (!this.m_memPassed || this.isReallyLowMHz()) {
        TheGlobalData.m_shellMapOn = false
      }
    }
    if (G.TheTerrainVisual) G.TheTerrainVisual.setTerrainTracksDetail()
  }

  /** Convert LOD name to an index */
  getDynamicGameLODIndex(name: string): DynamicGameLODLevel {
    for (let i = 0; i < DYNAMIC_GAME_LOD_COUNT; ++i) {
      if (compareNoCase(name, DynamicGameLODNames[i]!) === 0) return i as DynamicGameLODLevel
    }

    return DYNAMIC_GAME_LOD_UNKNOWN
  }

  getDynamicGameLODLevelName(level: DynamicGameLODLevel): string {
    return DynamicGameLODNames[level]!
  }

  /** Given an average fps, return the optimal dynamic LOD level that matches this fps. */
  findDynamicLODLevel(averageFPS: number): DynamicGameLODLevel {
    const ifps = toInt(averageFPS) //convert to integer.

    for (let i: number = DYNAMIC_GAME_LOD_VERY_HIGH; i >= DYNAMIC_GAME_LOD_LOW; i--) {
      //check which of the LOD levels matches our fps
      if (this.m_dynamicGameLODInfo[i]!.m_minFPS < ifps) return i as DynamicGameLODLevel
    }
    return DYNAMIC_GAME_LOD_LOW //none of the low levels were slow enough so pick the lowest.
  }

  /** Set all game systems to match the desired LOD level. */
  setDynamicLODLevel(level: DynamicGameLODLevel): boolean {
    if (level === DYNAMIC_GAME_LOD_UNKNOWN || this.m_currentDynamicLOD === level) return false

    this.m_currentDynamicLOD = level

    this.applyDynamicLODLevel(level)

    return true
  }

  applyDynamicLODLevel(level: DynamicGameLODLevel): void {
    this.m_numParticleGenerations = 0
    this.m_dynamicParticleSkipMask = this.m_dynamicGameLODInfo[level]!.m_dynamicParticleSkipMask | 0

    this.m_numDebrisGenerations = 0
    this.m_dynamicDebrisSkipMask = this.m_dynamicGameLODInfo[level]!.m_dynamicDebrisSkipMask | 0

    this.m_slowDeathScale = this.m_dynamicGameLODInfo[level]!.m_slowDeathScale
    this.m_minDynamicParticlePriority = this.m_dynamicGameLODInfo[level]!.m_minDynamicParticlePriority
    this.m_minDynamicParticleSkipPriority = this.m_dynamicGameLODInfo[level]!.m_minDynamicParticleSkipPriority
  }

  /** return the optimal texture reduction for the system. */
  getRecommendedTextureReduction(): number {
    if (this.m_idealDetailLevel === STATIC_GAME_LOD_UNKNOWN) this.findStaticLODLevel() //it was never tested, so test now.

    //if they have < 256 MB, force them to low res textures.
    if (!this.m_memPassed) return this.m_staticGameLODInfo[STATIC_GAME_LOD_LOW]!.m_textureReduction

    return this.m_staticGameLODInfo[this.m_idealDetailLevel]!.m_textureReduction
  }

  /** return texture reduction specified in INI for this game detail. */
  getLevelTextureReduction(level: StaticGameLODLevel): number {
    return this.m_staticGameLODInfo[level]!.m_textureReduction
  }

  didMemPass(): boolean {
    return this.m_memPassed
  }
}

/** INI::parseStaticGameLODDefinition: Parse a description of all the LOD settings for a given detail level */
function parseStaticGameLODDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  if (G.TheGameLODManager) {
    const index = G.TheGameLODManager.getStaticGameLODIndex(name)
    if (index !== STATIC_GAME_LOD_UNKNOWN) {
      const lodInfo = G.TheGameLODManager.m_staticGameLODInfo[index]!

      // parse the ini definition
      ini.initFromINI(lodInfo, TheStaticGameLODFieldParseTable)
    }
  }
}
theTypeTable.StaticGameLOD = parseStaticGameLODDefinition

/** INI::parseStaticGameLODLevel: Parse an LOD level */
export function parseStaticGameLODLevel(ini: INI, instance: unknown, store: Ref<StaticGameLODLevel>, userData: unknown): void {
  const tok = ini.getNextToken()
  for (let i = 0; i < STATIC_GAME_LOD_COUNT; i++) {
    if (stricmp(tok, StaticGameLODNames[i]!) === 0) {
      store.value = i as StaticGameLODLevel
      return
    }
  }

  throw new Error(`INI_INVALID_DATA: invalid GameLODLevel token ${tok} -- expected LOW/MEDIUM/HIGH`)
}

/** INI::parseDynamicGameLODDefinition: Parse a description of all the LOD settings for a given detail level */
function parseDynamicGameLODDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  if (G.TheGameLODManager) {
    const index = G.TheGameLODManager.getDynamicGameLODIndex(name)
    if (index !== DYNAMIC_GAME_LOD_UNKNOWN) {
      const lodInfo = G.TheGameLODManager.m_dynamicGameLODInfo[index]!

      // parse the ini weapon definition
      ini.initFromINI(lodInfo, TheDynamicGameLODFieldParseTable)
    }
  }
}
theTypeTable.DynamicGameLOD = parseDynamicGameLODDefinition

/** INI::parseDynamicGameLODLevel: Parse an LOD level */
export function parseDynamicGameLODLevel(ini: INI, instance: unknown, store: Ref<DynamicGameLODLevel>, userData: unknown): void {
  const tok = ini.getNextToken()
  for (let i = 0; i < DYNAMIC_GAME_LOD_COUNT; i++) {
    if (stricmp(tok, DynamicGameLODNames[i]!) === 0) {
      store.value = i as DynamicGameLODLevel
      return
    }
  }

  throw new Error(`INI_INVALID_DATA: invalid GameLODLevel token ${tok} -- expected LOW/MEDIUM/HIGH`)
}
