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

// Translated to TypeScript and changed: ParachuteContain.cpp and ParachuteContain.h.

import {
  AudioEventRTS, CommandSourceType, Coord3D, DamageInfo, DamageType, DeathType, DisabledType, ExitDoorType, type FieldParse, FindPositionFlags, FindPositionOptions, G, GameLogicRandomValueReal,
  HUGE_DAMAGE_AMOUNT, INI, KindOfType, LocomotorSetType, MAKE_MODELCONDITION_MASK, MAKE_OBJECT_STATUS_MASK, Matrix3D, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, type Object, ObjectID, ObjectStatusTypes, OpenContain, OpenContainModuleData, PATHFIND_CELL_SIZE, PathfindCell_CellType, PathfindLayerEnum, REAL_TO_INT, StaticNameKey, type Thing,
  UpdateSleepTime, type Xfer, ref, refTo, RTS,
} from './all.ts'

const fround = Math.fround

const { MODELCONDITION_FREEFALL, MODELCONDITION_PARACHUTING } = ModelConditionFlagType

const NO_START_Z = fround(1e10)

const PARACHUTING = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_PARACHUTING)
const NO_COLLISIONS = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS)
const FREEFALL_OR_PARACHUTING = MAKE_MODELCONDITION_MASK(MODELCONDITION_FREEFALL, MODELCONDITION_PARACHUTING)

const nk = new StaticNameKey('ParachuteContain')

// Scratch objects of functions that run each frame.
const swayMtx = new Matrix3D()
const newRiderPos = new Coord3D()
const waterLevel = ref(0)

export class ParachuteContainModuleData extends OpenContainModuleData {
  m_pitchRateMax = 0
  m_rollRateMax = 0
  m_lowAltitudeDamping = fround(0.2)
  m_paraOpenDist = 0 // deploy the parachute when we have traveled this far
  m_freeFallDamagePercent = 0.5
  m_killWhenLandingInWaterSlop = 10
  m_parachuteOpenSound = new AudioEventRTS()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    OpenContainModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<ParachuteContainModuleData>[] = [
  ['PitchRateMax', INI.parseAngularVelocityReal, null, 'm_pitchRateMax'],
  ['RollRateMax', INI.parseAngularVelocityReal, null, 'm_rollRateMax'],
  ['LowAltitudeDamping', INI.parseReal, null, 'm_lowAltitudeDamping'],
  ['ParachuteOpenDist', INI.parseReal, null, 'm_paraOpenDist'],
  ['KillWhenLandingInWaterSlop', INI.parseReal, null, 'm_killWhenLandingInWaterSlop'],
  ['FreeFallDamagePercent', INI.parsePercentToReal, null, 'm_freeFallDamagePercent'],
  ['ParachuteOpenSound', INI.parseAudioEventRTS, null, 'm_parachuteOpenSound'],
  [null, null, null, 0],
]

export class ParachuteContain extends OpenContain {
  m_pitch = 0
  m_roll = 0
  m_pitchRate = 0
  m_rollRate = 0
  m_startZ = NO_START_Z
  m_isLandingOverrideSet = false
  m_landingOverride = new Coord3D()
  m_riderAttachBone = new Coord3D()
  m_riderSwayBone = new Coord3D()
  m_paraAttachBone = new Coord3D()
  m_paraSwayBone = new Coord3D()
  m_riderAttachOffset = new Coord3D()
  m_riderSwayOffset = new Coord3D()
  m_paraAttachOffset = new Coord3D()
  m_paraSwayOffset = new Coord3D()
  m_needToUpdateRiderBones = true
  m_needToUpdateParaBones = true
  m_opened = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    const d = this.getParachuteContainModuleData()
    if (d) {
      this.m_pitchRate = GameLogicRandomValueReal(-d.m_pitchRateMax, d.m_pitchRateMax)
      this.m_rollRate = GameLogicRandomValueReal(-d.m_rollRateMax, d.m_rollRateMax)
    }

