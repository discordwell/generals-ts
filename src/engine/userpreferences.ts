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

// Translated to TypeScript and changed: UserPreferences.cpp, UserPreferences.h, and the class OptionPreferences of OptionsMenu.cpp.
//
// The file comes from TheFileSystem and not from fopen(). LANPreferences belongs to LanLobbyMenu.cpp.

import {
  File_access, G, GameDifficulty, MAX_HW_PROVIDERS, Money, type Ref, StaticGameLODLevel, atof, atoi, compareNoCase, format, nextToken, ref, toLower, trim, untranslated,
} from './all.ts'

const fround = Math.fround

const intAsStr = (val: number): string => format('%d', val)
const boolAsStr = (val: boolean): string => format('%d', val)
const realAsStr = (val: number): string => format('%g', val)

const LINE_LEN = 2048

/** A std::map: whoever walks it sorts the keys. */
export class UserPreferences extends Map<string, string> {
  m_filename: string = ''

  constructor() { super() }
  destroy(): void {}

  load(fname: string): boolean {
    this.m_filename = G.TheWritableGlobalData!.getPath_UserData()
    this.m_filename += fname

    const fp = G.TheFileSystem!.openFile(this.m_filename, File_access.READ | File_access.TEXT)
    if (fp) {
      const bytes = fp.readEntireAndClose()
      for (let start = 0, end = 0; start < bytes.length; start = end) {
        // fgets: a line that is longer than the buffer goes on as the next one.
        end = Math.min(bytes.indexOf(10, start) + 1 || bytes.length, start + LINE_LEN - 1)
        const buf = String.fromCharCode(...bytes.subarray(start, end)).split('\0')[0]!

        const line = ref(trim(buf))
        const key = ref('')
        nextToken(line, key, '=')
        let val = line.value.slice(1)

        key.value = trim(key.value)
        val = trim(val)

        if (key.value === '' || val === '') continue

        this.set(key.value, val)
      }
      return true
    }
    return false
  }

  write(): boolean {
    if (this.m_filename === '') return false

    const fp = G.TheFileSystem!.openFile(this.m_filename, File_access.WRITE | File_access.CREATE | File_access.TEXT)
    if (fp) {
      let text = ''
      for (const key of [...this.keys()].sort()) text += `${key} = ${this.get(key)!}\n`
      fp.write(Uint8Array.from(text, c => c.charCodeAt(0)), text.length)
      fp.close()
      return true
    }
    return false
  }

  getBool(key: string, defaultValue: boolean): boolean {
    let val = this.getAsciiString(key, '')
    if (val === '') return defaultValue

    val = toLower(val)
    return val === '1' || val === 't' || val === 'true' || val === 'y' || val === 'yes' || val === 'ok'
  }

  getReal(key: string, defaultValue: number): number {
    const val = this.getAsciiString(key, '')
    if (val === '') return defaultValue

    return Math.fround(atof(val))
  }

  getInt(key: string, defaultValue: number): number {
    const val = this.getAsciiString(key, '')
    if (val === '') return defaultValue

    return atoi(val)
  }

  getAsciiString(key: string, defaultValue: string): string {
    const it = this.get(key)
    if (it === undefined) return defaultValue

    return it
  }

  setBool(key: string, val: boolean): void { this.set(key, boolAsStr(val)) }
  setReal(key: string, val: number): void { this.set(key, realAsStr(val)) }
  setInt(key: string, val: number): void { this.set(key, intAsStr(val)) }
  setAsciiString(key: string, val: string): void { this.set(key, val) }
}

/** OptionsMenu.cpp. What the player has set in the menu of options, in Options.ini. */
export class OptionPreferences extends UserPreferences {
  constructor() {
    super()
    // note, the superclass will put this in the right dir automatically, this is just a leaf name
    this.load('Options.ini')
  }

  private isYes(key: string, otherwise: boolean): boolean {
    const it = this.get(key)
    if (it === undefined) return otherwise

    return compareNoCase(it, 'yes') === 0
  }

  private volume(key: string, otherwise: () => number): number {
    const it = this.get(key)
    if (it === undefined) return otherwise()

    const volume = fround(atof(it))
    return volume < 0 ? 0 : volume
  }

  /** The C++ looks for the address among those of this machine (IPEnumeration). Here it knows none. As there, a key that is missing comes into being. */
  private address(key: string): number {
    if (!this.has(key)) this.set(key, '')
    return G.TheWritableGlobalData!.m_defaultIP
  }

  getCampaignDifficulty(): number {
    const it = this.get('CampaignDifficulty')
    if (it === undefined) return G.TheScriptEngine!.getGlobalDifficulty()

    let factor = atoi(it)
    if (factor < GameDifficulty.DIFFICULTY_EASY) factor = GameDifficulty.DIFFICULTY_EASY
    if (factor > GameDifficulty.DIFFICULTY_HARD) factor = GameDifficulty.DIFFICULTY_HARD

    return factor
  }

