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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ParticleUplinkCannonUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, CommandButton, CommandOption, Coord3D, DamageType, DeathType, DisabledMaskType, DrawableID, FXList, INI, IntensityTypes, LaserStatus, Matrix3D, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, PUCStatus, ParticleSystemID, ScienceType, SpecialPowerModuleInterface, SpecialPowerTemplate, SpecialPowerUpdateInterface, SpecialPowerUpdateModule, Thing, UpdateSleepTime, Waypoint, Xfer, blank, untranslated } from './all.ts'

export class ParticleUplinkCannonUpdateModuleData extends ModuleData {
  m_beginChargeFrames: number = 0
  m_raiseAntennaFrames: number = 0
  m_readyDelayFrames: number = 0
  m_widthGrowFrames: number = 0
  m_beamTravelFrames: number = 0
  m_totalFiringFrames: number = 0
  m_framesBetweenLaunchFXRefresh: number = 0
  m_outerEffectBaseBoneName: string = ''
  m_outerEffectNumBones: number = 0
  m_outerNodesLightFlareParticleSystemName: string = ''
  m_outerNodesMediumFlareParticleSystemName: string = ''
  m_outerNodesIntenseFlareParticleSystemName: string = ''
  m_connectorBoneName: string = ''
  m_connectorMediumLaserNameName: string = ''
  m_connectorIntenseLaserNameName: string = ''
  m_connectorMediumFlareParticleSystemName: string = ''
  m_connectorIntenseFlareParticleSystemName: string = ''
  m_laserBaseLightFlareParticleSystemName: string = ''
  m_laserBaseMediumFlareParticleSystemName: string = ''
  m_laserBaseIntenseFlareParticleSystemName: string = ''
  m_fireBoneName: string = ''
  m_particleBeamLaserName: string = ''
  m_groundHitFX: FXList | null = null
  m_beamLaunchFX: FXList | null = null
  m_swathOfDeathDistance: number = 0
  m_swathOfDeathAmplitude: number = 0
  m_totalScorchMarks: number = 0
  m_scorchMarkScalar: number = 0
  m_totalDamagePulses: number = 0
  m_damagePerSecond: number = 0
  m_damageType: DamageType = 0 as DamageType
  m_deathType: DeathType = 0 as DeathType
  m_damageRadiusScalar: number = 0
  m_revealRange: number = 0
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_powerupSoundName: string = ''
  m_unpackToReadySoundName: string = ''
  m_firingToIdleSoundName: string = ''
  m_annihilationSoundName: string = ''
  m_damagePulseRemnantObjectName: string = ''
  m_manualDrivingSpeed: number = 0
  m_manualFastDrivingSpeed: number = 0
  m_doubleClickToFastDriveDelay: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ParticleUplinkCannonUpdateModuleData::buildFieldParse') }
}

