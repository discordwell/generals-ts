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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/RailedTransportAIUpdate.h. Take this line away when the file is translated.

import { AICommandParms, AIUpdateInterface, AIUpdateModuleData, CommandSourceType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class RailedTransportAIUpdateModuleData extends AIUpdateModuleData {
  m_pathPrefixName: string = ''
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('RailedTransportAIUpdateModuleData::buildFieldParse') }
}

export class RailedTransportAIUpdate extends AIUpdateInterface {
  m_inTransit: boolean = false
  m_path_RailedTransportAIUpdate: (RailedTransportAIUpdate_WaypointPathInfo)[] = Array.from({ length: 32 }, () => blank(() => new RailedTransportAIUpdate_WaypointPathInfo()))
  m_numPaths: number = 0
  m_currentPath: number = 0
  m_waypointDataLoaded: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('RailedTransportAIUpdate::RailedTransportAIUpdate') }
  override destroy(): void { return untranslated('RailedTransportAIUpdate::~RailedTransportAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('RailedTransportAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('RailedTransportAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('RailedTransportAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RailedTransportAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('RailedTransportAIUpdate::loadPostProcess') }
  getRailedTransportAIUpdateModuleData(): RailedTransportAIUpdateModuleData | null { return untranslated('RailedTransportAIUpdate::getRailedTransportAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('RailedTransportAIUpdate::friend_newModuleData') }
  override aiDoCommand(parms: AICommandParms | null): void { return untranslated('RailedTransportAIUpdate::aiDoCommand') }
  override update(): UpdateSleepTime { return untranslated('RailedTransportAIUpdate::update') }
  override privateExecuteRailedTransport(cmdSource: CommandSourceType): void { return untranslated('RailedTransportAIUpdate::privateExecuteRailedTransport') }
  override privateEvacuate(exposeStealthUnits: number, cmdSource: CommandSourceType): void { return untranslated('RailedTransportAIUpdate::privateEvacuate') }
  setInTransit(inTransit: boolean): void { return untranslated('RailedTransportAIUpdate::setInTransit') }
  loadWaypointData(): void { return untranslated('RailedTransportAIUpdate::loadWaypointData') }
  pickAndMoveToInitialLocation(): void { return untranslated('RailedTransportAIUpdate::pickAndMoveToInitialLocation') }
}

export class RailedTransportAIUpdate_WaypointPathInfo {
  startWaypointID: number = 0
  endWaypointID: number = 0
}