  setCampaignDifficulty(diff: number): void { this.set('CampaignDifficulty', format('%d', diff)) }

  getLANIPAddress(): number { return this.address('IPAddress') }
  setLANIPAddress(IP: string): void { this.set('IPAddress', IP) }
  setLANIPAddress_UnsignedInt(IP: number): void { this.set('IPAddress', format('%d.%d.%d.%d', IP >>> 24, (IP >> 16) & 255, (IP >> 8) & 255, IP & 255)) }

  getOnlineIPAddress(): number { return this.address('GameSpyIPAddress') }
  setOnlineIPAddress(IP: string): void { this.set('GameSpyIPAddress', IP) }
  setOnlineIPAddress_UnsignedInt(IP: number): void { this.set('GameSpyIPAddress', format('%d.%d.%d.%d', IP >>> 24, (IP >> 16) & 255, (IP >> 8) & 255, IP & 255)) }

  getAlternateMouseModeEnabled(): boolean { return this.isYes('UseAlternateMouse', G.TheWritableGlobalData!.m_useAlternateMouse) }
  getRetaliationModeEnabled(): boolean { return this.isYes('Retaliation', G.TheWritableGlobalData!.m_clientRetaliationModeEnabled) }
  getDoubleClickAttackMoveEnabled(): boolean { return this.isYes('UseDoubleClickAttackMove', G.TheWritableGlobalData!.m_doubleClickAttackMove) }

  getScrollFactor(): number {
    const it = this.get('ScrollFactor')
    if (it === undefined) return G.TheWritableGlobalData!.m_keyboardDefaultScrollFactor

    let factor = atoi(it)
    if (factor < 0) factor = 0
    if (factor > 100) factor = 100

    return fround(factor / 100)
  }

  usesSystemMapDir(): boolean { return this.isYes('UseSystemMapDir', true) }
  saveCameraInReplays(): boolean { return this.isYes('SaveCameraInReplays', true) }
  useCameraInReplays(): boolean { return this.isYes('UseCameraInReplays', true) }

  getIdealStaticGameDetail(): number {
    const it = this.get('IdealStaticGameLOD')
    if (it === undefined) return StaticGameLODLevel.STATIC_GAME_LOD_UNKNOWN

    return G.TheGameLODManager!.getStaticGameLODIndex(it)
  }

  getStaticGameDetail(): number {
    const it = this.get('StaticGameLOD')
    if (it === undefined) return G.TheGameLODManager!.getStaticLODLevel()

    return G.TheGameLODManager!.getStaticGameLODIndex(it)
  }

  getSendDelay(): boolean { return this.isYes('SendDelay', G.TheWritableGlobalData!.m_firewallSendDelay) }

  getFirewallBehavior(): number {
    const it = this.get('FirewallBehavior')
    if (it === undefined) return G.TheWritableGlobalData!.m_firewallBehavior | 0

    const behavior = atoi(it)
    return behavior < 0 ? 0 : behavior
  }

  /** a Short */
  getFirewallPortAllocationDelta(): number {
    const it = this.get('FirewallPortAllocationDelta')
    if (it === undefined) return G.TheWritableGlobalData!.m_firewallPortAllocationDelta

    return (atoi(it) << 16) >> 16
  }

  /** an UnsignedShort */
  getFirewallPortOverride(): number {
    const it = this.get('FirewallPortOverride')
    if (it === undefined) return G.TheWritableGlobalData!.m_firewallPortOverride & 0xffff

    const override = atoi(it)
    return override < 0 || override > 65535 ? 0 : override
  }

  getFirewallNeedToRefresh(): boolean {
    const it = this.get('FirewallNeedToRefresh')
    if (it === undefined) return false

    return compareNoCase(it, 'TRUE') === 0
  }

  getPreferred3DProvider(): string {
    const it = this.get('3DAudioProvider')
    if (it === undefined) return G.TheAudio!.getAudioSettings()!.m_preferred3DProvider[MAX_HW_PROVIDERS]!
    return it
  }

  getSpeakerType(): string {
    const it = this.get('SpeakerType')
    if (it === undefined) return G.TheAudio!.translateUnsignedIntToSpeakerType(G.TheAudio!.getAudioSettings()!.m_defaultSpeakerType2D)
    return it
  }

  getSoundVolume(): number {
    return this.volume('SFXVolume', () => {
      const settings = G.TheAudio!.getAudioSettings()!
      const relative = settings.m_relative2DVolume
      if (relative < 0) {
        const scale = fround(1 + relative)
        return fround(fround(settings.m_defaultSoundVolume * 100) * scale)
      }
      return fround(settings.m_defaultSoundVolume * 100)
    })
  }

