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

// Translated to TypeScript and changed: GameLogic/TerrainLogic.h and GameLogic/Map/TerrainLogic.cpp.
// Left out: PointInRegion2D, which nobody calls, and the towers of bridges that are drawn on the map (BRIDGE_TOWERS), which are not compiled.
//
// Objects at the level of the file are scratch: they stand for local variables of functions that run each frame.

import {
  BodyDamageType, BridgeBehavior, BridgeTowerBehavior, BridgeTowerType, CachedFileInputStream, Coord2D, Coord3D, Cos, DamageInfo, DamageType, type DataChunkInfo, DataChunkInput,
  DeathType, type Dict, DistanceCalculationType, type Drawable, G, GeometryType, GlobalData_MAX_WATER_GRID_SETTINGS, HUGE_DAMAGE_AMOUNT, ICoord2D, ICoord3D,
  LAYER_Z_CLOSE_ENOUGH_F, LOGICFRAMES_PER_SECOND, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, MapObject, Matrix3D, type Object, ObjectID, PATHFIND_CELL_SIZE, PATHFIND_CELL_SIZE_F, PI,
  PathfindLayerEnum, Pathfinder_TightenPathInitMode_CalcCoordinates, Pathfinder_TightenPathInitMode_None, PlaneClass, Point_In_Triangle_2D, PolygonTrigger, REAL_TO_INT_FLOOR,
  type Ref, Region2D, Region3D, ShroudStatusStoreRestore, Sin, Snapshot, Sqrt, SubsystemInterface, TerrainLogic_MAX_DYNAMIC_WATER, TheKey_waypointPathBiDirectional,
  TheKey_waypointPathLabel1, TheKey_waypointPathLabel2, TheKey_waypointPathLabel3, type ThingTemplate, Untranslated, Vector3, WATER_GRID, WaterHandle, type WaypointID,
  Waypoint_MAX_LINKS, type Xfer, XferMode, compareNoCase, mixin, ref, refTo, sqr, sum2, toInt,
} from './all.ts'

const fround = Math.fround

/** Helper class for waypoint info in terrain logic. */
export class Waypoint {
  /** Unique integer identifier. */
  m_id: WaypointID
  m_name: string
  m_location = new Coord3D()
  /** Linked list of all waypoints. */
  m_pNext: Waypoint | null = null
  /** Directed graph of waypoints. */
  m_links: (Waypoint | null)[] = Array.from({ length: Waypoint_MAX_LINKS }, () => null)
  m_numLinks = 0
  m_pathLabel1: string
  m_pathLabel2: string
  m_pathLabel3: string
  m_biDirectional: boolean

  constructor(id: WaypointID, name: string, pLoc: Coord3D | null, label1: string, label2: string, label3: string, biDirectional: boolean) {
    this.m_name = name
    this.m_location.set(pLoc!)
    this.m_id = id
    this.m_pathLabel1 = label1
    this.m_pathLabel2 = label2
    this.m_pathLabel3 = label3
    this.m_biDirectional = biDirectional
  }
  destroy(): void {}

  setNext(pNext: Waypoint | null): void { this.m_pNext = pNext }
  addLink(pLink: Waypoint | null): void {
    if (this.m_numLinks < Waypoint_MAX_LINKS) {
      this.m_links[this.m_numLinks] = pLink
      ++this.m_numLinks
    }
  }

  /** Enumerate all waypoints using getNext. */
  getNext(): Waypoint | null { return this.m_pNext }
  /** Enumerate the directed links from a waypoint using this, and getLink. */
  getNumLinks(): number { return this.m_numLinks }
  getLink(ndx: number): Waypoint | null { return this.m_links[ndx] ?? null }
  getName(): string { return this.m_name }
  getID(): WaypointID { return this.m_id }
  getLocation(): Coord3D { return this.m_location }
  getPathLabel1(): string { return this.m_pathLabel1 }
  getPathLabel2(): string { return this.m_pathLabel2 }
  getPathLabel3(): string { return this.m_pathLabel3 }
  getBiDirectional(): boolean { return this.m_biDirectional }

  setLocationZ(z: number): void { this.m_location.z = z }
}

/** Helper class for bridge info in terrain logic. */
export class BridgeInfo {
  /** The points that the bridge was drawn using. */
  from = new Coord3D()
  to = new Coord3D()
  bridgeWidth = 0
  /** The 4 corners of the rectangle that the bridge covers. */
  fromLeft = new Coord3D()
  fromRight = new Coord3D()
  toLeft = new Coord3D()
  toRight = new Coord3D()
  /** The index to the drawable bridges. */
  bridgeIndex = 0
  curDamageState: BodyDamageType = BodyDamageType.BODY_PRISTINE
  bridgeObjectID: ObjectID = ObjectID.INVALID_ID
  towerObjectID: ObjectID[] = Array.from({ length: BridgeTowerType.BRIDGE_MAX_TOWERS }, () => ObjectID.INVALID_ID)
  damageStateChanged = false

  set(that: BridgeInfo): this {
    this.from.set(that.from)
    this.to.set(that.to)
    this.bridgeWidth = that.bridgeWidth
    this.fromLeft.set(that.fromLeft)
    this.fromRight.set(that.fromRight)
    this.toLeft.set(that.toLeft)
    this.toRight.set(that.toRight)
    this.bridgeIndex = that.bridgeIndex
    this.curDamageState = that.curDamageState
    this.bridgeObjectID = that.bridgeObjectID
    for (let i = 0; i < BridgeTowerType.BRIDGE_MAX_TOWERS; ++i) this.towerObjectID[i] = that.towerObjectID[i]!
    this.damageStateChanged = that.damageStateChanged
    return this
  }
}

/** The points that can be attacked.. */
export class TBridgeAttackInfo {
  attackPoint1 = new Coord3D()
  attackPoint2 = new Coord3D()
}

const testPt = new Vector3()
const left1 = new Vector3()
const right1 = new Vector3()
const left2 = new Vector3()
const right2 = new Vector3()
const bottom = new Vector3()
const top = new Vector3()
const plane = new PlaneClass()
const t: Ref<number> = { value: 0 }
/** Nobody reads them. */
const flags: Ref<number> = { value: 0 }

const endVector = new Coord3D()
const bridgeVector = new Coord3D()
const fromLeft = new Coord3D()
const fromRight = new Coord3D()
const toLeft = new Coord3D()
const toRight = new Coord3D()
const line1 = new Coord2D()
const line2 = new Coord2D()

function lineInRegion_Coord3D(p1: Coord3D, p2: Coord3D, clipRegion: Region2D | null): boolean {
  line1.set_Real_Real(p1.x, p1.y)
  line2.set_Real_Real(p2.x, p2.y)
  return LineInRegion(line1, line2, clipRegion)
}

export class Bridge {
  /** Link for traversing all bridges in the current map. */
  m_next: Bridge | null = null
  /** bridge template name */
  m_templateName: string
  m_bridgeInfo = new BridgeInfo()
  /** 2d bounds for quick screening. */
  m_bounds = new Region2D()
  /** Pathfind layer for this bridge. */
  m_layer: PathfindLayerEnum = PathfindLayerEnum.LAYER_INVALID
  /** The static variable in the constructor of the C++: looked up once. */
  static genericBridgeTemplate: ThingTemplate | null | undefined

  constructor(bridgeObj: Object | null)
  constructor(theInfo: BridgeInfo, props: Dict | null, bridgeTemplateName: string)
  constructor(from: BridgeInfo | Object | null, props: Dict | null = null, bridgeTemplateName = '') {
    if (from instanceof BridgeInfo) {
      this.m_bridgeInfo.set(from)
      this.m_templateName = bridgeTemplateName
      this.calcBounds()
      this.createGenericBridge(props)
    } else {
      this.m_templateName = from!.getTemplate()!.getName()
      this.calcCorners(from!)
      this.calcBounds()
      this.createTowers(from!)
    }
  }
  destroy(): void {}

  /** Both constructors */
  private calcBounds(): void {
    const { m_bridgeInfo, m_bounds } = this
    m_bounds.lo.set_Real_Real(m_bridgeInfo.fromLeft.x, m_bridgeInfo.fromLeft.y)
    m_bounds.hi.set(m_bounds.lo)
    m_bounds.uniteWith(m_bridgeInfo.fromRight.asCoord2D())
    m_bounds.uniteWith(m_bridgeInfo.toLeft.asCoord2D())
    m_bounds.uniteWith(m_bridgeInfo.toRight.asCoord2D())
    m_bridgeInfo.curDamageState = BodyDamageType.BODY_PRISTINE
  }

  /** Bridge::Bridge(BridgeInfo &, Dict *, AsciiString), a bridge that is drawn on the map */
  private createGenericBridge(props: Dict | null): void {
    const { m_bridgeInfo } = this
    if (Bridge.genericBridgeTemplate === undefined) Bridge.genericBridgeTemplate = G.TheThingFactory!.findTemplate('GenericBridge')
    if (!Bridge.genericBridgeTemplate) return
    const bridge = G.TheThingFactory!.newObject(Bridge.genericBridgeTemplate, null)!
    const center = new Coord3D()
    center.x = fround(fround(m_bridgeInfo.fromLeft.x + m_bridgeInfo.toRight.x) / 2)
    center.y = fround(fround(m_bridgeInfo.fromLeft.y + m_bridgeInfo.toRight.y) / 2)
    center.z = fround(fround(m_bridgeInfo.fromLeft.z + m_bridgeInfo.toRight.z) / 2)
    bridge.setPosition(center)
    m_bridgeInfo.bridgeObjectID = bridge.getID()
    bridge.updateObjValuesFromMapProperties(props)

    // we'll say the angle of this object representing the bridge is from the 'from' side
    // to the 'to' side.
    const v = new Coord2D()
    v.x = fround(m_bridgeInfo.toLeft.x - m_bridgeInfo.fromLeft.x)
    v.y = fround(m_bridgeInfo.toLeft.y - m_bridgeInfo.fromLeft.y)
    bridge.setOrientation(v.toAngle())
  }

  /** Bridge::Bridge(Object *), a bridge that is an object of its own: where it lies */
  private calcCorners(bridgeObj: Object): void {
    const { m_bridgeInfo } = this
    const pos = bridgeObj.getPosition()!
    const angle = bridgeObj.getOrientation()

    const halfsizeX = bridgeObj.getGeometryInfo().getMajorRadius()
    const halfsizeY = bridgeObj.getGeometryInfo().getMinorRadius()
    m_bridgeInfo.bridgeWidth = fround(2 * halfsizeY)

    const c = Cos(angle)
    const s = Sin(angle)
    const xc = fround(halfsizeX * c)
    const xs = fround(halfsizeX * s)
    const yc = fround(halfsizeY * c)
    const ys = fround(halfsizeY * s)

    m_bridgeInfo.fromLeft.set_Real_Real_Real(fround(fround(pos.x - xc) - ys), fround(fround(pos.y + yc) - xs), pos.z)
    m_bridgeInfo.toLeft.set_Real_Real_Real(fround(fround(pos.x + xc) - ys), fround(fround(pos.y + yc) + xs), pos.z)
    m_bridgeInfo.fromRight.set_Real_Real_Real(fround(fround(pos.x - xc) + ys), fround(fround(pos.y - yc) - xs), pos.z)
    m_bridgeInfo.toRight.set_Real_Real_Real(fround(fround(pos.x + xc) + ys), fround(fround(pos.y - yc) + xs), pos.z)

    m_bridgeInfo.from.x = fround(fround(m_bridgeInfo.fromLeft.x + m_bridgeInfo.fromRight.x) / 2)
    m_bridgeInfo.from.y = fround(fround(m_bridgeInfo.fromLeft.y + m_bridgeInfo.fromRight.y) / 2)
    m_bridgeInfo.from.z = fround(fround(m_bridgeInfo.fromLeft.z + m_bridgeInfo.fromRight.z) / 2)

    m_bridgeInfo.to.x = fround(fround(m_bridgeInfo.toLeft.x + m_bridgeInfo.toRight.x) / 2)
    m_bridgeInfo.to.y = fround(fround(m_bridgeInfo.toLeft.y + m_bridgeInfo.toRight.y) / 2)
    m_bridgeInfo.to.z = fround(fround(m_bridgeInfo.toLeft.z + m_bridgeInfo.toRight.z) / 2)
  }

