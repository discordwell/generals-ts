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

// Translated to TypeScript and changed: W3DView.h and W3DView.cpp.
//
// Left out: what only a debug build or its command line shows (the debug path of the AI, extents, audio locations, the normals of the terrain, the camera's own lines).
//
// Taken over from the reference: two way points at the same place have no direction, and what is drawn of a followed object asks first whether there is anything.

import { Clock } from './clock.ts'
import {
  BESIDE, KindOfType, Outside, D3D8, CameraClass, CameraClass_ProjectionResType, CameraShakerSystem, CastResultStruct, COLL_TYPE_ALL, Comfort, Coord2D, Coord3D, Crate, CustomScenePassModes, DEG_TO_RADF, DX8Wrapper, type Drawable,
  type DrawableInfo, FilterModes, FilterTypes, G, GameClientRandomValueReal, ICoord2D, type IRegion2D, LineSegClass, MAP_XY_FACTOR, Matrix3D, type Object as GameObject, ObjectID, ObjectShroudStatus, PATHFIND_CELL_SIZE_F,
  PI, ParabolicEase, type PickType, PixelScreenToW3DLogicalScreen, REAL_TO_INT_FLOOR, RayCollisionTestClass, type Ref, Region2D, Region3D, RenderInfoClass, SceneClass_ExtraPassPolyRenderType, ScreenBWFilter,
  ScreenCrossFadeFilter, ScreenMotionBlurFilter, SubsystemInterface, TheDX8MeshRenderer, Vector2, Vector3, View, View_CameraLockType, View_CameraShakeType, View_WorldToScreenReturn, W3DDisplay, W3DModelDraw,
  W3DLogicalScreenToPixelScreen, W3DShaderManager, WIN_STATUS_SEE_THRU, WW3D, WWMATH_PI, WWMath, type Waypoint, getPickTypesForContext, gm_cos, gm_sin, gm_tan, mixin, ref, sqr, toInt, RTS,
  cameraHeightFactor, filmHeightFactor, doScriptsWait, usualHeightFactor,
  isBarOpen,
} from './all.ts'

const fround = Math.fround
const M_PI_2 = Math.PI / 2

const { INSIDE_FRUSTUM, OUTSIDE_FRUSTUM } = CameraClass_ProjectionResType

/** The variables of W3DView.cpp and those that its functions keep from call to call. */
export const W3DViewFile = {
  /** 33msec/frame == 30fps. but we may change it depending on sys config. */
  TheW3DFrameLengthInMsec: 33,
  followFactor: -1,
}

const MAX_WAYPOINTS = 25
/** Any size larger than 10, or examine code below for changes. */
const MAX_REQUEST_CACHE_SIZE = 40
/** 3D world coords of how much to overscan in the 3D screen region */
const DRAWABLE_OVERSCAN = 75
const TERRAIN_SAMPLE_SIZE = 40
const MIN_CAPPED_ZOOM = 0.5

const minf = (a: number, b: number): number => (a < b ? a : b)
const maxf = (a: number, b: number): number => (a > b ? a : b)

/** Normalizes angle to +- PI. */
function normAngle(angle: number): number {
  if (angle < fround(-10 * PI) || angle > fround(10 * PI)) return 0
  while (angle < -PI) angle = fround(angle + fround(2 * PI))
  while (angle > PI) angle = fround(angle - fround(2 * PI))
  return angle
}

/** The angle of a camera that looks into a direction of this length. */
function angleToward(x: number, y: number, dirLength: number): number {
  let angle = WWMath.Acos(fround(x / dirLength))
  if (y < 0) angle = -angle
  // Default camera is rotated 90 degrees, so match.
  return normAngle(fround(angle - fround(PI / 2)))
}

/** The best approximation of the max terrain height we can see */
function getHeightAroundPos(x: number, y: number): number {
  const TheTerrainLogic = G.TheTerrainLogic!
  const left = fround(x - TERRAIN_SAMPLE_SIZE)
  const right = fround(x + TERRAIN_SAMPLE_SIZE)
  const bottom = fround(y - TERRAIN_SAMPLE_SIZE)
  const top = fround(y + TERRAIN_SAMPLE_SIZE)
  return Math.max(
    TheTerrainLogic.getGroundHeight(x, y),
    TheTerrainLogic.getGroundHeight(right, bottom),
    TheTerrainLogic.getGroundHeight(left, bottom),
    TheTerrainLogic.getGroundHeight(right, top),
    TheTerrainLogic.getGroundHeight(left, top),
  )
}

/** The point at t, from 0 to 1, of the bend that begins halfway between the first two way points and ends halfway between the last two. */
function curvePoint(before: Coord3D, mid: Coord3D, after: Coord3D, t: number, result: Coord3D): void {
  const startX = fround(fround(before.x + mid.x) / 2)
  const startY = fround(fround(before.y + mid.y) / 2)
  const endX = fround(fround(mid.x + after.x) / 2)
  const endY = fround(fround(mid.y + after.y) / 2)
  const bend = fround(fround(1 - t) * t)
  result.x = fround(fround(startX + fround(t * fround(endX - startX))) + fround(bend * fround(fround(fround(mid.x - endX) + mid.x) - startX)))
  result.y = fround(fround(startY + fround(t * fround(endY - startY))) + fround(bend * fround(fround(fround(mid.y - endY) + mid.y) - startY)))
  result.z = 0
}

export class TMoveAlongWaypointPathInfo {
  numWaypoints: number = 0
  /** We pad first & last for interpolation. */
  readonly waypoints: Coord3D[] = Array.from({ length: MAX_WAYPOINTS + 2 }, () => new Coord3D())
  /** Length of each segment */
  readonly waySegLength = new Float32Array(MAX_WAYPOINTS + 2)
  readonly cameraAngle = new Float32Array(MAX_WAYPOINTS + 2)
  /** Time speedup factor. */
  readonly timeMultiplier = new Int32Array(MAX_WAYPOINTS + 2)
  /** The C++ has one less, and writes behind it when a path has all way points that it may have. */
  readonly groundHeight = new Float32Array(MAX_WAYPOINTS + 2)
  /** Num of ms to do this movement. */
  totalTimeMilliseconds: number = 0
  /** Time since start. */
  elapsedTimeMilliseconds: number = 0
  /** Total length of paths. */
  totalDistance: number = 0
  /** How far we are along the current seg. */
  curSegDistance: number = 0
  shutter: number = 0
  /** The current segment. */
  curSegment: number = 0
  /** The current shutter. */
  curShutter: number = 0
  /** Number of frames to roll. */
  rollingAverageFrames: number = 0
  /** Ease in/out function. */
  readonly ease = new ParabolicEase()
}

export class TRotateCameraInfo {
  numFrames: number = 0
  curFrame: number = 0
  startTimeMultiplier: number = 0
  endTimeMultiplier: number = 0
  /** Number of frames to hold the camera before finishing the movement */
  numHoldFrames: number = 0
  readonly ease = new ParabolicEase()
  /** Are we tracking an object or just rotating? */
  trackObject: boolean = false
  readonly target = {
    targetObjectID: ObjectID.INVALID_ID as ObjectID,
    /** Target's position (so we can stay looking at that spot if he dies) */
    targetObjectPos: new Coord3D(),
  }
  /** A union with target in the C++: a camera that shall look at an object, and is frozen before it has looked for it, turns to the place that is made of the last angle. */
  readonly angle = new TRotateCameraInfo_Angle(this.target.targetObjectPos)
}

class TRotateCameraInfo_Angle {
  startAngle: number = 0
  private declare readonly targetObjectPos: Coord3D
  constructor(targetObjectPos: Coord3D) { this.targetObjectPos = targetObjectPos }
  get endAngle(): number { return this.targetObjectPos.x }
  set endAngle(angle: number) { this.targetObjectPos.x = angle }
}

export class TPitchCameraInfo {
  numFrames: number = 0
  curFrame: number = 0
  startPitch: number = 0
  endPitch: number = 0
  readonly ease = new ParabolicEase()
}

export class TZoomCameraInfo {
  numFrames: number = 0
  curFrame: number = 0
  startZoom: number = 0
  endZoom: number = 0
  readonly ease = new ParabolicEase()
}

// Each belongs to the function that it is named after.
const viewport_min = new Vector2()
const view_plane_min = new Vector2()
const view_plane_max = new Vector2()
const viewport_max = new Vector2()
const build_source = new Vector3()
const build_target = new Vector3()
const build_angle = new Matrix3D()
const build_pitch = new Matrix3D()
const build_slave = new Matrix3D()
const zAxis = new Vector3(0, 0, 1)
const xAxis = new Vector3(1, 0, 0)
const constraint_screen = new ICoord2D()
const constraint_map = new Region3D()
const constraint_center = new Coord3D()
const pick_x = ref(0)
const pick_y = ref(0)
const pick_logical = new Vector2()
const rayStart = new Vector3()
const rayEnd = new Vector3()
const setCamera_transform = new Matrix3D()
const setCamera_pos = new Coord3D()
const get3DCameraPosition_camera = new Vector3()
const get3DCameraPosition_pos = new Coord3D()
const update_pos = new Coord3D()
const tellLook_view = new Matrix3D()
const update_region = new Region3D()
const corners = [new Coord3D(), new Coord3D(), new Coord3D(), new Coord3D()] as const
const map_extent = new Region3D()
const scroll_prev = new Vector3()
const scroll_pos = new Vector3()
const scroll_screen = new Vector3()
const scroll_start = new Vector2()
const scroll_end = new Vector2()
const scrollBy_pos = new Coord3D()
const deltaScroll = new Coord2D()
const project_world = new Vector3()
const project_screen = new Vector3()
const project_x = ref(0)
const project_y = ref(0)
const move_pos = new Coord3D()
const black = new Vector3(0, 0, 0)

/** draw worker for drawables in the view region */
const drawDrawable = (draw: Drawable, view: View): void => {
  draw.draw(view)
  if (G.TheFramePacer!.m_between) G.TheFramePacer!.keepDrawn(draw)
}
/** The region is a box around what the camera sees, twice as large. When the crate draws, whoever stands in a corner of it and throws no shadow into the picture waits until he comes near. */
let outside: Outside
export const canWait = (draw: Drawable, outside: Outside): boolean =>
  !draw.m_isLong && !draw.isKindOf(KindOfType.KINDOF_STRUCTURE) && outside.has(draw.getPosition(), draw.getDrawableGeometryInfo().getBoundingSphereRadius() + 1.5 * BESIDE)
const drawIfNear = (draw: Drawable, view: View): void => {
  if (draw.isLent()) return
  if (canWait(draw, outside)) draw.calm()
  else drawDrawable(draw, view)
}
const moveBetween = (draw: Drawable, view: View): void => { if (!draw.isLent()) G.TheFramePacer!.moveBetween(draw, view) }

/** An opportunity to draw something after all drawables have been drawn once */
function drawablePostDraw(draw: Drawable, _view: View): void {
  if (draw.isDrawableEffectivelyHidden() || G.TheTacticalView!.getFXPitch() < 0) return

  const obj = draw.getObject()
  const localPlayerIndex = G.ThePlayerList ? G.ThePlayerList.getLocalPlayer()!.getPlayerIndex() : 0
  const ss = obj ? obj.getShroudedStatus(localPlayerIndex) : ObjectShroudStatus.OBJECTSHROUD_CLEAR
  if (ss > ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR) return

  // draw the any "icon" UI for a drawable (health bars, veterency, etc);
  draw.drawIconUI()
  D3D8.Moves?.(0, null)

  G.TheGameClient!.incrementRenderedObjectCount()
}

/** The lights that a change of the ground needs. */
function updateTerrainCenter(camera: CameraClass): void {
  G.TheTerrainRenderObject!.updateCenter(camera, W3DDisplay.m_3DScene!.createLightsIterator())
}

export interface W3DView extends SubsystemInterface {}
/**
 * W3DView implementation of the game view class.  This allows us to create a "window" into the game world that can be sized and contains controls for manipulating the camera
 */
