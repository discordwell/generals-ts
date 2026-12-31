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

// Translated to TypeScript and changed: UserPreferences.cpp and UserPreferences.h.
//
// The file comes from TheFileSystem and not from fopen(). OptionPreferences belongs to OptionsMenu.cpp and LANPreferences to LanLobbyMenu.cpp.

import { File_access, G, Money, type Ref, atof, atoi, format, nextToken, ref, toLower, trim, untranslated } from './all.ts'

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

export class OptionPreferences extends UserPreferences {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UserPreferences>));  }
  override destroy(): void { return untranslated('OptionPreferences::~OptionPreferences') }
  getLANIPAddress(): number { return untranslated('OptionPreferences::getLANIPAddress') }
  getOnlineIPAddress(): number { return untranslated('OptionPreferences::getOnlineIPAddress') }
  setLANIPAddress(IP: string): void { return untranslated('OptionPreferences::setLANIPAddress') }
  setOnlineIPAddress(IP: string): void { return untranslated('OptionPreferences::setOnlineIPAddress') }
  setLANIPAddress_UnsignedInt(IP: number): void { return untranslated('OptionPreferences::setLANIPAddress(UnsignedInt)') }
  setOnlineIPAddress_UnsignedInt(IP: number): void { return untranslated('OptionPreferences::setOnlineIPAddress(UnsignedInt)') }
  getAlternateMouseModeEnabled(): boolean { return untranslated('OptionPreferences::getAlternateMouseModeEnabled') }
  getRetaliationModeEnabled(): boolean { return untranslated('OptionPreferences::getRetaliationModeEnabled') }
  getDoubleClickAttackMoveEnabled(): boolean { return untranslated('OptionPreferences::getDoubleClickAttackMoveEnabled') }
  getScrollFactor(): number { return untranslated('OptionPreferences::getScrollFactor') }
  getSendDelay(): boolean { return untranslated('OptionPreferences::getSendDelay') }
  getFirewallBehavior(): number { return untranslated('OptionPreferences::getFirewallBehavior') }
  getFirewallPortAllocationDelta(): number { return untranslated('OptionPreferences::getFirewallPortAllocationDelta') }
  getFirewallPortOverride(): number { return untranslated('OptionPreferences::getFirewallPortOverride') }
  getFirewallNeedToRefresh(): boolean { return untranslated('OptionPreferences::getFirewallNeedToRefresh') }
  usesSystemMapDir(): boolean { return untranslated('OptionPreferences::usesSystemMapDir') }
  getPreferred3DProvider(): string { return untranslated('OptionPreferences::getPreferred3DProvider') }
  getSpeakerType(): string { return untranslated('OptionPreferences::getSpeakerType') }
  getSoundVolume(): number { return untranslated('OptionPreferences::getSoundVolume') }
  get3DSoundVolume(): number { return untranslated('OptionPreferences::get3DSoundVolume') }
  getSpeechVolume(): number { return untranslated('OptionPreferences::getSpeechVolume') }
  getMusicVolume(): number { return untranslated('OptionPreferences::getMusicVolume') }
  saveCameraInReplays(): boolean { return untranslated('OptionPreferences::saveCameraInReplays') }
  useCameraInReplays(): boolean { return untranslated('OptionPreferences::useCameraInReplays') }
  getStaticGameDetail(): number { return untranslated('OptionPreferences::getStaticGameDetail') }
  getIdealStaticGameDetail(): number { return untranslated('OptionPreferences::getIdealStaticGameDetail') }
  getGammaValue(): number { return untranslated('OptionPreferences::getGammaValue') }
  getTextureReduction(): number { return untranslated('OptionPreferences::getTextureReduction') }
  getResolution(xres: Ref<number> | null, yres: Ref<number> | null): void { return untranslated('OptionPreferences::getResolution') }
  get3DShadowsEnabled(): boolean { return untranslated('OptionPreferences::get3DShadowsEnabled') }
  get2DShadowsEnabled(): boolean { return untranslated('OptionPreferences::get2DShadowsEnabled') }
  getCloudShadowsEnabled(): boolean { return untranslated('OptionPreferences::getCloudShadowsEnabled') }
  getLightmapEnabled(): boolean { return untranslated('OptionPreferences::getLightmapEnabled') }
  getSmoothWaterEnabled(): boolean { return untranslated('OptionPreferences::getSmoothWaterEnabled') }
  getTreesEnabled(): boolean { return untranslated('OptionPreferences::getTreesEnabled') }
  getExtraAnimationsDisabled(): boolean { return untranslated('OptionPreferences::getExtraAnimationsDisabled') }
  getUseHeatEffects(): boolean { return untranslated('OptionPreferences::getUseHeatEffects') }
  getDynamicLODEnabled(): boolean { return untranslated('OptionPreferences::getDynamicLODEnabled') }
  getFPSLimitEnabled(): boolean { return untranslated('OptionPreferences::getFPSLimitEnabled') }
  getNoDynamicLODEnabled(): boolean { return untranslated('OptionPreferences::getNoDynamicLODEnabled') }
  getBuildingOcclusionEnabled(): boolean { return untranslated('OptionPreferences::getBuildingOcclusionEnabled') }
  getParticleCap(): number { return untranslated('OptionPreferences::getParticleCap') }
  getCampaignDifficulty(): number { return untranslated('OptionPreferences::getCampaignDifficulty') }
  setCampaignDifficulty(diff: number): void { return untranslated('OptionPreferences::setCampaignDifficulty') }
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