  /** Bridge::Bridge(Object *), the rest */
  private createTowers(bridgeObj: Object): void {
    const { m_bridgeInfo } = this
    m_bridgeInfo.bridgeObjectID = bridgeObj.getID()

    const bridgeTemplate = G.TheTerrainRoads!.findBridge(bridgeObj.getTemplate()!.getName())
    if (bridgeTemplate === null) return

    const v = new Coord2D()
    v.x = fround(m_bridgeInfo.toLeft.x - m_bridgeInfo.toRight.x)
    v.y = fround(m_bridgeInfo.toLeft.y - m_bridgeInfo.toRight.y)
    v.normalize()

    // initialize each of the tower positions to that of the bridge info bounding rect
    const towerPos: Coord3D[] = []
    towerPos[BridgeTowerType.BRIDGE_TOWER_FROM_LEFT] = m_bridgeInfo.fromLeft
    towerPos[BridgeTowerType.BRIDGE_TOWER_FROM_RIGHT] = m_bridgeInfo.fromRight
    towerPos[BridgeTowerType.BRIDGE_TOWER_TO_LEFT] = m_bridgeInfo.toLeft
    towerPos[BridgeTowerType.BRIDGE_TOWER_TO_RIGHT] = m_bridgeInfo.toRight

    let offset = fround(PATHFIND_CELL_SIZE_F / 2)
    // create objects targetable objects for the 4 tower pieces
    for (let i = 0; i < BridgeTowerType.BRIDGE_MAX_TOWERS; ++i) {
      const type = i as BridgeTowerType
      const towerTemplate = G.TheThingFactory!.findTemplate(bridgeTemplate.getTowerObjectName(type))
      if (towerTemplate) offset = towerTemplate.getTemplateGeometryInfo().getMajorRadius()
      const pos = towerPos[type]!.clone()
      switch (type) {
        case BridgeTowerType.BRIDGE_TOWER_FROM_LEFT:
        case BridgeTowerType.BRIDGE_TOWER_TO_LEFT:
          pos.x = fround(pos.x + fround(v.x * offset))
          pos.y = fround(pos.y + fround(v.y * offset))
          break
        case BridgeTowerType.BRIDGE_TOWER_FROM_RIGHT:
        case BridgeTowerType.BRIDGE_TOWER_TO_RIGHT:
          pos.x = fround(pos.x - fround(v.x * offset))
          pos.y = fround(pos.y - fround(v.y * offset))
          break
      }
      const tower = this.createTower(pos, type, towerTemplate, bridgeObj)
      if (tower) m_bridgeInfo.towerObjectID[i] = tower.getID()
    }
  }

  setNext(pNext: Bridge | null): void { this.m_next = pNext }

  /** Create a tower object for the bridge of the specified type (and therefore position) */
  createTower(worldPos: Coord3D | null, towerType: BridgeTowerType, towerTemplate: ThingTemplate | null, bridge: Object | null): Object | null {
    if (towerTemplate === null || bridge === null) return null

    // create the tower object
    const tower = G.TheThingFactory!.newObject(towerTemplate, bridge.getTeam())!

    // location information
    let angle = 0
    switch (towerType) {
      case BridgeTowerType.BRIDGE_TOWER_FROM_LEFT:
      case BridgeTowerType.BRIDGE_TOWER_FROM_RIGHT:
        angle = fround(bridge.getOrientation() + PI)
        break
      case BridgeTowerType.BRIDGE_TOWER_TO_LEFT:
      case BridgeTowerType.BRIDGE_TOWER_TO_RIGHT:
        angle = bridge.getOrientation()
        break
      default:
        return null
    }

    // set the position and angle
    tower.setPosition(worldPos)
    tower.setOrientation(angle)

    // tie it to the bridge
    const bridgeInterface = BridgeBehavior.getBridgeBehaviorInterfaceFromObject(bridge)
    if (bridgeInterface) bridgeInterface.setTower(towerType, tower)

    // tie the bridge to us
    const bridgeTowerInterface = BridgeTowerBehavior.getBridgeTowerBehaviorInterfaceFromObject(tower)
    if (bridgeTowerInterface) {
      bridgeTowerInterface.setBridge(bridge)
      bridgeTowerInterface.setTowerType(towerType)
    }

    // if the bridge is indestructible, so is this tower
    const bridgeBody = bridge.getBodyModule()!
    if (bridgeBody.isIndestructible()) {
      const towerBody = tower.getBodyModule()!
      towerBody.setIndestructible(true)
    }

    return tower
  }

  getBridgeTemplateName(): string { return this.m_templateName }
  /** Enumerate all bridges using getNext; */
  getNext(): Bridge | null { return this.m_next }

  /** Get the height for an object on bridge.  Note - assumes object is on bridge. Use isPointOnBridge to check. */
  getBridgeHeight(pLoc: Coord3D | null, normal: Coord3D | null): number {
    const { fromLeft, fromRight, toLeft } = this.m_bridgeInfo
    left1.Set(fromLeft.x, fromLeft.y, fromLeft.z)
    right1.Set(fromRight.x, fromRight.y, fromRight.z)
    left2.Set(toLeft.x, toLeft.y, toLeft.z)
    plane.Set_Vector3_Vector3_Vector3(left1, right1, left2)
    const factor = 1000
    bottom.Set(pLoc!.x, pLoc!.y, 0)
    top.Set(pLoc!.x, pLoc!.y, factor)
    t.value = 0 // not set in the C++, and read when the plane is vertical
    plane.Compute_Intersection(bottom, top, t)
    if (normal) {
      normal.x = plane.N.X
      normal.y = plane.N.Y
      normal.z = plane.N.Z
    }

    return fround(t.value * factor)
  }

  /** Get the bridges logical info. */
  getBridgeInfo(pInfo: BridgeInfo | null): void { pInfo!.set(this.m_bridgeInfo) }

  /** See if the point is on the bridge. */
  isPointOnBridge(pLoc: Coord3D | null): boolean {
    const { m_bounds } = this
    if (pLoc!.x < m_bounds.lo.x) return false
    if (pLoc!.x > m_bounds.hi.x) return false
    if (pLoc!.y < m_bounds.lo.y) return false
    if (pLoc!.y > m_bounds.hi.y) return false

    const { fromLeft, fromRight, toLeft, toRight } = this.m_bridgeInfo
    testPt.Set(pLoc!.x, pLoc!.y, pLoc!.z)
    left1.Set(fromLeft.x, fromLeft.y, fromLeft.z)
    right1.Set(fromRight.x, fromRight.y, fromRight.z)
    left2.Set(toLeft.x, toLeft.y, toLeft.z)
    right2.Set(toRight.x, toRight.y, toRight.z)

    const pathfinder = G.TheAI!.pathfinder()!
    if (pathfinder.m_tightenPathInitMode !== Pathfinder_TightenPathInitMode_None) {
      return this.isPointOnBridgeRetailInit(pathfinder.m_tightenPathInitMode === Pathfinder_TightenPathInitMode_CalcCoordinates, pathfinder.m_tightenPathCoords)
    }

    if (Point_In_Triangle_2D(left1, right1, left2, testPt, 0, 1, flags)) return true
    if (Point_In_Triangle_2D(right1, left2, right2, testPt, 0, 1, flags)) return true
    return false
  }

  /**
   * Of the reference. Pathfinder::tightenPathCallback reads a variable that nobody has set, and finds there what this function or getBridgeHeight left on
   * the stack of the original. This gives that value. The points are those that isPointOnBridge has just set.
   */
  private isPointOnBridgeRetailInit(calcCoordinates: boolean, out: Coord3D): boolean {
    if (Point_In_Triangle_2D(left1, right1, left2, testPt, 0, 1, flags)) {
      if (calcCoordinates) calcBridgeCoordinates(left1, right1, testPt, out)
      else out.set_Real_Real_Real(0, 1000000000, 0)
      return true
    }
    const inTriangle = Point_In_Triangle_2D(right1, left2, right2, testPt, 0, 1, flags)
    if (calcCoordinates) calcBridgeCoordinates(right1, left2, testPt, out)
    else if (inTriangle) out.set_Real_Real_Real(0, 1000000000, 0)
    else out.set_Real_Real_Real(0, 0, 0)
    return inTriangle
  }

  /** see if point is on bridge. */
  pickBridge(from: Vector3, to: Vector3, pos: Vector3 | null): Drawable | null {
    const { fromLeft, fromRight, toLeft } = this.m_bridgeInfo
    left1.Set(fromLeft.x, fromLeft.y, fromLeft.z)
    right1.Set(fromRight.x, fromRight.y, fromRight.z)
    left2.Set(toLeft.x, toLeft.y, toLeft.z)

    plane.Set_Vector3_Vector3_Vector3(left1, right1, left2)
    t.value = 0
    plane.Compute_Intersection(from, to, t)
    const intersectPos = from.plus(to.minus(from).times(t.value))

    const loc = new Coord3D(intersectPos.X, intersectPos.Y, intersectPos.Z)

    if (this.isPointOnBridge(loc)) {
      pos!.set(intersectPos)
      const bridge = G.TheGameLogic!.findObjectByID(this.m_bridgeInfo.bridgeObjectID)
      if (bridge) return bridge.getDrawable()
    }
    return null
  }