export class W3DView extends View implements SubsystemInterface {
  /** camera representation for 3D scene */
  m_3DCamera: CameraClass | null = null
  /** camera for UI overlayed on top of 3D scene */
  m_2DCamera: CameraClass | null = null
  m_viewFilterMode: FilterModes = FilterModes.FM_VIEW_DEFAULT
  m_viewFilter: FilterTypes = FilterTypes.FT_VIEW_DEFAULT
  m_isWireFrameEnabled: boolean = false
  /** used to delay wireframe changes by 1 frame (needed for transitions). */
  m_nextWireFrameEnabled: boolean = false
  /** the offset to add to the camera position */
  readonly m_shakeOffset = new Coord2D()
  /** the cosine of the orientation of the oscillation */
  m_shakeAngleCos: number = 0
  /** the sine of the orientation of the oscillation */
  m_shakeAngleSin: number = 0
  /** the intensity of the oscillation */
  m_shakeIntensity: number = 0
  /** new multiple instance camera shaker system */
  readonly m_shakerAngles = new Vector3()
  readonly m_rcInfo = new TRotateCameraInfo()
  m_doingRotateCamera: boolean = false
  readonly m_pcInfo = new TPitchCameraInfo()
  m_doingPitchCamera: boolean = false
  readonly m_zcInfo = new TZoomCameraInfo()
  m_doingZoomCamera: boolean = false
  /** True if we are following a unit via script */
  m_doingScriptedCameraLock: boolean = false
  /** Camera effects pitch.  0 = flat, infinite = look down, 1 = normal. */
  m_FXPitch: number = 1
  /** Move camera along waypoint path info. */
  readonly m_mcwpInfo = new TMoveAlongWaypointPathInfo()
  m_doingMoveCameraOnWaypointPath: boolean = false
  m_CameraArrivedAtWaypointOnPathFlag: boolean = false
  m_freezeTimeForCameraMovement: boolean = false
  /** Time speedup multiplier. */
  m_timeMultiplier: number = 1
  /** If true, throw out all saved locations */
  m_cameraHasMovedSinceRequest: boolean = true
  /** These are cached. New requests are added here */
  readonly m_locationRequests: [ICoord2D, Coord3D][] = []
  /** offset for camera from view center */
  readonly m_cameraOffset = new Coord3D()
  readonly m_previousLookAtPosition = new Coord3D()
  /** scroll speed */
  readonly m_scrollAmount = new Coord2D()
  /** scroll speed at which we do not adjust height */
  m_scrollAmountCutoff: number = 0
  /** height of ground. */
  m_groundLevel: number = 10
  /** m_pos should be constrained to be within this area */
  readonly m_cameraConstraint = new Region2D()
  /** if f, recalc cam constraints */
  m_cameraConstraintValid: boolean = false
  /** The zoom that m_cameraConstraint was made for. */
  private m_constraintZoom = 0
  /** This is for 3DSMax camera playback */
  m_isCameraSlaved: boolean = false
  m_useRealZoomCam: boolean = false
  m_cameraSlaveObjectName: string = ''
  m_cameraSlaveObjectBoneName: string = ''
  /** maxHeight of setDefaultView */
  private m_heightScale = 1
  /** How high it stands when a game begins. */
  private m_usualHeight = 0
  /** What scripts take for the greatest height. It is another one only when the player may go higher than in the original. */
  private m_filmHeight = 0
  /** Did a script set the height last? */
  private m_isFilmHeight = false

  constructor() {
    super()
    this.m_cameraOffset.z = G.TheWritableGlobalData!.m_cameraHeight
    this.setCameraOffsetXY()
  }

  /** How far the camera stands beside what it looks at, for its height. */
  private setCameraOffsetXY(): void {
    const { m_cameraPitch, m_cameraYaw } = G.TheWritableGlobalData!
    this.m_cameraOffset.y = fround(-(this.m_cameraOffset.z / gm_tan(m_cameraPitch * (PI / 180))))
    this.m_cameraOffset.x = fround(-(this.m_cameraOffset.y * gm_tan(m_cameraYaw * (PI / 180))))
  }

  m_framedHeight: number = 0
  override getFramedHeight(): number { return this.m_framedHeight }

  /**
   * Sets the height of the viewport, while maintaining original camera perspective.
   *
   * A control bar in the middle of a wide screen leaves room on both sides, and that of a mod may have holes. The view goes on there to the lower edge of the screen, and what the camera looks at stays where it was.
   */
  override setHeight(height: number): void {
    const screen = G.TheDisplay!.getHeight()
    this.m_framedHeight = height
    if (height < screen && isBarOpen()) height = screen

    // extend View functionality
    super.setHeight(height)

    const camera = this.m_3DCamera!
    camera.Set_Aspect_Ratio(fround(this.getWidth() / this.m_framedHeight))
    camera.Get_Viewport(viewport_min, viewport_max)
    viewport_max.Y = fround((this.m_originY + height) / screen)
    camera.Set_Viewport(viewport_min, viewport_max)
    this.extendViewPlane()
  }

  private extendViewPlane(): void {
    if (this.m_framedHeight === this.m_height) return
    const camera = this.m_3DCamera!
    camera.Get_View_Plane(view_plane_min, view_plane_max)
    view_plane_min.Y = fround(view_plane_max.Y * (1 - (2 * this.m_height) / this.m_framedHeight))
    camera.Set_View_Plane(view_plane_min, view_plane_max)
  }

  /** Sets the width of the viewport, while maintaining original camera perspective. */
  override setWidth(width: number): void {
    // extend View functionality
    super.setWidth(width)

    const camera = this.m_3DCamera!
    camera.Set_Aspect_Ratio(fround(width / this.m_framedHeight))
    camera.Get_Viewport(viewport_min, viewport_max)
    viewport_max.X = fround((this.m_originX + width) / G.TheDisplay!.getWidth())
    camera.Set_Viewport(viewport_min, viewport_max)

    // we want to maintain the same scale, so we'll need to adjust the fov.
    // default W3D fov for full-screen is 50 degrees.
    camera.Set_View_Plane_float_float(fround(fround(width / G.TheDisplay!.getWidth()) * DEG_TO_RADF(50)), -1)
    this.extendViewPlane()
  }

  /** Sets location of top-left view corner on display */
  override setOrigin(x: number, y: number): void {
    // extend View functionality
    super.setOrigin(x, y)

    const camera = this.m_3DCamera!
    camera.Get_Viewport(viewport_min, viewport_max)
    viewport_min.X = fround(x / G.TheDisplay!.getWidth())
    viewport_min.Y = fround(y / G.TheDisplay!.getHeight())
    camera.Set_Viewport(viewport_min, viewport_max)

    // bottom-right border was also moved my this call, so force an update of extents.
    this.setWidth(this.m_width)
    this.setHeight(this.m_height)
  }

  /** calculate (but do not set) the transform matrix of m_3DCamera, based on m_pos & m_angle */
  buildCameraTransform(transform: Matrix3D): void {
    const sourcePos = build_source
    const targetPos = build_target
    const groundLevel = this.m_groundLevel
    const zoom = this.getZoom()

    // add in the camera shake, if any
    let posX = fround(this.m_pos.x + this.m_shakeOffset.x)
    let posY = fround(this.m_pos.y + this.m_shakeOffset.y)

    if (this.m_cameraConstraintValid) {
      const { lo, hi } = this.m_cameraConstraint
      posX = minf(hi.x, maxf(lo.x, posX))
      posY = minf(hi.y, maxf(lo.y, posY))
    }

    const capped_zoom = minf(1, maxf(MIN_CAPPED_ZOOM, zoom))

    // set position of camera itself
    const offset = this.m_cameraOffset
    if (this.m_useRealZoomCam) {
      // Real Zoom using FOV
      sourcePos.Set(offset.x, offset.y, offset.z)
      this.m_FOV = fround(fround(fround(fround(50 * PI) / 180) * capped_zoom) * capped_zoom)
    } else {
      sourcePos.Set(fround(offset.x * zoom), fround(offset.y * zoom), fround(offset.z * zoom))
    }

    const factor = fround(1 - fround(groundLevel / sourcePos.Z))

    // construct a matrix to rotate around the up vector by the given angle
    build_angle.Set_Vector3_float(zAxis, this.getAngle())

    // construct a matrix to rotate around the horizontal vector by the given angle
    build_pitch.Set_Vector3_float(xAxis, this.getPitch())

    // rotate camera position (pitch, then angle)
    build_pitch.mulVector3(sourcePos)
    build_angle.mulVector3(sourcePos)
    sourcePos.timesEquals(factor)

    // translate to current XY position
    sourcePos.Set(fround(sourcePos.X + posX), fround(sourcePos.Y + posY), fround(sourcePos.Z + groundLevel))

    // camera looking at origin
    targetPos.Set(posX, posY, groundLevel)

    // The following code moves camera down and pitch up when player zooms in.
    // Use scripts to switch to useRealZoomCam
    if (this.m_useRealZoomCam) {
      let pitch_adjust = 1

      if (!G.TheDisplay!.isLetterBoxed()) {
        sourcePos.Z = fround(sourcePos.Z * fround(0.5 + fround(capped_zoom * 0.5))) // move camera down physically
        pitch_adjust = capped_zoom // adjust camera to pitch up
      }
      this.m_FXPitch = fround(0.25 + fround(pitch_adjust * 0.75))
    }

    // do fxPitch adjustment
    // The first game stays where it is for any pitch, and looks down the more.
    if (this.m_useRealZoomCam || (this.m_FXPitch > 1 && !RTS.GENERALS)) {
      sourcePos.X = fround(targetPos.X + fround(fround(sourcePos.X - targetPos.X) / this.m_FXPitch))
      sourcePos.Y = fround(targetPos.Y + fround(fround(sourcePos.Y - targetPos.Y) / this.m_FXPitch))
    } else {
      const height = fround(fround(sourcePos.Z - targetPos.Z) * this.m_FXPitch)
      targetPos.Z = fround(sourcePos.Z - height)
    }

    // build new camera transform
    transform.Make_Identity()
    transform.Look_At(sourcePos, targetPos, 0)

    // New camera shaker system
    CameraShakerSystem.Timestep(fround(1 / 30))
    CameraShakerSystem.Update_Camera_Shaker(sourcePos, this.m_shakerAngles)
    transform.Rotate_X(this.m_shakerAngles.X)
    transform.Rotate_Y(this.m_shakerAngles.Y)
    transform.Rotate_Z(this.m_shakerAngles.Z)

    // check if the camera is being controlled by an animation
    if (this.m_isCameraSlaved) {
      // find object named m_cameraSlaveObjectName and dig out the drawable
      const draw = G.TheScriptEngine!.getUnitNamed(this.m_cameraSlaveObjectName)?.getDrawable()
      if (draw) {
        // dig out the first draw module with an ObjectDrawInterface
        for (const dm of draw.getDrawModules()) {
          const di = dm.getObjectDrawInterface()
          if (di) {
            // Ok, slam it into the camera!
            build_slave.Make_Identity()
            di.clientOnly_getRenderObjBoneTransform(this.m_cameraSlaveObjectBoneName, build_slave)
            transform.set(build_slave)

            // Update the Listener positions used by audio system
            this.m_pos.x = transform.Get_X_Translation()
            this.m_pos.y = transform.Get_Y_Translation()
            this.m_pos.z = transform.Get_Z_Translation()
            break
          }
        }
      } else {
        this.m_isCameraSlaved = false
      }
    }
  }

  /**
   * recalc m_cameraConstraint
   *
   * They assume that all maps are height 'm_groundLevel' at the edges. For angles/pitches other than zero, it may show boundaries.
   */
  calcCameraConstraints(): void {
    // ok, now check to ensure that we can't see outside the map region, and twiddle the camera if needed
    if (G.TheTerrainLogic) {
      const mapRegion = constraint_map
      G.TheTerrainLogic.getExtent(mapRegion)

      const maxEdgeZ = this.m_groundLevel
      const center = constraint_center
      const screen = constraint_screen

      // Pick at the center
      screen.x = toInt(fround(fround(0.5 * this.getWidth()) + this.m_originX))
      screen.y = toInt(fround(fround(0.5 * this.m_framedHeight) + this.m_originY))

      this.getPickRay(screen, rayStart, rayEnd)

      center.x = Vector3.Find_X_At_Z(maxEdgeZ, rayStart, rayEnd)
      center.y = Vector3.Find_Y_At_Z(maxEdgeZ, rayStart, rayEnd)
      center.z = maxEdgeZ

      screen.y = toInt(fround(this.m_originY + fround(fround(0.95) * this.m_framedHeight)))
      this.getPickRay(screen, rayStart, rayEnd)
      center.x = fround(center.x - Vector3.Find_X_At_Z(maxEdgeZ, rayStart, rayEnd))
      center.y = fround(center.y - Vector3.Find_Y_At_Z(maxEdgeZ, rayStart, rayEnd))

      // Not further in than to the middle of a small map, where a high camera would be drawn to its upper right corner: a repair of the reference.
      let offset = Math.min(center.length(), (mapRegion.hi.x - mapRegion.lo.x) / 2, (mapRegion.hi.y - mapRegion.lo.y) / 2)

      if (G.TheWritableGlobalData!.m_debugAI) offset = -1000 // push out the constraints so we can look at staging areas.

      const { lo, hi } = this.m_cameraConstraint
      lo.x = fround(mapRegion.lo.x + offset)
      hi.x = fround(mapRegion.hi.x - offset)
      // this looks inverted, but is correct
      lo.y = fround(mapRegion.lo.y + offset)
      hi.y = fround(mapRegion.hi.y - offset)
      this.m_cameraConstraintValid = true
      this.m_constraintZoom = this.m_zoom
    }
  }

