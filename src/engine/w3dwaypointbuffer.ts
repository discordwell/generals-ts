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

// Translated to TypeScript and changed: W3DWaypointBuffer.h and W3dWaypointBuffer.cpp. References to render objects are not counted (see rendobj.ts).

import {
  type AIUpdateInterface, Coord2D, Coord3D, Cos, G, KindOfType, LightEnvironmentClass, type Object, Relationship, RenderInfoClass, type RenderObjClass, SegLineRendererClass_TextureMapMode,
  SegmentedLineClass, ShaderClass, ShaderClass_DepthCompareType, Sin, type TextureClass, Vector3, WW3D, WW3DAssetManager,
} from './all.ts'

const fround = Math.fround

const MAX_DISPLAY_NODES = 512

const lineShader = ShaderClass._PresetAdditiveShader.clone()
lineShader.Set_Depth_Compare(ShaderClass_DepthCompareType.PASS_ALWAYS)

const lineColor = new Vector3(0.25, 0.5, 1)
const enemyLineColor = new Vector3(fround(0.95), 0.5, 0)
const white = new Vector3(1, 1, 1)
const zero = new Vector3(0, 0, 0)
const position = new Vector3()

/** Lines have nodes + 1 points. */
const points = Array.from({ length: MAX_DISPLAY_NODES + 1 }, () => new Vector3())
const numPoints = { value: 0 }
const addPoint = (x: number, y: number, z: number): void => {
  if (numPoints.value < MAX_DISPLAY_NODES + 1) points[numPoints.value++]!.Set(x, y, z)
}

/**
 * Draw buffer to handle all the waypoints in the scene. Waypoints are rendered after terrain, after roads & bridges, and after global fog, but before structures, objects, units, trees, etc.
 * This way if we have two waypoints at the bottom of a hill but going through the hill, the line won't get cut off. However, structures and units on top of paths will render above it.
 * Waypoints are only shown for selected units while in waypoint plotting mode.
 */
export class W3DWaypointBuffer {
  declare m_waypointNodeRobj: RenderObjClass | null
  declare m_line: SegmentedLineClass
  declare m_texture: TextureClass | null
  private readonly lightEnv = new LightEnvironmentClass()

  constructor() {
    this.m_waypointNodeRobj = WW3DAssetManager.Get_Instance()!.Create_Render_Obj('SCMNode')
    this.m_line = new SegmentedLineClass()

    this.m_texture = WW3DAssetManager.Get_Instance()!.Get_Texture('EXLaser.tga')

    this.setDefaultLineStyle()
  }

  /** Destructor. Releases w3d assets. */
  destroy(): void {
    this.m_waypointNodeRobj = null
    this.m_texture?.Release_Ref()
    this.m_texture = null
    this.m_line.destroy()
  }

  freeWaypointBuffers(): void {}

  setDefaultLineStyle(): void {
    if (this.m_texture) this.m_line.Set_Texture(this.m_texture)
    this.m_line.Set_Shader(lineShader) // pick the alpha blending mode you want - see shader.h for others.
    this.m_line.Set_Width(1.5)
    this.m_line.Set_Color(lineColor)
    this.m_line.Set_Texture_Mapping_Mode(SegLineRendererClass_TextureMapMode.TILED_TEXTURE_MAP) // this tiles the texture across the line
  }

  /** The little hockey puck */
  private drawNode(x: number, y: number, z: number, rinfo: RenderInfoClass): void {
    if (this.m_waypointNodeRobj === null) return
    position.Set(x, y, z)
    this.m_waypointNodeRobj.Set_Position(position)
    WW3D.Render_RenderObjClass_RenderInfoClass(this.m_waypointNodeRobj, rinfo)
  }

  /** Now render the lines in one pass! */
  private drawLine(rinfo: RenderInfoClass): void {
    this.m_line.Set_Points(numPoints.value, points)
    this.m_line.Render(rinfo)
  }

  /** Draws the waypoints. Uses camera to cull */
  drawWaypoints(rinfo: RenderInfoClass): void {
    if (!G.TheInGameUI) return

    this.setDefaultLineStyle()

    const selected = G.TheInGameUI.getAllSelectedDrawables()
    if (selected.length === 0) return

    // Create a default light environment with no lights and only full ambient.
    // @todo: Fix later by copying default scene light environement from W3DScene.cpp.
    this.lightEnv.Reset(zero, white)
    this.lightEnv.Pre_Render_Update(rinfo.Camera.Get_Transform())
    const localRinfo = new RenderInfoClass(rinfo.Camera)
    localRinfo.light_environment = this.lightEnv

    if (G.TheInGameUI.isInWaypointMode()) {
      for (const draw of selected) {
        const obj = draw.getObject()
        if (obj && !obj.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) { // so mobs and stuff sont make a gazillion lines
          numPoints.value = 0
          if (this.addGoalPath(obj, obj.getAI(), localRinfo)) this.drawLine(localRinfo)
        }
      }
    } else { // maybe we want to draw rally points, then?
      for (const draw of selected) {
        const obj = draw.getObject()
        if (!obj) continue
        if (!obj.isLocallyControlled()) continue

        // WAIT! before we go browsing the drawable list for buildings that want to draw their rally points
        // lets test for that very special case of having a listeningoutpost selected, and some enemy drawable moused-over
        if (obj.isKindOf(KindOfType.KINDOF_REVEALS_ENEMY_PATHS)) {
          this.drawEnemyPath(obj, localRinfo)
          break // dont even bother with the rest, since this one listening outpost satisfies the single path-line limit
        }
        this.drawRallyPoint(obj, localRinfo)
      }
    }
  }