  /** Updates a bridge's damage info. */
  updateDamageState(): void {
    const { m_bridgeInfo } = this
    m_bridgeInfo.damageStateChanged = false
    if (m_bridgeInfo.bridgeObjectID === 0) return
    const bridge = G.TheGameLogic!.findObjectByID(m_bridgeInfo.bridgeObjectID)
    if (bridge) {
      // get object damage state
      const damageState = bridge.getBodyModule()!.getDamageState()
      const curState = m_bridgeInfo.curDamageState
      if (damageState !== curState) {
        m_bridgeInfo.curDamageState = damageState
        if (damageState === BodyDamageType.BODY_RUBBLE) {
          G.TheAI!.pathfinder()!.changeBridgeState(this.m_layer, false)
          m_bridgeInfo.damageStateChanged = true
          for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
            if (obj.getLayer() === this.m_layer) {
              // don't consider the bridge health, 'cuz it's already dead. (srj)
              const considerBridgeHealth = false
              if (G.TheTerrainLogic!.objectInteractsWithBridgeLayer(obj, obj.getLayer(), considerBridgeHealth)) {
                // The object fell off the bridge.
                // Destroy it.
                const extraDamageInfo = new DamageInfo()
                extraDamageInfo.in.m_damageType = DamageType.DAMAGE_FALLING
                extraDamageInfo.in.m_deathType = DeathType.DEATH_SPLATTED
                extraDamageInfo.in.m_sourceID = obj.getID()
                extraDamageInfo.in.m_amount = HUGE_DAMAGE_AMOUNT
                obj.attemptDamage(extraDamageInfo)
              }
            }
          }
        }
        if (curState === BodyDamageType.BODY_RUBBLE) {
          // we do not set the bridge as usable if scaffolding is up ... the scaffolding
          // code will take care of that
          const bbi = BridgeBehavior.getBridgeBehaviorInterfaceFromObject(bridge)
          if (bbi === null || bbi.isScaffoldPresent() === false) G.TheAI!.pathfinder()!.changeBridgeState(this.m_layer, true)
          m_bridgeInfo.damageStateChanged = true
        }
      }
    } else {
      m_bridgeInfo.bridgeObjectID = ObjectID.INVALID_ID
    }
  }

  peekBridgeInfo(): BridgeInfo { return this.m_bridgeInfo }
  getLayer(): PathfindLayerEnum { return this.m_layer }
  setLayer(layer: PathfindLayerEnum): void { this.m_layer = layer }
  getBounds(): Region2D { return this.m_bounds }

  /** Is pathfind cell on the end of the bridge */
  isCellOnEnd(cell: Region2D | null): boolean {
    const { m_bridgeInfo } = this
    endVector.x = fround(m_bridgeInfo.fromRight.x - m_bridgeInfo.fromLeft.x)
    endVector.y = fround(m_bridgeInfo.fromRight.y - m_bridgeInfo.fromLeft.y)
    endVector.z = fround(m_bridgeInfo.fromRight.z - m_bridgeInfo.fromLeft.z)
    endVector.normalize()
    // Offset by 1 pathfind cell.
    endVector.x = fround(endVector.x * PATHFIND_CELL_SIZE)
    endVector.y = fround(endVector.y * PATHFIND_CELL_SIZE)

    fromLeft.set(m_bridgeInfo.fromLeft)
    fromLeft.x = fround(fromLeft.x + endVector.x)
    fromLeft.y = fround(fromLeft.y + endVector.y)

    fromRight.set(m_bridgeInfo.fromRight)
    fromRight.x = fround(fromRight.x - endVector.x)
    fromRight.y = fround(fromRight.y - endVector.y)

    toLeft.set(m_bridgeInfo.toLeft)
    toLeft.x = fround(toLeft.x + endVector.x)
    toLeft.y = fround(toLeft.y + endVector.y)

    toRight.set(m_bridgeInfo.toRight)
    toRight.x = fround(toRight.x - endVector.x)
    toRight.y = fround(toRight.y - endVector.y)

    if (lineInRegion_Coord3D(fromLeft, fromRight, cell)) return true
    if (lineInRegion_Coord3D(toLeft, toRight, cell)) return true
    return false
  }

  /** Is pathfind cell on the sides of the bridge */
  isCellOnSide(cell: Region2D | null): boolean {
    const { m_bridgeInfo } = this
    endVector.x = fround(m_bridgeInfo.fromRight.x - m_bridgeInfo.fromLeft.x)
    endVector.y = fround(m_bridgeInfo.fromRight.y - m_bridgeInfo.fromLeft.y)
    endVector.z = fround(m_bridgeInfo.fromRight.z - m_bridgeInfo.fromLeft.z)
    endVector.normalize()
    // Offset by 1/2 pathfind cell.
    endVector.x = fround(endVector.x * fround(PATHFIND_CELL_SIZE * fround(0.51)))
    endVector.y = fround(endVector.y * fround(PATHFIND_CELL_SIZE * fround(0.51)))

    fromLeft.set(m_bridgeInfo.fromLeft)
    fromRight.set(m_bridgeInfo.fromRight)
    toLeft.set(m_bridgeInfo.toLeft)
    toRight.set(m_bridgeInfo.toRight)

    // Twice, the second time a further half cell outside.
    for (let i = 0; i < 2; ++i) {
      fromLeft.x = fround(fromLeft.x - endVector.x)
      fromLeft.y = fround(fromLeft.y - endVector.y)

      fromRight.x = fround(fromRight.x + endVector.x)
      fromRight.y = fround(fromRight.y + endVector.y)

      toLeft.x = fround(toLeft.x - endVector.x)
      toLeft.y = fround(toLeft.y - endVector.y)

      toRight.x = fround(toRight.x + endVector.x)
      toRight.y = fround(toRight.y + endVector.y)

      if (lineInRegion_Coord3D(fromLeft, toLeft, cell)) return true
      if (lineInRegion_Coord3D(fromRight, toRight, cell)) return true
    }
    return false
  }

  /** Is pathfind cell an entry point to the bridge */
  isCellEntryPoint(cell: Region2D | null): boolean {
    const { m_bridgeInfo } = this
    endVector.x = fround(m_bridgeInfo.fromRight.x - m_bridgeInfo.fromLeft.x)
    endVector.y = fround(m_bridgeInfo.fromRight.y - m_bridgeInfo.fromLeft.y)
    endVector.z = fround(m_bridgeInfo.fromRight.z - m_bridgeInfo.fromLeft.z)
    endVector.normalize()
    // Offset by 1 pathfind cell.
    endVector.x = fround(endVector.x * PATHFIND_CELL_SIZE)
    endVector.y = fround(endVector.y * PATHFIND_CELL_SIZE)
    bridgeVector.x = fround(m_bridgeInfo.to.x - m_bridgeInfo.from.x)
    bridgeVector.y = fround(m_bridgeInfo.to.y - m_bridgeInfo.from.y)
    bridgeVector.z = fround(m_bridgeInfo.to.z - m_bridgeInfo.from.z)
    bridgeVector.normalize()
    // Offset by 1/2 pathfind cell.
    bridgeVector.x = fround(bridgeVector.x * toInt(PATHFIND_CELL_SIZE / 2))
    bridgeVector.y = fround(bridgeVector.y * toInt(PATHFIND_CELL_SIZE / 2))

    fromLeft.set(m_bridgeInfo.fromLeft)
    fromLeft.x = fround(fromLeft.x - bridgeVector.x)
    fromLeft.y = fround(fromLeft.y - bridgeVector.y)
    fromLeft.x = fround(fromLeft.x + endVector.x)
    fromLeft.y = fround(fromLeft.y + endVector.y)

    fromRight.set(m_bridgeInfo.fromRight)
    fromRight.x = fround(fromRight.x - bridgeVector.x)
    fromRight.y = fround(fromRight.y - bridgeVector.y)
    fromRight.x = fround(fromRight.x - endVector.x)
    fromRight.y = fround(fromRight.y - endVector.y)

    toLeft.set(m_bridgeInfo.toLeft)
    toLeft.x = fround(toLeft.x + bridgeVector.x)
    toLeft.y = fround(toLeft.y + bridgeVector.y)
    toLeft.x = fround(toLeft.x + endVector.x)
    toLeft.y = fround(toLeft.y + endVector.y)

    toRight.set(m_bridgeInfo.toRight)
    toRight.x = fround(toRight.x + bridgeVector.x)
    toRight.y = fround(toRight.y + bridgeVector.y)
    toRight.x = fround(toRight.x - endVector.x)
    toRight.y = fround(toRight.y - endVector.y)

    if (lineInRegion_Coord3D(fromLeft, fromRight, cell)) return true
    if (lineInRegion_Coord3D(toLeft, toRight, cell)) return true
    return false
  }

  setBridgeObjectID(id: ObjectID): void { this.m_bridgeInfo.bridgeObjectID = id }
  setTowerObjectID(id: ObjectID, which: BridgeTowerType): void { this.m_bridgeInfo.towerObjectID[which] = id }
}

function calcBridgeCoordinates(tri_point0: Vector3, tri_point1: Vector3, tri_point2: Vector3, result: Coord3D): void {
  const p0p1X = fround(tri_point1.X - tri_point0.X), p0p1Y = fround(tri_point1.Y - tri_point0.Y)
  const p0p2X = fround(tri_point2.X - tri_point0.X), p0p2Y = fround(tri_point2.Y - tri_point0.Y)
  result.set_Real_Real_Real(p0p1X, p0p1Y, sum2(p0p1X, -p0p2Y, p0p1Y, p0p2X))
}

const CLIP_LEFT = 0x01
const CLIP_RIGHT = 0x02
const CLIP_BOTTOM = 0x04
const CLIP_TOP = 0x08

/** Clip a floating point line to the region provided.  The source line runs from p1 to p2. True when it intersects the region. */
export function LineInRegion(p1: Coord2D | null, p2: Coord2D | null, clipRegion: Region2D | null): boolean {
  // Use clip window that includes bottom right pixel
  const clipLeft = clipRegion!.lo.x
  const clipRight = clipRegion!.hi.x
  const clipTop = clipRegion!.lo.y
  const clipBottom = clipRegion!.hi.y

  let x1 = p1!.x
  let y1 = p1!.y
  let x2 = p2!.x
  let y2 = p2!.y
  let diff: number

  // Test first point
  let clipCode1 = 0
  if (x1 < clipLeft) clipCode1 = CLIP_LEFT
  else if (x1 > clipRight) clipCode1 = CLIP_RIGHT
  if (y1 < clipTop) clipCode1 |= CLIP_TOP
  else if (y1 > clipBottom) clipCode1 |= CLIP_BOTTOM

  // Test second point
  let clipCode2 = 0
  if (x2 < clipLeft) clipCode2 = CLIP_LEFT
  else if (x2 > clipRight) clipCode2 = CLIP_RIGHT
  if (y2 < clipTop) clipCode2 |= CLIP_TOP
  else if (y2 > clipBottom) clipCode2 |= CLIP_BOTTOM

  // Both points inside window?
  if ((clipCode1 | clipCode2) === 0) return true

  // Both points outside window?
  if (clipCode1 & clipCode2) return false

  // First point outside window?
  if (clipCode1) {
    if (clipCode1 & CLIP_TOP) {
      if ((diff = fround(y2 - y1)) === 0) return false
      x1 = fround(x1 + fround(fround(fround(x2 - x1) * fround(clipTop - y1)) / diff))
      y1 = clipTop
    } else if (clipCode1 & CLIP_BOTTOM) {
      if ((diff = fround(y2 - y1)) === 0) return false
      x1 = fround(x1 + fround(fround(fround(x2 - x1) * fround(clipBottom - y1)) / diff))
      y1 = clipBottom
    }

    if (x1 > clipRight) {
      if ((diff = fround(x2 - x1)) === 0) return false
      y1 = fround(y1 + fround(fround(fround(y2 - y1) * fround(clipRight - x1)) / diff))
      x1 = clipRight
    } else if (x1 < clipLeft) {
      if ((diff = fround(x2 - x1)) === 0) return false
      y1 = fround(y1 + fround(fround(fround(y2 - y1) * fround(clipLeft - x1)) / diff))
      x1 = clipLeft
    }
  }

  // Second point outside window?
  if (clipCode2) {
    if (clipCode2 & CLIP_TOP) {
      if ((diff = fround(y2 - y1)) === 0) return false
      x2 = fround(x2 + fround(fround(fround(x2 - x1) * fround(clipTop - y2)) / diff))
      y2 = clipTop
    } else if (clipCode2 & CLIP_BOTTOM) {
      if ((diff = fround(y2 - y1)) === 0) return false
      x2 = fround(x2 + fround(fround(fround(x2 - x1) * fround(clipBottom - y2)) / diff))
      y2 = clipBottom
    }

    if (x2 > clipRight) {
      if ((diff = fround(x2 - x1)) === 0) return false
      y2 = fround(y2 + fround(fround(fround(y2 - y1) * fround(clipRight - x2)) / diff))
      x2 = clipRight
    } else if (x2 < clipLeft) {
      if ((diff = fround(x2 - x1)) === 0) return false
      y2 = fround(y2 + fround(fround(fround(y2 - y1) * fround(clipLeft - x2)) / diff))
      x2 = clipLeft
    }
  }

  // Line is visible
  return x1 >= clipLeft && x1 <= clipRight &&
    y1 >= clipTop && y1 <= clipBottom &&
    x2 >= clipLeft && x2 <= clipRight &&
    y2 >= clipTop && y2 <= clipBottom
}