  /**
   * Returns a world-space ray originating at a given screen pixel position and ending at the far clip plane for current camera.
   * Screen coordinates assumed in absolute values relative to full display resolution.
   */
  getPickRay(screen: ICoord2D, start: Vector3, end: Vector3): void {
    const camera = this.m_3DCamera!

    // W3D Screen coordinates are -1 to 1, so we need to do some conversion:
    PixelScreenToW3DLogicalScreen(screen.x - this.m_originX, screen.y - this.m_originY, pick_x, pick_y, this.getWidth(), this.getHeight())

    camera.Get_Position(start) // get camera location
    pick_logical.Set(pick_x.value, pick_y.value)
    camera.Un_Project(end, pick_logical) // get world space point
    this.toFarClipPlane(start, end)
    end.plusEquals(start) // get point on far clip plane along ray from camera.
  }
  /** Makes of a point in the world the vector from start through it as far as the far clip plane. */
  private toFarClipPlane(start: Vector3, end: Vector3): void {
    end.minusEquals(start) // vector camera to world space point
    end.Normalize() // make unit vector
    end.timesEquals(this.m_3DCamera!.Get_Depth()) // adjust length to reach far clip plane
  }

  /** set the transform matrix of m_3DCamera, based on m_pos & m_angle */
  setCameraTransform(): void {
    this.m_cameraHasMovedSinceRequest = true
    const cameraTransform = setCamera_transform
    const camera = this.m_3DCamera!

    // Set the near to MAP_XY_FACTOR.  Improves zbuffer resolution.
    const nearZ = MAP_XY_FACTOR
    let farZ = 1200

    if (this.m_useRealZoomCam) {
      if (this.m_FXPitch < fround(0.95)) farZ = fround(farZ / this.m_FXPitch) // Extend far Z when we pitch up for RealZoomCam
    } else if (G.TheWritableGlobalData?.m_drawEntireTerrain || this.m_FXPitch < fround(0.95) || this.m_zoom > 1.05) {
      // need to extend far clip plane so entire terrain can be visible
      farZ *= MAP_XY_FACTOR
    }

    camera.Set_Clip_Planes(nearZ, farZ)
    if (!this.m_cameraConstraintValid) {
      this.buildCameraTransform(cameraTransform)
      camera.Set_Transform(cameraTransform)
      this.calcCameraConstraints()
    }

    if (this.m_cameraConstraintValid) {
      const { lo, hi } = this.m_cameraConstraint
      const pos = setCamera_pos.set(this.m_pos)
      pos.x = minf(hi.x, maxf(lo.x, pos.x))
      pos.y = minf(hi.y, maxf(lo.y, pos.y))
      this.setPosition(pos)
    }

    // rebuild it (even if we just did it due to camera constraints)
    this.buildCameraTransform(cameraTransform)
    camera.Set_Transform(cameraTransform)

    if (G.TheTerrainRenderObject) updateTerrainCenter(camera)
  }

  override init(): void {
    // extend View functionality
    super.init()
    // set default camera "lookat" point
    this.setPosition(new Coord3D(87 * MAP_XY_FACTOR, 77 * MAP_XY_FACTOR, 0))

    // create our 3D camera
    this.m_3DCamera = new CameraClass()

    this.setCameraTransform()

    // create our 2D camera for the GUI overlay
    this.m_2DCamera = new CameraClass()
    this.m_2DCamera.Set_Position(new Vector3(0, 0, 1))
    this.m_2DCamera.Set_View_Plane(new Vector2(-1, -0.75), new Vector2(+1, +0.75))
    this.m_2DCamera.Set_Clip_Planes(fround(0.995), 2)

    this.m_cameraConstraintValid = false

    this.m_scrollAmountCutoff = G.TheWritableGlobalData!.m_scrollAmountCutoff
  }

  get3DCamera(): CameraClass | null { return this.m_3DCamera }

  /** Always the same object. */
  override get3DCameraPosition(): Coord3D {
    const camera = this.m_3DCamera!.Get_Position(get3DCameraPosition_camera)
    get3DCameraPosition_pos.set_Real_Real_Real(camera.X, camera.Y, camera.Z)
    return get3DCameraPosition_pos
  }

  override reset(): void {
    super.reset()

    // Just in case...
    this.setTimeMultiplier(1) // Set time rate back to 1.

    // Just move the camera to 0, 0, 0. It'll get repositioned at the beginning of the next game anyways.
    this.resetCamera(new Coord3D(0, 0, 0), 1, 0, 0)

    this.setViewFilter(FilterTypes.FT_VIEW_DEFAULT)

    this.setGuardBandBias(new Coord2D(0, 0))
  }

  updateCameraMovements(): boolean {
    let didUpdate = false

    if (this.m_doingZoomCamera) {
      this.zoomCameraOneFrame()
      didUpdate = true
    }
    if (this.m_doingPitchCamera) {
      this.pitchCameraOneFrame()
      didUpdate = true
    }
    if (this.m_doingRotateCamera) {
      this.m_previousLookAtPosition.set(this.m_pos)
      this.rotateCameraOneFrame()
      didUpdate = true
    } else if (this.m_doingMoveCameraOnWaypointPath) {
      this.m_previousLookAtPosition.set(this.m_pos)
      this.moveAlongWaypointPath(W3DViewFile.TheW3DFrameLengthInMsec)
      didUpdate = true
    }
    if (this.m_doingScriptedCameraLock) didUpdate = true
    return didUpdate
  }

  /**
   * This function performs all actions which affect the camera transform or 3D objects rendered in this frame.
   *
   * I moved this code out out W3DView::draw() so that we can get final camera and object positions before any rendering begins.  This was necessary so that reflection textures
   * (which update before the main rendering loop) could get a correct version of the scene. Without this change, the reflections were always 1 frame behind the non-reflected view.
   */
  override updateView(): void { this.UPDATE() }

  update(): void {
    let recalcCamera = false
    let didScriptedMovement = false
    const TheGameLogic = G.TheGameLogic!
    const TheScriptEngine = G.TheScriptEngine!
    const TheGlobalData = G.TheWritableGlobalData!
    const camera = this.m_3DCamera!

    if (G.TheTerrainRenderObject!.doesNeedFullUpdate()) updateTerrainCenter(camera)

    if (this.getCameraLock() === ObjectID.INVALID_ID) W3DViewFile.followFactor = -1
    else {
      this.m_doingMoveCameraOnWaypointPath = false
      this.m_CameraArrivedAtWaypointOnPathFlag = false

      const cameraLockObj = TheGameLogic.findObjectByID(this.getCameraLock())

      if (cameraLockObj === null) {
        // object has been destroyed -> lose lock
        this.setCameraLock(ObjectID.INVALID_ID)
        this.setCameraLockDrawable(null)
        W3DViewFile.followFactor = -1
      } else {
        const cameraLockDrawable = this.getCameraLockDrawable()
        if (cameraLockDrawable === null && !TheScriptEngine.isTimeFrozenScript() && !TheGameLogic.isGamePaused()) this.m_previousLookAtPosition.set(this.m_pos)
        // It comes nearer with each frame of the logic. On a slow machine a picture has several of them, and the camera lost a jet out of sight.
        for (let frames = G.TheFramePacer?.getRanFrames() ?? 1; frames > 0; frames--) {
          if (W3DViewFile.followFactor < 0) W3DViewFile.followFactor = fround(0.05)
          else W3DViewFile.followFactor = minf(1, fround(W3DViewFile.followFactor + fround(0.05)))
          if (cameraLockDrawable !== null) this.followDrawable(cameraLockDrawable)
          else this.follow(cameraLockObj)
        }
        if (cameraLockDrawable === null) {
          didScriptedMovement = true
          recalcCamera = true
        }
      }
    }

    if (!TheGameLogic.isGamePaused()) {
      // If we aren't frozen for debug, allow the camera to follow scripted movements.
      if (this.updateCameraMovements()) {
        didScriptedMovement = true
        recalcCamera = true
      }
    } else if (this.m_doingRotateCamera || this.m_doingMoveCameraOnWaypointPath || this.m_doingPitchCamera || this.m_doingZoomCamera || this.m_doingScriptedCameraLock) {
      didScriptedMovement = true // don't mess up the scripted movement
    }

    // Process camera shake
    if (this.m_shakeIntensity > fround(0.01)) {
      this.m_shakeOffset.x = fround(this.m_shakeIntensity * this.m_shakeAngleCos)
      this.m_shakeOffset.y = fround(this.m_shakeIntensity * this.m_shakeAngleSin)

      // fake a stiff spring/damper
      const dampingCoeff = 0.75
      this.m_shakeIntensity = fround(this.m_shakeIntensity * dampingCoeff)

      // spring is so "stiff", it pulls 180 degrees opposite each frame
      this.m_shakeAngleCos = -this.m_shakeAngleCos
      this.m_shakeAngleSin = -this.m_shakeAngleSin

      recalcCamera = true
    } else {
      this.m_shakeIntensity = 0
      this.m_shakeOffset.x = 0
      this.m_shakeOffset.y = 0
    }

    // Process New C3 Camera Shaker system
    if (CameraShakerSystem.IsCameraShaking()) recalcCamera = true

    if (this.adjustHeight(didScriptedMovement)) recalcCamera = true

    // if m_isCameraSlaved then force the camera to update each frame
    if (recalcCamera || this.m_isCameraSlaved) this.setCameraTransform()
    this.tellLook()

    this.getAxisAlignedViewRegion(update_region)
    G.TheGameEngine?.m_logicElsewhere?.see?.()

    // render all of the visible Drawables
    // make sure some time actually elapsed
    if (WW3D.Get_Frame_Time()) {
      G.TheFramePacer!.beginDrawn(TheGameLogic.getFrame())
      if (Crate.rows) outside = new Outside(camera)
      G.TheGameClient!.iterateDrawablesInRegion<View>(update_region, Crate.rows ? drawIfNear : drawDrawable, this)
    } else if (G.TheFramePacer!.m_isAhead) G.TheGameClient!.iterateDrawablesInRegion<View>(update_region, moveBetween, this)
  }

