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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/View.h. Take this line away when the file is translated.

import { Coord2D, Coord3D, Drawable, FilterModes, FilterTypes, ICoord2D, IRegion2D, ObjectID, PickType, type Ref, Snapshot, View_CameraLockType, View_CameraShakeType, View_WorldToScreenReturn, Waypoint, Xfer, blank, untranslated } from './all.ts'

export class View extends Snapshot {
  m_next: View | null = null
  m_id: number = 0
  static m_idNext: number = 0
  m_pos: Coord3D = blank(() => new Coord3D())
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
  m_guardBandBias: Coord2D = blank(() => new Coord2D())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('View::~View') }
  init(): void { return untranslated('View::init') }
  reset(): void { return untranslated('View::reset') }
  getID(): number { return untranslated('View::getID') }
  setZoomLimited(limit: boolean): void { return untranslated('View::setZoomLimited') }
  isZoomLimited(): boolean { return untranslated('View::isZoomLimited') }
  pickDrawable(screen: ICoord2D | null, forceAttack: boolean, pickType: PickType): Drawable | null { return untranslated('View::pickDrawable = 0') }
  iterateDrawablesInRegion(screenRegion: IRegion2D | null, callback: (draw: Drawable | null, userData: any) => boolean, userData: unknown): number { return untranslated('View::iterateDrawablesInRegion = 0') }
  getScreenCornerWorldPointsAtZ(topLeft: Coord3D | null, topRight: Coord3D | null, bottomLeft: Coord3D | null, bottomRight: Coord3D | null, z: number): void { return untranslated('View::getScreenCornerWorldPointsAtZ') }
  setWidth(width: number): void { return untranslated('View::setWidth') }
  getWidth(): number { return untranslated('View::getWidth') }
  setHeight(height: number): void { return untranslated('View::setHeight') }
  getHeight(): number { return untranslated('View::getHeight') }
  setOrigin(x: number, y: number): void { return untranslated('View::setOrigin') }
  getOrigin(x: Ref<number> | null, y: Ref<number> | null): void { return untranslated('View::getOrigin') }
  forceRedraw(): void { return untranslated('View::forceRedraw = 0') }
  lookAt(o: Coord3D | null): void { return untranslated('View::lookAt') }
  initHeightForMap(): void { return untranslated('View::initHeightForMap') }
  scrollBy(delta: Coord2D | null): void { return untranslated('View::scrollBy') }
  moveCameraTo(o: Coord3D | null, frames: number, shutter: number, orient: boolean, easeIn: number, easeOut: number): void { return untranslated('View::moveCameraTo') }
  moveCameraAlongWaypointPath(way: Waypoint | null, frames: number, shutter: number, orient: boolean, easeIn: number, easeOut: number): void { return untranslated('View::moveCameraAlongWaypointPath') }
  isCameraMovementFinished(): boolean { return untranslated('View::isCameraMovementFinished') }
  cameraModFinalZoom(finalZoom: number, easeIn: number, easeOut: number): void { return untranslated('View::cameraModFinalZoom') }
  cameraModRollingAverage(framesToAverage: number): void { return untranslated('View::cameraModRollingAverage') }
  cameraModFinalTimeMultiplier(finalMultiplier: number): void { return untranslated('View::cameraModFinalTimeMultiplier') }
  cameraModFinalPitch(finalPitch: number, easeIn: number, easeOut: number): void { return untranslated('View::cameraModFinalPitch') }
  cameraModFreezeTime(): void { return untranslated('View::cameraModFreezeTime') }
  cameraModFreezeAngle(): void { return untranslated('View::cameraModFreezeAngle') }
  cameraModLookToward(pLoc: Coord3D | null): void { return untranslated('View::cameraModLookToward') }
  cameraModFinalLookToward(pLoc: Coord3D | null): void { return untranslated('View::cameraModFinalLookToward') }
  cameraModFinalMoveTo(pLoc: Coord3D | null): void { return untranslated('View::cameraModFinalMoveTo') }
  cameraEnableSlaveMode(thingtemplateName: string, boneName: string): void { return untranslated('View::cameraEnableSlaveMode') }
  cameraDisableSlaveMode(): void { return untranslated('View::cameraDisableSlaveMode') }
  Add_Camera_Shake(position: Coord3D, radius: number, duration: number, power: number): void { return untranslated('View::Add_Camera_Shake') }
  getViewFilterMode(): FilterModes { return untranslated('View::getViewFilterMode') }
  getViewFilterType(): FilterTypes { return untranslated('View::getViewFilterType') }
  setViewFilterMode(filterMode: FilterModes): boolean { return untranslated('View::setViewFilterMode') }
  setViewFilterPos(pos: Coord3D | null): void { return untranslated('View::setViewFilterPos') }
  setViewFilter(filter: FilterTypes): boolean { return untranslated('View::setViewFilter') }
  setFadeParameters(fadeFrames: number, direction: number): void { return untranslated('View::setFadeParameters') }
  set3DWireFrameMode(enable: boolean): void { return untranslated('View::set3DWireFrameMode') }
  resetCamera(location: Coord3D | null, frames: number, easeIn: number, easeOut: number): void { return untranslated('View::resetCamera') }
  rotateCamera(rotations: number, frames: number, easeIn: number, easeOut: number): void { return untranslated('View::rotateCamera') }
  rotateCameraTowardObject(id: ObjectID, milliseconds: number, holdMilliseconds: number, easeIn: number, easeOut: number): void { return untranslated('View::rotateCameraTowardObject') }
  rotateCameraTowardPosition(pLoc: Coord3D | null, milliseconds: number, easeIn: number, easeOut: number, reverseRotation: boolean): void { return untranslated('View::rotateCameraTowardPosition') }
  isTimeFrozen(): boolean { return untranslated('View::isTimeFrozen') }
  getTimeMultiplier(): number { return untranslated('View::getTimeMultiplier') }
  setTimeMultiplier(multiple: number): void { return untranslated('View::setTimeMultiplier') }
  setDefaultView(pitch: number, angle: number, maxHeight: number): void { return untranslated('View::setDefaultView') }
  zoomCamera(finalZoom: number, milliseconds: number, easeIn: number, easeOut: number): void { return untranslated('View::zoomCamera') }
  pitchCamera(finalPitch: number, milliseconds: number, easeIn: number, easeOut: number): void { return untranslated('View::pitchCamera') }
  setAngle(angle: number): void { return untranslated('View::setAngle') }
  getAngle(): number { return untranslated('View::getAngle') }
  setPitch(angle: number): void { return untranslated('View::setPitch') }
  getPitch(): number { return untranslated('View::getPitch') }
  setAngleAndPitchToDefault(): void { return untranslated('View::setAngleAndPitchToDefault') }
  getPosition(pos: Coord3D | null): void { return untranslated('View::getPosition') }
  get3DCameraPosition(): Coord3D { return untranslated('View::get3DCameraPosition = 0') }
  getZoom(): number { return untranslated('View::getZoom') }
  setZoom(z: number): void { return untranslated('View::setZoom') }
  getHeightAboveGround(): number { return untranslated('View::getHeightAboveGround') }
  setHeightAboveGround(z: number): void { return untranslated('View::setHeightAboveGround') }
  zoomIn(): void { return untranslated('View::zoomIn') }
  zoomOut(): void { return untranslated('View::zoomOut') }
  setZoomToDefault(): void { return untranslated('View::setZoomToDefault') }
  getMaxZoom(): number { return untranslated('View::getMaxZoom') }
  setOkToAdjustHeight(val: boolean): void { return untranslated('View::setOkToAdjustHeight') }
  getTerrainHeightUnderCamera(): number { return untranslated('View::getTerrainHeightUnderCamera') }
  setTerrainHeightUnderCamera(z: number): void { return untranslated('View::setTerrainHeightUnderCamera') }
  getCurrentHeightAboveGround(): number { return untranslated('View::getCurrentHeightAboveGround') }
  setCurrentHeightAboveGround(z: number): void { return untranslated('View::setCurrentHeightAboveGround') }
  setFieldOfView(angle: number): void { return untranslated('View::setFieldOfView') }
  getFieldOfView(): number { return untranslated('View::getFieldOfView') }
  worldToScreen(w: Coord3D | null, s: ICoord2D | null): boolean { return untranslated('View::worldToScreen') }
  worldToScreenTriReturn(w: Coord3D | null, s: ICoord2D | null): View_WorldToScreenReturn { return untranslated('View::worldToScreenTriReturn = 0') }
  screenToWorld(s: ICoord2D | null, w: Coord3D | null): void { return untranslated('View::screenToWorld = 0') }
  screenToTerrain(screen: ICoord2D | null, world: Coord3D | null): void { return untranslated('View::screenToTerrain = 0') }
  screenToWorldAtZ(s: ICoord2D | null, w: Coord3D | null, z: number): void { return untranslated('View::screenToWorldAtZ = 0') }
  getLocation(location: ViewLocation | null): void { return untranslated('View::getLocation') }
  setLocation(location: ViewLocation | null): void { return untranslated('View::setLocation') }
  drawView(): void { return untranslated('View::drawView = 0') }
  updateView(): void { return untranslated('View::updateView = 0') }
  getCameraLock(): ObjectID { return untranslated('View::getCameraLock') }
  setCameraLock(id: ObjectID): void { return untranslated('View::setCameraLock') }
  snapToCameraLock(): void { return untranslated('View::snapToCameraLock') }
  setSnapMode(lockType: View_CameraLockType, lockDist: number): void { return untranslated('View::setSnapMode') }
  getCameraLockDrawable(): Drawable | null { return untranslated('View::getCameraLockDrawable') }
  setCameraLockDrawable(drawable: Drawable | null): void { return untranslated('View::setCameraLockDrawable') }
  setMouseLock(mouseLocked: boolean): void { return untranslated('View::setMouseLock') }
  isMouseLocked(): boolean { return untranslated('View::isMouseLocked') }
  shake(epicenter: Coord3D | null, shakeType: View_CameraShakeType): void { return untranslated('View::shake') }
  getFXPitch(): number { return untranslated('View::getFXPitch') }
  forceCameraConstraintRecalc(): void { return untranslated('View::forceCameraConstraintRecalc') }
  setGuardBandBias(gb: Coord2D | null): void { return untranslated('View::setGuardBandBias = 0') }
  override crc(xfer: Xfer | null): void { return untranslated('View::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('View::xfer') }
  override loadPostProcess(): void { return untranslated('View::loadPostProcess') }
  setPosition(pos: Coord3D | null): void { return untranslated('View::setPosition') }
  getPosition_void(): Coord3D | null { return untranslated('View::getPosition()') }
  prependViewToList(list: View | null): View | null { return untranslated('View::prependViewToList') }
  getNextView(): View | null { return untranslated('View::getNextView') }
}

export class ViewLocation {
  m_valid: boolean = false
  m_pos: Coord3D = blank(() => new Coord3D())
  m_angle: number = 0
  m_pitch: number = 0
  m_zoom: number = 0
  constructor() {  }
  getPosition(): Coord3D { return untranslated('ViewLocation::getPosition') }
  isValid(): boolean { return untranslated('ViewLocation::isValid') }
  getAngle(): number { return untranslated('ViewLocation::getAngle') }
  getPitch(): number { return untranslated('ViewLocation::getPitch') }
  getZoom(): number { return untranslated('ViewLocation::getZoom') }
  init(x: number, y: number, z: number, angle: number, pitch: number, zoom: number): void { return untranslated('ViewLocation::init') }
}