  get3DSoundVolume(): number {
    return this.volume('SFX3DVolume', () => {
      const settings = G.TheAudio!.getAudioSettings()!
      const relative = settings.m_relative2DVolume
      if (relative > 0) {
        const scale = fround(1 - relative)
        return fround(fround(settings.m_default3DSoundVolume * 100) * scale)
      }
      return fround(settings.m_default3DSoundVolume * 100)
    })
  }

  getSpeechVolume(): number { return this.volume('VoiceVolume', () => fround(G.TheAudio!.getAudioSettings()!.m_defaultSpeechVolume * 100)) }
  getMusicVolume(): number { return this.volume('MusicVolume', () => fround(G.TheAudio!.getAudioSettings()!.m_defaultMusicVolume * 100)) }

  getCloudShadowsEnabled(): boolean { return this.isYes('UseCloudMap', G.TheWritableGlobalData!.m_useCloudMap) }
  getLightmapEnabled(): boolean { return this.isYes('UseLightMap', G.TheWritableGlobalData!.m_useLightMap) }
  getSmoothWaterEnabled(): boolean { return this.isYes('ShowSoftWaterEdge', G.TheWritableGlobalData!.m_showSoftWaterEdge) }
  getTreesEnabled(): boolean { return this.isYes('ShowTrees', G.TheWritableGlobalData!.m_useTrees) }

  getExtraAnimationsDisabled(): boolean {
    if (!this.has('ExtraAnimations')) return G.TheWritableGlobalData!.m_useDrawModuleLOD

    return !this.isYes('ExtraAnimations', false) // we are enabling extra animations, so disabled LOD
  }

  getUseHeatEffects(): boolean { return this.isYes('HeatEffects', G.TheWritableGlobalData!.m_useHeatEffects) }
  getDynamicLODEnabled(): boolean { return this.isYes('DynamicLOD', G.TheWritableGlobalData!.m_enableDynamicLOD) }
  getFPSLimitEnabled(): boolean { return this.isYes('FPSLimit', G.TheWritableGlobalData!.m_useFpsLimit) }
  get3DShadowsEnabled(): boolean { return this.isYes('UseShadowVolumes', G.TheWritableGlobalData!.m_useShadowVolumes) }
  get2DShadowsEnabled(): boolean { return this.isYes('UseShadowDecals', G.TheWritableGlobalData!.m_useShadowDecals) }
  getBuildingOcclusionEnabled(): boolean { return this.isYes('BuildingOcclusion', G.TheWritableGlobalData!.m_enableBehindBuildingMarkers) }

  getParticleCap(): number {
    const it = this.get('MaxParticleCount')
    if (it === undefined) return G.TheWritableGlobalData!.m_maxParticleCount

    const factor = atoi(it)
    return factor < 100 ? 100 : factor // clamp to at least 100 particles.
  }

  getTextureReduction(): number {
    const it = this.get('TextureReduction')
    if (it === undefined) return -1 // unknown texture reduction

    const factor = atoi(it)
    return factor > 2 ? 2 : factor // clamp it.
  }

  getGammaValue(): number {
    const it = this.get('Gamma')
    if (it === undefined) return 50

    return fround(atoi(it))
  }

  getResolution(xres: Ref<number> | null, yres: Ref<number> | null): void {
    xres!.value = G.TheWritableGlobalData!.m_xResolution
    yres!.value = G.TheWritableGlobalData!.m_yResolution

    const it = this.get('Resolution')
    if (it === undefined) return

    // sscanf(it, "%d%d")
    const selected = /^[\t-\r ]*([+-]?[0-9]+)(?![0-9])[\t-\r ]*([+-]?[0-9]+)/.exec(it)
    if (selected === null) return

    xres!.value = atoi(selected[1]!)
    yres!.value = atoi(selected[2]!)
  }
}

export class LANPreferences extends UserPreferences {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UserPreferences>));  }
  override destroy(): void { return untranslated('LANPreferences::~LANPreferences') }
  getUserName(): string { return untranslated('LANPreferences::getUserName') }
  getPreferredFaction(): number { return untranslated('LANPreferences::getPreferredFaction') }
  getPreferredColor(): number { return untranslated('LANPreferences::getPreferredColor') }
  getPreferredMap(): string { return untranslated('LANPreferences::getPreferredMap') }
  usesSystemMapDir(): boolean { return untranslated('LANPreferences::usesSystemMapDir') }
  getNumRemoteIPs(): number { return untranslated('LANPreferences::getNumRemoteIPs') }
  getRemoteIPEntry(i: number): string { return untranslated('LANPreferences::getRemoteIPEntry') }
  getSuperweaponRestricted(): boolean { return untranslated('LANPreferences::getSuperweaponRestricted') }
  getStartingCash(): Money { return untranslated('LANPreferences::getStartingCash') }
  setSuperweaponRestricted(superweaponRestricted: boolean): void { return untranslated('LANPreferences::setSuperweaponRestricted') }
  setStartingCash(startingCash: Money): void { return untranslated('LANPreferences::setStartingCash') }
}