  /** A part of update(). Says whether the camera has moved. */
  private adjustHeight(didScriptedMovement: boolean): boolean {
    const TheGameLogic = G.TheGameLogic!
    const TheGlobalData = G.TheWritableGlobalData!
    let recalcCamera = false
    /*
     * In order to have the camera follow the terrain in a non-dizzying way, we will have a
     * "desired height" value that the user sets.  While scrolling, the actual height (set by
     * zoom) will not get updated unless we are scrolling uphill and our view either goes
     * underground or higher than the max allowed height.  When the camera is at rest (not
     * scrolling), the zoom will move toward matching the desired height.
     */
    this.m_terrainHeightUnderCamera = getHeightAroundPos(this.m_pos.x, this.m_pos.y)
    this.m_currentHeightAboveGround = fround(fround(this.m_cameraOffset.z * this.m_zoom) - this.m_terrainHeightUnderCamera)
    // In the pause of ComfortTranslator the player looks around, and can zoom as in the reference.
    if (G.TheInGameUI && this.m_okToAdjustHeight && (!TheGameLogic.isGamePaused() || G.TheInGameUI.getInputEnabled())) {
      const desiredHeight = fround(this.m_terrainHeightUnderCamera + this.m_heightAboveGround)
      const desiredZoom = fround(desiredHeight / this.m_cameraOffset.z)
      const fpsRatio = G.TheFramePacer!.getCameraFpsRatio()
      const adjustSpeed = fpsRatio === 1 ? TheGlobalData.m_cameraAdjustSpeed : 1 - (1 - TheGlobalData.m_cameraAdjustSpeed) ** fpsRatio
      if (didScriptedMovement || (TheGameLogic.isInReplayGame() && TheGlobalData.m_useCameraInReplay)) {
        // if we are in a scripted camera movement, take its height above ground as our desired height.
        this.m_heightAboveGround = this.m_currentHeightAboveGround
        this.m_isFilmHeight = this.m_filmHeight < this.m_maxHeightAboveGround
      } else if (this.m_isFilmHeight && G.TheInGameUI.getInputEnabled()) {
        // The player has the camera back. If it stands as high as the scripts could put it, it goes as high as it may.
        this.m_isFilmHeight = false
        if (this.m_heightAboveGround >= 0.9 * this.m_filmHeight) this.m_heightAboveGround = Math.max(this.m_heightAboveGround, this.m_usualHeight)
      }
      if (G.TheInGameUI.isScrolling()) {
        // if scrolling, only adjust if we're too close or too far
        if (
          this.m_scrollAmount.length() < this.m_scrollAmountCutoff ||
          this.m_currentHeightAboveGround < this.m_minHeightAboveGround ||
          (TheGlobalData.m_enforceMaxCameraHeight && this.m_currentHeightAboveGround > this.m_maxHeightAboveGround)
        ) {
          const zoomAdj = fround(fround(desiredZoom - this.m_zoom) * adjustSpeed)
          if (Math.abs(zoomAdj) >= 0.0001) {
            // only do positive
            this.m_zoom = fround(this.m_zoom + zoomAdj)
            recalcCamera = true
          }
        }
      } else {
        // we're not scrolling; settle toward desired height above ground
        const zoomAdj = fround(fround(this.m_zoom - desiredZoom) * adjustSpeed)
        if (Math.abs(zoomAdj) >= 0.0001 && !didScriptedMovement) {
          this.m_zoom = fround(this.m_zoom - zoomAdj)
          recalcCamera = true
        }
        // How near the camera may come to the edge of the map depends on its height, and the original asks for that only when the wheel turns, before the camera moves.
        // In a film the camera may look over the horizon, and then nothing can be said of the edge.
        const isPlayers = !didScriptedMovement && this.m_FXPitch === 1 && G.TheInGameUI.getInputEnabled()
        if (isPlayers && (Comfort.m_wheelSteps > 0 || Comfort.m_fitWideScreens) && this.m_zoom !== this.m_constraintZoom) {
          this.m_cameraConstraintValid = false
          recalcCamera = true
        }
      }
    }
    return recalcCamera
  }

  /** Where another worker draws, between two pictures: behind what the player does with the camera. */
  override moveCamera(): void {
    if (this.adjustHeight(false)) this.setCameraTransform()
    this.tellLook()
  }
  private tellLook(): void {
    if (!D3D8.Looks || !G.TheFramePacer!.movesCamera()) return
    this.m_3DCamera!.Get_View_Matrix(tellLook_view)
    D3D8.Looks(tellLook_view.Row, Clock.QueryPerformanceCounter())
  }

  /** For a picture between two frames of the logic. */
  updateBetween(): void {
    if (this.adjustHeight(this.getCameraLock() !== ObjectID.INVALID_ID)) this.setCameraTransform()
    if (G.TheTerrainRenderObject!.doesNeedFullUpdate()) updateTerrainCenter(this.m_3DCamera!)
    this.getAxisAlignedViewRegion(update_region)
    G.TheGameClient!.iterateDrawablesInRegion<View>(update_region, moveBetween, this)
  }

  /** The camera goes a part of the way to it. */
  private follow(cameraLockObj: GameObject): void {
    const objpos = cameraLockObj.getPosition()
    const curpos = update_pos.set(this.m_pos)
    // don't "snap" directly to the pos, but move there smoothly.
    const dx = fround(objpos.x - curpos.x)
    const dy = fround(objpos.y - curpos.y)
    if (this.m_snapImmediate) {
      // close enough.
      curpos.x = objpos.x
      curpos.y = objpos.y
    } else {
      let ratio = W3DViewFile.followFactor
      if (this.m_lockType === View_CameraLockType.LOCK_TETHER) {
        const snapThreshSqr = sqr(G.TheWritableGlobalData!.m_partitionCellSize)
        const curDistSqr = fround(sqr(dx) + sqr(dy))
        // move halfway there. When we're inside our 'play' tolerance, move slowly to the obj
        if (curDistSqr >= snapThreshSqr) ratio = fround(fround(1 - fround(snapThreshSqr / curDistSqr)) * 0.5)
        else ratio = fround(fround(0.01) * this.m_lockDist)
      }
      curpos.x = fround(curpos.x + fround(dx * ratio))
      curpos.y = fround(curpos.y + fround(dy * ratio))
    }
    this.setPosition(curpos)

    if (this.m_lockType === View_CameraLockType.LOCK_FOLLOW) {
      // camera follow objects if they are flying
      if (cameraLockObj.isUsingAirborneLocomotor() && cameraLockObj.isAboveTerrainOrWater()) {
        const idealZRot = normAngle(fround(cameraLockObj.getOrientation() - M_PI_2))
        const diff = normAngle(fround(idealZRot - normAngle(this.m_angle)))

        this.m_angle = normAngle(this.m_snapImmediate ? idealZRot : fround(this.m_angle + fround(diff * fround(0.1))))
      }
    }
    this.m_snapImmediate = false

    this.m_groundLevel = objpos.z
  }

  /** The camera flies behind it. */
  private followDrawable(cameraLockDrawable: Drawable): void {
    const pos = new Coord3D()
    const sphereRadius = ref(0)
    const transform = new Matrix3D()
    // this method must ONLY be called from the client, NEVER From the logic, not even indirectly.
    if (cameraLockDrawable.clientOnly_getFirstRenderObjInfo(pos, sphereRadius, transform)) {
      const boundingSphereRadius = sphereRadius.value

      // get position of top of object, assuming world z roughly along local z.
      const objPos = new Vector3(pos.x, pos.y, fround(pos.z + boundingSphereRadius))
      const objview = transform.Get_X_Vector() // get view vector of object
      // move camera back behind object far enough not to intersect bounding sphere
      const camtran = objPos.minus(objview.times(boundingSphereRadius).times(4.5))

      const prevCamTran = this.m_3DCamera!.Get_Position() // get current camera position.

      const tranDiff = camtran.minus(prevCamTran) // vector old position to new position.

      const camXForm = new Matrix3D()
      camXForm.Look_At(prevCamTran.plus(tranDiff.times(fround(0.1))), objPos, 0) // slowly move camera to new position.
      this.m_3DCamera!.Set_Transform(camXForm)
    }
  }

  /** Find region which contains all drawables in 3D space. */
  getAxisAlignedViewRegion(axisAlignedRegion: Region3D): void {
    // get the 4 points in 3D space of the 4 corners of the view, we will use a z = 0.0f value so that we can get everything ... even stuff below the terrain
    this.getScreenCornerWorldPointsAtZ(corners[0], corners[1], corners[2], corners[3], 0)

    // take those 4 corners projected into the world and create an axis aligned bounding box, we will use this box to iterate the drawables in 3D space
    const { lo, hi } = axisAlignedRegion
    lo.set(corners[0])
    hi.set(corners[0])
    for (let i = 1; i < 4; i++) {
      const { x, y } = corners[i]!
      if (x < lo.x) lo.x = x
      if (y < lo.y) lo.y = y
      if (x > hi.x) hi.x = x
      if (y > hi.y) hi.y = y
    }

    // low and high regions will be based of the extent of the map
    const safeValue = 999999
    G.TheTerrainLogic!.getExtent(map_extent)
    lo.z = fround(map_extent.lo.z - safeValue)
    hi.z = fround(map_extent.hi.z + safeValue)

    // we want to overscan a little bit so that we get objects that are partially offscreen
    const overscanX = fround(DRAWABLE_OVERSCAN + this.m_guardBandBias.x)
    const overscanY = fround(DRAWABLE_OVERSCAN + this.m_guardBandBias.y)
    lo.x = fround(lo.x - overscanX)
    lo.y = fround(lo.y - fround(overscanY + 60))
    hi.x = fround(hi.x + overscanX)
    hi.y = fround(hi.y + overscanY)
  }

  override setFadeParameters(fadeFrames: number, direction: number): void {
    ScreenBWFilter.setFadeParameters(fadeFrames, direction)
    ScreenCrossFadeFilter.setFadeParameters(fadeFrames, direction)
  }

  override setViewFilterPos(pos: Coord3D): void { ScreenMotionBlurFilter.setZoomToPos(pos) }

  /** Sets the view filter mode. */
  override setViewFilterMode(filterMode: FilterModes): boolean {
    const oldMode = this.m_viewFilterMode // save previous mode in case setup fails.

    this.m_viewFilterMode = filterMode
    if (this.m_viewFilterMode !== FilterModes.FM_NULL_MODE && this.m_viewFilter !== FilterTypes.FT_NULL_FILTER) {
      if (!W3DShaderManager.filterSetup(this.m_viewFilter, this.m_viewFilterMode)) {
        // setup failed so restore previous mode.
        this.m_viewFilterMode = oldMode
        return false
      }
    }
    return true
  }

  /** Sets the view filter. */
  override setViewFilter(filter: FilterTypes): boolean {
    const oldFilter = this.m_viewFilter // save previous filter in case setup fails.

    this.m_viewFilter = filter
    if (this.m_viewFilterMode !== FilterModes.FM_NULL_MODE && this.m_viewFilter !== FilterTypes.FT_NULL_FILTER) {
      if (!W3DShaderManager.filterSetup(this.m_viewFilter, this.m_viewFilterMode)) {
        // setup failed so restore previous mode.
        this.m_viewFilter = oldFilter
        return false
      }
    }
    return true
  }
  override getViewFilterType(): FilterTypes { return this.m_viewFilter }

  /** Calculates how many pixels we scrolled since last frame for motion blur calculations. */
  calcDeltaScroll(screenDelta: Coord2D): void {
    screenDelta.x = 0
    screenDelta.y = 0
    const camera = this.m_3DCamera!
    scroll_pos.Set(this.m_previousLookAtPosition.x, this.m_previousLookAtPosition.y, this.m_groundLevel)
    if (camera.Project(scroll_prev, scroll_pos) !== INSIDE_FRUSTUM) return
    scroll_pos.Set(this.m_pos.x, this.m_pos.y, this.m_groundLevel)
    if (camera.Project(scroll_screen, scroll_pos) !== INSIDE_FRUSTUM) return
    screenDelta.x = fround(scroll_screen.X - scroll_prev.X)
    screenDelta.y = fround(scroll_screen.Y - scroll_prev.Y)
  }

  /** Draw member for the W3D window, this will literally draw the window for this view */
  override drawView(): void { this.DRAW() }

  private hasFilter(): boolean { return this.m_viewFilterMode !== FilterModes.FM_NULL_MODE && this.m_viewFilter > FilterTypes.FT_NULL_FILTER && this.m_viewFilter < FilterTypes.FT_MAX }
  private shutFilterDown(): void {
    this.m_viewFilter = FilterTypes.FT_VIEW_DEFAULT
    this.m_viewFilterMode = FilterModes.FM_VIEW_DEFAULT
  }
  /**
   * In the place of draw for a frame of which no picture is drawn, since the card is behind. In the middle of a blur the camera jumps, and the next action of the script moves it on from there: if that came first, the jump would end
   * its way, and the player would be left far from his base.
   */
  passFrame(): void {
    if (this.hasFilter() && !W3DShaderManager.filterPassFrame(this.m_viewFilter, this.m_viewFilterMode)) this.shutFilterDown()
  }

