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

// Translated to TypeScript and changed: TensileFormationUpdate.cpp and TensileFormationUpdate.h.
// Left out: tensorSum and inertiaNormal in update, which the C++ computes and never reads.

import {
  AudioEventRTS, BodyDamageType, Coord3D, DistanceCalculationType, type FieldParse, G, GameLogicRandomValueReal, INI, KindOfType, MAKE_MODELCONDITION_MASK, ModelConditionFlagType, type Module, type ModuleData,
  type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, PI, PartitionFilter, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('TensileFormationUpdate')
const theTFUKey = new StaticNameKey('TensileFormationUpdate')

const MOVING = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_MOVING)
const FREEFALL = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_FREEFALL)
const POST_COLLAPSE = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_POST_COLLAPSE)

// Of update, which only GameLogic calls.
const normal = new Coord3D()
const slope = new Coord3D()
const newPos = new Coord3D()
const desiredPos = new Coord3D()

function getTFU(obj: Object): TensileFormationUpdate | null {
  return obj.findUpdateModule(theTFUKey.key()) as TensileFormationUpdate | null
}

class PartitionFilterTensileFormationMember extends PartitionFilter {
  m_obj: Object | null
  constructor(obj: Object | null) {
    super()
    this.m_obj = obj
  }
  override allow(objOther: Object): boolean {
    return getTFU(objOther) !== null
  }
}

export class TensileFormationUpdateModuleData extends UpdateModuleData {
  m_enabled = false
  m_crackSound = new AudioEventRTS()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<TensileFormationUpdateModuleData>[] = [
  ['Enabled', INI.parseBool, null, 'm_enabled'],
  ['CrackSound', INI.parseAudioEventRTS, null, 'm_crackSound'],
  [null, null, null, 0],
]

export class TensileFormationUpdate_TensileLink {
  id: ObjectID = ObjectID.INVALID_ID
  tensor = new Coord3D()
}

/** Springy formation movement like that of say, an avalanche */
export class TensileFormationUpdate extends UpdateModule {
  /** standard textile algorithm */
  m_links = Array.from({ length: 4 }, () => new TensileFormationUpdate_TensileLink())
  m_inertia = new Coord3D()
  m_enabled: boolean
  m_linksInited = false
  m_motionlessCounter = 0
  m_life = 0
  m_lowestSlideElevation = 255
  m_crackSound = new AudioEventRTS()

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const modData = this.getTensileFormationUpdateModuleData()

    // save our initial enabled status based on INI settings
    this.m_enabled = modData.m_enabled

    this.m_crackSound.set(modData.m_crackSound)
    this.m_crackSound.setObjectID(this.getObject()!.getID())

    G.TheAI!.pathfinder()!.createAWallFromMyFootprint(this.getObject()) // Temporarily treat this object as an obstacle.
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new TensileFormationUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getTensileFormationUpdateModuleData(): TensileFormationUpdateModuleData {
    return this.getModuleData() as TensileFormationUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new TensileFormationUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, TensileFormationUpdateModuleData.buildFieldParse)
    return data
  }

  /** enable/disable formation */
  setEnabled(enabled: boolean): void { this.m_enabled = enabled }

  initLinks(): void {
    this.m_linksInited = true

    const obj = this.getObject()
    if (!obj) return

    const filters = [new PartitionFilterTensileFormationMember(this.getObject())]
    const iter = G.ThePartitionManager!.iterateObjectsInRange(this.getObject(), 1000, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D, filters)!

    let closestDistance = fround(99999.9)
    let thisDistance = fround(99999.9)
    const myPos = obj.getPosition()!
    const delta = new Coord3D()

    for (let other = iter.first(); other; other = iter.next()) {
      const theirPos = other.getPosition()!
      delta.set_Real_Real_Real(fround(theirPos.x - myPos.x), fround(theirPos.y - myPos.y), fround(theirPos.z - myPos.z))

      thisDistance = delta.length()
      if (closestDistance > thisDistance) {
        closestDistance = thisDistance

        // push a new link
        for (let t = 3; t > 0; --t) {
          this.m_links[t]!.id = this.m_links[t - 1]!.id
          this.m_links[t]!.tensor.set(this.m_links[t - 1]!.tensor)
        }

        this.m_links[0]!.id = other.getID()
        this.m_links[0]!.tensor.set(delta)
      }
    }

    this.getObject()!.setOrientation(GameLogicRandomValueReal(-PI, PI))
    iter.destroy()
  }