    this.getObject()!.setStatus(PARACHUTING)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ParachuteContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getParachuteContainModuleData(): ParachuteContainModuleData { return this.getModuleData() as ParachuteContainModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ParachuteContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, ParachuteContainModuleData.buildFieldParse)
    return data
  }

  override isEnclosingContainerFor(obj: Object | null): boolean { return false } // Does this type of Contain Visibly enclose its contents?
  override isSpecialZeroSlotContainer(): boolean { return true }
  isFullyEnclosingContainer(): boolean { return false }

  /**
   * this is called whenever a drawable is bound to the object.
   * drawable is NOT guaranteed to be non-null.
   */
  override onDrawableBoundToObject(): void {
    const draw = this.getObject()!.getDrawable()
    if (draw) draw.setDrawableHidden(!this.m_opened)
  }

  calcSwayMtx(offset: Coord3D, mtx: Matrix3D): void {
    mtx.Make_Identity()
    mtx.Translate(offset.x, offset.y, offset.z)
    mtx.In_Place_Pre_Rotate_X(this.m_roll)
    mtx.In_Place_Pre_Rotate_Y(this.m_pitch)
    mtx.Translate(-offset.x, -offset.y, -offset.z)
  }

  updateBonePositions(): void {
    if (this.m_needToUpdateParaBones) {
      this.m_needToUpdateParaBones = false // yeah, even if not found.

      const parachuteDraw = this.getObject()!.getDrawable()
      if (parachuteDraw) {
        if (parachuteDraw.getPristineBonePositions('PARA_COG', 0, [this.m_paraSwayBone], null, 1) !== 1) this.m_paraSwayBone.zero()

        if (parachuteDraw.getPristineBonePositions('PARA_ATTCH', 0, [this.m_paraAttachBone], null, 1) !== 1) this.m_paraAttachBone.zero()
      }
    }

    if (this.m_needToUpdateRiderBones) {
      this.m_needToUpdateRiderBones = false // yeah, even if not found.

      const rider = this.getContainCount() > 0 ? this.getContainList()[0]! : null
      const riderDraw = rider ? rider.getDrawable() : null
      if (riderDraw) {
        if (riderDraw.getPristineBonePositions('PARA_MAN', 0, [this.m_riderAttachBone], null, 1) !== 1) {
          this.m_riderAttachBone.zero()
          this.m_riderAttachBone.z = fround(this.m_riderAttachBone.z + riderDraw.getDrawableGeometryInfo().getMaxHeightAbovePosition())
        }
      }
    }
  }

  updateOffsetsFromBones(): void {
    const objPos = this.getObject()!.getPosition()!

    this.getObject()!.convertBonePosToWorldPos(this.m_paraSwayBone, null, this.m_paraSwayOffset, null)
    this.m_paraSwayOffset.x = fround(this.m_paraSwayOffset.x - objPos.x)
    this.m_paraSwayOffset.y = fround(this.m_paraSwayOffset.y - objPos.y)
    this.m_paraSwayOffset.z = fround(this.m_paraSwayOffset.z - objPos.z)

    this.getObject()!.convertBonePosToWorldPos(this.m_paraAttachBone, null, this.m_paraAttachOffset, null)
    this.m_paraAttachOffset.x = fround(this.m_paraAttachOffset.x - objPos.x)
    this.m_paraAttachOffset.y = fround(this.m_paraAttachOffset.y - objPos.y)
    this.m_paraAttachOffset.z = fround(this.m_paraAttachOffset.z - objPos.z)

    const rider = this.getContainCount() > 0 ? this.getContainList()[0]! : null
    if (rider) {
      const riderPos = rider.getPosition()!

      rider.convertBonePosToWorldPos(this.m_riderAttachBone, null, this.m_riderAttachOffset, null)
      this.m_riderAttachOffset.x = fround(this.m_riderAttachOffset.x - riderPos.x)
      this.m_riderAttachOffset.y = fround(this.m_riderAttachOffset.y - riderPos.y)
      this.m_riderAttachOffset.z = fround(this.m_riderAttachOffset.z - riderPos.z)

      this.m_riderAttachOffset.x = fround(this.m_paraAttachOffset.x - this.m_riderAttachOffset.x)
      this.m_riderAttachOffset.y = fround(this.m_paraAttachOffset.y - this.m_riderAttachOffset.y)
      this.m_riderAttachOffset.z = fround(this.m_paraAttachOffset.z - this.m_riderAttachOffset.z)

      this.m_riderSwayOffset.x = fround(this.m_paraSwayOffset.x - this.m_riderAttachOffset.x)
      this.m_riderSwayOffset.y = fround(this.m_paraSwayOffset.y - this.m_riderAttachOffset.y)
      this.m_riderSwayOffset.z = fround(this.m_paraSwayOffset.z - this.m_riderAttachOffset.z)
    }
  }

