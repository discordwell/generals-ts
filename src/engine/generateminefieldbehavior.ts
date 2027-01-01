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

// Translated to TypeScript and changed: GenerateMinefieldBehavior.cpp and GenerateMinefieldBehavior.h.

import {
  BehaviorModule, BehaviorModuleData, Coord3D, Cos, type DamageInfo, type DieModuleInterface, FXList, type FieldParse, G, GameLogicRandomValueReal, type GeometryInfo, GeometryType, INI, KindOfType,
  Matrix3D, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, PI, PathfindLayerEnum, REAL_TO_INT_CEIL, Sin,
  StaticNameKey, type Team, type Thing, type ThingTemplate, UpdateModule, UpdateSleepTime, type UpgradeMaskType, type UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, Vector3, WWMath, type Xfer,
  XferMode, mixin, ref, refTo, sqr, RTS, UpdateModuleInterface, learnFrom, Pro,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('GenerateMinefieldBehavior')

/** Not in the C++, where a mine of no size goes on for ever. In a row, or in a footprint; those of the game have some tens. */
const MOST_MINES = 1000
/** Of a smart border. Those of the game have two or three. */
const MOST_RINGS = 100
const atMost = (numMines: number): number => Math.max(1, Math.min(numMines, MOST_MINES))

const dataFieldParse: readonly FieldParse<GenerateMinefieldBehaviorModuleData>[] = [
  ['MineName', INI.parseAsciiString, null, 'm_mineName'],
  ['UpgradedMineName', INI.parseAsciiString, null, 'm_mineNameUpgraded'],
  ['UpgradedTriggeredBy', INI.parseAsciiString, null, 'm_mineUpgradeTrigger'],
  ['GenerationFX', INI.parseFXList, null, 'm_genFX'],
  ['DistanceAroundObject', INI.parseReal, null, 'm_distanceAroundObject'],
  ['MinesPerSquareFoot', INI.parseReal, null, 'm_minesPerSquareFoot'],
  ['GenerateOnlyOnDeath', INI.parseBool, null, 'm_onDeath'],
  ['BorderOnly', INI.parseBool, null, 'm_borderOnly'],
  ['SmartBorder', INI.parseBool, null, 'm_smartBorder'],
  ['SmartBorderSkipInterior', INI.parseBool, null, 'm_smartBorderSkipInterior'],
  ['AlwaysCircular', INI.parseBool, null, 'm_alwaysCircular'],
  ['Upgradable', INI.parseBool, null, 'm_upgradable'],
  ['RandomJitter', INI.parsePercentToReal, null, 'm_randomJitter'],
  ['SkipIfThisMuchUnderStructure', INI.parsePercentToReal, null, 'm_skipIfThisMuchUnderStructure'],
  [null, null, null, 0],
]

export class GenerateMinefieldBehaviorModuleData extends BehaviorModuleData {
  m_upgradeMuxData = new UpgradeMuxData()
  m_mineName = ''
  m_mineNameUpgraded = ''
  m_mineUpgradeTrigger = ''
  m_genFX: FXList | null = null
  m_distanceAroundObject = G.TheWritableGlobalData!.m_standardMinefieldDistance
  m_minesPerSquareFoot = G.TheWritableGlobalData!.m_standardMinefieldDensity
  m_randomJitter = 0
  m_skipIfThisMuchUnderStructure = fround(0.33)
  m_onDeath = false
  m_borderOnly = true
  m_alwaysCircular = false
  m_upgradable = false
  m_smartBorder = false
  m_smartBorderSkipInterior = true

  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(UpgradeMuxData.getFieldParse(), 'm_upgradeMuxData')
  }
}

function isAnythingTooClose2D(v: readonly Object[], pos: Coord3D, minDistSqr: number): boolean {
  for (const it of v) {
    const p = it.getPosition()!
    const distSqr = fround(sqr(fround(p.x - pos.x)) + sqr(fround(p.y - pos.y)))
    if (distSqr < minDistSqr) return true
  }
  return false
}