  draw(): void {
    const m_3DScene = W3DDisplay.m_3DScene!
    const camera = this.m_3DCamera!
    const hasFilter = this.hasFilter()
    let isSkipped = false
    let customScenePassMode: CustomScenePassModes = CustomScenePassModes.SCENE_PASS_DEFAULT
    let preRenderResult = false
    /** What the camera follows. It is drawn after the filter, so that it stays as it is. */
    let followed: Drawable | null = null

    if (hasFilter) {
      // Most likely will redirect rendering to a texture.
      const skipRender = ref(false)
      const scenePassMode: Ref<CustomScenePassModes> = ref(customScenePassMode)
      preRenderResult = W3DShaderManager.filterPreRender(this.m_viewFilter, skipRender, scenePassMode)
      isSkipped = skipRender.value
      customScenePassMode = scenePassMode.value
      if (!isSkipped && this.getCameraLock()) {
        followed = G.TheGameLogic!.findObjectByID(this.getCameraLock())?.getDrawable() ?? null
        for (const module of followed?.getDrawModules() ?? []) if (module instanceof W3DModelDraw) module.inOwnColor()
        followed?.setDrawableHidden(true)
      }
    }

    if (!isSkipped) {
      // Render 3D scene from our camera
      m_3DScene.setCustomPassMode(customScenePassMode)
      if (this.m_isWireFrameEnabled) m_3DScene.Set_Extra_Pass_Polygon_Mode(SceneClass_ExtraPassPolyRenderType.EXTRA_PASS_CLEAR_LINE)
      m_3DScene.doRender(camera)
      m_3DScene.Set_Extra_Pass_Polygon_Mode(SceneClass_ExtraPassPolyRenderType.EXTRA_PASS_DISABLE)
      this.m_isWireFrameEnabled = this.m_nextWireFrameEnabled
    }

    if (hasFilter) {
      const doExtraRender = ref(false)
      this.calcDeltaScroll(deltaScroll)
      let continueTheEffect = false
      // if prerender passed, do the post render.
      if (preRenderResult) continueTheEffect = W3DShaderManager.filterPostRender(this.m_viewFilter, this.m_viewFilterMode, deltaScroll, doExtraRender)
      if (followed) {
        followed.setDrawableHidden(false)
        const rinfo = new RenderInfoClass(camera)
        // Apply the camera and viewport (including depth range)
        camera.Apply()
        TheDX8MeshRenderer.Set_Camera(rinfo.Camera)
        m_3DScene.renderSpecificDrawables(rinfo, 1, [followed])
        WW3D.Flush(rinfo)
        rinfo.destroy()
      }
      if (!continueTheEffect) this.shutFilterDown()

      // Some effects require that we render a modified version of the scene into a texture but also require an unaltered version in the framebuffer.
      // So we re-render again into framebuffer after texture rendering was turned off by filterPostRender().
      if (doExtraRender.value) {
        // Reset to normal scene rendering.
        // The pass that rendered into a texture may have left the z-buffer in a weird state so clear it before rendering normal scene.
        DX8Wrapper.Clear(false, true, black, G.TheWaterTransparency!.getFinalOverride().m_minWaterOpacity) // Clear z but not color
        m_3DScene.setCustomPassMode(CustomScenePassModes.SCENE_PASS_DEFAULT)
        m_3DScene.doRender(camera)
        W3DShaderManager.filterPostRender(this.m_viewFilter, this.m_viewFilterMode, deltaScroll, doExtraRender)
      }
    }

    Crate.rows?.done()
    this.getAxisAlignedViewRegion(update_region)

    // there are several things we might want to do as a post pass on the objects after they are all drawn
    const TheGameClient = G.TheGameClient!
    TheGameClient.resetRenderedObjectCount()
    TheGameClient.iterateDrawablesInRegion<View>(update_region, drawablePostDraw, this)

    TheGameClient.flushTextBearingDrawables()

    // Render 2D scene
    W3DDisplay.m_2DScene!.doRender(this.m_2DCamera)
  }

  override setCameraLock(id: ObjectID): void {
    // If we're disabling camera movements, don't lock onto the object.
    if (G.TheWritableGlobalData!.m_disableCameraMovement && id !== ObjectID.INVALID_ID) return
    super.setCameraLock(id)
    this.m_doingScriptedCameraLock = false
  }

  override setSnapMode(lockType: View_CameraLockType, lockDist: number): void {
    super.setSnapMode(lockType, lockDist)
    this.m_doingScriptedCameraLock = true
  }

  /** Scroll the view by the given delta in SCREEN COORDINATES, this interface assumes we will be scrolling along the X,Y plane */
  override scrollBy(delta: Coord2D | null): void {
    // if we haven't moved, ignore
    if (delta && (delta.x !== 0 || delta.y !== 0)) {
      const SCROLL_RESOLUTION = 250

      this.m_scrollAmount.x = delta.x
      this.m_scrollAmount.y = delta.y

      scroll_start.Set(this.getWidth(), this.getHeight())
      scroll_end.X = fround(scroll_start.X + fround(delta.x * SCROLL_RESOLUTION))
      // The original multiplies this by the whole part of width / height, so that a picture of 21:9 runs up and down twice as fast.
      scroll_end.Y = fround(scroll_start.Y + fround(delta.y * SCROLL_RESOLUTION))

      this.m_3DCamera!.Device_To_World_Space(scroll_start, scroll_prev)
      this.m_3DCamera!.Device_To_World_Space(scroll_end, scroll_pos)

      // scroll by delta
      const pos = scrollBy_pos.set(this.m_pos)
      pos.x = fround(pos.x + fround(scroll_pos.X - scroll_prev.X))
      pos.y = fround(pos.y + fround(scroll_pos.Y - scroll_prev.Y))
      // no change to z
      this.setPosition(pos)

      this.m_doingRotateCamera = false
      // set new camera position
      this.setCameraTransform()
    }
  }

  override forceRedraw(): void {
    // set the camera
    this.setCameraTransform()
  }

  /** Whoever sets the camera by hand ends what a script does with it. */
  private stopCameraMovements(): void {
    this.m_doingMoveCameraOnWaypointPath = false
    this.m_CameraArrivedAtWaypointOnPathFlag = false
    this.m_doingRotateCamera = false
    this.m_doingPitchCamera = false
    this.m_doingZoomCamera = false
    this.m_doingScriptedCameraLock = false
  }

  /** Rotate the view around the up axis to the given angle. */
  override setAngle(angle: number): void {
    // Normalize to +-PI. call our base class, we are adding functionality
    super.setAngle(normAngle(angle))

    this.stopCameraMovements()
    // set the camera
    this.setCameraTransform()
  }

  /** Rotate the view around the horizontal (X) axis to the given angle. */
  override setPitch(angle: number): void {
    // call our base class, we are extending functionality
    super.setPitch(angle)

    const hasArrived = this.m_CameraArrivedAtWaypointOnPathFlag
    this.stopCameraMovements()
    this.m_CameraArrivedAtWaypointOnPathFlag = hasArrived
    // set the camera
    this.setCameraTransform()
  }

  /** Set the view angle & pitch back to default */
  override setAngleAndPitchToDefault(): void {
    // call our base class, we are adding functionality
    super.setAngleAndPitchToDefault()

    this.m_FXPitch = 1

    // set the camera
    this.setCameraTransform()
  }

  override setDefaultView(pitch: number, angle: number, maxHeight: number): void {
    // MDC - we no longer want to rotate maps (design made all of them right to begin with)
    this.m_defaultPitchAngle = pitch
    this.m_heightScale = maxHeight
    this.limitHeight()
  }

  override limitHeight(): void {
    const factor = cameraHeightFactor()
    const height = fround(G.TheWritableGlobalData!.m_maxCameraHeight * this.m_heightScale)
    this.m_usualHeight = Math.max(fround(height * usualHeightFactor()), this.m_minHeightAboveGround)
    this.m_maxHeightAboveGround = Math.max(fround(height * factor), this.m_minHeightAboveGround)
    this.m_filmHeight = Math.max(fround(height * filmHeightFactor()), this.m_minHeightAboveGround)
    this.m_maxZoom = fround(fround(1.3) * factor)
    this.m_constraintZoom = 0
    G.TheTerrainRenderObject?.fitCamera()
  }

  override getUsualHeight(): number { return this.m_usualHeight }
  /** What is drawn as large as the camera is near has its own size at the usual height. */
  override getMaxZoom(): number { return fround(fround(1.3) * usualHeightFactor()) }

  override setHeightAboveGround(z: number): void {
    this.m_heightAboveGround = z

    // if our zoom is limited, we will stay within a predefined distance from the terrain
    if (this.m_zoomLimited) {
      if (this.m_heightAboveGround < this.m_minHeightAboveGround) this.m_heightAboveGround = this.m_minHeightAboveGround

      if (this.m_heightAboveGround > this.m_maxHeightAboveGround) this.m_heightAboveGround = this.m_maxHeightAboveGround
    }

    this.stopCameraMovements()
    this.m_cameraConstraintValid = false // recalc it.
    this.setCameraTransform()
  }

  override setZoom(z: number): void {
    this.m_zoom = z

    if (this.m_zoom < this.m_minZoom) this.m_zoom = this.m_minZoom

    if (this.m_zoom > this.m_maxZoom) this.m_zoom = this.m_maxZoom

    this.stopCameraMovements()
    this.m_cameraConstraintValid = false // recalc it.
    this.setCameraTransform()
  }

  override setZoomToDefault(): void {
    // default zoom has to be max, otherwise players will just zoom to max always

    // terrain height + desired height offset == cameraOffset * actual zoom
    this.m_zoom = this.maxZoomAt(this.m_pos.x, this.m_pos.y)
    this.m_heightAboveGround = this.m_usualHeight

    this.stopCameraMovements()
    this.m_cameraConstraintValid = false // recalc it.
    this.setCameraTransform()
  }
  /** The zoom at which the camera stands as high as it may above the terrain that it sees there. */
  private maxZoomAt(x: number, y: number, maxHeight = this.m_usualHeight): number { return fround(fround(getHeightAroundPos(x, y) + maxHeight) / this.m_cameraOffset.z) }

  /**
   * Using the W3D camera translate the world coordinate to a screen coord. Screen coordinates returned in absolute values relative to full display resolution.
   * Returns if the point is on screen, off screen, or not transformable
   */
  override worldToScreenTriReturn(w: Coord3D | null, s: ICoord2D | null): View_WorldToScreenReturn {
    // sanity
    if (w === null || s === null) return View_WorldToScreenReturn.WTS_INVALID

    if (this.m_3DCamera) {
      project_world.Set(w.x, w.y, w.z)
      const projection = this.m_3DCamera.Project(project_screen, project_world)
      if (projection !== INSIDE_FRUSTUM && projection !== OUTSIDE_FRUSTUM) {
        // Can't get a valid number if it's beyond the clip planes.  jba
        s.x = 0
        s.y = 0
        return View_WorldToScreenReturn.WTS_INVALID
      }

      // note that the screen coord returned from the project W3D camera gave us a screen coords that range from (-1,-1) bottom left to
      // (1,1) top right ... we are turning that into (0,0) upper left coords now
      W3DLogicalScreenToPixelScreen(project_screen.X, project_screen.Y, project_x, project_y, this.getWidth(), this.getHeight())
      s.x = project_x.value + this.m_originX // convert viewport coordinates to full screen coordinates
      s.y = project_y.value + this.m_originY

      return projection !== INSIDE_FRUSTUM ? View_WorldToScreenReturn.WTS_OUTSIDE_FRUSTUM : View_WorldToScreenReturn.WTS_INSIDE_FRUSTUM
    }

    return View_WorldToScreenReturn.WTS_INVALID
  }