  /**
   * can this container contain this kind of object?
   * and, if checkCapacity is TRUE, does this container have enough space left to hold the given unit?
   */
  override isValidContainerFor(rider: Object | null, checkCapacity: boolean): boolean {
    if (!rider) return false

    // extend functionality
    if (super.isValidContainerFor(rider, checkCapacity) === false) return false

    const transportSlotCount = rider.getTransportSlotCount()

    // if 0, this object isn't transportable.
    // (exception: infantry are always transportable by parachutes, regardless
    // of this.... this allows us to paradrop pilots, but not transport them
    // by other means)
    if (transportSlotCount === 0 && !rider.isKindOf(KindOfType.KINDOF_INFANTRY) && !rider.isKindOf(KindOfType.KINDOF_PARACHUTABLE)) return false

    // we can only "hold" one item at a time.
    if (this.getContainCount() > 0) return false

    return true
  }

  override containReactToTransformChange(): void {
    // a bit of a cheese festival here... hidden is a flag, not a counter, so when we are dumped
    // from a plane, we might get drawn for a frame before our update is called, meaning we
    // should be briefly visible. put this here to ensure we stay hidden appropriately.
    const draw = this.getObject()!.getDrawable()
    if (draw) draw.setDrawableHidden(!this.m_opened)
  }