export class ParticleUplinkCannonUpdate extends SpecialPowerUpdateModule {
  m_specialPowerModule: SpecialPowerModuleInterface | null = null
  m_powerupSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_unpackToReadySound: AudioEventRTS = null as unknown as AudioEventRTS
  m_firingToIdleSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_annihilationSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_outerNodeOrientations: (Matrix3D)[] = Array.from({ length: 16 }, () => blank(() => new Matrix3D()))
  m_outerNodePositions: (Coord3D)[] = Array.from({ length: 16 }, () => blank(() => new Coord3D()))
  m_connectorNodePosition: Coord3D = blank(() => new Coord3D())
  m_laserOriginPosition: Coord3D = blank(() => new Coord3D())
  m_initialTargetPosition: Coord3D = blank(() => new Coord3D())
  m_currentTargetPosition: Coord3D = blank(() => new Coord3D())
  m_overrideTargetDestination: Coord3D = blank(() => new Coord3D())
  m_status: PUCStatus = 0 as PUCStatus
  m_laserStatus: LaserStatus = 0 as LaserStatus
  m_frames: number = 0
  m_outerSystemIDs: (ParticleSystemID)[] = Array.from({ length: 16 }, () => 0 as ParticleSystemID)
  m_laserBeamIDs: (DrawableID)[] = Array.from({ length: 16 }, () => 0 as DrawableID)
  m_groundToOrbitBeamID: DrawableID = 0 as DrawableID
  m_orbitToTargetBeamID: DrawableID = 0 as DrawableID
  m_connectorSystemID: ParticleSystemID = 0 as ParticleSystemID
  m_laserBaseSystemID: ParticleSystemID = 0 as ParticleSystemID
  m_scorchMarksMade: number = 0
  m_nextScorchMarkFrame: number = 0
  m_nextLaunchFXFrame: number = 0
  m_damagePulsesMade: number = 0
  m_nextDamagePulseFrame: number = 0
  m_startAttackFrame: number = 0
  m_startDecayFrame: number = 0
  m_lastDrivingClickFrame: number = 0
  m_2ndLastDrivingClickFrame: number = 0
  m_nextDestWaypointID: number = 0
  m_upBonesCached: boolean = false
  m_defaultInfoCached: boolean = false
  m_invalidSettings: boolean = false
  m_manualTargetMode: boolean = false
  m_scriptedWaypointMode: boolean = false
  m_clientShroudedLastFrame: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof SpecialPowerUpdateModule>)); untranslated('ParticleUplinkCannonUpdate::ParticleUplinkCannonUpdate') }
  override destroy(): void { return untranslated('ParticleUplinkCannonUpdate::~ParticleUplinkCannonUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ParticleUplinkCannonUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ParticleUplinkCannonUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ParticleUplinkCannonUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ParticleUplinkCannonUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('ParticleUplinkCannonUpdate::loadPostProcess') }
  getParticleUplinkCannonUpdateModuleData(): ParticleUplinkCannonUpdateModuleData | null { return untranslated('ParticleUplinkCannonUpdate::getParticleUplinkCannonUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ParticleUplinkCannonUpdate::friend_newModuleData') }
  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean { return untranslated('ParticleUplinkCannonUpdate::initiateIntentToDoSpecialPower') }
  override isSpecialAbility(): boolean { return untranslated('ParticleUplinkCannonUpdate::isSpecialAbility') }
  override isSpecialPower(): boolean { return untranslated('ParticleUplinkCannonUpdate::isSpecialPower') }
  override isActive(): boolean { return untranslated('ParticleUplinkCannonUpdate::isActive') }
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return untranslated('ParticleUplinkCannonUpdate::getSpecialPowerUpdateInterface') }
  override getCommandOption(): CommandOption { return untranslated('ParticleUplinkCannonUpdate::getCommandOption') }
  override isPowerCurrentlyInUse(command?: CommandButton | null): boolean { return untranslated('ParticleUplinkCannonUpdate::isPowerCurrentlyInUse') }
  override getExtraRequiredScience(): ScienceType { return untranslated('ParticleUplinkCannonUpdate::getExtraRequiredScience') }
  override onObjectCreated(): void { return untranslated('ParticleUplinkCannonUpdate::onObjectCreated') }
  override update(): UpdateSleepTime { return untranslated('ParticleUplinkCannonUpdate::update') }
  removeAllEffects(): void { return untranslated('ParticleUplinkCannonUpdate::removeAllEffects') }
  createOuterNodeParticleSystems(intensity: IntensityTypes): void { return untranslated('ParticleUplinkCannonUpdate::createOuterNodeParticleSystems') }
  createConnectorLasers(intensity: IntensityTypes): void { return untranslated('ParticleUplinkCannonUpdate::createConnectorLasers') }
  createConnectorFlare(intensity: IntensityTypes): void { return untranslated('ParticleUplinkCannonUpdate::createConnectorFlare') }
  createLaserBaseFlare(intensity: IntensityTypes): void { return untranslated('ParticleUplinkCannonUpdate::createLaserBaseFlare') }
  createGroundToOrbitLaser(growthFrames: number): void { return untranslated('ParticleUplinkCannonUpdate::createGroundToOrbitLaser') }
  createOrbitToTargetLaser(growthFrames: number): void { return untranslated('ParticleUplinkCannonUpdate::createOrbitToTargetLaser') }
  createGroundHitParticleSystem(intensity: IntensityTypes): void { return untranslated('ParticleUplinkCannonUpdate::createGroundHitParticleSystem') }
  calculateDefaultInformation(): boolean { return untranslated('ParticleUplinkCannonUpdate::calculateDefaultInformation') }
  calculateUpBonePositions(): boolean { return untranslated('ParticleUplinkCannonUpdate::calculateUpBonePositions') }
  override doesSpecialPowerHaveOverridableDestinationActive(): boolean { return untranslated('ParticleUplinkCannonUpdate::doesSpecialPowerHaveOverridableDestinationActive') }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return untranslated('ParticleUplinkCannonUpdate::doesSpecialPowerHaveOverridableDestination') }
  override setSpecialPowerOverridableDestination(loc: Coord3D | null): void { return untranslated('ParticleUplinkCannonUpdate::setSpecialPowerOverridableDestination') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('ParticleUplinkCannonUpdate::getDisabledTypesToProcess') }
  setLogicalStatus(status: PUCStatus): void { return untranslated('ParticleUplinkCannonUpdate::setLogicalStatus') }
  setClientStatus(status: PUCStatus, revealThisFrame: boolean): void { return untranslated('ParticleUplinkCannonUpdate::setClientStatus') }
  killEverything(): void { return untranslated('ParticleUplinkCannonUpdate::killEverything') }
}