const mapExtent = new Region3D()
const affectedRegion = new Region3D()
const objectBounds = new Region2D()
const iLoc = new ICoord3D()
const waterPoint = new ICoord3D()
const gridPos = new ICoord2D()
const terrainNormal = new Coord3D()
const wZ: Ref<number> = { value: 0 }
const meshZ: Ref<number> = { value: 0 }

/** Logical terrain representation for the game logic side: what does not depend on the device. */
export interface TerrainLogic extends SubsystemInterface {}
export class TerrainLogic extends Snapshot implements SubsystemInterface {
  m_name = ''
  /** array of height samples */
  m_mapData: Uint8Array | null = null
  /** width of map samples */
  m_mapDX = 0
  /** height of map samples */
  m_mapDY = 0

  m_boundaries: ICoord2D[] = []
  m_activeBoundary = 0

  m_waypointListHead: Waypoint | null = null
  m_bridgeListHead: Bridge | null = null

  m_bridgeDamageStatesChanged = false

  /** filename for terrain data */
  m_filenameString = ''

  m_waterGridEnabled = false

  /** water handle for the grid water (we only presently have one) */
  static m_gridWaterHandle = new WaterHandle()

  /** water tables to dynamicall update */
  m_waterToUpdate: TerrainLogic_DynamicWaterEntry[] = Array.from({ length: TerrainLogic_MAX_DYNAMIC_WATER }, () => new TerrainLogic_DynamicWaterEntry())
  /** how many valid entries are in m_waterToUpdate */
  m_numWaterToUpdate = 0

  constructor() {
    super()
    if (G.TheSubsystemList) G.TheSubsystemList.addSubsystem(this) // SubsystemInterface::SubsystemInterface
  }
  override destroy(): void {
    TerrainLogic.prototype.reset.call(this) // just in case. In a destructor of the C++ no derived class answers.
    SubsystemInterface.prototype.destroy.call(this)
    super.destroy()
  }

  init(): void {}

  reset(): void {
    this.deleteWaypoints()
    this.deleteBridges()
    PolygonTrigger.deleteTriggers()
    this.m_numWaterToUpdate = 0
  }

  update(): void {
    // bridge damage states have not changed this frame now
    this.m_bridgeDamageStatesChanged = false

    // update any water tables that we need to
    if (this.m_numWaterToUpdate) {
      const doDamageThisFrame = G.TheGameLogic!.getFrame() % LOGICFRAMES_PER_SECOND === 0

      for (let i = this.m_numWaterToUpdate - 1; i >= 0; --i) {
        // get the water info
        const entry = this.m_waterToUpdate[i]!
        const { waterTable: water, changePerFrame, targetHeight } = entry
        let { damageAmount, currentHeight } = entry

        // check to see if this change per frame will get us to our target height, if so
        // the target height is set exactly, and after the change we will remove our entry from this update phase
        let finalTransition = false
        if (changePerFrame > 0) {
          if (fround(currentHeight + changePerFrame) >= targetHeight) finalTransition = true
        } else {
          if (fround(currentHeight + changePerFrame) <= targetHeight) finalTransition = true
        }

        if (finalTransition === true) {
          // make the final water height change, note we do damage on the final transition
          // in all situations by passing a valid damage amount
          this.setWaterHeight(water, targetHeight, damageAmount, true)

          // remove our water entry from the per frame water list: the last one takes its place
          for (let j = i; j < this.m_numWaterToUpdate; j++) entry.set(this.m_waterToUpdate[j]!)
          this.m_numWaterToUpdate -= 1
        } else {
          // we're not doing damage every frame (0 damage) from the water
          // because it's an expensive process
          if (doDamageThisFrame === false) damageAmount = 0

          // because some water implementation store the height as integers, some changes
          // are too small to keep track of in the actual water data structures so we have to
          // keep track of it outselves
          currentHeight = fround(currentHeight + changePerFrame)
          entry.currentHeight = currentHeight

          // update actual water
          this.setWaterHeight(water, currentHeight, damageAmount, false)
        }
      }
    }
  }

  /** Initialize the logic for new map. */
  newMap(saveGame: boolean): void {
    // Set waypoint's z value, now that the height map is loaded.
    for (let way = this.m_waypointListHead; way; way = way.getNext()) {
      const loc = way.getLocation()
      way.setLocationZ(this.getGroundHeight(loc.x, loc.y))
    }
    // until we have a real way to specify different water planes in the map, we will check
    // for a special waypoint name that we will put in maps that we want to have a
    // water grid
    const waypoint = this.getWaypointByName('WaveGuide1')
    let enable = false
    if (waypoint) enable = true
    this.enableWaterGrid(enable)
  }

  /** enable/disable the water grid */
  enableWaterGrid(enable: boolean): void {
    // set our internal variable we can query
    this.m_waterGridEnabled = enable

    // set the vertex animated water properties, that is, the clamps, the water position,
    // the grid resolution etc ...
    if (enable === true) {
      const TheGlobalData = G.TheWritableGlobalData!
      let waterSettingIndex = -1
      for (let i = 0; i < GlobalData_MAX_WATER_GRID_SETTINGS; i++) {
        if (compareNoCase(TheGlobalData.m_mapName, TheGlobalData.m_vertexWaterAvailableMaps[i]!) === 0) {
          waterSettingIndex = i
          break
        }

        // no exact map name (including path) was found, try to look for a match in just the
        // mapname.map without any path information.  This is necessary for save/load due to
        // the fact that the map Data\CHI01\CHI01.map will turn into Save\CHI01.map when
        // loading the map from a save game file
        if (compareNoCase(getFileName(TheGlobalData.m_mapName), getFileName(TheGlobalData.m_vertexWaterAvailableMaps[i]!)) === 0) {
          waterSettingIndex = i
          break
        }
      }

      // check for no match found
      if (waterSettingIndex === -1) return

      const TheTerrainVisual = G.TheTerrainVisual!
      TheTerrainVisual.setWaterGridHeightClamps(null,
        TheGlobalData.m_vertexWaterHeightClampLow[waterSettingIndex]!,
        TheGlobalData.m_vertexWaterHeightClampHi[waterSettingIndex]!)
      TheTerrainVisual.setWaterTransform(null,
        TheGlobalData.m_vertexWaterAngle[waterSettingIndex]!,
        TheGlobalData.m_vertexWaterXPosition[waterSettingIndex]!,
        TheGlobalData.m_vertexWaterYPosition[waterSettingIndex]!,
        TheGlobalData.m_vertexWaterZPosition[waterSettingIndex]!)
      TheTerrainVisual.setWaterGridResolution(null,
        TheGlobalData.m_vertexWaterXGridCells[waterSettingIndex]!,
        TheGlobalData.m_vertexWaterYGridCells[waterSettingIndex]!,
        TheGlobalData.m_vertexWaterGridSize[waterSettingIndex]!)
      TheTerrainVisual.setWaterAttenuationFactors(null,
        TheGlobalData.m_vertexWaterAttenuationA[waterSettingIndex]!,
        TheGlobalData.m_vertexWaterAttenuationB[waterSettingIndex]!,
        TheGlobalData.m_vertexWaterAttenuationC[waterSettingIndex]!,
        TheGlobalData.m_vertexWaterAttenuationRange[waterSettingIndex]!)
    }

    // notify the terrain visual of the change
    G.TheTerrainVisual!.enableWaterGrid(enable)
  }

  /** If query is true, we are just loading it to get look at some data rather than running a game, so don't pass this load to the client. */
  loadMap(filename: string, query: boolean): boolean {
    if (filename === '') return false

    this.m_filenameString = filename

    // Add waypoint objects.
    for (let pObj = MapObject.getFirstMapObject(); pObj; pObj = pObj.getNext()) {
      if (pObj.isWaypoint()) this.addWaypoint(pObj)
    }

    const theInputStream = new CachedFileInputStream()
    if (theInputStream.open(this.m_filenameString)) {
      try {
        const pStrm = theInputStream
        pStrm.absoluteSeek(0)
        const file = new DataChunkInput(pStrm)
        if (file.isValidFileType()) { // Backwards compatible files aren't valid data chunk files.
          // Read the waypoints.
          file.registerParser('WaypointsList', '', TerrainLogic.parseWaypointDataChunk)
          if (!file.parse(this)) return false
        }
        theInputStream.close()
      } catch (e) {
        // Eat the error - legacy files are not valid chunk format (and don't have waypoint info.)
        // A fault of the port is none of the C++'s errors.
        if (e instanceof Untranslated || e instanceof TypeError || e instanceof RangeError) throw e
      }
    }

    if (!query) {
      // tell the game interface a new terrain file has been loaded up
      G.TheTerrainVisual!.load(this.getSourceFilename())
    }

    return true // success
  }

