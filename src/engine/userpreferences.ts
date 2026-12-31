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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/UserPreferences.h. Take this line away when the file is translated.

import { Money, type Ref, type UnsignedInt, untranslated } from './all.ts'

export class UserPreferences {
  m_filename: string = ''
  constructor() {  }
  destroy(): void { return untranslated('UserPreferences::~UserPreferences') }
  load(fname: string): boolean { return untranslated('UserPreferences::load') }
  write(): boolean { return untranslated('UserPreferences::write') }
  getBool(key: string, defaultValue: boolean): boolean { return untranslated('UserPreferences::getBool') }
  getReal(key: string, defaultValue: number): number { return untranslated('UserPreferences::getReal') }
  getInt(key: string, defaultValue: number): number { return untranslated('UserPreferences::getInt') }
  getAsciiString(key: string, defaultValue: string): string { return untranslated('UserPreferences::getAsciiString') }
  setBool(key: string, val: boolean): void { return untranslated('UserPreferences::setBool') }
  setReal(key: string, val: number): void { return untranslated('UserPreferences::setReal') }
  setInt(key: string, val: number): void { return untranslated('UserPreferences::setInt') }
  setAsciiString(key: string, val: string): void { return untranslated('UserPreferences::setAsciiString') }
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
