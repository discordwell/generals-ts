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

// Translated to TypeScript and changed: SpectreGunshipDeploymentUpdate.cpp and SpectreGunshipDeploymentUpdate.h.

import {
  type CommandButton, CommandOption, Coord3D, type DisabledMaskType, DisabledType, type FieldParse, G, GunshipCreateLocType, INI, INVALID_ANGLE, MAKE_DISABLED_MASK, type Module, ModuleData, type MultiIniFieldParse,
  type NameKeyType, type Object, ObjectID, ObjectStatusTypes, type ParticleSystemTemplate, RadiusDecalTemplate, ScienceType, type SpecialPowerModuleInterface, type SpecialPowerTemplate, type SpecialPowerUpdateInterface,
  SpecialPowerUpdateModule, StaticNameKey, TheGunshipCreateLocTypeNames, type Thing, UpdateModule, UpdateSleepTime, WWMath, type Waypoint, type WeaponTemplate, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SpectreGunshipDeploymentUpdate')

const { DISABLED_SUBDUED, DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_HACKED } = DisabledType
const DISABLED_TYPES_TO_PROCESS = MAKE_DISABLED_MASK(DISABLED_SUBDUED, DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_HACKED)

const dataFieldParse: readonly FieldParse<SpectreGunshipDeploymentUpdateModuleData>[] = [
  ['GunshipTemplateName', INI.parseAsciiString, null, 'm_gunshipTemplateName'],
  ['RequiredScience', INI.parseScience, null, 'm_extraRequiredScience'],
  ['SpecialPowerTemplate', INI.parseSpecialPowerTemplate, null, 'm_specialPowerTemplate'],
  ['AttackAreaRadius', INI.parseReal, null, 'm_attackAreaRadius'],
  ['CreateLocation', INI.parseIndexList, TheGunshipCreateLocTypeNames, 'm_createLoc'],
  [null, null, null, 0],
]

export class SpectreGunshipDeploymentUpdateModuleData extends ModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  /** science required (if any) to actually execute this power */
  m_extraRequiredScience: ScienceType = ScienceType.SCIENCE_INVALID
  m_howitzerWeaponTemplate: WeaponTemplate | null = null
  m_gunshipTemplateName = ''
  m_gattlingTemplateName = ''
  m_attackAreaDecalTemplate = new RadiusDecalTemplate()
  m_targetingReticleDecalTemplate = new RadiusDecalTemplate()
  m_orbitFrames = 0
  m_attackAreaRadius = 200
  m_targetingReticleRadius = 0
  /** Neither the constructor nor a line of the INI sets it, so it is 0. */
  m_gunshipOrbitRadius = 0
  m_createLoc: GunshipCreateLocType = GunshipCreateLocType.CREATE_GUNSHIP_AT_EDGE_FARTHEST_FROM_TARGET
  m_gattlingStrafeFXParticleSystem: ParticleSystemTemplate | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Handles deployment of the SpectreGunship Generals special power from the command center. */
export class SpectreGunshipDeploymentUpdate extends SpecialPowerUpdateModule {
  m_specialPowerModule: SpecialPowerModuleInterface | null = null
  m_initialTargetPosition = new Coord3D()
  m_gunshipID: ObjectID = ObjectID.INVALID_ID

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SpectreGunshipDeploymentUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSpectreGunshipDeploymentUpdateModuleData(): SpectreGunshipDeploymentUpdateModuleData { return this.getModuleData() as SpectreGunshipDeploymentUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SpectreGunshipDeploymentUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, SpectreGunshipDeploymentUpdateModuleData.buildFieldParse)
    return data
  }

  override isSpecialAbility(): boolean { return false }
  override isSpecialPower(): boolean { return true }
  override isActive(): boolean { return false }
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return this }
  override getCommandOption(): CommandOption { return 0 as CommandOption }
  override isPowerCurrentlyInUse(_command?: CommandButton | null): boolean { return false }
  override getExtraRequiredScience(): ScienceType { return this.getSpectreGunshipDeploymentUpdateModuleData().m_extraRequiredScience }
  override doesSpecialPowerHaveOverridableDestinationActive(): boolean { return false }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return false }
  override setSpecialPowerOverridableDestination(_loc: Coord3D | null): void {}
  /** Disabled conditions to process (termination conditions!) */
  override getDisabledTypesToProcess(): DisabledMaskType { return DISABLED_TYPES_TO_PROCESS }

  /** Validate that we have the necessary data from the ini file. */
  override onObjectCreated(): void {
    const data = this.getSpectreGunshipDeploymentUpdateModuleData()
    const obj = this.getObject()!

    if (!data.m_specialPowerTemplate) return

    this.m_specialPowerModule = obj.getSpecialPowerModule(data.m_specialPowerTemplate)
  }

  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, _targetObj: Object | null, targetPos: Coord3D | null, _way: Waypoint | null, commandOptions: number): boolean {
    const data = this.getSpectreGunshipDeploymentUpdateModuleData()

    // Check to make sure our modules are connected.
    if (this.m_specialPowerModule!.getSpecialPowerTemplate() !== specialPowerTemplate) return false

    if (!(commandOptions & CommandOption.COMMAND_FIRED_BY_SCRIPT)) {
      this.m_initialTargetPosition.set(targetPos!)
    } else {
      const now = G.TheGameLogic!.getFrame()
      this.m_specialPowerModule!.setReadyFrame(now)
      this.m_initialTargetPosition.set(targetPos!)
    }

    let newGunship = G.TheGameLogic!.findObjectByID(this.m_gunshipID)
    const gunshipTemplate = G.TheThingFactory!.findTemplate(data.m_gunshipTemplateName)
    if (newGunship !== null) {
      this.m_gunshipID = ObjectID.INVALID_ID
      newGunship = null
    }

    // Lets make a gunship, since we have none.
    newGunship = G.TheThingFactory!.newObject(gunshipTemplate, this.getObject()!.getTeam())

    if (newGunship) {
      newGunship.setProducer(this.getObject())

      const creationCoord = new Coord3D()
      switch (data.m_createLoc) {
        case GunshipCreateLocType.CREATE_GUNSHIP_AT_EDGE_NEAR_SOURCE:
          creationCoord.set(G.TheTerrainLogic!.findClosestEdgePoint(this.getObject()!.getPosition()))
          break
        case GunshipCreateLocType.CREATE_GUNSHIP_AT_EDGE_FARTHEST_FROM_SOURCE:
          creationCoord.set(G.TheTerrainLogic!.findFarthestEdgePoint(this.getObject()!.getPosition()))
          break
        case GunshipCreateLocType.CREATE_GUNSHIP_AT_EDGE_NEAR_TARGET:
          creationCoord.set(G.TheTerrainLogic!.findClosestEdgePoint(targetPos))
          break
        case GunshipCreateLocType.CREATE_GUNSHIP_AT_EDGE_FARTHEST_FROM_TARGET:
        default:
          creationCoord.set(G.TheTerrainLogic!.findFarthestEdgePoint(targetPos))
          break
      }

      // Here we need to create the point further off the map so we cant see the lame hover and accellerate behavior
      const deltaToCreationPoint = this.m_initialTargetPosition.clone()
      deltaToCreationPoint.sub(creationCoord)
      const distanceFromTarget = deltaToCreationPoint.length()
      deltaToCreationPoint.normalize()
      deltaToCreationPoint.x = fround(deltaToCreationPoint.x * fround(distanceFromTarget + data.m_gunshipOrbitRadius))
      deltaToCreationPoint.y = fround(deltaToCreationPoint.y * fround(distanceFromTarget + data.m_gunshipOrbitRadius))
      creationCoord.x = fround(this.m_initialTargetPosition.x - deltaToCreationPoint.x)
      creationCoord.y = fround(this.m_initialTargetPosition.y - deltaToCreationPoint.y)

      const preferredElevation = newGunship.getAI()!.getCurLocomotor()!.getPreferredHeight()
      creationCoord.z = preferredElevation
      newGunship.setPosition(creationCoord)

      const orient = WWMath.Atan2(fround(this.m_initialTargetPosition.y - creationCoord.y), fround(this.m_initialTargetPosition.x - creationCoord.x))
      newGunship.setOrientation(orient)

      this.m_gunshipID = newGunship.getID()

      // Fire the special power of the gunship
      const shipSPMInterface = newGunship.getSpecialPowerModule(specialPowerTemplate)
      if (shipSPMInterface) {
        shipSPMInterface.markSpecialPowerTriggered(this.m_initialTargetPosition)
        shipSPMInterface.doSpecialPowerAtLocation(this.m_initialTargetPosition, INVALID_ANGLE, commandOptions)
      }

      // Make the gunship selected. The original did so on the screen of every player, whoever owns it. As in the reference, only its owner's does.
      G.TheGameLogic!.selectObject(newGunship, true, this.getObject()!.getControllingPlayer()!.getPlayerMask(), newGunship.isLocallyControlled())
    }

    const spmInterface = this.getObject()!.getSpecialPowerModule(specialPowerTemplate)
    if (spmInterface) spmInterface.markSpecialPowerTriggered(this.m_initialTargetPosition)

    return true
  }

  override update(): UpdateSleepTime {
    const me = this.getObject()!
    // Abort conditions.
    if (me.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD) || me.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || me.isEffectivelyDead()) {
      return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  // These three leave out SpecialPowerUpdateModule's, as in the C++.
  override crc(xfer: Xfer | null): void {
    UpdateModule.prototype.crc.call(this, xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    UpdateModule.prototype.xfer.call(this, xfer)
    xfer!.xferObjectID(refTo(this, 'm_gunshipID'))
  }

  override loadPostProcess(): void {
    UpdateModule.prototype.loadPostProcess.call(this)
  }
}
