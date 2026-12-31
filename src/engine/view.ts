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

// Translated to TypeScript and changed: View.h and View.cpp, with ViewDummy of the reference.

import {
  Comfort, Coord2D, Coord3D, DEFAULT_VIEW_HEIGHT, DEFAULT_VIEW_ORIGIN_X, DEFAULT_VIEW_ORIGIN_Y, DEFAULT_VIEW_WIDTH, type Drawable, type FilterModes, type FilterTypes, G, ICoord2D, type IRegion2D, ObjectID, PI,
  type Ref, Snapshot, View_CameraLockType, type View_CameraShakeType, View_WorldToScreenReturn, type Waypoint, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const lookAt_pos = new Coord3D()

export abstract class View extends Snapshot {
  m_next: View | null = null
  m_id: number = 0
  static m_idNext: number = 1
  m_pos: Coord3D = new Coord3D()
  m_width: number = 0
  m_height: number = 0
  m_originX: number = 0
  m_originY: number = 0
  m_angle: number = 0
  m_pitchAngle: number = 0
  m_maxZoom: number = 0
  m_minZoom: number = 0
  m_maxHeightAboveGround: number = 0
  m_minHeightAboveGround: number = 0
  m_zoom: number = 0
  m_heightAboveGround: number = 0
  m_zoomLimited: boolean = false
  m_defaultAngle: number = 0
  m_defaultPitchAngle: number = 0
  m_currentHeightAboveGround: number = 0
  m_terrainHeightUnderCamera: number = 0
  m_cameraLock: ObjectID = 0 as ObjectID
  m_cameraLockDrawable: Drawable | null = null
  m_lockType: View_CameraLockType = 0 as View_CameraLockType
  m_lockDist: number = 0
  m_FOV: number = 0
  m_mouseLocked: boolean = false
  m_okToAdjustHeight: boolean = false
  m_snapImmediate: boolean = false
  m_guardBandBias: Coord2D = new Coord2D()
  constructor() {
    super()
    this.m_okToAdjustHeight = true
    this.m_zoomLimited = true

    // create unique view ID
    this.m_id = View.m_idNext++

    // default field of view
    this.m_FOV = fround(fround(50 * PI) / 180)
  }
  override destroy(): void { super.destroy() }
  init(): void {
    this.m_width = DEFAULT_VIEW_WIDTH
    this.m_height = DEFAULT_VIEW_HEIGHT
    this.m_originX = DEFAULT_VIEW_ORIGIN_X
    this.m_originY = DEFAULT_VIEW_ORIGIN_Y
    this.m_pos.x = 0
    this.m_pos.y = 0
    this.m_angle = 0
    this.m_cameraLock = ObjectID.INVALID_ID
    this.m_cameraLockDrawable = null
    this.m_zoomLimited = true

    this.m_maxZoom = fround(1.3)
    this.m_minZoom = fround(0.2)
    this.m_zoom = this.m_maxZoom
    this.m_maxHeightAboveGround = G.TheWritableGlobalData!.m_maxCameraHeight
    this.m_minHeightAboveGround = G.TheWritableGlobalData!.m_minCameraHeight
    this.m_okToAdjustHeight = false

    this.m_defaultAngle = 0
    this.m_defaultPitchAngle = 0
  }
  reset(): void {
    // Only fixing the reported bug.  Who knows what side effects resetting the rest could have.
    this.m_zoomLimited = true
  }
  getID(): number { return this.m_id }
  setZoomLimited(limit: boolean): void { this.m_zoomLimited = limit }
  isZoomLimited(): boolean { return this.m_zoomLimited }
  abstract pickDrawable(screen: ICoord2D | null, forceAttack: boolean, pickType: number): Drawable | null
  abstract iterateDrawablesInRegion(screenRegion: IRegion2D | null, callback: ((draw: Drawable, userData: any) => boolean) | null, userData: unknown): number
  getScreenCornerWorldPointsAtZ(topLeft: Coord3D | null, topRight: Coord3D | null, bottomLeft: Coord3D | null, bottomRight: Coord3D | null, z: number): void {
    const viewWidth = this.getWidth()
    const viewHeight = this.getHeight()

    // sanity
    if (topLeft === null || topRight === null || bottomLeft === null || bottomRight === null) return

    // setup the screen coords for the 4 corners of the viewable display
    const x = ref(0)
    const y = ref(0)
    this.getOrigin(x, y)
    const screenTopLeft = new ICoord2D(x.value, y.value) // upper left
    const screenTopRight = new ICoord2D(x.value + viewWidth, y.value) // upper right
    const screenBottomLeft = new ICoord2D(x.value + viewWidth, y.value + viewHeight) // lower right
    const screenBottomRight = new ICoord2D(x.value, y.value + viewHeight) // lower left

    // project
    this.screenToWorldAtZ(screenTopLeft, topLeft, z)
    this.screenToWorldAtZ(screenTopRight, topRight, z)
    this.screenToWorldAtZ(screenBottomLeft, bottomLeft, z)
    this.screenToWorldAtZ(screenBottomRight, bottomRight, z)
  }
  setWidth(width: number): void { this.m_width = width }
  getWidth(): number { return this.m_width }
  setHeight(height: number): void { this.m_height = height }
  getHeight(): number { return this.m_height }
  setOrigin(x: number, y: number): void {
    this.m_originX = x
    this.m_originY = y
  }
  getOrigin(x: Ref<number> | null, y: Ref<number> | null): void {
    x!.value = this.m_originX
    y!.value = this.m_originY
  }
  abstract forceRedraw(): void
  lookAt(o: Coord3D | null): void {
    /// @todo this needs to be changed to be 3D, this is still old 2D stuff
    const pos = lookAt_pos.set(this.getPosition_void())
    pos.x = fround(o!.x - fround(this.m_width * 0.5))
    pos.y = fround(o!.y - fround(this.m_height * 0.5))
    this.setPosition(pos)
  }
  initHeightForMap(): void {}
  scrollBy(delta: Coord2D | null): void {
    // update view's world position
    this.m_pos.x = fround(this.m_pos.x + delta!.x)
    this.m_pos.y = fround(this.m_pos.y + delta!.y)
  }
  moveCameraTo(o: Coord3D | null, frames: number, shutter: number, orient: boolean, easeIn: number, easeOut: number): void { this.lookAt(o) }
  moveCameraAlongWaypointPath(way: Waypoint | null, frames: number, shutter: number, orient: boolean, easeIn: number, easeOut: number): void {}
  isCameraMovementFinished(): boolean { return true }
  cameraModFinalZoom(finalZoom: number, easeIn: number, easeOut: number): void {}
  cameraModRollingAverage(framesToAverage: number): void {}
  cameraModFinalTimeMultiplier(finalMultiplier: number): void {}
  cameraModFinalPitch(finalPitch: number, easeIn: number, easeOut: number): void {}
  cameraModFreezeTime(): void {}
  cameraModFreezeAngle(): void {}
  cameraModLookToward(pLoc: Coord3D | null): void {}
  cameraModFinalLookToward(pLoc: Coord3D | null): void {}
  cameraModFinalMoveTo(pLoc: Coord3D | null): void {}
  cameraEnableSlaveMode(thingtemplateName: string, boneName: string): void {}
  cameraDisableSlaveMode(): void {}
  Add_Camera_Shake(position: Coord3D, radius: number, duration: number, power: number): void {}
  getViewFilterMode(): FilterModes { return 0 as FilterModes }
  getViewFilterType(): FilterTypes { return 0 as FilterTypes }
  setViewFilterMode(filterMode: FilterModes): boolean { return false }
  setViewFilterPos(pos: Coord3D | null): void {}
  setViewFilter(filter: FilterTypes): boolean { return false }
  setFadeParameters(fadeFrames: number, direction: number): void {}
  set3DWireFrameMode(enable: boolean): void {}
  resetCamera(location: Coord3D | null, frames: number, easeIn: number, easeOut: number): void {}
  rotateCamera(rotations: number, frames: number, easeIn: number, easeOut: number): void {}
  rotateCameraTowardObject(id: ObjectID, milliseconds: number, holdMilliseconds: number, easeIn: number, easeOut: number): void {}
  rotateCameraTowardPosition(pLoc: Coord3D | null, milliseconds: number, easeIn: number, easeOut: number, reverseRotation: boolean): void {}
  isTimeFrozen(): boolean { return false }
  getTimeMultiplier(): number { return 1 }
  setTimeMultiplier(multiple: number): void {}
  setDefaultView(pitch: number, angle: number, maxHeight: number): void {}
  zoomCamera(finalZoom: number, milliseconds: number, easeIn: number, easeOut: number): void {}
  pitchCamera(finalPitch: number, milliseconds: number, easeIn: number, easeOut: number): void {}
  setAngle(angle: number): void { this.m_angle = angle }
  getAngle(): number { return this.m_angle }
  setPitch(angle: number): void {
    this.m_pitchAngle = angle

    const limit = fround(PI / 5)

    if (this.m_pitchAngle < -limit) this.m_pitchAngle = -limit
    else if (this.m_pitchAngle > limit) this.m_pitchAngle = limit
  }
  getPitch(): number { return this.m_pitchAngle }
  setAngleAndPitchToDefault(): void {
    this.m_angle = this.m_defaultAngle
    this.m_pitchAngle = this.m_defaultPitchAngle
  }
  getPosition(pos: Coord3D | null): void { pos!.set(this.m_pos) }
  abstract get3DCameraPosition(): Coord3D
  getZoom(): number { return this.m_zoom }
  setZoom(z: number): void {}
  getHeightAboveGround(): number { return this.m_heightAboveGround }
  setHeightAboveGround(z: number): void { this.m_heightAboveGround = z }
  zoomIn(): void { this.zoomBy(-10) }
  zoomOut(): void { this.zoomBy(10) }
  zoomBy(height: number): void { this.setHeightAboveGround(fround(this.getHeightAboveGround() + height)) }
  /** How far the camera goes with a notch of the wheel. */
  getWheelStep(): number { return Comfort.m_wheelSteps === 0 ? 10 : (this.m_maxHeightAboveGround - this.m_minHeightAboveGround) / Comfort.m_wheelSteps }
  /** When the picture has another shape, or the player other wishes. */
  limitHeight(): void {}
  setZoomToDefault(): void {}
  getMaxZoom(): number { return this.m_maxZoom }
  setOkToAdjustHeight(val: boolean): void { this.m_okToAdjustHeight = val }
  getTerrainHeightUnderCamera(): number { return this.m_terrainHeightUnderCamera }
  setTerrainHeightUnderCamera(z: number): void { this.m_terrainHeightUnderCamera = z }
  getCurrentHeightAboveGround(): number { return this.m_currentHeightAboveGround }
  setCurrentHeightAboveGround(z: number): void { this.m_currentHeightAboveGround = z }
  setFieldOfView(angle: number): void { this.m_FOV = angle }
  getFieldOfView(): number { return this.m_FOV }
  worldToScreen(w: Coord3D | null, s: ICoord2D | null): boolean { return this.worldToScreenTriReturn(w, s) === View_WorldToScreenReturn.WTS_INSIDE_FRUSTUM }
  abstract worldToScreenTriReturn(w: Coord3D | null, s: ICoord2D | null): View_WorldToScreenReturn
  abstract screenToWorld(s: ICoord2D | null, w: Coord3D | null): void
  abstract screenToTerrain(screen: ICoord2D | null, world: Coord3D | null): void
  abstract screenToWorldAtZ(s: ICoord2D | null, w: Coord3D | null, z: number): void
  getLocation(location: ViewLocation | null): void {
    const pos = this.getPosition_void()
    location!.init(pos.x, pos.y, pos.z, this.getAngle(), this.getPitch(), this.getZoom())
  }
  setLocation(location: ViewLocation | null): void {
    if (location!.m_valid) {
      this.setPosition(location!.m_pos)
      this.setAngle(location!.m_angle)
      this.setPitch(location!.m_pitch)
      this.setZoom(location!.m_zoom)
      this.forceRedraw()
    }
  }
  abstract drawView(): void
  abstract updateView(): void
  getCameraLock(): ObjectID { return this.m_cameraLock }
  setCameraLock(id: ObjectID): void {
    this.m_cameraLock = id
    this.m_lockDist = 0
    this.m_lockType = View_CameraLockType.LOCK_FOLLOW
  }
  snapToCameraLock(): void { this.m_snapImmediate = true }
  setSnapMode(lockType: View_CameraLockType, lockDist: number): void {
    this.m_lockType = lockType
    this.m_lockDist = lockDist
  }
  getCameraLockDrawable(): Drawable | null { return this.m_cameraLockDrawable }
  setCameraLockDrawable(drawable: Drawable | null): void {
    this.m_cameraLockDrawable = drawable
    this.m_lockDist = 0
  }
  setMouseLock(mouseLocked: boolean): void { this.m_mouseLocked = mouseLocked }
  isMouseLocked(): boolean { return this.m_mouseLocked }
  shake(epicenter: Coord3D | null, shakeType: View_CameraShakeType): void {}
  getFXPitch(): number { return 1 }
  forceCameraConstraintRecalc(): void {}
  abstract setGuardBandBias(gb: Coord2D | null): void
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // camera angle
    const angle = ref(this.getAngle())
    xfer.xferReal(angle)
    this.setAngle(angle.value)

    // view position
    const viewPos = new Coord3D()
    this.getPosition(viewPos)
    xfer.xferReal(refTo(viewPos, 'x'))
    xfer.xferReal(refTo(viewPos, 'y'))
    xfer.xferReal(refTo(viewPos, 'z'))
    this.lookAt(viewPos)
  }
  override loadPostProcess(): void {}
  setPosition(pos: Coord3D | null): void { this.m_pos.set(pos!) }
  getPosition_void(): Coord3D { return this.m_pos }
  prependViewToList(list: View | null): View | null {
    this.m_next = list
    return this
  }
  getNextView(): View | null { return this.m_next }
}

