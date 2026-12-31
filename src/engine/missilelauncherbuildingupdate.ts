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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/MissileLauncherBuildingUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, CommandButton, CommandOption, Coord3D, FXList, INI, MissileLauncherBuildingUpdate_DoorStateType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, SpecialPowerModuleInterface, SpecialPowerTemplate, SpecialPowerUpdateInterface, SpecialPowerUpdateModule, Thing, UpdateModuleData, UpdateSleepTime, Waypoint, Xfer, untranslated } from './all.ts'

export class MissileLauncherBuildingUpdateModuleData extends UpdateModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_doorOpenTime: number = 0
  m_doorWaitOpenTime: number = 0
  m_doorClosingTime: number = 0
  m_openingFX: FXList | null = null
  m_openFX: FXList | null = null
  m_waitingToCloseFX: FXList | null = null
  m_closingFX: FXList | null = null
  m_closedFX: FXList | null = null
  m_openIdleAudio: AudioEventRTS = null as unknown as AudioEventRTS
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('MissileLauncherBuildingUpdateModuleData::buildFieldParse') }
}

export class MissileLauncherBuildingUpdate extends SpecialPowerUpdateModule {
  m_specialPowerModule: SpecialPowerModuleInterface | null = null
  m_doorState: MissileLauncherBuildingUpdate_DoorStateType = 0 as MissileLauncherBuildingUpdate_DoorStateType
  m_timeoutState: MissileLauncherBuildingUpdate_DoorStateType = 0 as MissileLauncherBuildingUpdate_DoorStateType
  m_timeoutFrame: number = 0
  m_openIdleAudio: AudioEventRTS = null as unknown as AudioEventRTS
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerUpdateModule>)); untranslated('MissileLauncherBuildingUpdate::MissileLauncherBuildingUpdate') }
  override destroy(): void { return untranslated('MissileLauncherBuildingUpdate::~MissileLauncherBuildingUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('MissileLauncherBuildingUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('MissileLauncherBuildingUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('MissileLauncherBuildingUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('MissileLauncherBuildingUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('MissileLauncherBuildingUpdate::loadPostProcess') }
  getMissileLauncherBuildingUpdateModuleData(): MissileLauncherBuildingUpdateModuleData | null { return untranslated('MissileLauncherBuildingUpdate::getMissileLauncherBuildingUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('MissileLauncherBuildingUpdate::friend_newModuleData') }
  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean { return untranslated('MissileLauncherBuildingUpdate::initiateIntentToDoSpecialPower') }
  override isSpecialAbility(): boolean { return untranslated('MissileLauncherBuildingUpdate::isSpecialAbility') }
  override isSpecialPower(): boolean { return untranslated('MissileLauncherBuildingUpdate::isSpecialPower') }
  override isActive(): boolean { return untranslated('MissileLauncherBuildingUpdate::isActive') }
  getTemplate(): SpecialPowerTemplate | null { return untranslated('MissileLauncherBuildingUpdate::getTemplate') }
  override doesSpecialPowerHaveOverridableDestinationActive(): boolean { return untranslated('MissileLauncherBuildingUpdate::doesSpecialPowerHaveOverridableDestinationActive') }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return untranslated('MissileLauncherBuildingUpdate::doesSpecialPowerHaveOverridableDestination') }
  override setSpecialPowerOverridableDestination(loc: Coord3D | null): void { return untranslated('MissileLauncherBuildingUpdate::setSpecialPowerOverridableDestination') }
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return untranslated('MissileLauncherBuildingUpdate::getSpecialPowerUpdateInterface') }
  override getCommandOption(): CommandOption { return untranslated('MissileLauncherBuildingUpdate::getCommandOption') }
  override update(): UpdateSleepTime { return untranslated('MissileLauncherBuildingUpdate::update') }
  override isPowerCurrentlyInUse(command?: CommandButton | null): boolean { return untranslated('MissileLauncherBuildingUpdate::isPowerCurrentlyInUse') }
  switchToState(dst: MissileLauncherBuildingUpdate_DoorStateType): void { return untranslated('MissileLauncherBuildingUpdate::switchToState') }
}
