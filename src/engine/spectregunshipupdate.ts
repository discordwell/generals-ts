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

// Translated to TypeScript and changed: SpectreGunshipUpdate.cpp and SpectreGunshipUpdate.h.

import {
  AbleToAttackType, AudioEventRTS, type CommandButton, CommandOption, CommandSourceType, Coord3D, type DisabledMaskType, DisabledType, DistanceCalculationType, type FieldParse, G, GameClientRandomValueReal,
  GameLogicRandomValue, GunshipStatus, INI, IterOrderType, LocomotorSetType, MAKE_DISABLED_MASK, ModelConditionFlagType, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID,
  ObjectShroudStatus, ObjectStatusTypes, type ParticleSystemTemplate, PartitionFilter, PartitionFilterFreeOfFog, PartitionFilterPossibleToAttack, PartitionFilterStealthedAndUndetected, PlayerType, RadiusDecal,
  RadiusDecalTemplate, Region3D, Relationship, type SpecialPowerModuleInterface, type SpecialPowerTemplate, type SpecialPowerUpdateInterface, SpecialPowerUpdateModule, StaticNameKey, type Thing, UpdateModule,
  UpdateSleepTime, type Waypoint, type WeaponTemplate, type Xfer, XferType, possibleEnemies, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SpectreGunshipUpdate')

const { GUNSHIP_STATUS_INSERTING, GUNSHIP_STATUS_ORBITING, GUNSHIP_STATUS_DEPARTING, GUNSHIP_STATUS_IDLE } = GunshipStatus
const { MODELCONDITION_DOOR_1_OPENING, MODELCONDITION_DOOR_1_CLOSING, MODELCONDITION_JETAFTERBURNER } = ModelConditionFlagType
const { DISABLED_SUBDUED, DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_HACKED, DISABLED_PARALYZED } = DisabledType
const DISABLED_TYPES_TO_PROCESS = MAKE_DISABLED_MASK(DISABLED_SUBDUED, DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_HACKED)

const ORBIT_INSERTION_SLOPE_MAX = fround(0.8)
const ORBIT_INSERTION_SLOPE_MIN = 0.5
const LOTS_OF_SHOTS = 9999

/** Of update and what it calls, which run each frame. */
const scratch = {
  perigee: new Coord3D(),
  apogee: new Coord3D(),
  declination: new Coord3D(),
  overrideTargetDelta: new Coord3D(),
  attackPositionWithRandomOffset: new Coord3D(),
  delta: new Coord3D(),
  impactPosition: new Coord3D(),
  shipToTargetDelta: new Coord3D(),
  mapRegion: new Region3D(),
}

const dataFieldParse: readonly FieldParse<SpectreGunshipUpdateModuleData>[] = [
  ['SpecialPowerTemplate', INI.parseSpecialPowerTemplate, null, 'm_specialPowerTemplate'],
  ['GattlingTemplateName', INI.parseAsciiString, null, 'm_gattlingTemplateName'],
  ['HowitzerFiringRate', INI.parseDurationUnsignedInt, null, 'm_howitzerFiringRate'],
  ['OrbitTime', INI.parseDurationUnsignedInt, null, 'm_orbitFrames'],
  ['HowitzerFollowLag', INI.parseDurationUnsignedInt, null, 'm_howitzerFollowLag'],
  ['AttackAreaRadius', INI.parseReal, null, 'm_attackAreaRadius'],
  ['StrafingIncrement', INI.parseReal, null, 'm_strafingIncrement'],
  ['OrbitInsertionSlope', INI.parseReal, null, 'm_orbitInsertionSlope'],
  ['RandomOffsetForHowitzer', INI.parseReal, null, 'm_randomOffsetForHowitzer'],
  ['TargetingReticleRadius', INI.parseReal, null, 'm_targetingReticleRadius'],
  ['GunshipOrbitRadius', INI.parseReal, null, 'm_gunshipOrbitRadius'],
  ['HowitzerWeaponTemplate', INI.parseWeaponTemplate, null, 'm_howitzerWeaponTemplate'],
  ['GattlingStrafeFXParticleSystem', INI.parseParticleSystemTemplate, null, 'm_gattlingStrafeFXParticleSystem'],
  ['AttackAreaDecal', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_attackAreaDecalTemplate'],
  ['TargetingReticleDecal', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_targetingReticleDecalTemplate'],
  [null, null, null, 0],
]

export class SpectreGunshipUpdateModuleData extends ModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_howitzerWeaponTemplate: WeaponTemplate | null = null
  m_gattlingTemplateName = ''
  m_attackAreaDecalTemplate = new RadiusDecalTemplate()
  m_targetingReticleDecalTemplate = new RadiusDecalTemplate()
  m_orbitFrames = 0
  m_howitzerFiringRate = 10
  m_howitzerFollowLag = 0
  m_attackAreaRadius = 200
  m_targetingReticleRadius = 25
  m_gunshipOrbitRadius = 250
  m_strafingIncrement = 20
  m_orbitInsertionSlope = fround(0.7)
  m_randomOffsetForHowitzer = 20
  m_gattlingStrafeFXParticleSystem: ParticleSystemTemplate | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

class PartitionFilterLiveMapEnemies extends PartitionFilter {
  declare m_obj: Object

  constructor(obj: Object) {
    super()
    this.m_obj = obj
  }

  override allow(objOther: Object | null): boolean {
    // this is way fast (bit test) so do it first.
    if (objOther!.isEffectivelyDead()) return false

    // this is also way fast (bit test) so do it next.
    if (objOther!.isOffMap() !== this.m_obj.isOffMap()) return false

    const r = this.m_obj.getRelationship(objOther)
    if (r !== Relationship.ENEMIES) return false

    return true
  }

  override getPlayers(): number { return possibleEnemies(this.m_obj) }
}

/** Handles weapon firing of the SpectreGunship Generals special power. */
export class SpectreGunshipUpdate extends SpecialPowerUpdateModule {
  m_specialPowerModule: SpecialPowerModuleInterface | null = null
  m_initialTargetPosition = new Coord3D()
  m_overrideTargetDestination = new Coord3D()
  m_satellitePosition = new Coord3D()
  m_gattlingTargetPosition = new Coord3D()
  m_positionToShootAt = new Coord3D()
  m_status: GunshipStatus = GUNSHIP_STATUS_IDLE
  m_okToFireHowitzerCounter = 0
  m_orbitEscapeFrame = 0
  m_gattlingID: ObjectID = ObjectID.INVALID_ID
  m_attackAreaDecal = new RadiusDecal()
  m_targetingReticleDecal = new RadiusDecal()
  m_afterburnerSound = new AudioEventRTS()
  m_howitzerFireSound = new AudioEventRTS()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_attackAreaDecal.clear()
    this.m_targetingReticleDecal.clear()
    this.m_afterburnerSound.set(this.getObject()!.getTemplate()!.getPerUnitSound('Afterburner')!)
    this.m_howitzerFireSound.set(this.getObject()!.getTemplate()!.getPerUnitSound('HowitzerFire')!)
  }

  override destroy(): void {
    this.m_attackAreaDecal.clear()
    this.m_targetingReticleDecal.clear()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SpectreGunshipUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSpectreGunshipUpdateModuleData(): SpectreGunshipUpdateModuleData { return this.getModuleData() as SpectreGunshipUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SpectreGunshipUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, SpectreGunshipUpdateModuleData.buildFieldParse)
    return data
  }

  override isSpecialAbility(): boolean { return false }
  override isActive(): boolean { return this.m_status < GUNSHIP_STATUS_DEPARTING }
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return this }
  override getCommandOption(): CommandOption { return 0 as CommandOption }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return true }
  /** Disabled conditions to process (termination conditions!) */
  override getDisabledTypesToProcess(): DisabledMaskType { return DISABLED_TYPES_TO_PROCESS }
  setLogicalStatus(newStatus: GunshipStatus): void { this.m_status = newStatus }

  /** Validate that we have the necessary data from the ini file. */
  override onObjectCreated(): void {
    const data = this.getSpectreGunshipUpdateModuleData()
    const obj = this.getObject()!

    if (!data.m_specialPowerTemplate) return

    this.m_specialPowerModule = obj.getSpecialPowerModule(data.m_specialPowerTemplate)
    this.m_satellitePosition.set(obj.getPosition()!)
  }

  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, _targetObj: Object | null, targetPos: Coord3D | null, _way: Waypoint | null, commandOptions: number): boolean {
    const data = this.getSpectreGunshipUpdateModuleData()

    // Check to make sure our modules are connected.
    if (this.m_specialPowerModule!.getSpecialPowerTemplate() !== specialPowerTemplate) return false

    if (!(commandOptions & CommandOption.COMMAND_FIRED_BY_SCRIPT)) {
      this.m_initialTargetPosition.set(targetPos!)
      this.m_overrideTargetDestination.set(targetPos!)
      this.m_gattlingTargetPosition.set(targetPos!)
    } else {
      const now = G.TheGameLogic!.getFrame()
      this.m_specialPowerModule!.setReadyFrame(now)
      this.m_initialTargetPosition.set(targetPos!)
      this.setLogicalStatus(GUNSHIP_STATUS_INSERTING)
    }

    const gunShip = this.getObject()

    if (gunShip) {
      // Make tweaks to AI so ship moves pretty
      const shipAI = gunShip.getAIUpdateInterface()
      if (shipAI) {
        shipAI.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_PANIC)
        shipAI.getCurLocomotor()!.setAllowInvalidPosition(true)
        shipAI.getCurLocomotor()!.setUltraAccurate(true) // set ultra-accurate just so AI won't try to adjust our dest
      }

      const draw = gunShip.getDrawable()
      if (draw) draw.clearAndSetModelConditionState(MODELCONDITION_DOOR_1_OPENING, MODELCONDITION_DOOR_1_CLOSING)
      this.friend_enableAfterburners(true)

      this.setLogicalStatus(GUNSHIP_STATUS_INSERTING) // The gunship is en route to the tharget area, from map-edge

      // Tell the gunners aboard the gunship to hold their fire until orbit insertion
      const shipContain = gunShip.getContain()
      if (shipContain) {
        let newGattling = G.TheGameLogic!.findObjectByID(this.m_gattlingID)
        const gattlingTemplate = G.TheThingFactory!.findTemplate(data.m_gattlingTemplateName)
        if (newGattling !== null) {
          this.m_gattlingID = ObjectID.INVALID_ID
          newGattling = null
        }
        if (gattlingTemplate) {
          newGattling = G.TheThingFactory!.newObject(gattlingTemplate, this.getObject()!.getTeam())!
          shipContain.addToContain(newGattling)
          this.m_gattlingID = newGattling.getID()
        }

        const gattling = G.TheGameLogic!.findObjectByID(this.m_gattlingID)
        if (gattling) gattling.setDisabled(DISABLED_PARALYZED)
      }
    }

    data.m_attackAreaDecalTemplate.createRadiusDecal(this.getObject()!.getPosition()!, data.m_attackAreaRadius, this.getObject()!.getControllingPlayer(), this.m_attackAreaDecal)
    data.m_targetingReticleDecalTemplate.createRadiusDecal(this.getObject()!.getPosition()!, data.m_targetingReticleRadius, this.getObject()!.getControllingPlayer(), this.m_targetingReticleDecal)

    const spmInterface = this.getObject()!.getSpecialPowerModule(specialPowerTemplate)
    if (spmInterface) spmInterface.markSpecialPowerTriggered(this.m_initialTargetPosition)

    return true
  }

  override isPowerCurrentlyInUse(_command?: CommandButton | null): boolean {
    return false
  }

  override setSpecialPowerOverridableDestination(loc: Coord3D | null): void {
    const me = this.getObject()!
    if (!me.isDisabled()) {
      this.m_overrideTargetDestination.set(loc!)

      if (me.getControllingPlayer() && me.getControllingPlayer()!.isLocalPlayer()) {
        const soundToPlay = me.getTemplate()!.getVoiceAttack()!.clone()
        soundToPlay.setObjectID(me.getID())
        G.TheAudio!.addAudioEvent(soundToPlay)
      }
    }
  }

  isPointOffMap(testPos: Coord3D): boolean {
    const { mapRegion } = scratch
    G.TheTerrainLogic!.getExtentIncludingBorder(mapRegion)

    if (!mapRegion.isInRegionNoZ(testPos)) return true

    return false
  }

  override update(): UpdateSleepTime {
    const data = this.getSpectreGunshipUpdateModuleData()

    const gunship = this.getObject()
    if (gunship) {
      if (gunship.isEffectivelyDead()) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

      this.m_attackAreaDecal.update()
      this.m_targetingReticleDecal.update()

      const shipAI = gunship.getAIUpdateInterface()
      let gattlingAI = null

      const gattling = G.TheGameLogic!.findObjectByID(this.m_gattlingID)
      if (gattling) gattlingAI = gattling.getAIUpdateInterface()

      if (this.m_status === GUNSHIP_STATUS_INSERTING || this.m_status === GUNSHIP_STATUS_ORBITING) {
        //   init'l    apogee
        //   target *<-------->*
        //    posi  ^\         /
        //          | \      /
        //  perigee |  \   /
        //          |   */ declination
        //          |  / \
        //          v/    * m_satelliteposition
        //          *
        //          |
        //          |
        //          * gunship->getPosition()

        // perigee is the point in the orbital arc nearest the satellite being captured
        const { perigee, apogee, declination, overrideTargetDelta } = scratch
        perigee.set(gunship.getPosition()!)
        perigee.sub(this.m_initialTargetPosition)
        perigee.z = 0
        const distanceToTarget = perigee.length()
        perigee.normalize()

        // apogee is the anteclockwise point fathest from the perigee line
        apogee.z = 0
        apogee.x = -perigee.y
        apogee.y = perigee.x

        // declination intersects line [p][a], given an attack slope of n1/n2
        const n1 = Math.min(ORBIT_INSERTION_SLOPE_MAX, Math.max(ORBIT_INSERTION_SLOPE_MIN, data.m_orbitInsertionSlope))
        const n2 = fround(1 - n1)
        declination.z = 0
        declination.x = fround(fround(perigee.x * n1) + fround(apogee.x * n2))
        declination.y = fround(fround(perigee.y * n1) + fround(apogee.y * n2))

        // scale out to the orbital radius
        const orbitalRadius = data.m_gunshipOrbitRadius
        declination.x = fround(declination.x * orbitalRadius)
        declination.y = fround(declination.y * orbitalRadius)

        this.m_satellitePosition.x = fround(this.m_initialTargetPosition.x + declination.x)
        this.m_satellitePosition.y = fround(this.m_initialTargetPosition.y + declination.y)

        if (shipAI) shipAI.aiMoveToPosition(this.m_satellitePosition, CommandSourceType.CMD_FROM_AI)

        const constraintRadius = fround(data.m_attackAreaRadius - data.m_targetingReticleRadius)

        // Constrain Target Override to the targeting radius
        overrideTargetDelta.set(this.m_initialTargetPosition)
        overrideTargetDelta.sub(this.m_overrideTargetDestination)
        if (overrideTargetDelta.length() > constraintRadius) {
          overrideTargetDelta.normalize()
          overrideTargetDelta.x = fround(overrideTargetDelta.x * constraintRadius)
          overrideTargetDelta.y = fround(overrideTargetDelta.y * constraintRadius)

          this.m_overrideTargetDestination.x = fround(this.m_initialTargetPosition.x - overrideTargetDelta.x)
          this.m_overrideTargetDestination.y = fround(this.m_initialTargetPosition.y - overrideTargetDelta.y)
        }

        this.m_attackAreaDecal.setPosition(this.m_initialTargetPosition)
        this.m_targetingReticleDecal.setPosition(this.m_overrideTargetDestination)

        // close enough to shoot
        if (this.m_status === GUNSHIP_STATUS_INSERTING && distanceToTarget < orbitalRadius) {
          this.setLogicalStatus(GUNSHIP_STATUS_ORBITING)
          this.m_orbitEscapeFrame = (G.TheGameLogic!.getFrame() + data.m_orbitFrames) >>> 0

          const gattling = G.TheGameLogic!.findObjectByID(this.m_gattlingID)
          if (gattling) gattling.clearDisabled(DISABLED_PARALYZED)

          const shipAI = gunship.getAIUpdateInterface()
          if (shipAI) {
            shipAI.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
            shipAI.getCurLocomotor()!.setAllowInvalidPosition(true)
            shipAI.getCurLocomotor()!.setUltraAccurate(true) // set ultra-accurate just so AI won't try to adjust our dest
          }

          const draw = gunship.getDrawable()
          if (draw) draw.clearAndSetModelConditionState(MODELCONDITION_DOOR_1_CLOSING, MODELCONDITION_DOOR_1_OPENING)
          this.friend_enableAfterburners(false)
        }
      }

      if (this.m_status === GUNSHIP_STATUS_ORBITING) {
        let validTargetObject: Object | null = null

        if (G.TheGameLogic!.getFrame() >= this.m_orbitEscapeFrame) {
          this.cleanUp()
          this.setLogicalStatus(GUNSHIP_STATUS_DEPARTING)

          // Cease fire, return to base
          this.disengageAndDepartAO(gunship)
        } else {
          // Only every few frames do we re-evaluate the target object
          if (G.TheGameLogic!.getFrame() % data.m_howitzerFiringRate < 1) {
            this.m_positionToShootAt.set(this.m_overrideTargetDestination) // unless we get a hit, below

            const filters = [
              new PartitionFilterLiveMapEnemies(gunship),
              new PartitionFilterStealthedAndUndetected(gunship, false),
              new PartitionFilterPossibleToAttack(AbleToAttackType.ATTACK_NEW_TARGET, gunship, CommandSourceType.CMD_FROM_AI),
              new PartitionFilterFreeOfFog(gunship.getControllingPlayer()!.getPlayerIndex()),
            ]

            // This will find a valid target within the targeting reticle
            const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
              this.m_overrideTargetDestination, data.m_targetingReticleRadius, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, filters, IterOrderType.ITER_SORTED_NEAR_TO_FAR)!
            for (let theEnemy = iter.first(); theEnemy; theEnemy = iter.next()) {
              if (this.isFairDistanceFromShip(theEnemy)) {
                validTargetObject = theEnemy
                break
              }
            }

            // We want the wide-range autoacquire power disabled for human players
            // so that the spectregunship requires babysitting at all times
            if (gunship.getControllingPlayer()!.getPlayerType() !== PlayerType.PLAYER_HUMAN) {
              if (!validTargetObject) {
                // This will find a valid target anywhere inside the targeting area (the big circle)
                const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
                  this.m_initialTargetPosition, data.m_attackAreaRadius, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, filters, IterOrderType.ITER_SORTED_NEAR_TO_FAR)!
                for (let theEnemy = iter.first(); theEnemy; theEnemy = iter.next()) {
                  if (this.isFairDistanceFromShip(theEnemy)) {
                    validTargetObject = theEnemy
                    this.m_positionToShootAt.set(validTargetObject.getPosition()!)

                    break
                  }
                }
                iter.destroy()
              }
            }

            // lets keep a constant barrage of gattling bullets on the current aim location
            if (gattlingAI) {
              if (validTargetObject) gattlingAI.aiAttackObject(validTargetObject, LOTS_OF_SHOTS, CommandSourceType.CMD_FROM_AI) // either in the reticle or the targeting area
              else gattlingAI.aiAttackPosition(this.m_gattlingTargetPosition, LOTS_OF_SHOTS, CommandSourceType.CMD_FROM_AI)
            }

            // If the gattling gun has been plinking the target long enough, lets follow with a volley of howitzer fire
            if (this.m_okToFireHowitzerCounter > data.m_howitzerFollowLag) {
              const wt = data.m_howitzerWeaponTemplate
              if (wt) {
                const { attackPositionWithRandomOffset } = scratch
                // The C++ calls the random number of whole numbers here, which cuts both limits off.
                const offs = data.m_randomOffsetForHowitzer
                attackPositionWithRandomOffset.x = fround(this.m_gattlingTargetPosition.x + fround(GameLogicRandomValue(Math.trunc(-offs), Math.trunc(offs))))
                attackPositionWithRandomOffset.y = fround(this.m_gattlingTargetPosition.y + fround(GameLogicRandomValue(Math.trunc(-offs), Math.trunc(offs))))
                attackPositionWithRandomOffset.z = this.m_gattlingTargetPosition.z
                G.TheWeaponStore!.createAndFireTempWeapon(wt, gunship, attackPositionWithRandomOffset)

                this.m_howitzerFireSound.setObjectID(gunship.getID())
                G.TheAudio!.addAudioEvent(this.m_howitzerFireSound)
              }
            }

            iter.destroy()
          }

          // Gattling targeting logic
          const tmp = data.m_gattlingStrafeFXParticleSystem
          if (tmp && gattling && gattling.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_FIRING_WEAPON)) {
            // I am going to wind my gattling gun toward the next good spot,
            // whether an object's position or a cursor position
            const { delta, impactPosition } = scratch
            delta.set(this.m_positionToShootAt)
            delta.sub(this.m_gattlingTargetPosition)
            const dist = delta.length()
            if (dist < data.m_strafingIncrement) {
              this.m_gattlingTargetPosition.set(this.m_positionToShootAt)
              this.m_okToFireHowitzerCounter = (this.m_okToFireHowitzerCounter + 1) >>> 0
            } else {
              this.m_okToFireHowitzerCounter = 0
              delta.normalize()
              delta.scale(data.m_strafingIncrement)
              this.m_gattlingTargetPosition.add(delta)
            }

            const localPlayer = G.ThePlayerList!.getLocalPlayer()!

            // Make sure the gunship is visible to the player before drawing effects.
            if (gunship.getShroudedStatus(localPlayer.getPlayerIndex()) <= ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR) {
              // This makes the client smoke effects of the gattling cannon strafing the ground toward the attack position
              const sys = G.TheParticleSystemManager!.createParticleSystem(tmp)
              if (sys) {
                impactPosition.x = fround(this.m_gattlingTargetPosition.x + GameClientRandomValueReal(-5, 5))
                impactPosition.y = fround(this.m_gattlingTargetPosition.y + GameClientRandomValueReal(-5, 5))
                impactPosition.z = G.TheTerrainLogic!.getGroundHeight(impactPosition.x, impactPosition.y)
                sys.setPosition(impactPosition)
              }
            }
          }
        }
      } else if (this.m_status === GUNSHIP_STATUS_DEPARTING) {
        if (this.isPointOffMap(gunship.getPosition()!)) {
          G.TheGameLogic!.destroyObject(gunship)
          this.setLogicalStatus(GUNSHIP_STATUS_IDLE)

          this.cleanUp()
        }
      }
    } else if (this.m_status !== GUNSHIP_STATUS_IDLE) {
      // Oh my goodness, the gunship must have gotten shot down!
      this.setLogicalStatus(GUNSHIP_STATUS_IDLE)

      this.cleanUp()
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  friend_enableAfterburners(v: boolean): void {
    const gunship = this.getObject()!
    if (v) {
      gunship.setModelConditionState(MODELCONDITION_JETAFTERBURNER)
      if (!this.m_afterburnerSound.isCurrentlyPlaying()) {
        this.m_afterburnerSound.setObjectID(gunship.getID())
        this.m_afterburnerSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_afterburnerSound))
      }
    } else {
      gunship.clearModelConditionState(MODELCONDITION_JETAFTERBURNER)
      if (this.m_afterburnerSound.isCurrentlyPlaying()) G.TheAudio!.removeAudioEvent(this.m_afterburnerSound.getPlayingHandle())
    }
  }

  isFairDistanceFromShip(target: Object | null): boolean {
    const gunship = this.getObject()
    if (!gunship) return false

    if (!target) return false

    const targetPosition = target.getPosition()!
    const gunshipPosition = gunship.getPosition()!

    const { shipToTargetDelta } = scratch
    shipToTargetDelta.x = fround(gunshipPosition.x - targetPosition.x)
    shipToTargetDelta.y = fround(gunshipPosition.y - targetPosition.y)
    shipToTargetDelta.z = 0

    return shipToTargetDelta.length() > fround(this.getSpectreGunshipUpdateModuleData().m_gunshipOrbitRadius * 0.75)
  }

  cleanUp(): void {
    this.m_attackAreaDecal.clear()
    this.m_targetingReticleDecal.clear()

    const gattling = G.TheGameLogic!.findObjectByID(this.m_gattlingID)
    if (gattling) G.TheGameLogic!.destroyObject(gattling)
  }

  disengageAndDepartAO(gunship: Object | null): void {
    if (gunship === null) return

    const shipAI = gunship.getAIUpdateInterface()

    if (shipAI) {
      const exitPoint = new Coord3D() // head off the map in the direction you are facing
      gunship.getUnitDirectionVector3D(exitPoint)
      const mapSize = 99999
      exitPoint.x = fround(exitPoint.x * mapSize)
      exitPoint.y = fround(exitPoint.y * mapSize)
      exitPoint.add(gunship.getPosition()!)

      shipAI.aiMoveToPosition(exitPoint, CommandSourceType.CMD_FROM_AI)
    }

    const gattling = G.TheGameLogic!.findObjectByID(this.m_gattlingID)
    if (gattling) gattling.setDisabled(DISABLED_PARALYZED)

    if (shipAI) {
      shipAI.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_PANIC)
      shipAI.getCurLocomotor()!.setAllowInvalidPosition(true)
      shipAI.getCurLocomotor()!.setUltraAccurate(true) // set ultra-accurate just so AI won't try to adjust our dest
    }

    const draw = gunship.getDrawable()
    if (draw) draw.clearAndSetModelConditionState(MODELCONDITION_DOOR_1_OPENING, MODELCONDITION_DOOR_1_CLOSING)
    this.friend_enableAfterburners(true)

    this.cleanUp()
  }

  override doesSpecialPowerHaveOverridableDestinationActive(): boolean {
    return this.m_status < GUNSHIP_STATUS_DEPARTING
  }

  // These three leave out SpecialPowerUpdateModule's, as in the C++.
  override crc(xfer: Xfer | null): void {
    UpdateModule.prototype.crc.call(this, xfer)
  }

  /**
   * Version Info:
   * 1: Initial version
   * 2: Can't flat-save decals, that's a hella crash (they aren't saved (no memory) and they have a pointer in them).  And half the class wasn't saved.
   */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    UpdateModule.prototype.xfer.call(this, xfer)

    // The initial target destination.
    xfer!.xferCoord3D(this.m_initialTargetPosition)
    // The manual override target destination.
    xfer!.xferCoord3D(this.m_overrideTargetDestination)
    // The current move-to point of the gunship.
    xfer!.xferCoord3D(this.m_satellitePosition)
    xfer!.xferUser_Ref(refTo(this, 'm_status'), XferType.Enum)

    xfer!.xferUnsignedInt(refTo(this, 'm_orbitEscapeFrame'))

    if (version.value < 2) {
      // Two decals as they lay in memory, 12 bytes each: two addresses, which mean nothing any more, and a Bool.
      xfer!.xferUser(new Uint8Array(12), 12)
      xfer!.xferUser(new Uint8Array(12), 12)
    }

    if (version.value >= 2) {
      xfer!.xferCoord3D(this.m_gattlingTargetPosition)
      xfer!.xferCoord3D(this.m_positionToShootAt)
      xfer!.xferUnsignedInt(refTo(this, 'm_okToFireHowitzerCounter'))
      xfer!.xferObjectID(refTo(this, 'm_gattlingID'))
    }
  }

  override loadPostProcess(): void {
    UpdateModule.prototype.loadPostProcess.call(this)
  }
}