  /**
   * all the drawables in the view, that fall within the 2D screen region will call the callback function.  The number of drawables that passed the test are returned.
   * Screen coordinates assumed in absolute values relative to full display resolution.
   */
  override iterateDrawablesInRegion(screenRegion: IRegion2D | null, callback: (draw: Drawable, userData: any) => boolean, userData: unknown): number {
    if (screenRegion && screenRegion.height() === 0 && screenRegion.width() === 0) {
      // Allow all drawables to be picked.
      const onlyDrawableToTest = this.pickDrawable(screenRegion.lo, true, getPickTypesForContext(G.TheInGameUI!.isInForceAttackMode()) as PickType)
      if (onlyDrawableToTest === null) return 0
      return callback(onlyDrawableToTest, userData) ? 1 : 0
    }

    // to do this we are projecting the drawable centers onto the screen, the W3D camera->project method is used to do this and that method
    // will return normalized screen coords from (-1,-1) bottom left to (1,1) top right, normalize our screen region for comparison
    const normalizedX = (x: number): number => fround(fround(fround((x - this.m_originX) / this.getWidth()) * 2) - 1)
    const normalizedY = (y: number): number => -fround(fround(fround((y - this.m_originY) / this.getHeight()) * 2) - 1)
    const loX = screenRegion ? normalizedX(screenRegion.lo.x) : 0
    const loY = screenRegion ? normalizedY(screenRegion.hi.y) : 0
    const hiX = screenRegion ? normalizedX(screenRegion.hi.x) : 0
    const hiY = screenRegion ? normalizedY(screenRegion.lo.y) : 0

    let count = 0
    for (let draw = G.TheGameClient!.firstDrawable(); draw; draw = draw.getNextDrawable()) {
      if (screenRegion) {
        // project the center of the drawable to the screen
        const pos = draw.getPosition()
        project_world.Set(pos.x, pos.y, pos.z)
        if (this.m_3DCamera!.Project(project_screen, project_world) !== INSIDE_FRUSTUM) continue
        const { X, Y } = project_screen
        if (X < loX || X > hiX || Y < loY || Y > hiY) continue
      }

      // if inside do the callback and count up. no screen region, means all drawbles
      if (callback(draw, userData)) count++
    }

    return count
  }

  /** cast a ray from the screen coords into the scene and return a drawable there if present. Screen coordinates assumed in absolute values relative to full display resolution. */
  override pickDrawable(screen: ICoord2D | null, forceAttack: boolean, pickType: PickType): Drawable | null {
    // sanity
    if (screen === null) return null

    // don't pick a drawable if there is a window under the cursor
    let window = G.TheWindowManager ? G.TheWindowManager.getWindowUnderCursor(screen.x, screen.y) : null
    while (window) {
      // check to see if it or any of its parents are opaque.  If so, we can't select anything.
      if (!(window.winGetStatus() & WIN_STATUS_SEE_THRU)) return null

      window = window.winGetParent()
    }

    this.getPickRay(screen, rayStart, rayEnd)

    const lineseg = new LineSegClass(rayStart, rayEnd)
    const result = new CastResultStruct()

    if (forceAttack) result.ComputeContactPoint = true

    // Don't check against translucent or hidden objects
    const raytest = new RayCollisionTestClass(lineseg, result, COLL_TYPE_ALL, false, false)

    // for right now there is no drawable data in a render object which is the terrain, therefore the userdata is NULL
    if (!W3DDisplay.m_3DScene!.castRay(raytest, false, pickType)) return null
    const drawInfo = raytest.CollidedRenderObj?.Get_User_Data() as DrawableInfo | null | undefined
    return drawInfo ? drawInfo.m_drawable : null
  }

  /** convert a pixel (x,y) to a location in the world on the terrain. Screen coordinates assumed in absolute values relative to full display resolution. */
  override screenToTerrain(screen: ICoord2D | null, world: Coord3D | null): void {
    // sanity
    if (screen === null || world === null || G.TheTerrainRenderObject === null) return

    const requests = this.m_locationRequests
    if (this.m_cameraHasMovedSinceRequest) {
      requests.length = 0
      this.m_cameraHasMovedSinceRequest = false
    }

    if (requests.length > MAX_REQUEST_CACHE_SIZE) requests.splice(0, 10)

    // We insert them at the end for speed (no copies needed), but using the princ of locality, we should start searching where we most recently inserted
    for (let i = requests.length - 1; i >= 0; i--) {
      const [first, second] = requests[i]!
      if (first.x === screen.x && first.y === screen.y) {
        world.set(second)
        return
      }
    }

    this.getPickRay(screen, rayStart, rayEnd)

    const result = new CastResultStruct()
    const raytest = new RayCollisionTestClass(new LineSegClass(rayStart, rayEnd), result)

    // get the point of intersection according to W3D
    const intersection = new Vector3(0, 0, 0)
    if (G.TheTerrainRenderObject.Cast_Ray(raytest)) intersection.set(result.ContactPoint)

    // Pick bridges.
    const bridgePt = new Vector3()
    const bridge = G.TheTerrainLogic!.pickBridge(rayStart, rayEnd, bridgePt)
    if (bridge && bridgePt.Z > intersection.Z) intersection.set(bridgePt)

    world.set_Real_Real_Real(intersection.X, intersection.Y, intersection.Z)

    requests.push([new ICoord2D(screen.x, screen.y), world.clone()]) // Insert this request at the end, requires no extra copies
  }

  override lookAt(o: Coord3D | null): void {
    const pos = o!.clone()

    // no, don't call the super-lookAt, since it will munge our coords as for a 2d view. just call setPosition.

    if (o!.z > fround(PATHFIND_CELL_SIZE_F + G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y))) {
      // Pos.z is not used, so if we want to look at something off the ground, we have to look at the spot on the ground such that the object intersects
      // with the look at vector in the center of the screen.  jba.
      this.m_3DCamera!.Get_Position(rayStart) // get camera location
      this.m_3DCamera!.Un_Project(rayEnd, new Vector2(0, 0)) // get world space point
      this.toFarClipPlane(rayStart, rayEnd)
      rayStart.Set(pos.x, pos.y, pos.z)
      rayEnd.plusEquals(rayStart) // get point on far clip plane along ray from camera.

      const result = new CastResultStruct()
      const raytest = new RayCollisionTestClass(new LineSegClass(rayStart, rayEnd), result)

      if (G.TheTerrainRenderObject!.Cast_Ray(raytest)) {
        // get the point of intersection according to W3D
        pos.x = result.ContactPoint.X
        pos.y = result.ContactPoint.Y
      }
    }
    pos.z = 0
    this.setPosition(pos)
    this.m_doingRotateCamera = false
    this.m_doingMoveCameraOnWaypointPath = false
    this.m_CameraArrivedAtWaypointOnPathFlag = false
    this.m_doingScriptedCameraLock = false