  /** Reads in the waypoint chunk */
  static parseWaypointDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: unknown): boolean {
    const pThis = userData as TerrainLogic
    return pThis.parseWaypointData(file, info, userData)
  }

  parseWaypointData(file: DataChunkInput, info: DataChunkInfo | null, userData: unknown): boolean {
    const numWaypointLinks = file.readInt()
    for (let i = 0; i < numWaypointLinks; i++) {
      const waypoint1 = file.readInt()
      const waypoint2 = file.readInt()
      this.addWaypointLink(waypoint1, waypoint2)
    }
    return true
  }

  /** Add a waypoint to the list. */
  addWaypoint(pMapObj: MapObject | null): void {
    const loc = pMapObj!.getLocation()!.clone()
    // Snap the waypoint down to the terrain.
    loc.z = this.getGroundHeight(loc.x, loc.y)
    const properties = pMapObj!.getProperties()!
    const label1 = properties.getAsciiString(TheKey_waypointPathLabel1.key())
    const label2 = properties.getAsciiString(TheKey_waypointPathLabel2.key())
    const label3 = properties.getAsciiString(TheKey_waypointPathLabel3.key())
    const biDirectional = properties.getBool(TheKey_waypointPathBiDirectional.key())
    const pWay = new Waypoint(pMapObj!.getWaypointID(), pMapObj!.getWaypointName(), loc, label1, label2, label3, biDirectional)
    pWay.setNext(this.m_waypointListHead)
    this.m_waypointListHead = pWay
  }

  /** Add a directed link between waypoints. */
  addWaypointLink(id1: number, id2: number): void {
    let pWay1: Waypoint | null = null
    let pWay2: Waypoint | null = null
    // Traverse all waypoints.
    for (let pWay = this.getFirstWaypoint(); pWay; pWay = pWay.getNext()) {
      if (pWay.getID() >>> 0 === id1 >>> 0) pWay1 = pWay
      if (pWay.getID() >>> 0 === id2 >>> 0) pWay2 = pWay
    }
    if (pWay1 && pWay2 && pWay1 !== pWay2) {
      for (let i = 0; i < pWay1.getNumLinks(); i++) {
        if (pWay1.getLink(i) === pWay2) return // already linked;
      }
      pWay1.addLink(pWay2)

      if (pWay1.getBiDirectional()) {
        // Link the other way.
        for (let i = 0; i < pWay2.getNumLinks(); i++) {
          if (pWay2.getLink(i) === pWay1) return // already linked;
        }
        pWay2.addLink(pWay1)
      }
    }
  }

  /** Deletes all waypoints. */
  deleteWaypoints(): void {
    let pNext: Waypoint | null
    // Traverse all waypoints.
    for (let pWay = this.getFirstWaypoint(); pWay; pWay = pNext) {
      pNext = pWay.getNext()
      pWay.setNext(null)
      pWay.destroy()
    }
    this.m_waypointListHead = null
  }

  isClearLineOfSight(pos: Coord3D, posOther: Coord3D): boolean { return false }

  /** default get height for terrain logic */
  getGroundHeight(x: number, y: number, normal: Coord3D | null = null): number {
    if (normal) normal.zero()
    return 0
  }

  /** default get height for terrain logic */
  getLayerHeight(x: number, y: number, layer: PathfindLayerEnum, normal: Coord3D | null = null, clip = true): number {
    if (normal) normal.zero()
    return 0
  }

  /** The three do nothing here: W3DTerrainLogic has them. */
  getExtent(extent: Region3D | null): void {}
  getExtentIncludingBorder(extent: Region3D | null): void {}
  getMaximumPathfindExtent(extent: Region3D | null): void {}

  /** default isCliffCell for terrain logic */
  isCliffCell(x: number, y: number): boolean { return false }

  getSourceFilename(): string { return this.m_filenameString }

  /** given angle and position, return the matrix aligning this position with the ground */
  alignOnTerrain(angle: number, pos: Coord3D, stickToGround: boolean, mtx: Matrix3D): PathfindLayerEnum {
    const layer = this.getLayerForDestination(pos)

    // get the normal of the terrain at our position
    let terrainAtPos = this.getLayerHeight(pos.x, pos.y, layer, terrainNormal)
    if (layer !== PathfindLayerEnum.LAYER_GROUND) {
      /// @todo - fix brutal hack for bridges that are too high. jba
      terrainAtPos = fround(terrainAtPos + 2.5)
    }
    makeAlignToNormalMatrix(angle, pos, terrainNormal, mtx)
    if (stickToGround) mtx.Set_Z_Translation(terrainAtPos)

    return layer
  }

  /** Adds a bridge's logical info. */
  addBridgeToLogic(pInfo: BridgeInfo | null, props: Dict | null, bridgeTemplateName: string): void {
    const pBridge = new Bridge(pInfo!, props, bridgeTemplateName)
    pBridge.setNext(this.m_bridgeListHead)
    this.m_bridgeListHead = pBridge
    const layer = G.TheAI!.pathfinder()!.addBridge(pBridge)
    pBridge.setLayer(layer)
  }

  /** Adds a bridge's logical info. */
  addLandmarkBridgeToLogic(bridgeObj: Object | null): void {
    const pBridge = new Bridge(bridgeObj)
    pBridge.setNext(this.m_bridgeListHead)
    this.m_bridgeListHead = pBridge
    const layer = G.TheAI!.pathfinder()!.addBridge(pBridge)
    pBridge.setLayer(layer)
  }

  getFirstWaypoint(): Waypoint | null { return this.m_waypointListHead }

  /** Given a name, return the associated waypoint. */
  getWaypointByName(name: string): Waypoint | null {
    for (let way = this.m_waypointListHead; way; way = way.getNext()) {
      if (way.getName() === name) return way
    }
    return null
  }

  /** Given a unique integer ID, return the associated waypoint. */
  getWaypointByID(id: number): Waypoint | null {
    for (let way = this.m_waypointListHead; way; way = way.getNext()) {
      if (way.getID() >>> 0 === id >>> 0) return way
    }
    return null
  }

  /** Return the closest waypoint on the labeled path. */
  getClosestWaypointOnPath(pos: Coord3D | null, label: string): Waypoint | null {
    let distSqr = 0
    let pClosestWay: Waypoint | null = null
    if (label === '') return null

    for (let way = this.m_waypointListHead; way; way = way.getNext()) {
      let match = false
      if (compareNoCase(label, way.getPathLabel1()) === 0) match = true
      if (compareNoCase(label, way.getPathLabel2()) === 0) match = true
      if (compareNoCase(label, way.getPathLabel3()) === 0) match = true
      if (match) {
        const curPos = way.getLocation()
        const newDistSqr = sum2(fround(curPos.x - pos!.x), fround(curPos.x - pos!.x), fround(curPos.y - pos!.y), fround(curPos.y - pos!.y))
        if (pClosestWay === null) {
          pClosestWay = way
          distSqr = newDistSqr
        } else if (newDistSqr < distSqr) {
          pClosestWay = way
          distSqr = newDistSqr
        }
      }
    }

    return pClosestWay
  }

  /** Return true if the waypoint path containing pWay is labeled with the label. */
  isPurposeOfPath(pWay: Waypoint | null, label: string): boolean {
    if (label === '' || pWay === null) return false

    let match = false
    if (label === pWay.getPathLabel1()) match = true
    if (label === pWay.getPathLabel2()) match = true
    if (label === pWay.getPathLabel3()) match = true

    return match
  }

  /** Given a name, return the associated trigger area, or null if one doesn't exist. */
  getTriggerAreaByName(name: string): PolygonTrigger | null {
    for (let pTrig = PolygonTrigger.getFirstPolygonTrigger(); pTrig; pTrig = pTrig.getNext()) {
      const trigName = pTrig.getTriggerName()
      if (name === trigName) return pTrig
    }
    return null
  }

  /** Traverse all bridges using bridge.getNext(); */
  getFirstBridge(): Bridge | null { return this.m_bridgeListHead }

  /** Find the bridge at a location.  null means no bridge. */
  findBridgeAt(pLoc: Coord3D | null): Bridge | null {
    let pBridge = this.getFirstBridge()
    while (pBridge) {
      if (pBridge.isPointOnBridge(pLoc)) return pBridge
      pBridge = pBridge.getNext()
    }
    return null
  }

  /** Find the bridge at a location.  null means no bridge. Note that the layer value will be used to resolve crossing bridges. */
  findBridgeLayerAt(pLoc: Coord3D | null, layer: PathfindLayerEnum, clip = true): Bridge | null {
    if (layer === PathfindLayerEnum.LAYER_GROUND) return null

    let pBridge = this.getFirstBridge()
    while (pBridge) {
      if (pBridge.getLayer() === layer && (!clip || pBridge.isPointOnBridge(pLoc))) return pBridge
      pBridge = pBridge.getNext()
    }
    return null
  }

  /** Returns the layer id for the bridge, if any, at this destination.  Otherwise return LAYER_GROUND. */
  getLayerForDestination(pos: Coord3D | null): PathfindLayerEnum {
    let pBridge = this.getFirstBridge()
    let bestLayer: PathfindLayerEnum = PathfindLayerEnum.LAYER_GROUND
    let bestDistance = Math.abs(fround(pos!.z - this.getGroundHeight(pos!.x, pos!.y)))
    const pathfinder = G.TheAI!.pathfinder()!

    if (bestDistance > fround(pathfinder.getWallHeight() / 2)) {
      // check wall.
      if (pathfinder.isPointOnWall(pos)) {
        const delta = Math.abs(fround(pos!.z - pathfinder.getWallHeight()))
        if (delta < bestDistance) {
          bestLayer = PathfindLayerEnum.LAYER_WALL
          bestDistance = delta
        }
      }
    }

    while (pBridge) {
      if (pBridge.isPointOnBridge(pos)) {
        const delta = Math.abs(fround(pos!.z - pBridge.getBridgeHeight(pos, null)))
        if (delta < bestDistance) {
          bestLayer = pBridge.getLayer()
          bestDistance = delta
        }
      }
      pBridge = pBridge.getNext()
    }
    return bestLayer
  }

  /**
   * this is just like getLayerForDestination, but always return the highest layer that will be <= z at that point
   * (unlike getLayerForDestination, which will return the closest layer)
   */
  getHighestLayerForDestination(pos: Coord3D | null, onlyHealthyBridges = false): PathfindLayerEnum {
    let bestLayer: PathfindLayerEnum = PathfindLayerEnum.LAYER_GROUND
    let bestDistance = fround(pos!.z - this.getGroundHeight(pos!.x, pos!.y)) // NOT fabs in this case.
    const pathfinder = G.TheAI!.pathfinder()!

    if (bestDistance > fround(pathfinder.getWallHeight() / 2)) {
      // check wall.
      if (pathfinder.isPointOnWall(pos)) {
        const delta = fround(pos!.z - pathfinder.getWallHeight())
        // must be ABOVE (or on) the wall for this call. (srj)
        if (delta >= 0 && Math.abs(delta) < Math.abs(bestDistance)) {
          bestLayer = PathfindLayerEnum.LAYER_WALL
          bestDistance = delta
        }
      }
    }

    for (let pBridge = this.getFirstBridge(); pBridge !== null; pBridge = pBridge.getNext()) {
      if (onlyHealthyBridges && pBridge.peekBridgeInfo().curDamageState === BodyDamageType.BODY_RUBBLE) continue

      if (pBridge.isPointOnBridge(pos)) {
        const delta = fround(pos!.z - pBridge.getBridgeHeight(pos, null))
        // must be ABOVE (or on) the bridge for this call. (srj)
        if (delta >= 0 && Math.abs(delta) < Math.abs(bestDistance)) {
          bestLayer = pBridge.getLayer()
          bestDistance = delta
        }
      }
    }
    return bestLayer
  }

  /** Returns true if the object is close enough to interact with the bridge for pathfinding. */
  objectInteractsWithBridgeLayer(obj: Object | null, layer: number, considerBridgeHealth = true): boolean {
    if (layer === PathfindLayerEnum.LAYER_GROUND) return false
    if (layer === PathfindLayerEnum.LAYER_WALL) {
      if (obj!.getLayer() === PathfindLayerEnum.LAYER_WALL) return true // objects on the wall can't fall off :)
      if (G.TheAI!.pathfinder()!.isPointOnWall(obj!.getPosition())) return true
      return false
    }
    let pBridge = this.getFirstBridge()

    while (pBridge) {
      if (pBridge.getLayer() === layer) {
        let match = false
        if (pBridge.isPointOnBridge(obj!.getPosition())) match = true
        if (isObjectOnBridgeEnd(obj!, pBridge)) match = true

        if (match) {
          const bridgeHeight = pBridge.getBridgeHeight(obj!.getPosition(), null)
          const delta = Math.abs(fround(obj!.getPosition()!.z - bridgeHeight))
          if (delta > LAYER_Z_CLOSE_ENOUGH_F) return false

          // make sure it's not destroyed. can't interact with dead bridges.
          if (considerBridgeHealth && pBridge.peekBridgeInfo().curDamageState === BodyDamageType.BODY_RUBBLE) return false

          return true
        }
        return false
      }

      pBridge = pBridge.getNext()
    }
    return false
  }

  /** Returns true if the object is close to one or the other end of the bridge. */
  objectInteractsWithBridgeEnd(obj: Object | null, layer: number): boolean {
    if (layer === PathfindLayerEnum.LAYER_GROUND) return false
    let pBridge = this.getFirstBridge()

    while (pBridge) {
      if (pBridge.getLayer() === layer) {
        let match = false
        if (isObjectOnBridgeEnd(obj!, pBridge)) match = true

        if (match) {
          const bridgeHeight = pBridge.getBridgeHeight(obj!.getPosition(), null)
          const delta = Math.abs(fround(obj!.getPosition()!.z - bridgeHeight))
          if (delta > LAYER_Z_CLOSE_ENOUGH_F) return false
          return true
        }
        return false
      }

      pBridge = pBridge.getNext()
    }
    return false
  }

  /** Updates bridge's damage info. */
  updateBridgeDamageStates(): void {
    let pBridge = this.getFirstBridge()
    while (pBridge) {
      pBridge.updateDamageState()
      pBridge = pBridge.getNext()
    }
    this.m_bridgeDamageStatesChanged = true
  }

  /** Bridge damage states updated. */
  anyBridgesDamageStatesChanged(): boolean { return this.m_bridgeDamageStatesChanged }

  /** Is bridge repaired? */
  isBridgeRepaired(bridge: Object | null): boolean {
    if (!bridge) return false
    const id = bridge.getID()
    let pBridge = this.getFirstBridge()
    while (pBridge) {
      const info = pBridge.peekBridgeInfo()
      if (info.bridgeObjectID === id) {
        // found the right bridge.
        if (info.damageStateChanged) {
          // Damage state just changed.
          if (info.curDamageState !== BodyDamageType.BODY_RUBBLE) return true
        }
        return false
      }
      pBridge = pBridge.getNext()
    }
    return false
  }

  /** Is bridge Broken? */
  isBridgeBroken(bridge: Object | null): boolean {
    if (!bridge) return false
    const id = bridge.getID()
    let pBridge = this.getFirstBridge()
    while (pBridge) {
      const info = pBridge.peekBridgeInfo()
      if (info.bridgeObjectID === id) {
        // found the right bridge.
        if (info.damageStateChanged) {
          // Damage state just changed.
          if (info.curDamageState === BodyDamageType.BODY_RUBBLE) return true
        }
        return false
      }
      pBridge = pBridge.getNext()
    }
    return false
  }

  /** Gets the attack points for a bridge. */
  getBridgeAttackPoints(bridge: Object | null, attackInfo: TBridgeAttackInfo | null): void {
    const { attackPoint1, attackPoint2 } = attackInfo!
    const id = bridge!.getID()
    let pBridge = this.getFirstBridge()
    while (pBridge) {
      const info = pBridge.peekBridgeInfo()
      if (info.bridgeObjectID === id) {
        // found the right bridge.
        const delta = new Coord3D()
        delta.x = fround(info.to.x - info.from.x)
        delta.y = fround(info.to.y - info.from.y)
        delta.z = fround(info.to.z - info.from.z)
        delta.normalize()
        const width = new Coord3D()
        width.x = fround(info.fromRight.x - info.fromLeft.x)
        width.y = fround(info.fromRight.y - info.fromLeft.y)
        width.z = fround(info.fromRight.z - info.fromLeft.z)
        let len = width.length()
        len = fround(len / 2)
        attackPoint1.x = fround(info.from.x + fround(delta.x * len))
        attackPoint1.y = fround(info.from.y + fround(delta.y * len))
        attackPoint1.z = fround(info.from.z + fround(delta.z * len))

        attackPoint2.x = fround(info.to.x - fround(delta.x * len))
        attackPoint2.y = fround(info.to.y - fround(delta.y * len))
        attackPoint2.z = fround(info.to.z - fround(delta.z * len))

        return
      }
      pBridge = pBridge.getNext()
    }
    attackPoint1.set(bridge!.getPosition()!)
    attackPoint2.set(bridge!.getPosition()!)
  }

  /** Picks a bridge, and returns it's drawable. */
  pickBridge(from: Vector3, to: Vector3, pos: Vector3 | null): Drawable | null {
    let curDraw: Drawable | null = null
    const curPos = new Vector3(0, 0, 0)

    let pBridge = this.getFirstBridge()
    while (pBridge) {
      const thisPos = new Vector3()
      const thisDraw = pBridge.pickBridge(from, to, thisPos)
      if (!curDraw) {
        curDraw = thisDraw
        curPos.set(thisPos)
      }
      pBridge = pBridge.getNext()
    }
    pos!.set(curPos)
    return curDraw
  }

  /** Deletes all bridges. */
  deleteBridges(): void {
    let pNext: Bridge | null
    // Traverse all bridges.
    for (let pBridge = this.getFirstBridge(); pBridge; pBridge = pNext) {
      pNext = pBridge.getNext()
      pBridge.setNext(null)
      pBridge.destroy()
    }
    this.m_bridgeListHead = null
  }

  /** remove a bridge */
  deleteBridge(bridge: Bridge | null): void {
    if (bridge === null) return

    // check for removing the head
    if (this.m_bridgeListHead === bridge) {
      this.m_bridgeListHead = bridge.getNext()
    } else {
      for (let otherBridge = this.getFirstBridge(); otherBridge; otherBridge = otherBridge.getNext()) {
        // if the next bridge is the one in question to delete, set this bridge to point
        // to the next pointer of the bridge we are deleting
        if (otherBridge.getNext() === bridge) {
          otherBridge.setNext(bridge.getNext())
          break
        }
      }
    }

    // delete object associated with bridge if present
    const bridgeInfo = new BridgeInfo()
    bridge.getBridgeInfo(bridgeInfo)
    G.TheAI!.pathfinder()!.changeBridgeState(bridge.getLayer(), false)

    const bridgeObj = G.TheGameLogic!.findObjectByID(bridgeInfo.bridgeObjectID)
    if (bridgeObj) G.TheGameLogic!.destroyObject(bridgeObj)

    // delete the bridge in question
    bridge.destroy()
  }

  /** Returns the ground aligned point on the bounding box closest to the given point*/
  findClosestEdgePoint(closestTo: Coord3D | null): Coord3D {
    mapExtent.zero()
    this.getExtent(mapExtent)

    const distances = [
      Math.abs(fround(closestTo!.y - mapExtent.lo.y)), //top
      Math.abs(fround(closestTo!.x - mapExtent.hi.x)), //right
      Math.abs(fround(closestTo!.y - mapExtent.hi.y)), //bottom
      Math.abs(fround(closestTo!.x - mapExtent.lo.x)), //left
    ]
    let bestDistance = distances[0]!
    let bestDistanceIndex = 0
    for (let lameIndex = 1; lameIndex < 4; lameIndex++) {
      if (distances[lameIndex]! < bestDistance) {
        bestDistance = distances[lameIndex]!
        bestDistanceIndex = lameIndex
      }
    }

    const retVal = closestTo!.clone()
    if (bestDistanceIndex === 0) retVal.y = mapExtent.lo.y
    else if (bestDistanceIndex === 1) retVal.x = mapExtent.hi.x
    else if (bestDistanceIndex === 2) retVal.y = mapExtent.hi.y
    else retVal.x = mapExtent.lo.x

    retVal.z = this.getGroundHeight(retVal.x, retVal.y)

    return retVal
  }

  /** Returns the ground aligned point on the bounding box farthest from the given point*/
  // Lorenzen was here
  findFarthestEdgePoint(farthestFrom: Coord3D | null): Coord3D {
    mapExtent.zero()
    this.getExtent(mapExtent)

    const retVal = farthestFrom!.clone()

    if (farthestFrom!.x < fround(mapExtent.width() / 2)) retVal.x = mapExtent.hi.x
    else retVal.x = mapExtent.lo.x

    if (farthestFrom!.y < fround(mapExtent.height() / 2)) retVal.y = mapExtent.hi.y
    else retVal.y = mapExtent.lo.y

    retVal.z = this.getGroundHeight(retVal.x, retVal.y)

    return retVal
  }

  /** See if a location is underwater, and what the water height is. */
  isUnderwater(x: number, y: number, waterZ: Ref<number> | null = null, terrainZ: Ref<number> | null = null): boolean {
    // get the water handle at this location
    const waterHandle = this.getWaterHandle(x, y)

    // if no water here, no height, no nuttin
    if (waterHandle === null) {
      // but we have to return the terrain Z if requested!
      if (terrainZ) terrainZ.value = this.getGroundHeight(x, y)
      return false
    }

    // if this water handle is a grid water use the grid height function, otherwise look into
    // the polygon trigger
    wZ.value = 0
    if (waterHandle === TerrainLogic.m_gridWaterHandle) G.TheTerrainVisual!.getWaterGridHeight(x, y, wZ)
    else wZ.value = this.getWaterHeight(waterHandle)

    // fill out the waterZ parameter with the water height
    if (waterZ) waterZ.value = wZ.value

    // see if the terrain height here is below the water
    const terrainHeight = this.getGroundHeight(x, y)
    if (terrainZ) terrainZ.value = terrainHeight

    return terrainHeight < wZ.value
  }

  /** Get the water table with the highest water Z value at the location */
  getWaterHandle(x: number, y: number): WaterHandle | null {
    let waterHandle: WaterHandle | null = null
    let waterZ = 0

    iLoc.x = REAL_TO_INT_FLOOR(fround(x + 0.5))
    iLoc.y = REAL_TO_INT_FLOOR(fround(y + 0.5))
    iLoc.z = 0

    // Look for water areas in the polygon triggers
    for (let pTrig = PolygonTrigger.getFirstPolygonTrigger(); pTrig; pTrig = pTrig.getNext()) {
      if (!pTrig.isWaterArea()) continue

      // See if point is in a water area
      if (pTrig.pointInTrigger(iLoc)) {
        if (fround(pTrig.getPoint(0)!.z) >= waterZ) {
          waterZ = fround(pTrig.getPoint(0)!.z)
          waterHandle = pTrig.getWaterHandle()
        }
      }
    }

    /**@todo: Remove this after we have all water types included
      in water triggers.  For now do special check for water grid mesh. */
    meshZ.value = 0
    if (G.TheTerrainVisual!.getWaterGridHeight(x, y, meshZ)) {
      // point falls on water grid, return the special handle for the grid water, since we
      // only have one of them and don't yet support multiple gridded water sections
      if (meshZ.value >= waterZ) {
        waterZ = meshZ.value
        waterHandle = TerrainLogic.m_gridWaterHandle
      }
    }

    return waterHandle
  }

  /** Get water handle by name assigned from the editor */
  getWaterHandleByName(name: string): WaterHandle | null {
    if (name === WATER_GRID) return TerrainLogic.m_gridWaterHandle

    let trig = PolygonTrigger.getFirstPolygonTrigger()
    while (trig) {
      if (trig.getTriggerName() === name && trig.isWaterArea()) return trig.getWaterHandle()
      trig = trig.getNext()
    }

    return null
  }

  /** get height of water table */
  getWaterHeight(water: WaterHandle | null): number {
    if (water === null) return 0

    // when querying the water height given a handle, we cannot query gridded water in this
    // way because it's variable across the whole surface of the water
    if (water === TerrainLogic.m_gridWaterHandle) return 0

    // return the height of the water using the polygon trigger
    return fround(water.m_polygon!.getPoint(0)!.z)
  }

  /**
   * Set the water height.  If the water rises, then any objects that now find themselves
   * underwater will be damaged by the amount provided in the parameter 'damageAmount'
   */
  setWaterHeight(water: WaterHandle | null, height: number, damageAmount: number, forcePathfindUpdate: boolean): void {
    if (water === null) return

    // if this is a handle to gridded water simple change the transform to raise/lower the whole
    // water table.  Note: The other meaning this *could* have if we want it to is to leave
    // the water table transform where it is and actually change the height of the water at
    // every grid point
    let previousHeight = 0
    if (water === TerrainLogic.m_gridWaterHandle) {
      // get transform information
      const transform = new Matrix3D()
      G.TheTerrainVisual!.getWaterTransform(water, transform)

      // save the old height
      previousHeight = transform.Get_Z_Translation()

      // set the new height
      transform.Set_Z_Translation(height)
      G.TheTerrainVisual!.setWaterTransform_Matrix3D(transform)
    } else {
      // save the previous height
      previousHeight = this.getWaterHeight(water)

      // set the new height at all the points in the polygon trigger
      const newPoint = waterPoint
      const numPoints = water.m_polygon!.getNumPoints()
      for (let i = 0; i < numPoints; ++i) {
        const p = water.m_polygon!.getPoint(i)!
        newPoint.x = p.x
        newPoint.y = p.y
        newPoint.z = toInt(height)
        water.m_polygon!.setPoint(newPoint, i)
      }
      height = this.getWaterHeight(water)
    }

    // find the bounding rectangle of this water area
    affectedRegion.zero()
    this.findAxisAlignedBoundingRect(water, affectedRegion)

    // changes in the water level force us to recalculate the pathfinding map
    if (forcePathfindUpdate || previousHeight !== height) {
      // do the pathfind remapping
      G.TheAI!.pathfinder()!.forceMapRecalculation()
    }

    // if the water height has risen, we need apply water damage to things that are now
    // under the water
    if (damageAmount > 0 && height > previousHeight) {
      // find the center of the water "area" given the bounding region
      const center = new Coord3D()
      center.x = fround(affectedRegion.lo.x + fround(affectedRegion.width() / 2))
      center.y = fround(affectedRegion.lo.y + fround(affectedRegion.height() / 2))
      center.z = 0 // irrelavant

      // the max radius to scan around us is the diagonal of the bounding region
      const maxDist = Sqrt(sum2(affectedRegion.width(), affectedRegion.width(), affectedRegion.height(), affectedRegion.height()))

      // scan the objects in the area of the water affected
      const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(center, maxDist, DistanceCalculationType.FROM_CENTER_2D, null)!
      for (let obj = iter.first(); obj; obj = iter.next()) {
        // get other object position
        const objPos = obj.getPosition()!

        // if this object is underwater, do some damage
        if (this.isUnderwater(objPos.x, objPos.y)) {
          // do a lot of water damage
          const damageInfo = new DamageInfo()
          damageInfo.in.m_damageType = DamageType.DAMAGE_WATER
          damageInfo.in.m_deathType = DeathType.DEATH_NORMAL
          damageInfo.in.m_sourceID = ObjectID.INVALID_ID
          damageInfo.in.m_amount = damageAmount
          obj.attemptDamage(damageInfo)
        }
      }
      iter.destroy()
    }
  }

  /** Change the height of a water table over time */
  changeWaterHeightOverTime(water: WaterHandle | null, finalHeight: number, transitionTimeInSeconds: number, damageAmount: number): void {
    // if we don't have room, oops!
    if (this.m_numWaterToUpdate >= TerrainLogic_MAX_DYNAMIC_WATER) return

    if (water === null) return

    // if this water table already has an entry in the array to update, remove it
    for (let i = 0; i < this.m_numWaterToUpdate; i++) {
      if (this.m_waterToUpdate[i]!.waterTable === water) {
        // put the entry at the end of the list here
        this.m_waterToUpdate[i]!.set(this.m_waterToUpdate[this.m_numWaterToUpdate - 1]!)

        // we now have one less entry
        --this.m_numWaterToUpdate

        // process this index over again just to be complete, but we should never find "another"
        // duplicate water entry
        --i
      }
    }

    // get the current height of the water
    const currentHeight = this.getWaterHeight(water)

    // add the entry into the array of water to update
    const entry = this.m_waterToUpdate[this.m_numWaterToUpdate]!
    entry.waterTable = water
    entry.changePerFrame = fround(fround(finalHeight - currentHeight) / fround(LOGICFRAMES_PER_SECOND * transitionTimeInSeconds))
    entry.targetHeight = finalHeight
    entry.damageAmount = damageAmount
    entry.currentHeight = currentHeight

    // we now have one more entry to update
    ++this.m_numWaterToUpdate
  }

  /** Find the axis aligned bounding region around a water table */
  findAxisAlignedBoundingRect(water: WaterHandle | null, region: Region3D | null): void {
    if (water === null || region === null) return

    // setup the lo and high of the region to the *opposite* side of the map plus some big number
    const BUFFER = fround(99999.9) /// just to have extreme regions outside of the map
    mapExtent.zero()
    this.getExtent(mapExtent)
    region.lo.x = fround(mapExtent.hi.x + BUFFER)
    region.lo.y = fround(mapExtent.hi.y + BUFFER)
    region.hi.x = fround(mapExtent.lo.x - BUFFER)
    region.hi.y = fround(mapExtent.lo.y - BUFFER)
    // for water grid we must access the transform
    if (water === TerrainLogic.m_gridWaterHandle) {
      const p = [new ICoord3D(), new ICoord3D(), new ICoord3D(), new ICoord3D()] as const

      // compute the 4 corners of the table according to the grids and grid spacing
      const gridX = ref(0)
      const gridY = ref(0)
      const cellSize = ref(0)
      G.TheTerrainVisual!.getWaterGridResolution(water, gridX, gridY, cellSize)
      p[0].x = 0
      p[0].y = 0
      p[1].x = toInt(fround(gridX.value * cellSize.value))
      p[1].y = 0
      p[2].x = toInt(fround(gridX.value * cellSize.value))
      p[2].y = toInt(fround(gridY.value * cellSize.value))
      p[3].x = 0
      p[3].y = toInt(fround(gridY.value * cellSize.value))

      // transform the 4 points using the transform matrix of the water
      const v = new Vector3()
      const transform = new Matrix3D()
      G.TheTerrainVisual!.getWaterTransform(water, transform)
      for (let i = 0; i < 4; i++) {
        v.Set(fround(p[i]!.x), fround(p[i]!.y), fround(p[i]!.z)) // nobody sets z
        Matrix3D.Transform_Vector(transform, v, v)

        // do the region compares
        if (v.X < region.lo.x) region.lo.x = v.X
        if (v.X > region.hi.x) region.hi.x = v.X
        if (v.Y < region.lo.y) region.lo.y = v.Y
        if (v.Y > region.hi.y) region.hi.y = v.Y
      }
    } else {
      // go through each polygon point and find the extents
      const numPoints = water.m_polygon!.getNumPoints()
      for (let i = 0; i < numPoints; i++) {
        // get this point
        const p = water.m_polygon!.getPoint(i)!
        const x = fround(p.x)
        const y = fround(p.y)
        const z = fround(p.z)

        // compare to our region
        if (x < region.lo.x) region.lo.x = x
        if (x > region.hi.x) region.hi.x = x

        if (y < region.lo.y) region.lo.y = y
        if (y > region.hi.y) region.hi.y = y

        if (z < region.lo.z) region.lo.z = z
        if (z > region.hi.z) region.hi.z = z
      }
    }
  }

  getActiveBoundary(): number { return this.m_activeBoundary }

  setActiveBoundary(newActiveBoundary: number): void {
    if (newActiveBoundary < 0 || newActiveBoundary >= this.m_boundaries.length) return

    // since this is fairly expensive (causes reset of PartitionManager as well as pathfinding),
    // we should probably return
    if (newActiveBoundary === this.m_activeBoundary) return

    if (this.m_boundaries[newActiveBoundary]!.x === 0 || this.m_boundaries[newActiveBoundary]!.y === 0) return

    const partitionStore = new ShroudStatusStoreRestore()
    const ThePartitionManager = G.ThePartitionManager!
    const TheGhostObjectManager = G.TheGhostObjectManager!

    // Can't have any lingering looks persist over the resize, so flush the queue now
    ThePartitionManager.processEntirePendingUndoShroudRevealQueue()

    //Store fogged cells
    ThePartitionManager.storeFoggedCells(partitionStore, true)

    this.m_activeBoundary = newActiveBoundary

    //Remove ghost objects from partition manager so that their partition data
    //can be released when parent object detaches.
    TheGhostObjectManager.releasePartitionData()

    //Remove objects from partition manager so that any remaining cleared
    //cells must be permanently revealed.
    let obj = G.TheGameLogic!.getFirstObject()
    while (obj) {
      obj.friend_prepareForMapBoundaryAdjust()
      obj = obj.getNextObject()
    }

    //Store permanently revealed cells.
    ThePartitionManager.storeFoggedCells(partitionStore, false)

    ThePartitionManager.reset()
    ThePartitionManager.init()
    G.TheRadar!.newMap(G.TheTerrainLogic)

    ThePartitionManager.restoreFoggedCells(partitionStore, false)

    //Tell the ghost object manager to not allow creation/modification of
    //ghost objects.  This will prevent new ones from being recreated and allow
    //us to restore the existing ones.
    TheGhostObjectManager.lockGhostObjects(true)

    obj = G.TheGameLogic!.getFirstObject()
    while (obj) {
      obj.friend_notifyOfNewMapBoundary()
      obj = obj.getNextObject()
    }

    ThePartitionManager.restoreFoggedCells(partitionStore, true)
    //reinsert ghost objects into the partition manager.
    TheGhostObjectManager.restorePartitionData()

    //Allow creation of new ghost objects since we restored all existing ones.
    TheGhostObjectManager.lockGhostObjects(false)

    // Don't do a newMap on the pathfinder - It uses the largest active boundary to start.  jba.

    G.TheTacticalView!.forceCameraConstraintRecalc()
  }

  /** Flatten the terrain under a building. */
  flattenTerrain(obj: Object | null): void {
    if (obj!.getGeometryInfo().getIsSmall()) return

    const pos = obj!.getPosition()!
    switch (obj!.getGeometryInfo().getGeomType()) {
      case GeometryType.GEOMETRY_BOX: {
        const angle = obj!.getOrientation()

        const halfsizeX = obj!.getGeometryInfo().getMajorRadius()
        const halfsizeY = obj!.getGeometryInfo().getMinorRadius()

        const c = Cos(angle)
        const s = Sin(angle)
        const xc = fround(halfsizeX * c)
        const xs = fround(halfsizeX * s)
        const yc = fround(halfsizeY * c)
        const ys = fround(halfsizeY * s)

        const topLeft = new Vector3(fround(fround(pos.x - xc) - ys), fround(fround(pos.y + yc) - xs), 0)
        const topRight = new Vector3(fround(fround(pos.x + xc) - ys), fround(fround(pos.y + yc) + xs), 0)
        const bottomRight = new Vector3(fround(fround(pos.x + xc) + ys), fround(fround(pos.y - yc) + xs), 0)
        const bottomLeft = new Vector3(fround(fround(pos.x - xc) + ys), fround(fround(pos.y - yc) - xs), 0)

        let minX = topLeft.X
        if (minX > topRight.X) minX = topRight.X
        if (minX > bottomRight.X) minX = bottomRight.X
        if (minX > bottomLeft.X) minX = bottomLeft.X
        let maxX = topLeft.X
        if (maxX < topRight.X) maxX = topRight.X
        if (maxX < bottomRight.X) maxX = bottomRight.X
        if (maxX < bottomLeft.X) maxX = bottomLeft.X

        let minY = topLeft.Y
        if (minY > topRight.Y) minY = topRight.Y
        if (minY > bottomRight.Y) minY = bottomRight.Y
        if (minY > bottomLeft.Y) minY = bottomLeft.Y
        let maxY = topLeft.Y
        if (maxY < topRight.Y) maxY = topRight.Y
        if (maxY < bottomRight.Y) maxY = bottomRight.Y
        if (maxY < bottomLeft.Y) maxY = bottomLeft.Y

        const iMin = new ICoord2D()
        const iMax = new ICoord2D()
        iMin.x = REAL_TO_INT_FLOOR(fround(minX / MAP_XY_FACTOR))
        iMin.y = Math.max(0, REAL_TO_INT_FLOOR(fround(minY / MAP_XY_FACTOR))) // The original begins at 0. No row below this one lies in the building.
        iMax.x = REAL_TO_INT_FLOOR(fround(maxX / MAP_XY_FACTOR))
        iMax.y = REAL_TO_INT_FLOOR(fround(maxY / MAP_XY_FACTOR))

        const matches = (): boolean => {
          let match = false
          if (Point_In_Triangle_2D(topLeft, topRight, bottomLeft, testPt, 0, 1, flags)) match = true
          if (Point_In_Triangle_2D(topRight, bottomRight, bottomLeft, testPt, 0, 1, flags)) match = true
          return match
        }

        let totalHeight = 0
        let numSamples = 0
        for (let i = iMin.x; i <= iMax.x; i++) {
          for (let j = iMin.y; j <= iMax.y; j++) {
            testPt.Set(fround(i * MAP_XY_FACTOR), fround(j * MAP_XY_FACTOR), 0)
            if (matches()) {
              totalHeight = fround(totalHeight + this.getGroundHeight(testPt.X, testPt.Y))
              numSamples++
            }
          }
        }
        if (numSamples === 0) return
        const avgHeight = fround(totalHeight / numSamples)
        let rawDataHeight = REAL_TO_INT_FLOOR(fround(0.5 + fround(avgHeight / MAP_HEIGHT_SCALE)))

        // Compare to the height at the building's origin, because setRawMapHeight will only lower,
        // not raise.  jba
        const centerHeight = REAL_TO_INT_FLOOR(fround(this.getGroundHeight(pos.x, pos.y) / MAP_HEIGHT_SCALE))
        if (rawDataHeight > centerHeight) rawDataHeight = centerHeight

        for (let i = iMin.x; i <= iMax.x; i++) {
          for (let j = iMin.y; j <= iMax.y; j++) {
            testPt.Set(fround(i * MAP_XY_FACTOR), fround(j * MAP_XY_FACTOR), 0)
            if (matches()) setRawMapHeightAround(i, j, rawDataHeight)
          }
        }

        break
      }
      case GeometryType.GEOMETRY_SPHERE: // not quite right, but close enough
      case GeometryType.GEOMETRY_CYLINDER: {
        // fill in all cells that overlap as obstacle cells
        const radius = obj!.getGeometryInfo().getMajorRadius()
        const radiusSqr = sqr(radius)
        const iMin = new ICoord2D()
        const iMax = new ICoord2D()
        iMin.x = REAL_TO_INT_FLOOR(fround(fround(pos.x - radius) / MAP_XY_FACTOR))
        iMin.y = Math.max(0, REAL_TO_INT_FLOOR(fround(fround(pos.y - radius) / MAP_XY_FACTOR))) // as above
        iMax.x = REAL_TO_INT_FLOOR(fround(fround(pos.x + radius) / MAP_XY_FACTOR))
        iMax.y = REAL_TO_INT_FLOOR(fround(fround(pos.y + radius) / MAP_XY_FACTOR))

        const matches = (): boolean => {
          const dx = fround(testPt.X - pos.x)
          const dy = fround(testPt.Y - pos.y)
          return sum2(dx, dx, dy, dy) < radiusSqr
        }

        let totalHeight = 0
        let numSamples = 0
        for (let i = iMin.x; i <= iMax.x; i++) {
          for (let j = iMin.y; j <= iMax.y; j++) {
            testPt.Set(fround(i * MAP_XY_FACTOR), fround(j * MAP_XY_FACTOR), 0)
            if (matches()) {
              totalHeight = fround(totalHeight + this.getGroundHeight(testPt.X, testPt.Y))
              numSamples++
            }
          }
        }
        if (numSamples === 0) return
        const avgHeight = fround(totalHeight / numSamples)
        const rawDataHeight = REAL_TO_INT_FLOOR(fround(0.5 + fround(avgHeight / MAP_HEIGHT_SCALE)))
        for (let i = iMin.x; i <= iMax.x; i++) {
          for (let j = iMin.y; j <= iMax.y; j++) {
            testPt.Set(fround(i * MAP_XY_FACTOR), fround(j * MAP_XY_FACTOR), 0)
            if (matches()) setRawMapHeightAround(i, j, rawDataHeight)
          }
        }
        break
      }
    }
  }

  /** Dig a deep circular gorge into the terrain beneath an object. */
  createCraterInTerrain(obj: Object | null): void {
    if (!obj || obj.getGeometryInfo().getIsSmall() || !G.TheTerrainVisual) return

    const pos = obj.getPosition()!
    const radius = obj.getGeometryInfo().getMajorRadius()

    if (radius <= 0) return // sanity

    // The reference cuts the crater off at the edge of the playable area. Electronic Arts' code digs behind it as well.
    const iMin = new ICoord2D()
    const iMax = new ICoord2D()
    iMin.x = REAL_TO_INT_FLOOR(fround(fround(pos.x - radius) / MAP_XY_FACTOR))
    iMin.y = Math.max(0, REAL_TO_INT_FLOOR(fround(fround(pos.y - radius) / MAP_XY_FACTOR))) // as in flattenTerrain
    iMax.x = REAL_TO_INT_FLOOR(fround(fround(pos.x + radius) / MAP_XY_FACTOR))
    iMax.y = REAL_TO_INT_FLOOR(fround(fround(pos.y + radius) / MAP_XY_FACTOR))

    for (let i = iMin.x; i <= iMax.x; i++) {
      for (let j = iMin.y; j <= iMax.y; j++) {
        const deltaX = fround(fround(i * MAP_XY_FACTOR) - pos.x)
        const deltaY = fround(fround(j * MAP_XY_FACTOR) - pos.y)

        const distance = Sqrt(fround(sqr(deltaX) + sqr(deltaY)))

        if (distance < radius) { //inside circle
          gridPos.x = i
          gridPos.y = j

          const displacementAmount = fround(radius * fround(1 - fround(distance / radius)))

          const targetHeight = toInt(Math.max(1, fround(G.TheTerrainVisual.getRawMapHeight(gridPos) - displacementAmount)))

          G.TheTerrainVisual.setRawMapHeight(gridPos, targetHeight)
        }
      }
    }
  }

  override crc(xfer: Xfer | null): void {}

  /**
   * Version Info:
   * 1: Initial version
   * 2: Added water updates over time (CBD)
   */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 2
    const version = ref(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // active boundrary
    const activeBoundary = ref(this.m_activeBoundary)
    xfer!.xferInt(activeBoundary)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) this.setActiveBoundary(activeBoundary.value)

    // updatable water tables
    if (version.value >= 2) {
      // number of water entries in our update array
      xfer!.xferInt(refTo(this, 'm_numWaterToUpdate'))

      // water update entry data
      for (let i = 0; i < this.m_numWaterToUpdate >>> 0; ++i) {
        const entry = this.m_waterToUpdate[i]!

        // water handle
        if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
          // write ID of polygon trigger that this water handle is representing
          const triggerID = ref(entry.waterTable!.m_polygon!.getID())
          xfer!.xferInt(triggerID)
        } else if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
          // read trigger id
          const triggerID = ref(0)
          xfer!.xferInt(triggerID)

          // find polygon trigger
          const poly = PolygonTrigger.getPolygonTriggerByID(triggerID.value)
          if (poly === null) throw new Error('SC_INVALID_DATA')

          // set water handle
          entry.waterTable = poly.getWaterHandle()
          if (entry.waterTable === null) throw new Error('SC_INVALID_DATA')
        }

        // change per frame
        xfer!.xferReal(refTo(entry, 'changePerFrame'))

        // target height
        xfer!.xferReal(refTo(entry, 'targetHeight'))

        // damage amount
        xfer!.xferReal(refTo(entry, 'damageAmount'))

        // current height
        xfer!.xferReal(refTo(entry, 'currentHeight'))
      }
    }
  }

  override loadPostProcess(): void {
    let pBridge = this.getFirstBridge()
    while (pBridge) {
      const pNext = pBridge.getNext()
      const obj = G.TheGameLogic!.findObjectByID(pBridge.peekBridgeInfo().bridgeObjectID)
      if (obj === null) this.deleteBridge(pBridge)
      pBridge = pNext
    }
  }
}
mixin(TerrainLogic, SubsystemInterface)