  /** A line from the object along its waypoints, with a node at each. False if it is not in waypoint mode. */
  private addGoalPath(obj: Object, ai: AIUpdateInterface | null, rinfo: RenderInfoClass): boolean {
    const goalSize = ai ? ai.friend_getWaypointGoalPathSize() : 0
    const gpIdx = ai ? ai.friend_getCurrentGoalPathIndex() : 0
    if (!ai || gpIdx < 0 || gpIdx >= goalSize) return false
    const pos = obj.getPosition()!
    addPoint(pos.x, pos.y, pos.z)
    for (let i = gpIdx; i < goalSize; i++) {
      const waypoint = ai.friend_getGoalPathPosition(i)
      if (waypoint) {
        // Render line from previous point to current node.
        addPoint(waypoint.x, waypoint.y, waypoint.z)
        this.drawNode(waypoint.x, waypoint.y, waypoint.z, rinfo)
      }
    }
    return true
  }

  /** Where the enemy under the mouse is going, if the listening outpost is close enough to see that. */
  private drawEnemyPath(obj: Object, rinfo: RenderInfoClass): void {
    const enemy = G.TheGameClient!.findDrawableByID(G.TheInGameUI!.getMousedOverDrawableID())?.getObject()
    if (!enemy) return
    if (enemy.getRelationship(obj) !== Relationship.ENEMIES) return
    const delta = obj.getPosition()!.clone()
    delta.sub(enemy.getPosition()!)
    if (delta.length() > obj.getVisionRange()) return // is listening outpost close enough to do this?
    const ai = enemy.getAI()
    if (!ai) return

    numPoints.value = 0
    let lineExists = this.addGoalPath(enemy, ai, rinfo) && numPoints.value > 1 // Ooh, the enemy is in waypoint mode
    if (numPoints.value === 0) { // then enemy may be moving to a goal position
      const pos = enemy.getPosition()!
      addPoint(pos.x, pos.y, pos.z)
      const destinationPoint = ai.getGoalPosition()
      if (destinationPoint && destinationPoint.length() > 1) {
        addPoint(destinationPoint.x, destinationPoint.y, destinationPoint.z)
        this.drawNode(destinationPoint.x, destinationPoint.y, destinationPoint.z, rinfo)
        lineExists = true
      }
    }

    if (lineExists) {
      this.m_line.Set_Color(enemyLineColor)
      this.m_line.Set_Width(3)
      this.drawLine(rinfo)
    }
  }

  /** The way out of a building to its rally point, around its corners. */
  private drawRallyPoint(obj: Object, rinfo: RenderInfoClass): void {
    const exitInterface = obj.getObjectExitInterface()
    if (!exitInterface) return

    numPoints.value = 0
    const exitPoint = new Coord3D()
    if (!exitInterface.getExitPosition(exitPoint)) exitPoint.set(obj.getPosition()!)
    addPoint(exitPoint.x, exitPoint.y, exitPoint.z)

    let boxWrap = true
    const naturalRallyPoint = new Coord3D()
    if (!exitInterface.getNaturalRallyPoint(naturalRallyPoint, false)) return // false means "without the extra offset"
    if (!naturalRallyPoint.equals(exitPoint)) addPoint(naturalRallyPoint.x, naturalRallyPoint.y, naturalRallyPoint.z)
    else boxWrap = false // Helipad rally point -- so don't use box wrapping.

    const rallyPoint = exitInterface.getRallyPoint()
    if (!rallyPoint) return
    if (boxWrap) this.wrapBox(obj, exitPoint, naturalRallyPoint, rallyPoint, rinfo)

    // Finally draw the line out to the RallyPoint
    addPoint(rallyPoint.x, rallyPoint.y, rallyPoint.z)

    this.drawNode(naturalRallyPoint.x, naturalRallyPoint.y, naturalRallyPoint.z, rinfo)
    this.drawLine(rinfo)
  }