function offsetBySmallRandomAmount(pt: Coord3D, maxAmt: number): void {
  pt.x = fround(pt.x + GameLogicRandomValueReal(-maxAmt, maxAmt))
  pt.y = fround(pt.y + GameLogicRandomValueReal(-maxAmt, maxAmt))
}

/** `pos` is not used in the C++ either: the matrix is that of the object, so the mines go around it and not around a target. */
function makeCorner(pos: Coord3D, majorRadius: number, minorRadius: number, mtx: Matrix3D, corner: Coord3D): void {
  const tmp = new Vector3(majorRadius, minorRadius, 0)
  Matrix3D.Transform_Vector(mtx, tmp, tmp)
  corner.x = tmp.X
  corner.y = tmp.Y
  corner.z = tmp.Z
}

export interface GenerateMinefieldBehavior extends UpgradeMux {}
export class GenerateMinefieldBehavior extends UpdateModule implements DieModuleInterface, UpgradeMux {
  m_upgradeExecuted = false

  m_target = new Coord3D()
  m_hasTarget = false
  m_generated = false
  m_upgraded = false
  m_mineList: ObjectID[] = []

  override destroy(): void {
    this.m_mineList.length = 0
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new GenerateMinefieldBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getGenerateMinefieldBehaviorModuleData(): GenerateMinefieldBehaviorModuleData { return this.getModuleData() as GenerateMinefieldBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new GenerateMinefieldBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, GenerateMinefieldBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return (RTS.GENERALS ? 0 : UpdateModule.getInterfaceMask()) | ModuleInterfaceType.MODULEINTERFACE_DIE | ModuleInterfaceType.MODULEINTERFACE_UPGRADE }
  /** In Generals this module has no update. */
  override getUpdate(): UpdateModuleInterface | null { return RTS.GENERALS ? null : this }
  override getDie(): DieModuleInterface | null { return this }
  override getUpgrade(): UpgradeModuleInterface | null { return this }

  isSubObjectsUpgrade(): boolean { return false }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void {
    this.getGenerateMinefieldBehaviorModuleData().m_upgradeMuxData.getUpgradeActivationMasks(activation, conflicting)
  }
  performUpgradeFX(): void { this.getGenerateMinefieldBehaviorModuleData().m_upgradeMuxData.performUpgradeFX(this.getObject()) }
  processUpgradeRemoval(): void { this.getGenerateMinefieldBehaviorModuleData().m_upgradeMuxData.muxDataProcessUpgradeRemoval(this.getObject()) }
  requiresAllActivationUpgrades(): boolean { return this.getGenerateMinefieldBehaviorModuleData().m_upgradeMuxData.m_requiresAllTriggers }

  upgradeImplementation(): void {
    this.placeMines()
  }

  onDie(damageInfo: DamageInfo | null): void {
    const d = this.getGenerateMinefieldBehaviorModuleData()

    if (d.m_onDeath) this.placeMines()
  }

  setMinefieldTarget(pos: Coord3D | null): void {
    if (pos) {
      this.m_hasTarget = true
      this.m_target.set(pos)
    } else {
      this.m_hasTarget = false
      this.m_target.zero()
    }
  }

  getMinefieldTarget(): Coord3D {
    return this.m_hasTarget ? this.m_target : this.getObject()!.getPosition()!
  }

  placeMineAt(pt: Coord3D, mineTemplate: ThingTemplate, team: Team | null, producer: Object): Object | null {
    const tmp = pt.clone()
    tmp.z = 99999
    const layer = G.TheTerrainLogic!.getHighestLayerForDestination(tmp)

    if (layer === PathfindLayerEnum.LAYER_GROUND && G.TheTerrainLogic!.isUnderwater(pt.x, pt.y)) return null

    if (layer === PathfindLayerEnum.LAYER_GROUND && G.TheTerrainLogic!.isCliffCell(pt.x, pt.y)) return null

    const orient = GameLogicRandomValueReal(-PI, PI)

    // if the mine will be "mostly" under a structure, don't place it.
    // for now, "mostly" means "central third of radius would overlap"
    const d = this.getGenerateMinefieldBehaviorModuleData()
    const geom = mineTemplate.getTemplateGeometryInfo().clone()
    const mineRadius = mineTemplate.getTemplateGeometryInfo().getBoundingCircleRadius()
    geom.expandFootprint(fround(mineRadius * -fround(1 - d.m_skipIfThisMuchUnderStructure)))
    const iter = G.ThePartitionManager!.iteratePotentialCollisions(pt, geom, orient)!
    for (let them = iter.first(); them; them = iter.next()) {
      if (them.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
        iter.destroy()
        return null
      }
    }

    const mine = G.TheThingFactory!.newObject(mineTemplate, team)!
    mine.setPosition(pt)
    mine.setOrientation(orient)
    mine.setProducer(producer)
    if (Pro.repairs >= 4) learnFrom(producer, mine)

    for (const bmi of mine.getBehaviorModules()) {
      const lmi = bmi.getLandMineInterface()
      if (lmi) {
        lmi.setScootParms(producer.getPosition()!, pt)
        break
      }
    }

    // Keep track of the mines
    if (d.m_upgradable) this.m_mineList.push(mine.getID())

    iter.destroy()
    return mine
  }

  placeMinesAlongLine(posStart: Coord3D, posEnd: Coord3D, mineTemplate: ThingTemplate, skipOneAtStart: boolean): void {
    const obj = this.getObject()!
    const d = this.getGenerateMinefieldBehaviorModuleData()
    const team = obj.getControllingPlayer()!.getDefaultTeam()

    const dx = fround(posEnd.x - posStart.x)
    const dy = fround(posEnd.y - posStart.y)
    const len = WWMath.Sqrt(fround(sqr(dx) + sqr(dy)))
    const mineRadius = mineTemplate.getTemplateGeometryInfo().getBoundingCircleRadius()
    const mineDiameter = fround(mineRadius * 2)
    const mineJitter = fround(mineRadius * d.m_randomJitter)
    if (!(len > 0)) return
    const numMines = atMost(REAL_TO_INT_CEIL(fround(len / mineDiameter)))
    const inc = fround(len / fround(numMines))
    for (let place = skipOneAtStart ? inc : 0; place <= len; place = fround(place + inc)) {
      const pt = new Coord3D()
      pt.x = fround(posStart.x + fround(fround(place * dx) / len))
      pt.y = fround(posStart.y + fround(fround(place * dy) / len))
      pt.z = G.TheTerrainLogic!.getGroundHeight(pt.x, pt.y)
      offsetBySmallRandomAmount(pt, mineJitter)
      this.placeMineAt(pt, mineTemplate, team, obj)
    }
  }

  placeMinesAroundRect(pos: Coord3D, majorRadius: number, minorRadius: number, mineTemplate: ThingTemplate): void {
    const obj = this.getObject()!
    const mtx = obj.getTransformMatrix()!

    const pt = [new Coord3D(), new Coord3D(), new Coord3D(), new Coord3D()] as const
    makeCorner(pos, majorRadius, minorRadius, mtx, pt[0])
    makeCorner(pos, -majorRadius, minorRadius, mtx, pt[1])
    makeCorner(pos, -majorRadius, -minorRadius, mtx, pt[2])
    makeCorner(pos, majorRadius, -minorRadius, mtx, pt[3])

    this.placeMinesAlongLine(pt[0], pt[1], mineTemplate, true)
    this.placeMinesAlongLine(pt[1], pt[2], mineTemplate, true)
    this.placeMinesAlongLine(pt[2], pt[3], mineTemplate, true)
    this.placeMinesAlongLine(pt[3], pt[0], mineTemplate, true)
  }

  placeMinesAroundCircle(pos: Coord3D, radius: number, mineTemplate: ThingTemplate): void {
    const obj = this.getObject()!
    const d = this.getGenerateMinefieldBehaviorModuleData()
    const team = obj.getControllingPlayer()!.getDefaultTeam()

    const circum = fround(fround(2 * PI) * radius)
    const mineRadius = mineTemplate.getTemplateGeometryInfo().getBoundingCircleRadius()
    const mineDiameter = fround(mineRadius * 2)
    const mineJitter = fround(mineRadius * d.m_randomJitter)
    const numMines = atMost(REAL_TO_INT_CEIL(fround(circum / mineDiameter)))
    const angleInc = fround(fround(2 * PI) / fround(numMines))
    const angleLim = fround(fround(2 * PI) - fround(angleInc * 0.5))
    for (let angle = 0; angle < angleLim; angle = fround(angle + angleInc)) {
      const pt = new Coord3D()
      pt.x = fround(pos.x + fround(radius * Cos(angle)))
      pt.y = fround(pos.y + fround(radius * Sin(angle)))
      pt.z = G.TheTerrainLogic!.getGroundHeight(pt.x, pt.y)
      offsetBySmallRandomAmount(pt, mineJitter)
      this.placeMineAt(pt, mineTemplate, team, obj)
    }
  }

  placeMinesInFootprint(geom: GeometryInfo, mineTemplate: ThingTemplate): void {
    const obj = this.getObject()!
    const d = this.getGenerateMinefieldBehaviorModuleData()
    const team = obj.getControllingPlayer()!.getDefaultTeam()

    const area = geom.getFootprintArea()
    const numMines = atMost(REAL_TO_INT_CEIL(fround(d.m_minesPerSquareFoot * area)))

    const target = this.getMinefieldTarget()
    const minesCreatedSoFar: Object[] = []
    const minDistSqr = sqr(fround(mineTemplate.getTemplateGeometryInfo().getBoundingCircleRadius() * 2))
    for (let i = 0; i < numMines; ++i) {
      const pt = new Coord3D()
      let maxRetry = 100
      do {
        geom.makeRandomOffsetWithinFootprint(pt)
        pt.x = fround(pt.x + target.x)
        pt.y = fround(pt.y + target.y)
        pt.z = fround(pt.z + target.z)
        --maxRetry
      } while (isAnythingTooClose2D(minesCreatedSoFar, pt, minDistSqr) && maxRetry > 0)

      if (obj.getGeometryInfo().isPointInFootprint(target, pt)) continue

      const mine = this.placeMineAt(pt, mineTemplate, team, obj) // can return null.
      if (mine) minesCreatedSoFar.push(mine)
    }
  }

  placeMines(): void {
    if (this.m_generated) return

    this.m_generated = true

    const obj = this.getObject()!
    const d = this.getGenerateMinefieldBehaviorModuleData()
    let mineTemplate: ThingTemplate | null

    if (this.m_upgraded) mineTemplate = G.TheThingFactory!.findTemplate(d.m_mineNameUpgraded)
    else mineTemplate = G.TheThingFactory!.findTemplate(d.m_mineName)

    if (!mineTemplate) return

    const target = this.getMinefieldTarget()
    if (d.m_smartBorder) {
      const geom = obj.getGeometryInfo().clone()

      if (!d.m_smartBorderSkipInterior) {
        geom.assign(mineTemplate.getTemplateGeometryInfo())
        this.placeMineAt(target, mineTemplate, obj.getControllingPlayer()!.getDefaultTeam(), obj)
      }

      if (d.m_alwaysCircular) geom.set(GeometryType.GEOMETRY_CYLINDER, false, 1, geom.getBoundingCircleRadius(), geom.getBoundingCircleRadius())

      const mineRadius = mineTemplate.getTemplateGeometryInfo().getBoundingCircleRadius()
      const mineDiameter = fround(mineRadius * 2)
      geom.expandFootprint(mineRadius)
      let rings = 0
      do {
        if (geom.getGeomType() === GeometryType.GEOMETRY_BOX && !d.m_alwaysCircular) this.placeMinesAroundRect(target, geom.getMajorRadius(), geom.getMinorRadius(), mineTemplate)
        else this.placeMinesAroundCircle(target, geom.getMajorRadius(), mineTemplate)
        geom.expandFootprint(mineDiameter)
      } while (geom.getBoundingCircleRadius() < d.m_distanceAroundObject && ++rings < MOST_RINGS)
    } else if (d.m_borderOnly) {
      const geom = obj.getGeometryInfo().clone()
      geom.expandFootprint(d.m_distanceAroundObject)

      if (geom.getGeomType() === GeometryType.GEOMETRY_BOX && !d.m_alwaysCircular) this.placeMinesAroundRect(target, geom.getMajorRadius(), geom.getMinorRadius(), mineTemplate)
      else this.placeMinesAroundCircle(target, geom.getMajorRadius(), mineTemplate)
    } else {
      const geom = obj.getGeometryInfo().clone()
      geom.expandFootprint(d.m_distanceAroundObject)

      if (d.m_alwaysCircular) geom.set(GeometryType.GEOMETRY_CYLINDER, false, 1, geom.getBoundingCircleRadius(), geom.getBoundingCircleRadius())

      this.placeMinesInFootprint(geom, mineTemplate)
    }

    FXList.doFXObj(d.m_genFX, obj)
  }

  override update(): UpdateSleepTime {
    // Test to see if we need to replace the current mines with upgraded ones
    if (!this.m_upgraded && this.getGenerateMinefieldBehaviorModuleData().m_upgradable) {
      if (this.m_generated) {
        // Upgraded minefield to next level for China Player
        const upgradeTemplate = G.TheUpgradeCenter!.findUpgrade('Upgrade_ChinaEMPMines')

        if (upgradeTemplate) {
          const upgradeMask = upgradeTemplate.getUpgradeMask()
          const objMask = this.getObject()!.getObjectCompletedUpgradeMask()
          if (objMask.testForAny(upgradeMask)) {
            this.m_upgraded = true

            // Remove all old mine objects if present
            for (const objID of this.m_mineList) {
              const obj = G.TheGameLogic!.findObjectByID(objID)
              if (obj) G.TheGameLogic!.destroyObject(obj)
            }
            this.m_mineList.length = 0

            // Place new mines down (Replace old ones that we removed
            this.m_generated = false
            this.placeMines()
          }
        }
      }

      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    return UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  override crc(xfer: Xfer | null): void {
    BehaviorModule.prototype.crc.call(this, xfer)

    this.upgradeMuxCRC(xfer)
  }

  /** Goes past UpdateModule, as in the C++, and so do crc and loadPostProcess: the frame of the next call is not saved. */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    BehaviorModule.prototype.xfer.call(this, xfer)

    this.upgradeMuxXfer(xfer)

    xfer!.xferBool(refTo(this, 'm_generated'))
    xfer!.xferBool(refTo(this, 'm_hasTarget'))
    if (!RTS.GENERALS) xfer!.xferBool(refTo(this, 'm_upgraded'))

    xfer!.xferCoord3D(this.m_target)
    if (RTS.GENERALS) return

    const spacesCount = ref(this.m_mineList.length & 0xff)
    xfer!.xferUnsignedByte(spacesCount)
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      for (let i = 0; i < this.m_mineList.length; ++i) xfer!.xferObjectID(refTo(this.m_mineList, i))
    } else if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      const objectID = ref<ObjectID>(ObjectID.INVALID_ID)
      this.m_mineList.length = 0

      for (let i = 0; i < spacesCount.value; ++i) {
        xfer!.xferObjectID(objectID)

        this.m_mineList.push(objectID.value)
      }
    }
  }
}
mixin(GenerateMinefieldBehavior, UpgradeMux)
