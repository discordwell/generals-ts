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

// Translated to TypeScript and changed: UserPreferences.cpp, UserPreferences.h, the class OptionPreferences of OptionsMenu.cpp and the class LANPreferences of LanLobbyMenu.cpp.
//
// The file comes from TheFileSystem and not from fopen().

import {
  File_access, G, GameDifficulty, MAX_HW_PROVIDERS, Money, PLAYERTEMPLATE_MIN, PLAYERTEMPLATE_OBSERVER, PLAYERTEMPLATE_RANDOM, QuotedPrintableToAsciiString, QuotedPrintableToUnicodeString,
  RULES_LARGE_BATTLES, RULES_ORIGINAL,
  type Ref, StaticGameLODLevel, atof, atoi, compareNoCase, format, getDefaultMap, isValidMap, nextToken, readProRules, ref, strtoul, toLower, trim, USUAL_REACH, withinReach,
} from './all.ts'
import { THEN, type Waiting } from '../net/protocol.ts'

const fround = Math.fround

const intAsStr = (val: number): string => format('%d', val)
const boolAsStr = (val: boolean): string => format('%d', val)

const LINE_LEN = 2048

const superweaponRestrictionKey = 'SuperweaponRestrict'
const startingCashKey = 'StartingCash'
/** The original does not know it, and passes over it. */
const rulesKey = 'Rules'
const proRulesKey = 'ProRules'
const reachKey = 'CameraReach'

/** A std::map: whoever walks it sorts the keys. */
export class UserPreferences extends Map<string, string> {
  m_filename: string = ''

  destroy(): void {}

  load(fname: string): boolean {
    this.m_filename = G.TheWritableGlobalData!.getPath_UserData()
    this.m_filename += fname

    const fp = G.TheFileSystem!.openFile(this.m_filename, File_access.READ | File_access.TEXT)
    if (fp) {
      const bytes = fp.readEntireAndClose()
      for (let start = 0, end = 0; start < bytes.length; start = end) {
        // fgets: a line that is longer than the buffer goes on as the next one.
        const piece = bytes.subarray(start, start + LINE_LEN - 1)
        end = start + (piece.indexOf(10) + 1 || piece.length)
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

/** What the preferences of a skirmish and of a game against others have in common. Both files of the C++ have it. */
export class GameOptionsPreferences extends UserPreferences {
  getUserName(): string {
    const it = this.get('UserName')
    const ret = it === undefined ? '' : trim(QuotedPrintableToUnicodeString(it))
    // The C++ gives the name of the computer, which a page cannot learn: the menu's own text for a player without a name stands for it.
    return ret || G.TheGameText!.fetch('GUI:Player')
  }

  getPreferredColor(): number {
    const it = this.get('Color')
    if (it === undefined) return -1

    let ret = atoi(it)
    if (ret < -1 || ret >= G.TheMultiplayerSettings!.getNumColors()) ret = -1

    return ret
  }

  getPreferredFaction(): number {
    const it = this.get('PlayerTemplate')
    if (it === undefined) return PLAYERTEMPLATE_RANDOM

    let ret = atoi(it)
    if (ret < PLAYERTEMPLATE_MIN || ret >= G.ThePlayerTemplateStore!.getPlayerTemplateCount()) ret = PLAYERTEMPLATE_RANDOM

    if (ret >= 0) {
      const fac = G.ThePlayerTemplateStore!.getNthPlayerTemplate(ret)
      if (!fac) ret = PLAYERTEMPLATE_RANDOM
      else if (fac.getStartingBuilding() === '') ret = PLAYERTEMPLATE_RANDOM
    }

    return ret
  }

  getPreferredMap(): string {
    const it = this.get('Map')
    if (it === undefined) return getDefaultMap(true)

    // write() of a skirmish does not encode the name, so one with an underscore may come out as another.
    const ret = trim(QuotedPrintableToAsciiString(it))
    if (ret === '' || !isValidMap(ret, true)) return getDefaultMap(true)

    return ret
  }

  getSuperweaponRestricted(): boolean {
    const it = this.get(superweaponRestrictionKey)
    if (it === undefined) return false

    return compareNoCase(it, 'yes') === 0
  }

  setSuperweaponRestricted(superweaponRestricted: boolean): void {
    this.set(superweaponRestrictionKey, superweaponRestricted ? 'Yes' : 'No')
  }

  getStartingCash(): Money {
    const it = this.get(startingCashKey)
    if (it === undefined) return new Money().set(G.TheMultiplayerSettings!.getDefaultStartingMoney())

    const money = new Money()
    money.deposit(strtoul(it), false)

    return money
  }

  setStartingCash(startingCash: Money): void {
    this.set(startingCashKey, format('%d', startingCash.countMoney()))
  }

  /** Large battles, unless the player has chosen otherwise. */
  getRules(): number {
    return this.getInt(rulesKey, RULES_LARGE_BATTLES) === RULES_ORIGINAL ? RULES_ORIGINAL : RULES_LARGE_BATTLES
  }

  setRules(rules: number): void {
    this.setInt(rulesKey, rules)
  }

  getProRules(): string {
    const text = this.get(proRulesKey) ?? ''
    return readProRules(text) === null ? '' : text
  }

  setProRules(proRules: string): void {
    this.set(proRulesKey, proRules)
  }

  getReach(): number {
    return withinReach(this.getInt(reachKey, USUAL_REACH))
  }

  setReach(reach: number): void {
    this.setInt(reachKey, reach)
  }
}

/** LanLobbyMenu.cpp, without the addresses of the menu for a direct connection. */
export class LANPreferences extends GameOptionsPreferences {
  constructor() {
    super()
    // note, the superclass will put this in the right dir automatically, this is just a leaf name
    this.load('Network.ini')
  }

  override getPreferredFaction(): number {
    const ret = super.getPreferredFaction()
    return ret === PLAYERTEMPLATE_OBSERVER ? PLAYERTEMPLATE_RANDOM : ret
  }

  usesSystemMapDir(): boolean {
    const it = this.get('UseSystemMapDir')
    return it === undefined || compareNoCase(it, 'yes') === 0
  }

  /** How long everybody waits for whoever is gone in a room of this player, or null: the usual. */
  getWaiting(): Waiting | null {
    const [, each, inAll, word] = /^(\d{1,3}) (\d{1,4}) (\w+)$/.exec(this.get('Waiting') ?? '') ?? []
    const then = THEN.find(name => name === word)
    return then ? { each: Number(each), inAll: Math.min(3600, Number(inAll)), then } : null
  }
  setWaiting(wait: Waiting | null): void {
    this.set('Waiting', wait ? `${wait.each} ${wait.inAll} ${wait.then}` : '')
  }

  /** So many seconds late is a game for those who watch it in a room of this player, or null: nobody may. */
  getWatchDelay(): number | null {
    return this.get('WatchDelay') === 'off' ? null : Math.max(0, Math.min(3600, this.getInt('WatchDelay', 0)))
  }
  setWatchDelay(seconds: number | null): void {
    this.set('WatchDelay', seconds === null ? 'off' : String(seconds))
  }

  /** So many can play in a room of this player, or as many as the map has starts: Infinity. */
  getPreferredSeats(): number { return this.getInt('Seats', 0) || Infinity }
  setPreferredSeats(most: number): void { this.set('Seats', most === Infinity ? '' : String(most)) }
}
