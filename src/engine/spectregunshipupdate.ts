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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpectreGunshipUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, CommandButton, CommandOption, Coord3D, DisabledMaskType, GunshipStatus, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, ParticleSystemTemplate, RadiusDecal, RadiusDecalTemplate, SpecialPowerModuleInterface, SpecialPowerTemplate, SpecialPowerUpdateInterface, SpecialPowerUpdateModule, Thing, UpdateSleepTime, Waypoint, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class SpectreGunshipUpdateModuleData extends ModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_howitzerWeaponTemplate: WeaponTemplate | null = null
  m_gattlingTemplateName: string = ''
  m_attackAreaDecalTemplate: RadiusDecalTemplate = blank(() => new RadiusDecalTemplate())
  m_targetingReticleDecalTemplate: RadiusDecalTemplate = blank(() => new RadiusDecalTemplate())
  m_orbitFrames: number = 0
  m_howitzerFiringRate: number = 0
  m_howitzerFollowLag: number = 0
  m_attackAreaRadius: number = 0
  m_targetingReticleRadius: number = 0
  m_gunshipOrbitRadius: number = 0
  m_strafingIncrement: number = 0
  m_orbitInsertionSlope: number = 0
  m_randomOffsetForHowitzer: number = 0
  m_gattlingStrafeFXParticleSystem: ParticleSystemTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SpectreGunshipUpdateModuleData::buildFieldParse') }
}

export class SpectreGunshipUpdate extends SpecialPowerUpdateModule {
  m_specialPowerModule: SpecialPowerModuleInterface | null = null
  m_initialTargetPosition: Coord3D = blank(() => new Coord3D())
  m_overrideTargetDestination: Coord3D = blank(() => new Coord3D())
  m_satellitePosition: Coord3D = blank(() => new Coord3D())
  m_gattlingTargetPosition: Coord3D = blank(() => new Coord3D())
  m_positionToShootAt: Coord3D = blank(() => new Coord3D())
  m_status: GunshipStatus = 0 as GunshipStatus
  m_okToFireHowitzerCounter: number = 0
  m_orbitEscapeFrame: number = 0
  m_gattlingID: ObjectID = 0 as ObjectID
  m_attackAreaDecal: RadiusDecal = blank(() => new RadiusDecal())
  m_targetingReticleDecal: RadiusDecal = blank(() => new RadiusDecal())
  m_afterburnerSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_howitzerFireSound: AudioEventRTS = null as unknown as AudioEventRTS
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerUpdateModule>)); untranslated('SpectreGunshipUpdate::SpectreGunshipUpdate') }
  override destroy(): void { return untranslated('SpectreGunshipUpdate::~SpectreGunshipUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SpectreGunshipUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SpectreGunshipUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SpectreGunshipUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpectreGunshipUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SpectreGunshipUpdate::loadPostProcess') }
  getSpectreGunshipUpdateModuleData(): SpectreGunshipUpdateModuleData | null { return untranslated('SpectreGunshipUpdate::getSpectreGunshipUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SpectreGunshipUpdate::friend_newModuleData') }
  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean { return untranslated('SpectreGunshipUpdate::initiateIntentToDoSpecialPower') }
  override isSpecialAbility(): boolean { return untranslated('SpectreGunshipUpdate::isSpecialAbility') }
  override isSpecialPower(): boolean { return untranslated('SpectreGunshipUpdate::isSpecialPower') }
  override isActive(): boolean { return untranslated('SpectreGunshipUpdate::isActive') }
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return untranslated('SpectreGunshipUpdate::getSpecialPowerUpdateInterface') }
  override getCommandOption(): CommandOption { return untranslated('SpectreGunshipUpdate::getCommandOption') }
  override isPowerCurrentlyInUse(command?: CommandButton | null): boolean { return untranslated('SpectreGunshipUpdate::isPowerCurrentlyInUse') }
  override onObjectCreated(): void { return untranslated('SpectreGunshipUpdate::onObjectCreated') }
  override update(): UpdateSleepTime { return untranslated('SpectreGunshipUpdate::update') }
  cleanUp(): void { return untranslated('SpectreGunshipUpdate::cleanUp') }
  override doesSpecialPowerHaveOverridableDestinationActive(): boolean { return untranslated('SpectreGunshipUpdate::doesSpecialPowerHaveOverridableDestinationActive') }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return untranslated('SpectreGunshipUpdate::doesSpecialPowerHaveOverridableDestination') }
  override setSpecialPowerOverridableDestination(loc: Coord3D | null): void { return untranslated('SpectreGunshipUpdate::setSpecialPowerOverridableDestination') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('SpectreGunshipUpdate::getDisabledTypesToProcess') }
  setLogicalStatus(newStatus: GunshipStatus): void { return untranslated('SpectreGunshipUpdate::setLogicalStatus') }
  disengageAndDepartAO(gunship: Object | null): void { return untranslated('SpectreGunshipUpdate::disengageAndDepartAO') }
  isPointOffMap(testPos: Coord3D): boolean { return untranslated('SpectreGunshipUpdate::isPointOffMap') }
  isFairDistanceFromShip(target: Object | null): boolean { return untranslated('SpectreGunshipUpdate::isFairDistanceFromShip') }
  friend_enableAfterburners(v: boolean): void { return untranslated('SpectreGunshipUpdate::friend_enableAfterburners') }
}
