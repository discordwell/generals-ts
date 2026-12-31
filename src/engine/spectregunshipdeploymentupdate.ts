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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpectreGunshipDeploymentUpdate.h. Take this line away when the file is translated.

import { CommandButton, CommandOption, Coord3D, DisabledMaskType, GunshipCreateLocType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, ParticleSystemTemplate, RadiusDecalTemplate, ScienceType, SpecialPowerModuleInterface, SpecialPowerTemplate, SpecialPowerUpdateInterface, SpecialPowerUpdateModule, Thing, UpdateSleepTime, Waypoint, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class SpectreGunshipDeploymentUpdateModuleData extends ModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_extraRequiredScience: ScienceType = 0 as ScienceType
  m_howitzerWeaponTemplate: WeaponTemplate | null = null
  m_gunshipTemplateName: string = ''
  m_gattlingTemplateName: string = ''
  m_attackAreaDecalTemplate: RadiusDecalTemplate = blank(() => new RadiusDecalTemplate())
  m_targetingReticleDecalTemplate: RadiusDecalTemplate = blank(() => new RadiusDecalTemplate())
  m_orbitFrames: number = 0
  m_attackAreaRadius: number = 0
  m_targetingReticleRadius: number = 0
  m_gunshipOrbitRadius: number = 0
  m_createLoc: GunshipCreateLocType = 0 as GunshipCreateLocType
  m_gattlingStrafeFXParticleSystem: ParticleSystemTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SpectreGunshipDeploymentUpdateModuleData::buildFieldParse') }
}

export class SpectreGunshipDeploymentUpdate extends SpecialPowerUpdateModule {
  m_specialPowerModule: SpecialPowerModuleInterface | null = null
  m_initialTargetPosition: Coord3D = blank(() => new Coord3D())
  m_gunshipID: ObjectID = 0 as ObjectID
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerUpdateModule>)); untranslated('SpectreGunshipDeploymentUpdate::SpectreGunshipDeploymentUpdate') }
  override destroy(): void { return untranslated('SpectreGunshipDeploymentUpdate::~SpectreGunshipDeploymentUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SpectreGunshipDeploymentUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SpectreGunshipDeploymentUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SpectreGunshipDeploymentUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpectreGunshipDeploymentUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SpectreGunshipDeploymentUpdate::loadPostProcess') }
  getSpectreGunshipDeploymentUpdateModuleData(): SpectreGunshipDeploymentUpdateModuleData | null { return untranslated('SpectreGunshipDeploymentUpdate::getSpectreGunshipDeploymentUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SpectreGunshipDeploymentUpdate::friend_newModuleData') }
  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean { return untranslated('SpectreGunshipDeploymentUpdate::initiateIntentToDoSpecialPower') }
  override isSpecialAbility(): boolean { return untranslated('SpectreGunshipDeploymentUpdate::isSpecialAbility') }
  override isSpecialPower(): boolean { return untranslated('SpectreGunshipDeploymentUpdate::isSpecialPower') }
  override isActive(): boolean { return untranslated('SpectreGunshipDeploymentUpdate::isActive') }
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return untranslated('SpectreGunshipDeploymentUpdate::getSpecialPowerUpdateInterface') }
  override getCommandOption(): CommandOption { return untranslated('SpectreGunshipDeploymentUpdate::getCommandOption') }
  override isPowerCurrentlyInUse(command?: CommandButton | null): boolean { return untranslated('SpectreGunshipDeploymentUpdate::isPowerCurrentlyInUse') }
  override getExtraRequiredScience(): ScienceType { return untranslated('SpectreGunshipDeploymentUpdate::getExtraRequiredScience') }
  override onObjectCreated(): void { return untranslated('SpectreGunshipDeploymentUpdate::onObjectCreated') }
  override update(): UpdateSleepTime { return untranslated('SpectreGunshipDeploymentUpdate::update') }
  cleanUp(): void { return untranslated('SpectreGunshipDeploymentUpdate::cleanUp') }
  override doesSpecialPowerHaveOverridableDestinationActive(): boolean { return untranslated('SpectreGunshipDeploymentUpdate::doesSpecialPowerHaveOverridableDestinationActive') }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return untranslated('SpectreGunshipDeploymentUpdate::doesSpecialPowerHaveOverridableDestination') }
  override setSpecialPowerOverridableDestination(loc: Coord3D | null): void { return untranslated('SpectreGunshipDeploymentUpdate::setSpecialPowerOverridableDestination') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('SpectreGunshipDeploymentUpdate::getDisabledTypesToProcess') }
}
