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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DView.h. Take this line away when the file is translated.

import { CameraClass, Coord2D, Coord3D, Drawable, FilterModes, FilterTypes, ICoord2D, IRegion2D, Matrix3D, ObjectID, PickType, Region2D, Region3D, SubsystemInterface, Vector3, View, View_CameraLockType, View_CameraShakeType, View_WorldToScreenReturn, Waypoint, blank, mixin, untranslated } from './all.ts'

export interface W3DView extends SubsystemInterface {}
export class W3DView extends View implements SubsystemInterface {
  m_3DCamera: CameraClass | null = null
  m_2DCamera: CameraClass | null = null
  m_viewFilterMode: FilterModes = 0 as FilterModes
  m_viewFilter: FilterTypes = 0 as FilterTypes
  m_isWireFrameEnabled: boolean = false
  m_nextWireFrameEnabled: boolean = false
  m_shakeOffset: Coord2D = blank(() => new Coord2D())
  m_shakeAngleCos: number = 0
  m_shakeAngleSin: number = 0
  m_shakeIntensity: number = 0
  m_shakerAngles: Vector3 = blank(() => new Vector3())
  m_rcInfo: unknown = null
  m_doingRotateCamera: boolean = false
  m_pcInfo: unknown = null
  m_doingPitchCamera: boolean = false
  m_zcInfo: unknown = null
  m_doingZoomCamera: boolean = false
  m_doingScriptedCameraLock: boolean = false
  m_FXPitch: number = 0
  m_mcwpInfo: unknown = null
  m_doingMoveCameraOnWaypointPath: boolean = false
  m_CameraArrivedAtWaypointOnPathFlag: boolean = false
  m_freezeTimeForCameraMovement: boolean = false
  m_timeMultiplier: number = 0
  m_cameraHasMovedSinceRequest: boolean = false
  m_locationRequests: ([ICoord2D, Coord3D])[] = []
  m_cameraOffset: Coord3D = blank(() => new Coord3D())
  m_previousLookAtPosition: Coord3D = blank(() => new Coord3D())
  m_scrollAmount: Coord2D = blank(() => new Coord2D())
  m_scrollAmountCutoff: number = 0
  m_groundLevel: number = 0
  m_cameraConstraint: Region2D = blank(() => new Region2D())
  m_cameraConstraintValid: boolean = false
  m_isCameraSlaved: boolean = false
  m_useRealZoomCam: boolean = false
  m_cameraSlaveObjectName: string = ''
  m_cameraSlaveObjectBoneName: string = ''
  constructor() { super(...([] as unknown as ConstructorParameters<typeof View>));  }
  override destroy(): void { return untranslated('W3DView::~W3DView') }
  override init(): void { return untranslated('W3DView::init') }
  override reset(): void { return untranslated('W3DView::reset') }
  override drawView(): void { return untranslated('W3DView::drawView') }
  override updateView(): void { return untranslated('W3DView::updateView') }
  draw(): void { return untranslated('W3DView::draw') }
  update(): void { return untranslated('W3DView::update') }
  override pickDrawable(screen: ICoord2D | null, forceAttack: boolean, pickType: PickType): Drawable | null { return untranslated('W3DView::pickDrawable') }
  override iterateDrawablesInRegion(screenRegion: IRegion2D | null, callback: ((...args: any[]) => any) | null, userData: void | null): number { return untranslated('W3DView::iterateDrawablesInRegion') }
  override setWidth(width: number): void { return untranslated('W3DView::setWidth') }
  override setHeight(height: number): void { return untranslated('W3DView::setHeight') }
  override setOrigin(x: number, y: number): void { return untranslated('W3DView::setOrigin') }
  override scrollBy(delta: Coord2D | null): void { return untranslated('W3DView::scrollBy') }
  override forceRedraw(): void { return untranslated('W3DView::forceRedraw') }
  override setAngle(angle: number): void { return untranslated('W3DView::setAngle') }
  override setPitch(angle: number): void { return untranslated('W3DView::setPitch') }
  override setAngleAndPitchToDefault(): void { return untranslated('W3DView::setAngleAndPitchToDefault') }
  override lookAt(o: Coord3D | null): void { return untranslated('W3DView::lookAt') }
  override initHeightForMap(): void { return untranslated('W3DView::initHeightForMap') }
  override moveCameraTo(o: Coord3D | null, miliseconds: number, shutter: number, orient: boolean, easeIn: number, easeOut: number): void { return untranslated('W3DView::moveCameraTo') }
  override moveCameraAlongWaypointPath(pWay: Waypoint | null, frames: number, shutter: number, orient: boolean, easeIn: number, easeOut: number): void { return untranslated('W3DView::moveCameraAlongWaypointPath') }
  override isCameraMovementFinished(): boolean { return untranslated('W3DView::isCameraMovementFinished') }
  isCameraMovementAtWaypointAlongPath(): boolean { return untranslated('W3DView::isCameraMovementAtWaypointAlongPath') }
  override resetCamera(location: Coord3D | null, frames: number, easeIn: number, easeOut: number): void { return untranslated('W3DView::resetCamera') }
  override rotateCamera(rotations: number, frames: number, easeIn: number, easeOut: number): void { return untranslated('W3DView::rotateCamera') }
  override rotateCameraTowardObject(id: ObjectID, milliseconds: number, holdMilliseconds: number, easeIn: number, easeOut: number): void { return untranslated('W3DView::rotateCameraTowardObject') }
  override rotateCameraTowardPosition(pLoc: Coord3D | null, milliseconds: number, easeIn: number, easeOut: number, reverseRotation: boolean): void { return untranslated('W3DView::rotateCameraTowardPosition') }
  override cameraModFreezeTime(): void { return untranslated('W3DView::cameraModFreezeTime') }
  override cameraModFreezeAngle(): void { return untranslated('W3DView::cameraModFreezeAngle') }
  override isTimeFrozen(): boolean { return untranslated('W3DView::isTimeFrozen') }
  override cameraModFinalZoom(finalZoom: number, easeIn: number, easeOut: number): void { return untranslated('W3DView::cameraModFinalZoom') }
  override cameraModRollingAverage(framesToAverage: number): void { return untranslated('W3DView::cameraModRollingAverage') }
  override cameraModFinalTimeMultiplier(finalMultiplier: number): void { return untranslated('W3DView::cameraModFinalTimeMultiplier') }
  override cameraModFinalPitch(finalPitch: number, easeIn: number, easeOut: number): void { return untranslated('W3DView::cameraModFinalPitch') }
  override cameraModLookToward(pLoc: Coord3D | null): void { return untranslated('W3DView::cameraModLookToward') }
  override cameraModFinalLookToward(pLoc: Coord3D | null): void { return untranslated('W3DView::cameraModFinalLookToward') }
  override cameraModFinalMoveTo(pLoc: Coord3D | null): void { return untranslated('W3DView::cameraModFinalMoveTo') }
  override cameraEnableSlaveMode(thingtemplateName: string, boneName: string): void { return untranslated('W3DView::cameraEnableSlaveMode') }
  override cameraDisableSlaveMode(): void { return untranslated('W3DView::cameraDisableSlaveMode') }
  cameraEnableRealZoomMode(): void { return untranslated('W3DView::cameraEnableRealZoomMode') }
  cameraDisableRealZoomMode(): void { return untranslated('W3DView::cameraDisableRealZoomMode') }
  override Add_Camera_Shake(position: Coord3D, radius: number, duration: number, power: number): void { return untranslated('W3DView::Add_Camera_Shake') }
  override getTimeMultiplier(): number { return untranslated('W3DView::getTimeMultiplier') }
  override setTimeMultiplier(multiple: number): void { return untranslated('W3DView::setTimeMultiplier') }
  override setDefaultView(pitch: number, angle: number, maxHeight: number): void { return untranslated('W3DView::setDefaultView') }
  override zoomCamera(finalZoom: number, milliseconds: number, easeIn: number, easeOut: number): void { return untranslated('W3DView::zoomCamera') }
  override pitchCamera(finalPitch: number, milliseconds: number, easeIn: number, easeOut: number): void { return untranslated('W3DView::pitchCamera') }
  override setHeightAboveGround(z: number): void { return untranslated('W3DView::setHeightAboveGround') }
  override setZoom(z: number): void { return untranslated('W3DView::setZoom') }
  override setZoomToDefault(): void { return untranslated('W3DView::setZoomToDefault') }
  override setFieldOfView(angle: number): void { return untranslated('W3DView::setFieldOfView') }
  override worldToScreenTriReturn(w: Coord3D | null, s: ICoord2D | null): View_WorldToScreenReturn { return untranslated('W3DView::worldToScreenTriReturn') }
  override screenToWorld(s: ICoord2D | null, w: Coord3D | null): void { return untranslated('W3DView::screenToWorld') }
  override screenToTerrain(screen: ICoord2D | null, world: Coord3D | null): void { return untranslated('W3DView::screenToTerrain') }
  override screenToWorldAtZ(s: ICoord2D | null, w: Coord3D | null, z: number): void { return untranslated('W3DView::screenToWorldAtZ') }
  get3DCamera(): CameraClass | null { return untranslated('W3DView::get3DCamera') }
  override get3DCameraPosition(): Coord3D { return untranslated('W3DView::get3DCameraPosition') }
  override setCameraLock(id: ObjectID): void { return untranslated('W3DView::setCameraLock') }
  override setSnapMode(lockType: View_CameraLockType, lockDist: number): void { return untranslated('W3DView::setSnapMode') }
  override shake(epicenter: Coord3D | null, shakeType: View_CameraShakeType): void { return untranslated('W3DView::shake') }
  override getFXPitch(): number { return untranslated('W3DView::getFXPitch') }
  override setViewFilterMode(filterMode: FilterModes): boolean { return untranslated('W3DView::setViewFilterMode') }
  override setViewFilter(filter: FilterTypes): boolean { return untranslated('W3DView::setViewFilter') }
  override setViewFilterPos(pos: Coord3D | null): void { return untranslated('W3DView::setViewFilterPos') }
  override getViewFilterMode(): FilterModes { return untranslated('W3DView::getViewFilterMode') }
  override getViewFilterType(): FilterTypes { return untranslated('W3DView::getViewFilterType') }
  override setFadeParameters(fadeFrames: number, direction: number): void { return untranslated('W3DView::setFadeParameters') }
  override set3DWireFrameMode(enable: boolean): void { return untranslated('W3DView::set3DWireFrameMode') }
  updateCameraMovements(): boolean { return untranslated('W3DView::updateCameraMovements') }
  override forceCameraConstraintRecalc(): void { return untranslated('W3DView::forceCameraConstraintRecalc') }
  override setGuardBandBias(gb: Coord2D | null): void { return untranslated('W3DView::setGuardBandBias') }
  setCameraTransform(): void { return untranslated('W3DView::setCameraTransform') }
  buildCameraTransform(transform: Matrix3D | null): void { return untranslated('W3DView::buildCameraTransform') }
  calcCameraConstraints(): void { return untranslated('W3DView::calcCameraConstraints') }
  moveAlongWaypointPath(milliseconds: number): void { return untranslated('W3DView::moveAlongWaypointPath') }
  getPickRay(screen: ICoord2D | null, rayStart: Vector3 | null, rayEnd: Vector3 | null): void { return untranslated('W3DView::getPickRay') }
  setupWaypointPath(orient: boolean): void { return untranslated('W3DView::setupWaypointPath') }
  rotateCameraOneFrame(): void { return untranslated('W3DView::rotateCameraOneFrame') }
  zoomCameraOneFrame(): void { return untranslated('W3DView::zoomCameraOneFrame') }
  pitchCameraOneFrame(): void { return untranslated('W3DView::pitchCameraOneFrame') }
  getAxisAlignedViewRegion(axisAlignedRegion: Region3D): void { return untranslated('W3DView::getAxisAlignedViewRegion') }
  calcDeltaScroll(screenDelta: Coord2D): void { return untranslated('W3DView::calcDeltaScroll') }
}
mixin(W3DView, SubsystemInterface)
