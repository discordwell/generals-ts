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

// Translated to TypeScript and changed: HeightDieUpdate.cpp and HeightDieUpdate.h.

import {
  Coord3D, DistanceCalculationType, type FieldParse, G, INI, KINDOFMASK_NONE, KindOfType, MAKE_KINDOF_MASK, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type PartitionFilter,
  PartitionFilterAcceptByKindOf, PathfindLayerEnum, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround
const UINT_MAX = 0xffffffff

const nk = new StaticNameKey('HeightDieUpdate')

/** Of update, which only GameLogic calls. */
const ground = new Coord3D()
let filters: PartitionFilter[] | null = null

const dataFieldParse: readonly FieldParse<HeightDieUpdateModuleData>[] = [
  ['TargetHeight', INI.parseReal, null, 'm_targetHeightAboveTerrain'],
  ['TargetHeightIncludesStructures', INI.parseBool, null, 'm_targetHeightIncludesStructures'],
  ['OnlyWhenMovingDown', INI.parseBool, null, 'm_onlyWhenMovingDown'],
  ['DestroyAttachedParticlesAtHeight', INI.parseReal, null, 'm_destroyAttachedParticlesAtHeight'],
  ['SnapToGroundOnDeath', INI.parseBool, null, 'm_snapToGroundOnDeath'],
  ['InitialDelay', INI.parseDurationUnsignedInt, null, 'm_initialDelay'],
  [null, null, null, 0],
]

export class HeightDieUpdateModuleData extends UpdateModuleData {
  /** die at this height above terrain */
  m_targetHeightAboveTerrain = 0
  /** target height considers terrain AND structure height underneath us */
  m_targetHeightIncludesStructures = false
  /** don't detonate unless moving in downward z dir */
  m_onlyWhenMovingDown = false
  /** HACK, destroy any attached particle system of object when below this height */
  m_destroyAttachedParticlesAtHeight = -1
  m_snapToGroundOnDeath = false
  /** Don't explode before this time */
  m_initialDelay = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Objects that will die when they are a certain height above the terrain or objects */
export class HeightDieUpdate extends UpdateModule {
  /** TRUE once we have triggered death */
  m_hasDied = false
  /** TRUE once we destroy attached systems (so we do it only once) */
  m_particlesDestroyed = false
  /** we record our last position for logic that needs to know our direction of travel */
  m_lastPosition = new Coord3D(-1, -1, -1)
  /** Earliest we are allowed to think about dying */
  m_earliestDeathFrame = UINT_MAX

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new HeightDieUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getHeightDieUpdateModuleData(): HeightDieUpdateModuleData { return this.getModuleData() as HeightDieUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new HeightDieUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, HeightDieUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    const now = G.TheGameLogic!.getFrame()
    if (this.m_earliestDeathFrame === UINT_MAX) this.m_earliestDeathFrame = (now + this.getHeightDieUpdateModuleData().m_initialDelay) >>> 0

    // If at least a one frame delay has been set, then stop for a while
    if (this.m_earliestDeathFrame > now) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // do nothing if we're contained within other objects ... like a transport
    if (this.getObject()!.getContainedBy() !== null) {
      // keep track of our last position even though we're not doing anything yet
      this.m_lastPosition.set(this.getObject()!.getPosition()!)

      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    const modData = this.getHeightDieUpdateModuleData()

    // The object's own position, which setPosition below changes.
    const pos = this.getObject()!.getPosition()!

    let directionOK = true
    if (this.m_hasDied === false) {
      if (modData.m_onlyWhenMovingDown) {
        if (pos.z >= this.m_lastPosition.z) directionOK = false
      }

      let terrainHeightAtPos = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)

      // if including structures, check for bridges
      if (modData.m_targetHeightIncludesStructures) {
        const layer = G.TheTerrainLogic!.getHighestLayerForDestination(pos)
        if (layer !== PathfindLayerEnum.LAYER_GROUND) {
          const layerHeight = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, layer)
          if (layerHeight > terrainHeightAtPos) terrainHeightAtPos = layerHeight
        }
      }

      // our target height to die at is by default the height specified in the INI entry above
      // the terrain ... we may change our target height if we care about dying above
      // objects under us (see below)
      let targetHeight = fround(terrainHeightAtPos + modData.m_targetHeightAboveTerrain)

      // if we consider objects under us ... we will die when we are the specified distance above those objects
      if (modData.m_targetHeightIncludesStructures === true) {
        // scan all objects in the radius of our extent and find the tallest height among them
        filters ??= [new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE), KINDOFMASK_NONE)]
        const range = this.getObject()!.getGeometryInfo().getBoundingCircleRadius()
        const iter = G.ThePartitionManager!.iterateObjectsInRange(this.getObject(), range, DistanceCalculationType.FROM_BOUNDINGSPHERE_3D, filters)!

        let tallestHeight = 0
        for (let obj = iter.first(); obj; obj = iter.next()) {
          // ignore ourselves
          if (obj === this.getObject()) continue

          // store the height of the tallest object under us
          const thisHeight = obj.getGeometryInfo().getMaxHeightAbovePosition()

          if (thisHeight > tallestHeight) tallestHeight = thisHeight
        }

        // our target height is either the height above the terrain as specified by the INI
        // entry for the object that has this update ... or it is the building height of the
        // tallest thing under us
        if (tallestHeight > modData.m_targetHeightAboveTerrain) targetHeight = fround(tallestHeight + terrainHeightAtPos)
        iter.destroy()
      }

      // if we are below the target height ... DIE!
      if (pos.z < targetHeight && directionOK) {
        // if we're supposed to snap us to the ground on death do so
        // AND: even if we're not snapping to ground, be sure we don't go BELOW ground
        if (modData.m_snapToGroundOnDeath || pos.z < terrainHeightAtPos) {
          ground.x = pos.x
          ground.y = pos.y
          ground.z = terrainHeightAtPos
          this.getObject()!.setPosition(ground)
        }

        this.getObject()!.kill()

        // we have died ... don't do this again
        this.m_hasDied = true
      }
    }

    // if our height is below the destroy attached particles height above the terrain, clean them up from the particle system
    if (this.m_particlesDestroyed === false && pos.z < modData.m_destroyAttachedParticlesAtHeight && (this.m_hasDied || directionOK)) {
      G.TheParticleSystemManager!.destroyAttachedSystems(this.getObject())

      // don't do this again
      this.m_particlesDestroyed = true
    }

    // save our current position as the last position we monitored
    this.m_lastPosition.set(pos)

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** 2: m_earliestDeathFrame */
  override xfer(xfer: Xfer): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_hasDied'))
    xfer.xferBool(refTo(this, 'm_particlesDestroyed'))
    xfer.xferCoord3D(this.m_lastPosition)

    if (version.value >= 2) xfer.xferUnsignedInt(refTo(this, 'm_earliestDeathFrame'))
    else this.m_earliestDeathFrame = 0
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