export class TerrainLogic_DynamicWaterEntry {
  /** handle to water table to edit */
  waterTable: WaterHandle | null = null
  /** how much height to add to the water each frame (negative=lowering) */
  changePerFrame = 0
  /** the target height we want to be at */
  targetHeight = 0
  /** amount of damage to do to objects that are underwater */
  damageAmount = 0
  /** we need to keep track of this ourselves cause some water height are represented with ints */
  currentHeight = 0

  set(that: TerrainLogic_DynamicWaterEntry): this {
    this.waterTable = that.waterTable
    this.changePerFrame = that.changePerFrame
    this.targetHeight = that.targetHeight
    this.damageAmount = that.damageAmount
    this.currentHeight = that.currentHeight
    return this
  }
}

/** Of the reference: with both kinds of slashes. */
const getFileName = (path: string): string => path.slice(Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')) + 1)

/** The part that objectInteractsWithBridgeLayer and objectInteractsWithBridgeEnd have in common */
function isObjectOnBridgeEnd(obj: Object, pBridge: Bridge): boolean {
  let radius = obj.getGeometryInfo().getMinorRadius()
  radius = fround(radius + fround(PATHFIND_CELL_SIZE_F / 2))
  const bounds = objectBounds
  bounds.lo.x = obj.getPosition()!.x
  bounds.lo.y = obj.getPosition()!.y
  bounds.hi.set(bounds.lo)
  bounds.lo.x = fround(bounds.lo.x - radius)
  bounds.lo.y = fround(bounds.lo.y - radius)
  bounds.hi.x = fround(bounds.hi.x + radius)
  bounds.hi.y = fround(bounds.hi.y + radius)
  return pBridge.isCellOnEnd(bounds)
}

/** The part that both shapes of flattenTerrain have in common: the point and its eight neighbours */
function setRawMapHeightAround(i: number, j: number, rawDataHeight: number): void {
  const set = (x: number, y: number): void => {
    gridPos.x = x
    gridPos.y = y
    G.TheTerrainVisual!.setRawMapHeight(gridPos, rawDataHeight)
  }
  set(i, j)
  set(i - 1, j)
  set(i + 1, j)
  set(i, j - 1)
  set(i, j + 1)

  //Added the corners so it does a whole 3X3 square... ML
  set(i - 1, j - 1)
  set(i + 1, j + 1)
  set(i + 1, j - 1)
  set(i - 1, j + 1)
}

const alignX = new Coord3D()
const alignY = new Coord3D()
const alignZ = new Coord3D()

export function makeAlignToNormalMatrix(angle: number, pos: Coord3D, normal: Coord3D, mtx: Matrix3D): void {
  const x = alignX
  const y = alignY
  const z = alignZ

  z.set(normal)

  /*
    It is extremely important that the resulting matrix is such that
    the xvector points in the angle we specified; specifically,
    that atan2(xvec.y, xvec.x) == angle. So we must construct
    the matrix carefully to ensure this!
  */
  x.x = Cos(angle)
  x.y = Sin(angle)
  x.z = 0
  //x.normalize();	-- redundant; is normalized by definition

  // dot of two unit vectors is cos of angle between them;
  // we want there to be a 90-deg angle between the x and z
  // vectors, so calc x.z to satisfy this (ie, cos==0)
  /*
    xx*zx + xy*zy + xz*zz = 0
    xz = (-xx*zz - xy*zy)/zz
  */
  if (z.z !== 0) {
    x.z = fround(-sum2(x.x, z.x, x.y, z.y) / z.z)
    x.normalize()
  }

  // now computing the y vector is trivial.
  Coord3D.crossProduct(z, x, y)
  y.normalize()

  mtx.Set(
    x.x, y.x, z.x, pos.x,
    x.y, y.y, z.y, pos.y,
    x.z, y.z, z.z, pos.z)
}