  override update(): UpdateSleepTime {
    if (!this.m_linksInited) this.initLinks()

    if (this.m_enabled === false) {
      // We are all going to sit here idle and do not much of anything until one of us gets hurt
      const body = this.getObject()!.getBodyModule()!
      const bdt = body.getDamageState()

      if (bdt >= BodyDamageType.BODY_DAMAGED) {
        // THen the hurt one (maybe me) will tell every other member of the formation to enable
        // So we will start moving
        this.setEnabled(true)

        G.TheAI!.pathfinder()!.removeWallFromMyFootprint(this.getObject()) // Undo createAWallFromMyFootprint.

        // ALert players of disaster happening
        if (!this.m_crackSound.isCurrentlyPlaying()) this.m_crackSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_crackSound))
      } else return UPDATE_SLEEP(30)
    }

    const draw = this.getObject()!.getDrawable()
    if (!draw) return UpdateSleepTime.UPDATE_SLEEP_NONE

    this.m_life = (this.m_life + 1) >>> 0
    if (this.m_life > 300) {
      draw.clearModelConditionFlags(MOVING)
      draw.clearModelConditionFlags(FREEFALL)
      draw.clearModelConditionFlags(POST_COLLAPSE)

      const body = this.getObject()!.getBodyModule()!
      body.setDamageState(BodyDamageType.BODY_RUBBLE)

      G.TheAI!.pathfinder()!.createAWallFromMyFootprint(this.getObject()) // Temporarily treat this object as an obstacle.

      return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    }

    if (this.m_life % 30 === 29) this.propagateDislodgement(true)

    // APPLY PHYSICS
    const pos = this.getObject()!.getPosition()!

    normal.set_Real_Real_Real(0, 0, 1)
    G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y, normal) // which way does the ground slope?

    slope.set_Real_Real_Real(normal.x, normal.y, 0)
    const steepness = fround(1 - normal.z)
    slope.scale(fround(fround(0.3) + steepness))

    this.m_inertia.add(slope)

    const friction = fround(0.95)
    this.m_inertia.scale(friction)

    newPos.x = fround(pos.x + this.m_inertia.x) // flow down the slope
    newPos.y = fround(pos.y + this.m_inertia.y)
    newPos.z = G.TheTerrainLogic!.getGroundHeight(newPos.x, newPos.y) // rest on surface here

    const tree = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
      newPos, this.getObject()!.getGeometryInfo().getMajorRadius(), DistanceCalculationType.FROM_CENTER_2D)!
    if (tree.isKindOf(KindOfType.KINDOF_SHRUBBERY)) tree.topple(this.m_inertia, this.m_inertia.length(), 1) // No Bounce

    // APPLY TENSORS
    for (let t = 0; t < 4; ++t) {
      const other = G.TheGameLogic!.findObjectByID(this.m_links[t]!.id)

      if (other) {
        desiredPos.set(other.getPosition()!)
        desiredPos.sub(this.m_links[t]!.tensor)

        newPos.x = fround(fround(newPos.x * fround(0.93)) + fround(desiredPos.x * fround(0.07)))
        newPos.y = fround(fround(newPos.y * fround(0.93)) + fround(desiredPos.y * fround(0.07)))
        newPos.z = Math.min(this.m_lowestSlideElevation, G.TheTerrainLogic!.getGroundHeight(newPos.x, newPos.y)) // rest on surface here
      }
    }

    draw.setModelConditionFlags(POST_COLLAPSE)

    if (this.m_life < 200) draw.setModelConditionFlags(MOVING)
    else draw.clearModelConditionFlags(MOVING)

    if (Math.abs(fround(pos.z - newPos.z)) > fround(0.2) && this.m_life < 100) draw.setModelConditionFlags(FREEFALL)
    else draw.clearModelConditionFlags(FREEFALL)

    this.m_lowestSlideElevation = newPos.z
    this.getObject()!.setPosition(newPos)

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  propagateDislodgement(_enabled: boolean): void {
    const filters = [new PartitionFilterTensileFormationMember(this.getObject())]
    const iter = G.ThePartitionManager!.iterateObjectsInRange(this.getObject(), 100, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D, filters)!
    for (let other = iter.first(); other; other = iter.next()) {
      const body = other.getBodyModule()
      if (body) body.setDamageState(BodyDamageType.BODY_DAMAGED)
    }

    for (let t = 0; t < 4; ++t) {
      const other = G.TheGameLogic!.findObjectByID(this.m_links[t]!.id)
      if (other) {
        const body = other.getBodyModule()
        if (body) body.setDamageState(BodyDamageType.BODY_DAMAGED)
      }
    }
    iter.destroy()
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_enabled'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