export class ViewLocation {
  m_valid: boolean = false
  m_pos: Coord3D = new Coord3D()
  m_angle: number = 0
  m_pitch: number = 0
  m_zoom: number = 0
  getPosition(): Coord3D { return this.m_pos }
  isValid(): boolean { return this.m_valid }
  getAngle(): number { return this.m_angle }
  getPitch(): number { return this.m_pitch }
  getZoom(): number { return this.m_zoom }
  init(x: number, y: number, z: number, angle: number, pitch: number, zoom: number): void {
    this.m_pos.x = x
    this.m_pos.y = y
    this.m_pos.z = z
    this.m_angle = angle
    this.m_pitch = pitch
    this.m_zoom = zoom
    this.m_valid = true
  }
}

/** Of the reference: a View that does nothing, for a run without a screen. xfer() stays that of View, so that a saved game holds a view. */
export class ViewDummy extends View {
  override pickDrawable(screen: ICoord2D | null, forceAttack: boolean, pickType: number): Drawable | null { return null }
  override iterateDrawablesInRegion(): number { return 0 }
  override forceRedraw(): void {}
  override get3DCameraPosition(): Coord3D { return ViewDummy_cameraPosition }
  override worldToScreenTriReturn(w: Coord3D | null, s: ICoord2D | null): View_WorldToScreenReturn { return View_WorldToScreenReturn.WTS_INVALID }
  override screenToWorld(s: ICoord2D | null, w: Coord3D | null): void {}
  override screenToTerrain(screen: ICoord2D | null, world: Coord3D | null): void {}
  override screenToWorldAtZ(s: ICoord2D | null, w: Coord3D | null, z: number): void {}
  override drawView(): void {}
  override updateView(): void {}
  override setGuardBandBias(gb: Coord2D | null): void {}
}
const ViewDummy_cameraPosition = new Coord3D()