    this.setCameraTransform()
  }

  /** Init the camera height for the map at the current position. */
  override initHeightForMap(): void {
    // starting ground level can't exceed this height.
    const MAX_GROUND_LEVEL = 120
    this.m_groundLevel = minf(G.TheTerrainLogic!.getGroundHeight(this.m_pos.x, this.m_pos.y), MAX_GROUND_LEVEL)

    this.m_cameraOffset.z = fround(this.m_groundLevel + G.TheWritableGlobalData!.m_cameraHeight)
    this.setCameraOffsetXY()
    this.m_cameraConstraintValid = false // possible ground level change invalidates cam constraints
    this.setCameraTransform()
  }

  /** Move camera to in an interesting fashion.  Sets up parameters that get evaluated in draw(). */
  override moveCameraTo(o: Coord3D | null, milliseconds: number, shutter: number, orient: boolean, easeIn: number, easeOut: number): void {
    const info = this.m_mcwpInfo
    info.waypoints[0]!.set(this.m_pos)
    info.cameraAngle[0] = this.getAngle()
    info.waySegLength[0] = 0

    info.waypoints[1]!.set(this.m_pos)
    info.waySegLength[1] = 0

    info.waypoints[2]!.set(o!)
    info.waySegLength[2] = 0

    info.numWaypoints = 2
    if (milliseconds < 1) milliseconds = 1
    info.totalTimeMilliseconds = milliseconds
    info.shutter = 1
    info.ease.setEaseTimes(fround(easeIn / milliseconds), fround(easeOut / milliseconds))
    info.curSegment = 1
    info.curSegDistance = 0
    info.totalDistance = 0

    this.setupWaypointPath(orient)
    if (info.totalTimeMilliseconds === 1) this.moveInstantly()
  }
  private moveInstantly(): void {
    this.moveAlongWaypointPath(1)
    this.m_doingMoveCameraOnWaypointPath = true
    this.m_CameraArrivedAtWaypointOnPathFlag = false
  }

  /** The common part of the three functions that rotate the camera. */
  private startRotation(milliseconds: number, easeIn: number, easeOut: number): void {
    const info = this.m_rcInfo
    info.curFrame = 0
    this.m_doingRotateCamera = true
    info.startTimeMultiplier = this.m_timeMultiplier
    info.endTimeMultiplier = this.m_timeMultiplier
    info.ease.setEaseTimes(fround(easeIn / milliseconds), fround(easeOut / milliseconds))

    this.m_doingMoveCameraOnWaypointPath = false
    this.m_CameraArrivedAtWaypointOnPathFlag = false
  }

  /** Rotate the camera */
  override rotateCamera(rotations: number, milliseconds: number, easeIn: number, easeOut: number): void {
    const info = this.m_rcInfo
    info.numHoldFrames = 0
    info.trackObject = false

    if (milliseconds < 1) milliseconds = 1
    info.numFrames = framesOf(milliseconds)
    info.angle.startAngle = this.m_angle
    info.angle.endAngle = fround(this.m_angle + fround(fround(2 * PI) * rotations))
    this.startRotation(milliseconds, easeIn, easeOut)
  }

  /** Rotate the camera to follow a unit */
  override rotateCameraTowardObject(id: ObjectID, milliseconds: number, holdMilliseconds: number, easeIn: number, easeOut: number): void {
    const info = this.m_rcInfo
    info.trackObject = true
    if (holdMilliseconds < 1) holdMilliseconds = 0
    info.numHoldFrames = toInt(holdMilliseconds / W3DViewFile.TheW3DFrameLengthInMsec)

    if (milliseconds < 1) milliseconds = 1
    info.numFrames = framesOf(milliseconds)
    info.target.targetObjectID = id
    this.startRotation(milliseconds, easeIn, easeOut)
  }

  /** Rotate camera to face a location */
  override rotateCameraTowardPosition(pLoc: Coord3D | null, milliseconds: number, easeIn: number, easeOut: number, reverseRotation: boolean): void {
    const info = this.m_rcInfo
    info.numHoldFrames = 0
    info.trackObject = false

    if (milliseconds < 1) milliseconds = 1
    info.numFrames = framesOf(milliseconds)
    const dir = new Vector2(fround(pLoc!.x - this.m_pos.x), fround(pLoc!.y - this.m_pos.y))
    const dirLength = dir.Length()
    if (dirLength < fround(0.1)) return
    let angle = angleToward(dir.X, dir.Y, dirLength)

    if (reverseRotation) {
      if (this.m_angle < angle) angle = fround(angle - fround(2 * WWMATH_PI))
      else angle = fround(angle + fround(2 * WWMATH_PI))
    }

    info.angle.startAngle = this.m_angle
    info.angle.endAngle = RTS.GENERALS ? fround(this.m_angle + angle) : angle // Generals turns by the angle, and not to it.
    this.startRotation(milliseconds, easeIn, easeOut)
  }

  override zoomCamera(finalZoom: number, milliseconds: number, easeIn: number, easeOut: number): void {
    const info = this.m_zcInfo
    if (milliseconds < 1) milliseconds = 1
    info.numFrames = framesOf(milliseconds)
    info.curFrame = 0
    this.m_doingZoomCamera = true
    info.startZoom = this.m_zoom
    info.endZoom = finalZoom
    info.ease.setEaseTimes(fround(easeIn / milliseconds), fround(easeOut / milliseconds))
  }

  override pitchCamera(finalPitch: number, milliseconds: number, easeIn: number, easeOut: number): void {
    const info = this.m_pcInfo
    if (milliseconds < 1) milliseconds = 1
    info.numFrames = framesOf(milliseconds)
    info.curFrame = 0
    this.m_doingPitchCamera = true
    info.startPitch = this.m_FXPitch
    info.endPitch = finalPitch
    info.ease.setEaseTimes(fround(easeIn / milliseconds), fround(easeOut / milliseconds))
  }

  /** What is left of the rotation, and of the way, in milliseconds. */
  private restOfRotation(): number {
    const { numFrames, numHoldFrames, curFrame } = this.m_rcInfo
    return (numFrames + numHoldFrames - curFrame) * W3DViewFile.TheW3DFrameLengthInMsec
  }
  private restOfPath(): number { return this.m_mcwpInfo.totalTimeMilliseconds - this.m_mcwpInfo.elapsedTimeMilliseconds }

  /** Sets the final zoom for a camera movement. */
  override cameraModFinalZoom(finalZoom: number, easeIn: number, easeOut: number): void {
    if (this.m_doingRotateCamera) {
      const maxZoom = this.maxZoomAt(this.m_pos.x, this.m_pos.y, this.m_filmHeight)
      const time = this.restOfRotation()
      this.zoomCamera(fround(finalZoom * maxZoom), time, fround(time * easeIn), fround(time * easeOut))
    }
    if (this.m_doingMoveCameraOnWaypointPath) {
      const pos = this.m_mcwpInfo.waypoints[this.m_mcwpInfo.numWaypoints]!
      const maxZoom = this.maxZoomAt(pos.x, pos.y, this.m_filmHeight)
      const time = this.restOfPath()
      this.zoomCamera(fround(finalZoom * maxZoom), time, fround(time * easeIn), fround(time * easeOut))
    }
  }

  override cameraModFreezeTime(): void { this.m_freezeTimeForCameraMovement = true }
  /** "make sure this never happens during a network game", says GameLogic.cpp: each camera has its own pace. */
  override isTimeFrozen(): boolean { return this.m_freezeTimeForCameraMovement && doScriptsWait() }

  override cameraModFreezeAngle(): void {
    if (this.m_doingRotateCamera) {
      if (this.m_rcInfo.trackObject) this.m_rcInfo.target.targetObjectID = ObjectID.INVALID_ID
      else this.m_rcInfo.angle.startAngle = this.m_rcInfo.angle.endAngle = this.m_angle // Silly, but consistent.
    }
    if (this.m_doingMoveCameraOnWaypointPath) {
      const { cameraAngle, numWaypoints } = this.m_mcwpInfo
      for (let i = 0; i < numWaypoints; i++) cameraAngle[i + 1] = cameraAngle[0]!
    }
  }

  /** The angle with which the camera, at way point i, looks at a place. Null when it stands on it. */
  private angleAtWaypoint(i: number, pLoc: Coord3D): number | null {
    const { waypoints } = this.m_mcwpInfo
    const result = new Coord3D()
    curvePoint(waypoints[i - 1]!, waypoints[i]!, waypoints[i + 1]!, 0.5, result)
    const dir = new Vector2(fround(pLoc.x - result.x), fround(pLoc.y - result.y))
    const dirLength = dir.Length()
    return dirLength < fround(0.1) ? null : angleToward(dir.X, dir.Y, dirLength)
  }

  /** Sets the look toward point for a camera movement. */
  override cameraModLookToward(pLoc: Coord3D | null): void {
    if (this.m_doingRotateCamera) return // Doesn't apply to rotate about a point.
    if (this.m_doingMoveCameraOnWaypointPath) {
      const info = this.m_mcwpInfo
      for (let i = 2; i <= info.numWaypoints; i++) {
        const angle = this.angleAtWaypoint(i, pLoc!)
        if (angle !== null) info.cameraAngle[i] = angle
      }
      if (info.totalTimeMilliseconds === 1) this.moveInstantly()
    }
  }

  /** Sets a final move to. */
  override cameraModFinalMoveTo(pLoc: Coord3D | null): void {
    if (this.m_doingRotateCamera) return // Doesn't apply to rotate about a point.
    if (this.m_doingMoveCameraOnWaypointPath) {
      const info = this.m_mcwpInfo
      const start = info.waypoints[info.numWaypoints]!
      const deltaX = fround(pLoc!.x - start.x)
      const deltaY = fround(pLoc!.y - start.y)
      for (let i = 2; i <= info.numWaypoints; i++) {
        const waypoint = info.waypoints[i]!
        waypoint.x = fround(waypoint.x + deltaX)
        waypoint.y = fround(waypoint.y + deltaY)
      }
    }
  }

  /** Sets the look toward point for the end of a camera movement. */
  override cameraModFinalLookToward(pLoc: Coord3D | null): void {
    if (this.m_doingRotateCamera) return // Doesn't apply to rotate about a point.
    if (this.m_doingMoveCameraOnWaypointPath) {
      const info = this.m_mcwpInfo
      for (let i = Math.max(2, info.numWaypoints - 1); i <= info.numWaypoints; i++) {
        const angle = this.angleAtWaypoint(i, pLoc!)
        if (angle === null) continue
        if (i === info.numWaypoints) info.cameraAngle[i] = angle
        else {
          const deltaAngle = normAngle(fround(angle - info.cameraAngle[i]!))
          info.cameraAngle[i] = normAngle(fround(info.cameraAngle[i]! + fround(deltaAngle / 2)))
        }
      }
    }
  }

  /** Sets the final time multiplier for a camera movement. */
  override cameraModFinalTimeMultiplier(finalMultiplier: number): void {
    if (this.m_doingRotateCamera) {
      this.m_rcInfo.endTimeMultiplier = finalMultiplier
    } else if (this.m_doingMoveCameraOnWaypointPath) {
      const { numWaypoints, waySegLength, totalDistance, timeMultiplier } = this.m_mcwpInfo
      let curDistance = 0
      for (let i = 0; i < numWaypoints; i++) {
        curDistance = fround(curDistance + waySegLength[i]!)
        const factor2 = fround(curDistance / totalDistance)
        const factor1 = fround(1 - factor2)
        timeMultiplier[i + 1] = REAL_TO_INT_FLOOR(fround(0.5 + fround(timeMultiplier[i + 1]! * factor1) + fround(finalMultiplier * factor2)))
      }
    } else {
      // If we aren't doing a camera movement, just set the time.
      this.m_timeMultiplier = finalMultiplier
    }
  }
  override getTimeMultiplier(): number { return this.m_timeMultiplier }
  override setTimeMultiplier(multiple: number): void { this.m_timeMultiplier = multiple }

  /** Sets the number of frames to average motion for a camera movement */
  override cameraModRollingAverage(framesToAverage: number): void { this.m_mcwpInfo.rollingAverageFrames = Math.max(1, framesToAverage) }

  /** Sets the final pitch for a camera movement. */
  override cameraModFinalPitch(finalPitch: number, easeIn: number, easeOut: number): void {
    if (this.m_doingRotateCamera) {
      const time = this.restOfRotation()
      this.pitchCamera(finalPitch, time, fround(time * easeIn), fround(time * easeOut))
    }
    if (this.m_doingMoveCameraOnWaypointPath) {
      const time = this.restOfPath()
      this.pitchCamera(finalPitch, time, fround(time * easeIn), fround(time * easeOut))
    }
  }

  /** Move camera to a waypoint, resetting the default angle, pitch & zoom along the way.. */
  override resetCamera(location: Coord3D | null, milliseconds: number, easeIn: number, easeOut: number): void {
    this.moveCameraTo(location, milliseconds, 0, false, easeIn, easeOut)
    this.m_mcwpInfo.cameraAngle[2] = 0 // default angle.
    this.m_angle = this.m_mcwpInfo.cameraAngle[0]!

    // terrain height + desired height offset == cameraOffset * actual zoom
    this.zoomCamera(this.maxZoomAt(location!.x, location!.y), milliseconds, easeIn, easeOut) // this isn't right... or is it?

    this.pitchCamera(1, milliseconds, easeIn, easeOut)
  }

  override isCameraMovementFinished(): boolean {
    if (this.m_viewFilter === FilterTypes.FT_VIEW_MOTION_BLUR_FILTER) {
      // Several of the motion blur effects are similar to camera movements.
      if (this.m_viewFilterMode >= FilterModes.FM_VIEW_MB_IN_AND_OUT_ALPHA && this.m_viewFilterMode <= FilterModes.FM_VIEW_MB_OUT_SATURATE) return true
    }
    return !this.m_doingMoveCameraOnWaypointPath && !this.m_doingRotateCamera && !this.m_doingPitchCamera && !this.m_doingZoomCamera
  }

  /** Move camera along a waypoint path in an interesting fashion.  Sets up parameters that get evaluated in draw(). */
  override moveCameraAlongWaypointPath(pWay: Waypoint | null, milliseconds: number, shutter: number, orient: boolean, easeIn: number, easeOut: number): void {
    const MIN_DELTA = MAP_XY_FACTOR
    const info = this.m_mcwpInfo
    const { waypoints } = info

    waypoints[0]!.set(this.m_pos)
    info.cameraAngle[0] = this.getAngle()
    info.waySegLength[0] = 0
    waypoints[1]!.set(this.m_pos)
    info.numWaypoints = 1
    if (milliseconds < 1) milliseconds = 1
    info.totalTimeMilliseconds = milliseconds
    info.shutter = Math.max(1, toInt(shutter / W3DViewFile.TheW3DFrameLengthInMsec))
    info.ease.setEaseTimes(fround(easeIn / milliseconds), fround(easeOut / milliseconds))

    // Waypoints at one and the same place count as one, and some may lead to each other: the original goes round between them for ever.
    for (let steps = 0; pWay && info.numWaypoints < MAX_WAYPOINTS && steps < 100 * MAX_WAYPOINTS; steps++) {
      info.numWaypoints++
      const cur = waypoints[info.numWaypoints]!.set(pWay.getLocation())
      const prev = waypoints[info.numWaypoints - 1]!
      pWay = pWay.getNumLinks() > 0 ? pWay.getLink(0) : null
      const dir = new Vector2(fround(cur.x - prev.x), fround(cur.y - prev.y))
      if (dir.Length() < MIN_DELTA) {
        if (!pWay) prev.set(cur) // Push this one back.
        info.numWaypoints-- // drop this one.
      }
    }
    this.setupWaypointPath(orient)
  }

  /** Calculates angles and distances for moving along a waypoint path.  Sets up parameters that get evaluated in draw(). */
  setupWaypointPath(orient: boolean): void {
    const info = this.m_mcwpInfo
    const { waypoints, waySegLength, cameraAngle, numWaypoints } = info
    info.curSegment = 1
    info.curSegDistance = 0
    info.totalDistance = 0
    info.rollingAverageFrames = 1
    let angle = this.getAngle()
    for (let i = 1; i < numWaypoints; i++) {
      const dir = new Vector2(fround(waypoints[i + 1]!.x - waypoints[i]!.x), fround(waypoints[i + 1]!.y - waypoints[i]!.y))
      const dirLength = dir.Length()
      waySegLength[i] = dirLength
      info.totalDistance = fround(info.totalDistance + dirLength)
      if (orient && dirLength >= fround(0.1)) angle = angleToward(dir.X, dir.Y, dirLength)
      cameraAngle[i] = angle
    }
    cameraAngle[1] = this.getAngle()
    cameraAngle[numWaypoints] = cameraAngle[numWaypoints - 1]!
    for (let i = numWaypoints - 1; i > 1; i--) cameraAngle[i] = fround(cameraAngle[i]! + cameraAngle[i - 1]!) / 2
    waySegLength[numWaypoints + 1] = waySegLength[numWaypoints]!

    // Prevent a possible divide by zero.
    if (info.totalDistance < 1) {
      waySegLength[numWaypoints - 1] = waySegLength[numWaypoints - 1]! + (1 - info.totalDistance)
      info.totalDistance = 1
    }

    let curDistance = 0
    const finalPos = waypoints[numWaypoints]!
    const newGround = G.TheTerrainLogic!.getGroundHeight(finalPos.x, finalPos.y)
    for (let i = 0; i <= numWaypoints + 1; i++) {
      const factor2 = fround(curDistance / info.totalDistance)
      const factor1 = fround(1 - factor2)
      info.timeMultiplier[i] = this.m_timeMultiplier
      info.groundHeight[i] = fround(this.m_groundLevel * factor1) + fround(newGround * factor2)
      curDistance = fround(curDistance + waySegLength[i]!)
    }

    // Pad the end.
    const pad = waypoints[numWaypoints + 1]!.set(finalPos)
    let prev = waypoints[numWaypoints - 1]!
    pad.x = fround(pad.x + fround(finalPos.x - prev.x))
    pad.y = fround(pad.y + fround(finalPos.y - prev.y))
    cameraAngle[numWaypoints + 1] = cameraAngle[numWaypoints]!
    info.groundHeight[numWaypoints + 1] = newGround

    const cur = waypoints[2]!
    prev = waypoints[1]!
    waypoints[0]!.x = fround(waypoints[0]!.x - fround(cur.x - prev.x))
    waypoints[0]!.y = fround(waypoints[0]!.y - fround(cur.y - prev.y))

    this.m_doingMoveCameraOnWaypointPath = numWaypoints > 1
    this.m_CameraArrivedAtWaypointOnPathFlag = false
    this.m_doingRotateCamera = false

    info.elapsedTimeMilliseconds = 0
    info.curShutter = info.shutter
  }

  /** Do one frame of a rotate camera movement. */
  rotateCameraOneFrame(): void {
    const info = this.m_rcInfo
    info.curFrame++
    const isFinished = info.curFrame >= info.numFrames + info.numHoldFrames
    if (G.TheWritableGlobalData!.m_disableCameraMovement) {
      if (isFinished) {
        this.m_doingRotateCamera = false
        this.m_freezeTimeForCameraMovement = false
      }
      return
    }

    if (info.trackObject) {
      if (info.curFrame <= info.numFrames + info.numHoldFrames) {
        const { target } = info
        const obj = G.TheGameLogic!.findObjectByID(target.targetObjectID)
        // object has not been destroyed
        if (obj) target.targetObjectPos.set(obj.getPosition())

        const dir = new Vector2(fround(target.targetObjectPos.x - this.m_pos.x), fround(target.targetObjectPos.y - this.m_pos.y))
        const dirLength = dir.Length()
        if (dirLength >= fround(0.1)) {
          const angle = angleToward(dir.X, dir.Y, dirLength)

          if (info.curFrame <= info.numFrames) {
            const factor = RTS.GENERALS ? fround(1 / (info.numFrames - info.curFrame + 1)) : info.ease.call(fround(info.curFrame / info.numFrames))
            const angleDiff = fround(normAngle(fround(angle - this.m_angle)) * factor)
            this.m_angle = normAngle(fround(this.m_angle + angleDiff))
            this.setTimeMultiplierOfRotation(factor)
          } else this.m_angle = angle
        }
      }
    } else if (info.curFrame <= info.numFrames) {
      const factor = info.ease.call(fround(info.curFrame / info.numFrames))
      this.m_angle = normAngle(WWMath.Lerp(info.angle.startAngle, info.angle.endAngle, factor))
      this.setTimeMultiplierOfRotation(factor)
    }

    if (isFinished) {
      this.m_doingRotateCamera = false
      this.m_freezeTimeForCameraMovement = false
      if (!info.trackObject) this.m_angle = RTS.GENERALS ? normAngle(info.angle.endAngle) : info.angle.endAngle
    }
  }
  private setTimeMultiplierOfRotation(factor: number): void {
    const { startTimeMultiplier, endTimeMultiplier } = this.m_rcInfo
    this.m_timeMultiplier = startTimeMultiplier + REAL_TO_INT_FLOOR(fround(0.5 + fround((endTimeMultiplier - startTimeMultiplier) * factor)))
  }

  /** Do one frame of a zoom camera movement. */
  zoomCameraOneFrame(): void {
    const info = this.m_zcInfo
    info.curFrame++
    const isDisabled = G.TheWritableGlobalData!.m_disableCameraMovement
    // not just holding; do the camera adjustment
    if (!isDisabled && info.curFrame <= info.numFrames) this.m_zoom = WWMath.Lerp(info.startZoom, info.endZoom, info.ease.call(fround(info.curFrame / info.numFrames)))

    if (info.curFrame >= info.numFrames) {
      this.m_doingZoomCamera = false
      if (!isDisabled) this.m_zoom = info.endZoom
    }
  }

  /** Do one frame of a pitch camera movement. */
  pitchCameraOneFrame(): void {
    const info = this.m_pcInfo
    info.curFrame++
    const isDisabled = G.TheWritableGlobalData!.m_disableCameraMovement
    // not just holding; do the camera adjustment
    if (!isDisabled && info.curFrame <= info.numFrames) this.m_FXPitch = WWMath.Lerp(info.startPitch, info.endPitch, info.ease.call(fround(info.curFrame / info.numFrames)))

    if (info.curFrame >= info.numFrames) {
      this.m_doingPitchCamera = false
      if (!isDisabled) this.m_FXPitch = info.endPitch
    }
  }

  /** Move camera along path. */
  moveAlongWaypointPath(milliseconds: number): void {
    const info = this.m_mcwpInfo
    const { waypoints, waySegLength, cameraAngle, groundHeight, timeMultiplier, numWaypoints } = info
    info.elapsedTimeMilliseconds += milliseconds
    const isFinished = info.elapsedTimeMilliseconds > info.totalTimeMilliseconds
    if (G.TheWritableGlobalData!.m_disableCameraMovement) {
      if (isFinished) {
        this.m_doingMoveCameraOnWaypointPath = false
        this.m_freezeTimeForCameraMovement = false
      }
      return
    }
    if (isFinished) {
      this.m_doingMoveCameraOnWaypointPath = false
      this.m_CameraArrivedAtWaypointOnPathFlag = false

      this.m_freezeTimeForCameraMovement = false
      this.m_angle = cameraAngle[numWaypoints]!

      this.m_groundLevel = groundHeight[numWaypoints]!
      this.setCameraOffsetXY()

      move_pos.set(waypoints[numWaypoints]!)
      move_pos.z = 0
      this.setPositionOfPath(move_pos)
      return
    }

    const totalTime = info.totalTimeMilliseconds
    const deltaTime = fround(info.ease.call(fround(info.elapsedTimeMilliseconds / totalTime)) - info.ease.call(fround((info.elapsedTimeMilliseconds - milliseconds) / totalTime)))
    info.curSegDistance = fround(info.curSegDistance + (RTS.GENERALS ? fround(fround(info.totalDistance * milliseconds) / totalTime) : fround(deltaTime * info.totalDistance)))
    // A camera that is there at once has come exactly as far as the way is long: Generals still turns it.
    while (RTS.GENERALS ? info.curSegDistance > waySegLength[info.curSegment]! : info.curSegDistance >= waySegLength[info.curSegment]!) {
      if (this.m_doingMoveCameraOnWaypointPath) this.m_CameraArrivedAtWaypointOnPathFlag = true

      info.curSegDistance = fround(info.curSegDistance - waySegLength[info.curSegment]!)
      info.curSegment++
      if (info.curSegment >= numWaypoints) {
        info.totalTimeMilliseconds = 0 // Will end following next frame.
        return
      }
    }
    let avgFactor = fround(1 / info.rollingAverageFrames)
    info.curShutter--
    if (info.curShutter > 0) return
    info.curShutter = info.shutter
    const { curSegment } = info
    const factor = fround(info.curSegDistance / waySegLength[curSegment]!)
    if (curSegment === numWaypoints - 1) avgFactor = fround(avgFactor + (1 - avgFactor) * factor)
    const factor1 = fround(1 - factor)
    const factor2 = fround(1 - factor1)
    let angle1 = cameraAngle[curSegment]!
    const angle2 = cameraAngle[curSegment + 1]!
    if (fround(angle2 - angle1) > PI) angle1 = fround(angle1 + fround(2 * PI))
    if (fround(angle2 - angle1) < -PI) angle1 = fround(angle1 - fround(2 * PI))
    const angle = normAngle(fround(fround(angle1 * factor1) + fround(angle2 * factor2)))
    const deltaAngle = normAngle(fround(angle - this.m_angle))
    this.m_angle = normAngle(fround(this.m_angle + fround(avgFactor * deltaAngle)))

    this.m_timeMultiplier = REAL_TO_INT_FLOOR(fround(0.5 + fround(fround(timeMultiplier[curSegment]! * factor1) + fround(timeMultiplier[curSegment + 1]! * factor2))))

    this.m_groundLevel = fround(fround(groundHeight[curSegment]! * factor1) + fround(groundHeight[curSegment + 1]! * factor2))
    this.setCameraOffsetXY()

    if (factor < 0.5) curvePoint(waypoints[curSegment - 1]!, waypoints[curSegment]!, waypoints[curSegment + 1]!, fround(factor + 0.5), move_pos)
    else curvePoint(waypoints[curSegment]!, waypoints[curSegment + 1]!, waypoints[curSegment + 2]!, fround(factor - 0.5), move_pos)
    this.setPositionOfPath(move_pos)
  }
  /** Note - assuming that the scripter knows what he is doing, we adjust the constraints so that the scripted action can occur. */
  private setPositionOfPath(pos: Coord3D): void {
    this.setPosition(pos)
    const { lo, hi } = this.m_cameraConstraint
    lo.x = minf(lo.x, pos.x)
    hi.x = maxf(hi.x, pos.x)
    lo.y = minf(lo.y, pos.y)
    hi.y = maxf(hi.y, pos.y)
  }

  /**
   * Add an impulse force to shake the camera.
   * The camera shake is a simple simulation of an oscillating spring/damper.
   * The idea is that some sort of shock has "pushed" the camera once, as an impluse, after which the camera vibrates back to its rest position.
   */
  override shake(epicenter: Coord3D | null, shakeType: View_CameraShakeType): void {
    const angle = GameClientRandomValueReal(0, fround(2 * PI))

    this.m_shakeAngleCos = fround(gm_cos(angle))
    this.m_shakeAngleSin = fround(gm_sin(angle))

    const TheGlobalData = G.TheWritableGlobalData!
    let intensity = 0
    switch (shakeType) {
      case View_CameraShakeType.SHAKE_SUBTLE:
        intensity = TheGlobalData.m_shakeSubtleIntensity
        break
      case View_CameraShakeType.SHAKE_NORMAL:
        intensity = TheGlobalData.m_shakeNormalIntensity
        break
      case View_CameraShakeType.SHAKE_STRONG:
        intensity = TheGlobalData.m_shakeStrongIntensity
        break
      case View_CameraShakeType.SHAKE_SEVERE:
        intensity = TheGlobalData.m_shakeSevereIntensity
        break
      case View_CameraShakeType.SHAKE_CINE_EXTREME:
        intensity = TheGlobalData.m_shakeCineExtremeIntensity
        break
      case View_CameraShakeType.SHAKE_CINE_INSANE:
        intensity = TheGlobalData.m_shakeCineInsaneIntensity
        break
    }

    // intensity falls off with distance
    const dx = fround(epicenter!.x - this.m_pos.x)
    const dy = fround(epicenter!.y - this.m_pos.y)
    const dist = fround(Math.sqrt(fround(fround(dx * dx) + fround(dy * dy))))

    if (dist > TheGlobalData.m_maxShakeRange) return

    intensity = fround(intensity * fround(1 - fround(dist / TheGlobalData.m_maxShakeRange)))

    // add intensity and clamp
    this.m_shakeIntensity = fround(this.m_shakeIntensity + intensity)

    const maxIntensity = 3
    if (this.m_shakeIntensity > TheGlobalData.m_maxShakeIntensity) this.m_shakeIntensity = maxIntensity
  }
  override getFXPitch(): number { return this.m_FXPitch }

  /** Transform the screen pixel coord passed in, to a world coordinate at the specified z value */
  override screenToWorldAtZ(s: ICoord2D | null, w: Coord3D | null, z: number): void {
    this.getPickRay(s!, rayStart, rayEnd)
    w!.x = Vector3.Find_X_At_Z(z, rayStart, rayEnd)
    w!.y = Vector3.Find_Y_At_Z(z, rayStart, rayEnd)
    w!.z = z
  }

  override forceCameraConstraintRecalc(): void { this.calcCameraConstraints() }

  override setGuardBandBias(gb: Coord2D | null): void {
    this.m_guardBandBias.x = gb!.x
    this.m_guardBandBias.y = gb!.y
  }

  /** The camera is controlled by an animation. */
  override cameraEnableSlaveMode(objectName: string, boneName: string): void {
    this.m_isCameraSlaved = true
    this.m_cameraSlaveObjectName = objectName
    this.m_cameraSlaveObjectBoneName = boneName
  }

  override cameraDisableSlaveMode(): void { this.m_isCameraSlaved = false }

  override Add_Camera_Shake(position: Coord3D, radius: number, duration: number, power: number): void {
    CameraShakerSystem.Add_Camera_Shake(new Vector3(position.x, position.y, position.z), radius, duration, power)
  }
}
mixin(W3DView, SubsystemInterface)

/** So many frames a movement of the camera takes, one at least. */
const framesOf = (milliseconds: number): number => Math.max(1, toInt(milliseconds / W3DViewFile.TheW3DFrameLengthInMsec))