  /**
   * test to se whether the rally point flanks the side of the natural rally point
   * to do this we find the two corners of the geometry extents that are nearest the natural rally point
   * these define the natural rally point edge
   * an intermediate point should be inserted at the corner nearest the rally point
   */
  private wrapBox(obj: Object, exitPoint: Coord3D, naturalRallyPoint: Coord3D, rallyPoint: Coord3D, rinfo: RenderInfoClass): void {
    const geom = obj.getGeometryInfo()
    const ctr = obj.getPosition()!

    // This is a quick idiot test to se whether the rally line needs to wrap the box at all
    const wayOutPoint = new Coord3D(fround(naturalRallyPoint.x - exitPoint.x), fround(naturalRallyPoint.y - exitPoint.y), 0)
    wayOutPoint.normalize()
    wayOutPoint.scale(fround(99999.9))
    const wayOutLength = wayOutPoint.length()
    wayOutPoint.add(naturalRallyPoint)

    // if the rallypoint is closer to the wayoutpoint than it is to the natural rally point then we definitely do not wrap
    const rallyToWayOutDelta = wayOutPoint.clone()
    rallyToWayOutDelta.sub(rallyPoint)
    if (fround(100 + rallyToWayOutDelta.length()) <= wayOutLength) return

    // if we passed the above idiot test, now lets be sure by testing the dotproduct of the rp against the wayoutpoint
    wayOutPoint.normalize() // a normal shooting straight out the door
    // next comes the delta between the NRP and the RP
    const NRPToRPDelta = naturalRallyPoint.clone()
    NRPToRPDelta.sub(rallyPoint)
    NRPToRPDelta.normalize()
    if (dot(NRPToRPDelta, wayOutPoint) <= 0) return

    const angle = obj.getOrientation()
    const c = Cos(angle)
    const s = Sin(angle)

    const exc = fround(geom.getMajorRadius() * c)
    const eyc = fround(geom.getMinorRadius() * c)
    const exs = fround(geom.getMajorRadius() * s)
    const eys = fround(geom.getMinorRadius() * s)

    const corners = [
      new Coord2D(fround(fround(ctr.x - exc) - eys), fround(fround(ctr.y + eyc) - exs)),
      new Coord2D(fround(fround(ctr.x + exc) - eys), fround(fround(ctr.y + eyc) + exs)),
      new Coord2D(fround(fround(ctr.x + exc) + eys), fround(fround(ctr.y - eyc) + exs)),
      new Coord2D(fround(fround(ctr.x - exc) + eys), fround(fround(ctr.y - eyc) - exs)),
    ]

    let pNearElbow: Coord2D | null = null // find the closest corner to the rallyPoint same end as door
    let pFarElbow: Coord2D | null = null // find the closest corner to the rallypoint away from door
    const cornerToRPDelta = new Coord3D()
    const cornerToExitDelta = new Coord3D()
    let elbowDistanceNear = fround(99999.9)
    let elbowDistanceFar = fround(99999.9)
    for (const nearCandidate of corners) {
      cornerToExitDelta.set_Real_Real_Real(fround(exitPoint.x - nearCandidate.x), fround(exitPoint.y - nearCandidate.y), 0)
      cornerToExitDelta.normalize()

      cornerToRPDelta.set_Real_Real_Real(fround(rallyPoint.x - nearCandidate.x), fround(rallyPoint.y - nearCandidate.y), 0)
      const distance = cornerToRPDelta.length()
      if (dot(cornerToExitDelta, wayOutPoint) < 0) {
        if (distance < elbowDistanceNear) {
          elbowDistanceNear = distance
          pNearElbow = nearCandidate
        }
      } else if (distance < elbowDistanceFar) {
        elbowDistanceFar = distance
        pFarElbow = nearCandidate
      }
    }

    if (!pNearElbow) return // did we find a nearest corner?
    this.drawNode(pNearElbow.x, pNearElbow.y, ctr.z, rinfo)
    addPoint(pNearElbow.x, pNearElbow.y, ctr.z)

    // and for that matter did we find a far side coner?
    if (!pFarElbow) return
    // but let's test the dot of the first elbow against the rally point to find out
    // whethet the rally point wraps around this one, too
    const firstElbowDelta = new Coord3D(fround(naturalRallyPoint.x - pNearElbow.x), fround(naturalRallyPoint.y - pNearElbow.y), 0)
    firstElbowDelta.normalize()

    const firstToRPDelta = new Coord3D(fround(pNearElbow.x - rallyPoint.x), fround(pNearElbow.y - rallyPoint.y), 0)
    firstToRPDelta.normalize()

    if (dot(firstToRPDelta, firstElbowDelta) < 0) { // we have a second elbow
      this.drawNode(pFarElbow.x, pFarElbow.y, ctr.z, rinfo)
      addPoint(pFarElbow.x, pFarElbow.y, ctr.z)
    }
  }
}

/** Without z. */
const dot = (a: Coord3D, b: Coord3D): number => fround(fround(a.x * b.x) + fround(a.y * b.y))