  /** called once per frame */
  override update(): UpdateSleepTime {
    super.update()

    const parachute = this.getObject()!
    if (parachute.isDisabledByType(DisabledType.DISABLED_HELD)) {
      return UpdateSleepTime.UPDATE_SLEEP_NONE // my, that was easy
    }

    const parachuteAI = parachute.getAI()

    const draw = parachute.getDrawable()
    const d = this.getParachuteContainModuleData()
    const rider = this.getContainCount() > 0 ? this.getContainList()[0]! : null

    if (this.m_startZ === NO_START_Z) {
      this.m_startZ = parachute.getPosition()!.z
      const groundHeight = G.TheTerrainLogic!.getGroundHeight(parachute.getPosition()!.x, parachute.getPosition()!.y)
      if (fround(this.m_startZ - groundHeight) < fround(2 * d.m_paraOpenDist)) {
        // Oh dear - we ejected too close to the ground, and there isn't enough
        // room to open the chute.  Well, since it's only a game, we'll fudge
        // a little so that the pilot doesn't slam into the ground & stick.
        this.m_startZ = fround(groundHeight + fround(2 * d.m_paraOpenDist))
      }
    }

    if (!this.m_opened) {
      // see if we need to open.
      if (Math.abs(fround(this.m_startZ - parachute.getPosition()!.z)) >= d.m_paraOpenDist) {
        this.m_opened = true
        parachute.clearAndSetModelConditionState(MODELCONDITION_FREEFALL, MODELCONDITION_PARACHUTING)
        this.m_needToUpdateParaBones = true
        if (rider) {
          rider.clearAndSetModelConditionState(MODELCONDITION_FREEFALL, MODELCONDITION_PARACHUTING)
          this.m_needToUpdateRiderBones = true

          const soundToPlay = d.m_parachuteOpenSound.clone()
          soundToPlay.setObjectID(rider.getID())
          G.TheAudio!.addAudioEvent(soundToPlay)
        }

        // When a parachute opens, it should look for a good place to land.  This could be explicitly set
        // by a DeliverPayload, otherwise any place clear is good.
        if (parachuteAI) {
          const target = parachute.getPosition()!.clone()
          if (this.m_isLandingOverrideSet) {
            target.set(this.m_landingOverride)
            if (parachuteAI.getCurLocomotor()) parachuteAI.getCurLocomotor()!.setUltraAccurate(true)
          } else {
            const fpOptions = new FindPositionOptions()
            fpOptions.minRadius = 0
            fpOptions.maxRadius = 100
            fpOptions.relationshipObject = null
            fpOptions.flags = FindPositionFlags.FPF_NONE
            G.ThePartitionManager!.findPositionAround(target, fpOptions, target)
          }
          parachuteAI.aiMoveToPosition(target, CommandSourceType.CMD_FROM_AI)
        }
      } else if (rider && !RTS.GENERALS) {
        rider.clearAndSetModelConditionState(MODELCONDITION_PARACHUTING, MODELCONDITION_FREEFALL)
      }
    }
    draw!.setDrawableHidden(!this.m_opened)

    if (!this.m_opened || this.getContainCount() === 0) {
      // unopened, or empty, chutes, don't collide with anything, to simplify
      // ejections, paradrops, landings, etc...
      parachute.setStatus(NO_COLLISIONS)
      if (rider) rider.setStatus(NO_COLLISIONS)
    } else {
      // opened/nonempty chutes DO collide...
      parachute.clearStatus(NO_COLLISIONS)
      if (rider) rider.clearStatus(NO_COLLISIONS)
    }

    const ai = parachute.getAIUpdateInterface()
    if (ai && !parachute.isEffectivelyDead()) {
      ai.chooseLocomotorSet(this.m_opened ? LocomotorSetType.LOCOMOTORSET_NORMAL : LocomotorSetType.LOCOMOTORSET_FREEFALL)

      const locomotor = ai.getCurLocomotor()
      if (locomotor) {
        // damp the swaying a bunch when we get close, so that things land vertically (or nearly so)
        let altitudeDamping = 0
        if (this.getContainCount() > 0) {
          const rider = this.getContainList()[0]!
          const ALTITUDE_DAMP_START = 20
          if (rider.getHeightAboveTerrain() <= ALTITUDE_DAMP_START) altitudeDamping = d.m_lowAltitudeDamping
        }

        if (this.m_opened) {
          const PITCH_STIFFNESS = locomotor.getPitchStiffness()
          const ROLL_STIFFNESS = locomotor.getRollStiffness()
          const PITCH_DAMPING = fround(locomotor.getPitchDamping() + altitudeDamping)
          const ROLL_DAMPING = fround(locomotor.getRollDamping() + altitudeDamping)
          this.m_pitchRate = fround(this.m_pitchRate + fround(fround(-PITCH_STIFFNESS * this.m_pitch) + fround(-PITCH_DAMPING * this.m_pitchRate))) // spring/damper
          this.m_rollRate = fround(this.m_rollRate + fround(fround(-ROLL_STIFFNESS * this.m_roll) + fround(-ROLL_DAMPING * this.m_rollRate))) // spring/damper

          this.m_pitch = fround(this.m_pitch + this.m_pitchRate)
          this.m_roll = fround(this.m_roll + this.m_rollRate)

          if (this.m_isLandingOverrideSet) {
            // Need to wait until after opening to do this, or else we are sending the message to the Freefall locomotor.
            locomotor.setCloseEnoughDist(10)
            locomotor.setCloseEnoughDist3D(false)
          }
        }

        if (draw) {
          this.updateBonePositions()
          this.updateOffsetsFromBones()

          this.calcSwayMtx(this.m_paraSwayOffset, swayMtx)
          draw.setInstanceMatrix(swayMtx)
        }

        this.positionContainedObjectsRelativeToContainer()
      }
    }

    // allow us to land on bridges!
    const paraPos = this.getObject()!.getPosition()!
    const newLayer = G.TheTerrainLogic!.getHighestLayerForDestination(paraPos)
    this.getObject()!.setLayer(newLayer)
    if (rider) rider.setLayer(newLayer)

    // If we have lost our passenger for whatever reason, die early.  Otherwise we just sit around forever.
    if (this.getContainCount() === 0) this.getObject()!.kill()

    // the collide system doesn't always collide us with the ground if we fall into water.
    // so force the issue.
    if (
      !this.getObject()!.isEffectivelyDead() &&
      this.getObject()!.getLayer() === PathfindLayerEnum.LAYER_GROUND &&
      G.TheTerrainLogic!.isUnderwater(paraPos.x, paraPos.y, waterLevel) &&
      fround(paraPos.z - waterLevel.value) < d.m_killWhenLandingInWaterSlop
    ) {
      this.getObject()!.kill()
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** object now contains 'rider' */
  override onContaining(rider: Object | null, wasSelected: boolean): void {
    super.onContaining(rider, wasSelected)

    // objects inside a transport are held
    rider!.setDisabled(DisabledType.DISABLED_HELD)
    rider!.setStatus(PARACHUTING)

    rider!.clearAndSetModelConditionState(MODELCONDITION_PARACHUTING, MODELCONDITION_FREEFALL)
    this.m_needToUpdateRiderBones = true

    // position him correctly.
    this.positionRider(rider!)
  }

  /** object no longer contains 'rider' */
  override onRemoving(rider: Object | null): void {
    super.onRemoving(rider)

    const d = this.getParachuteContainModuleData()

    // object is no longer held inside a transport
    rider!.clearDisabled(DisabledType.DISABLED_HELD)
    rider!.clearStatus(PARACHUTING)

    // mark parachute as "no-collisions"... it is just ephemeral at this point,
    // and having the chute collide with the soldier (and both bounce apart) is
    // just dumb-lookin'...
    this.getObject()!.setStatus(NO_COLLISIONS)

    // position him correctly.
    this.positionRider(rider!)

    rider!.clearModelConditionFlags(FREEFALL_OR_PARACHUTING)
    this.m_needToUpdateRiderBones = true

    // temporarily mark the guy as being allowed to fall
    // (overriding his locomotor's stick-to-ground attribute).
    // this will be reset (by PhysicsBehavior) when he touches the ground.
    const physics = rider!.getPhysics()
    if (physics) {
      physics.setAllowToFall(true)

      const force = new Coord3D()
      physics.applyForce(force) // force its physics to wake up... should be done when DISABLED_HELD is cleared, but it not, and scared to do it now.
    }

    const riderAI = rider!.getAIUpdateInterface()
    if (riderAI) {
      const controller = rider!.getControllingPlayer()
      if (controller && controller.isSkirmishAIPlayer()) {
        riderAI.aiHunt(CommandSourceType.CMD_FROM_AI) // hunt, as per Dustin's request.
      } else {
        let hasRallyPoint = false
        // Get the transport of the rider
        const transport = RTS.GENERALS ? null : G.TheGameLogic!.findObjectByID(rider!.getProducerID())
        if (transport) {
          // Get the building that produced the transport
          const transportProducer = G.TheGameLogic!.findObjectByID(transport.getProducerID())
          if (transportProducer) {
            // See if we need to set a rally point for the object being parachuted
            const exitInterface = transportProducer.getObjectExitInterface()
            if (exitInterface && exitInterface.useSpawnRallyPoint()) {
              exitInterface.exitObjectViaDoor(rider, ExitDoorType.DOOR_1)
              hasRallyPoint = true
            }
          }
        }

        if (!hasRallyPoint) riderAI.aiIdle(CommandSourceType.CMD_FROM_AI) // become idle.
      }
    }

    // if we land in the water, we die. alas.
    const riderPos = rider!.getPosition()!
    const waterZ = ref(0)
    const terrainZ = ref(0)
    if (
      G.TheTerrainLogic!.isUnderwater(riderPos.x, riderPos.y, waterZ, terrainZ) &&
      riderPos.z <= fround(waterZ.value + d.m_killWhenLandingInWaterSlop) &&
      rider!.getLayer() === PathfindLayerEnum.LAYER_GROUND
    ) {
      // don't call kill(); do it manually, so we can specify DEATH_FLOODED
      const damageInfo = new DamageInfo()
      damageInfo.in.m_damageType = DamageType.DAMAGE_WATER // use this instead of UNRESISTABLE so we don't get a dusty damage effect
      damageInfo.in.m_deathType = DeathType.DEATH_FLOODED
      damageInfo.in.m_sourceID = ObjectID.INVALID_ID
      damageInfo.in.m_amount = HUGE_DAMAGE_AMOUNT
      rider!.attemptDamage(damageInfo)
    }

    if (RTS.GENERALS) return

    // Kill if we landed on impassable ground
    const cellX = REAL_TO_INT(fround(rider!.getPosition()!.x / PATHFIND_CELL_SIZE))
    const cellY = REAL_TO_INT(fround(rider!.getPosition()!.y / PATHFIND_CELL_SIZE))

    const cell = G.TheAI!.pathfinder()!.getCell(rider!.getLayer(), cellX, cellY)
    const cellType = cell ? cell.getType() : PathfindCell_CellType.CELL_IMPASSABLE

    // If we land outside the map from a faulty parachute, we die too.
    // Otherwise we exist outside the PartitionManger like a cheater.
    if (rider!.isOffMap() || cellType === PathfindCell_CellType.CELL_CLIFF || cellType === PathfindCell_CellType.CELL_WATER || cellType === PathfindCell_CellType.CELL_IMPASSABLE) {
      // The Paradrop command was legal, the parachute destination was legal, but the parachute
      // can still fail to adjust back on the map.  SO this is the place to cap the cheater.
      rider!.kill()
    }

    // Note: for future enhancement of this feature, we should test the object against the cell type he is on,
    // using obj->getAI()->hasLocomotorForSurface( __ ). We cshould not assume here that the parachutist can not
    // find happiness on cliffs or water or whatever.
  }

  positionRider(rider: Object): void {
    this.updateBonePositions()
    this.updateOffsetsFromBones()

    const pos = newRiderPos
    pos.set(this.getObject()!.getPosition()!)
    pos.x = fround(pos.x + this.m_riderAttachOffset.x)
    pos.y = fround(pos.y + this.m_riderAttachOffset.y)
    pos.z = fround(pos.z + this.m_riderAttachOffset.z)
    rider.setPosition(pos)

    const alt = rider.getHeightAboveTerrain()
    if (alt < 0) {
      // don't let him go below ground.
      pos.z = fround(pos.z - alt)
      rider.setPosition(pos)
    }

    rider.setOrientation(this.getObject()!.getOrientation())

    const draw = rider.getDrawable()
    if (draw) {
      if (rider.isDisabledByType(DisabledType.DISABLED_HELD)) {
        this.calcSwayMtx(this.m_riderSwayOffset, swayMtx)
        draw.setInstanceMatrix(swayMtx)
      } else {
        draw.setInstanceMatrix(null)
      }
    }
  }

  override positionContainedObjectsRelativeToContainer(): void {
    for (const it of this.getContainList()) this.positionRider(it!)
  }

  /** Instead of falling peacefully towards a clear spot, I will now aim here */
  override setOverrideDestination(override: Coord3D | null): void {
    // Instead of trying to float straight down, I am going to nail this spot.
    this.m_landingOverride.set(override!)
    this.m_isLandingOverrideSet = true
  }

  override onDie(damageInfo: DamageInfo | null): void {
    // if we are airborne when killed, the guy falls screaming to his death...
    if (this.getObject()!.isSignificantlyAboveTerrain()) {
      const rider = this.getContainCount() > 0 ? this.getContainList()[0]! : null
      if (rider) {
        this.removeAllContained()
        const d = this.getParachuteContainModuleData()
        if (d.m_freeFallDamagePercent > 0) {
          // do some damage just for losing your parachute.
          // not very realistic, but practical to help ensure that
          // you really do die from going "splat" on the ground.
          const extraDamageInfo = new DamageInfo()
          extraDamageInfo.in.m_damageType = DamageType.DAMAGE_FALLING
          extraDamageInfo.in.m_deathType = DeathType.DEATH_SPLATTED
          extraDamageInfo.in.m_sourceID = damageInfo!.in.m_sourceID
          extraDamageInfo.in.m_amount = fround(rider.getBodyModule()!.getMaxHealth() * d.m_freeFallDamagePercent)
          rider.attemptDamage(extraDamageInfo)
        }
        const physics = rider.getPhysics()
        if (physics) {
          physics.setAllowToFall(true)
          physics.setIsInFreeFall(true) // bwah ha ha

          const force = new Coord3D()
          physics.applyForce(force) // force its physics to wake up... should be done when DISABLED_HELD is cleared, but it not, and scared to do it now.
        }
      }
    }

    super.onDie(damageInfo)
  }

  override onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void {
    // Note that other == null means "collide with ground"
    if (other === null) {
      // if we're in a container (eg, a transport plane), just ignore this...
      if (this.getObject()!.getContainedBy() !== null) return

      this.removeAllContained()

      // kill it, so that the chute's SlowDeath will trigger!
      this.getObject()!.kill()
    }
  }

  override crc(xfer: Xfer): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // pitch
    xfer.xferReal(refTo(this, 'm_pitch'))

    // roll
    xfer.xferReal(refTo(this, 'm_roll'))

    // pitch rage
    xfer.xferReal(refTo(this, 'm_pitchRate'))

    // roll rate
    xfer.xferReal(refTo(this, 'm_rollRate'))

    // start Z
    xfer.xferReal(refTo(this, 'm_startZ'))

    // is landing override set
    xfer.xferBool(refTo(this, 'm_isLandingOverrideSet'))

    // landing override
    xfer.xferCoord3D(this.m_landingOverride)

    // rider attach bone
    xfer.xferCoord3D(this.m_riderAttachBone)

    // rider sway bone
    xfer.xferCoord3D(this.m_riderSwayBone)

    // para attach bone
    xfer.xferCoord3D(this.m_paraAttachBone)

    // para sway bone
    xfer.xferCoord3D(this.m_paraSwayBone)

    // rider attach offset
    xfer.xferCoord3D(this.m_riderAttachOffset)

    // rider sway offset
    xfer.xferCoord3D(this.m_riderSwayOffset)

    // para attach offset
    xfer.xferCoord3D(this.m_paraAttachOffset)

    // para sway offset
    xfer.xferCoord3D(this.m_paraSwayOffset)

    // need to update rider bones
    xfer.xferBool(refTo(this, 'm_needToUpdateRiderBones'))

    // need to update para bones
    xfer.xferBool(refTo(this, 'm_needToUpdateParaBones'))

    // opened
    xfer.xferBool(refTo(this, 'm_opened'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
