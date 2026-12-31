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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/DeployStyleAIUpdate.h. Take this line away when the file is translated.

import { AICommandParms, AIUpdateInterface, AIUpdateModuleData, DeployStateTypes, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class DeployStyleAIUpdateModuleData extends AIUpdateModuleData {
  m_unpackTime: number = 0
  m_packTime: number = 0
  m_resetTurretBeforePacking: boolean = false
  m_turretsFunctionOnlyWhenDeployed: boolean = false
  m_turretsMustCenterBeforePacking: boolean = false
  m_manualDeployAnimations: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('DeployStyleAIUpdateModuleData::buildFieldParse') }
}

export class DeployStyleAIUpdate extends AIUpdateInterface {
  m_state: DeployStateTypes = 0 as DeployStateTypes
  m_frameToWaitForDeploy: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('DeployStyleAIUpdate::DeployStyleAIUpdate') }
  override destroy(): void { return untranslated('DeployStyleAIUpdate::~DeployStyleAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('DeployStyleAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('DeployStyleAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('DeployStyleAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DeployStyleAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('DeployStyleAIUpdate::loadPostProcess') }
  getDeployStyleAIUpdateModuleData(): DeployStyleAIUpdateModuleData | null { return untranslated('DeployStyleAIUpdate::getDeployStyleAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('DeployStyleAIUpdate::friend_newModuleData') }
  override aiDoCommand(parms: AICommandParms | null): void { return untranslated('DeployStyleAIUpdate::aiDoCommand') }
  override isIdle(): boolean { return untranslated('DeployStyleAIUpdate::isIdle') }
  override update(): UpdateSleepTime { return untranslated('DeployStyleAIUpdate::update') }
  getUnpackTime(): number { return untranslated('DeployStyleAIUpdate::getUnpackTime') }
  getPackTime(): number { return untranslated('DeployStyleAIUpdate::getPackTime') }
  doTurretsFunctionOnlyWhenDeployed(): boolean { return untranslated('DeployStyleAIUpdate::doTurretsFunctionOnlyWhenDeployed') }
  doTurretsHaveToCenterBeforePacking(): boolean { return untranslated('DeployStyleAIUpdate::doTurretsHaveToCenterBeforePacking') }
  setMyState(StateID: DeployStateTypes, reverseDeploy?: boolean): void { return untranslated('DeployStyleAIUpdate::setMyState') }
}
