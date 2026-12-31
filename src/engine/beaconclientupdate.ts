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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Module/BeaconClientUpdate.h. Take this line away when the file is translated.

import { ClientUpdateModule, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ParticleSystem, Thing, Xfer, untranslated } from './all.ts'

export class BeaconClientUpdateModuleData {
  m_framesBetweenRadarPulses: number = 0
  m_radarPulseDuration: number = 0
  constructor() {  }
  destroy(): void { return untranslated('BeaconClientUpdateModuleData::~BeaconClientUpdateModuleData') }
  static buildFieldParse(p: MultiIniFieldParse): void { return untranslated('BeaconClientUpdateModuleData::buildFieldParse') }
}

export class BeaconClientUpdate extends ClientUpdateModule {
  m_particleSystemID: ParticleSystem = null as unknown as ParticleSystem
  m_lastRadarPulse: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof ClientUpdateModule>)); untranslated('BeaconClientUpdate::BeaconClientUpdate') }
  override destroy(): void { return untranslated('BeaconClientUpdate::~BeaconClientUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('BeaconClientUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('BeaconClientUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('BeaconClientUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BeaconClientUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('BeaconClientUpdate::loadPostProcess') }
  getBeaconClientUpdateModuleData(): BeaconClientUpdateModuleData | null { return untranslated('BeaconClientUpdate::getBeaconClientUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('BeaconClientUpdate::friend_newModuleData') }
  override clientUpdate(): void { return untranslated('BeaconClientUpdate::clientUpdate') }
  hideBeacon(): void { return untranslated('BeaconClientUpdate::hideBeacon') }
}
