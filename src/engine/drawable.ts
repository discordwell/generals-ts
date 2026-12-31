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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Drawable.h. Take this line away when the file is translated.

import { Anim2D, Anim2DTemplate, AudioEventInfo, type AudioEventRTS, BodyDamageType, type Bool, ClientUpdateModule, Coord3D, DisplayString, DrawModule, DrawableID, DrawableIconType, DrawableInfo, DrawableStatus, Drawable_FadingMode, DynamicAudioEventInfo, type DynamicAudioEventRTS, FXList, GeometryInfo, IRegion2D, Image, Locomotor, Matrix3D, ModelConditionFlagType, ModelConditionFlags, Module, ModuleType, NameKeyType, Object, RGBColor, type Real, type Ref, Snapshot, StealthLookType, TerrainDecalType, Thing, ThingTemplate, TimeOfDay, TintStatus, Vector3, View, WeaponSlotType, WhichTurretType, Xfer, blank, untranslated } from './all.ts'

export class DrawableIconInfo {
  m_icon: (Anim2D | null)[] = Array.from({ length: 14 }, () => null)
  m_keepTillFrame: (number)[] = Array.from({ length: 14 }, () => 0)
  constructor() {  }
  destroy(): void { return untranslated('DrawableIconInfo::~DrawableIconInfo') }
  clear(): void { return untranslated('DrawableIconInfo::clear') }
  killIcon(t: DrawableIconType): void { return untranslated('DrawableIconInfo::killIcon') }
}

export class TWheelInfo {
  m_frontLeftHeightOffset: number = 0
  m_frontRightHeightOffset: number = 0
  m_rearLeftHeightOffset: number = 0
  m_rearRightHeightOffset: number = 0
  m_wheelAngle: number = 0
  m_framesAirborneCounter: number = 0
  m_framesAirborne: number = 0
}

export class DrawableLocoInfo {
  m_pitch: number = 0
  m_pitchRate: number = 0
  m_roll: number = 0
  m_rollRate: number = 0
  m_yaw: number = 0
  m_accelerationPitch: number = 0
  m_accelerationPitchRate: number = 0
  m_accelerationRoll: number = 0
  m_accelerationRollRate: number = 0
  m_overlapZVel: number = 0
  m_overlapZ: number = 0
  m_wobble: number = 0
  m_yawModulator: number = 0
  m_pitchModulator: number = 0
  m_wheelInfo: TWheelInfo = blank(() => new TWheelInfo())
  constructor() {  }
  destroy(): void { return untranslated('DrawableLocoInfo::~DrawableLocoInfo') }
}

export class TintEnvelope extends Snapshot {
  m_attackRate: Vector3 = blank(() => new Vector3())
  m_decayRate: Vector3 = blank(() => new Vector3())
  m_peakColor: Vector3 = blank(() => new Vector3())
  m_currentColor: Vector3 = blank(() => new Vector3())
  m_sustainCounter: number = 0
  m_envState: number = 0
  m_affect: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('TintEnvelope::~TintEnvelope') }
  update(): void { return untranslated('TintEnvelope::update') }
  play(peak: RGBColor | null, atackFrames?: number, decayFrames?: number, sustainAtPeak?: number): void { return untranslated('TintEnvelope::play') }
  sustain(): void { return untranslated('TintEnvelope::sustain') }
  release(): void { return untranslated('TintEnvelope::release') }
  rest(): void { return untranslated('TintEnvelope::rest') }
  isEffective(): boolean { return untranslated('TintEnvelope::isEffective') }
  getColor(): Vector3 | null { return untranslated('TintEnvelope::getColor') }
  override crc(xfer: Xfer | null): void { return untranslated('TintEnvelope::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TintEnvelope::xfer') }
  override loadPostProcess(): void { return untranslated('TintEnvelope::loadPostProcess') }
  setAttackFrames(frames: number): void { return untranslated('TintEnvelope::setAttackFrames') }
  setDecayFrames(frames: number): void { return untranslated('TintEnvelope::setDecayFrames') }
  setPeakColor(peak: RGBColor | null): void { return untranslated('TintEnvelope::setPeakColor') }
  setPeakColor_Real_Real_Real(r: number, g: number, b: number): void { return untranslated('TintEnvelope::setPeakColor(Real, Real, Real)') }
}

export class Drawable extends Thing implements Snapshot {
  m_selectionFlashEnvelope: TintEnvelope | null = null
  m_colorTintEnvelope: TintEnvelope | null = null
  m_terrainDecalType: TerrainDecalType = 0 as TerrainDecalType
  m_explicitOpacity: number = 0
  m_stealthOpacity: number = 0
  m_effectiveStealthOpacity: number = 0
  m_decalOpacityFadeTarget: number = 0
  m_decalOpacityFadeRate: number = 0
  m_decalOpacity: number = 0
  m_object: Object | null = null
  m_id: DrawableID = 0 as DrawableID
  m_nextDrawable: Drawable | null = null
  m_prevDrawable: Drawable | null = null
  m_customSoundAmbientInfo: DynamicAudioEventInfo | null = null
  m_status: number = 0
  m_tintStatus: number = 0
  m_prevTintStatus: number = 0
  m_fadeMode: Drawable_FadingMode = 0 as Drawable_FadingMode
  m_timeElapsedFade: number = 0
  m_timeToFade: number = 0
  m_shroudClearFrame: number = 0
  m_locoInfo: DrawableLocoInfo | null = null
  m_ambientSound: DynamicAudioEventRTS | null = null
  m_modules: (Module | null)[] = Array.from({ length: 2 }, () => null)
  m_stealthLook: StealthLookType = 0 as StealthLookType
  m_flashCount: number = 0
  m_flashColor: number = 0
  m_instance: Matrix3D = blank(() => new Matrix3D())
  m_instanceScale: number = 0
  m_drawableInfo: DrawableInfo = blank(() => new DrawableInfo())
  m_conditionState: ModelConditionFlags = null as unknown as ModelConditionFlags
  m_lastConstructDisplayed: number = 0
  m_constructDisplayString: DisplayString | null = null
  m_captionDisplayString: DisplayString | null = null
  m_groupNumber: DisplayString | null = null
  m_expirationDate: number = 0
  m_iconInfo: DrawableIconInfo | null = null
  m_secondMaterialPassOpacity: number = 0
  m_selected: number = 0
  m_hidden: boolean = false
  m_hiddenByStealth: boolean = false
  m_instanceIsIdentity: boolean = false
  m_drawableFullyObscuredByShroud: boolean = false
  m_ambientSoundEnabled: boolean = false
  m_ambientSoundEnabledFromScript: boolean = false
  m_receivesDynamicLights: boolean = false
  m_isModelDirty: boolean = false
  static s_staticImagesInited: boolean = false
  static s_veterancyImage: (Image | null)[] = Array.from({ length: 4 }, () => null)
  static s_fullAmmo: Image | null = null
  static s_emptyAmmo: Image | null = null
  static s_fullContainer: Image | null = null
  static s_emptyContainer: Image | null = null
  static s_animationTemplates: Anim2DTemplate | null = null
  static s_modelLockCount: number = 0
  constructor(thing: ThingTemplate | null, statusBits?: DrawableStatus) { super(...([] as unknown as ConstructorParameters<typeof Thing>)); untranslated('Drawable::Drawable') }
  override destroy(): void { return untranslated('Drawable::~Drawable') }
  onDestroy(): void { return untranslated('Drawable::onDestroy') }
  onLevelStart(): void { return untranslated('Drawable::onLevelStart') }
  getNextDrawable(): Drawable | null { return untranslated('Drawable::getNextDrawable') }
  getPrevDrawable(): Drawable | null { return untranslated('Drawable::getPrevDrawable') }
  getID(): DrawableID { return untranslated('Drawable::getID') }
  friend_bindToObject(obj: Object | null): void { return untranslated('Drawable::friend_bindToObject') }
  setIndicatorColor(color: number): void { return untranslated('Drawable::setIndicatorColor') }
  setTintStatus(statusBits: TintStatus): void { return untranslated('Drawable::setTintStatus') }
  clearTintStatus(statusBits: TintStatus): void { return untranslated('Drawable::clearTintStatus') }
  testTintStatus(statusBits: TintStatus): boolean { return untranslated('Drawable::testTintStatus') }
  getColorTintEnvelope(): TintEnvelope | null { return untranslated('Drawable::getColorTintEnvelope') }
  setColorTintEnvelope(source: TintEnvelope): void { return untranslated('Drawable::setColorTintEnvelope') }
  imitateStealthLook(otherDraw: Drawable): void { return untranslated('Drawable::imitateStealthLook') }
  setTerrainDecal(type: TerrainDecalType): void { return untranslated('Drawable::setTerrainDecal') }
  setTerrainDecalSize(x: number, y: number): void { return untranslated('Drawable::setTerrainDecalSize') }
  setTerrainDecalFadeTarget(target: number, rate?: number): void { return untranslated('Drawable::setTerrainDecalFadeTarget') }
  getObject(): Object | null { return untranslated('Drawable::getObject') }
  getDrawableInfo(): DrawableInfo | null { return untranslated('Drawable::getDrawableInfo') }
  setDrawableHidden(hidden: boolean): void { return untranslated('Drawable::setDrawableHidden') }
  isDrawableEffectivelyHidden(): boolean { return untranslated('Drawable::isDrawableEffectivelyHidden') }
  setSelectable(selectable: boolean): void { return untranslated('Drawable::setSelectable') }
  isSelectable(): boolean { return untranslated('Drawable::isSelectable') }
  isMassSelectable(): boolean { return untranslated('Drawable::isMassSelectable') }
  setStealthLook(look: StealthLookType): void { return untranslated('Drawable::setStealthLook') }
  getStealthLook(): StealthLookType { return untranslated('Drawable::getStealthLook') }
  updateDrawableClipStatus(shotsRemaining: number, maxShots: number, slot: WeaponSlotType): void { return untranslated('Drawable::updateDrawableClipStatus') }
  updateDrawableSupplyStatus(maxSupply: number, currentSupply: number): void { return untranslated('Drawable::updateDrawableSupplyStatus') }
  notifyDrawableDependencyCleared(): void { return untranslated('Drawable::notifyDrawableDependencyCleared') }
  override setPosition(pos: Coord3D | null): void { return untranslated('Drawable::setPosition') }
  reactToGeometryChange(): void { return untranslated('Drawable::reactToGeometryChange') }
  getDrawableGeometryInfo(): GeometryInfo { return untranslated('Drawable::getDrawableGeometryInfo') }
  reactToBodyDamageStateChange(newState: BodyDamageType): void { return untranslated('Drawable::reactToBodyDamageStateChange') }
  getScale(): number { return untranslated('Drawable::getScale') }
  getClientUpdateModules(): ClientUpdateModule[] | null { return untranslated('Drawable::getClientUpdateModules') }
  findClientUpdateModule(key: NameKeyType): ClientUpdateModule | null { return untranslated('Drawable::findClientUpdateModule') }
  getDrawModulesNonDirty(): DrawModule | null { return untranslated('Drawable::getDrawModulesNonDirty') }
  getDrawModules(): DrawModule | null { return untranslated('Drawable::getDrawModules') }
  setDrawableStatus(bit: DrawableStatus): void { return untranslated('Drawable::setDrawableStatus') }
  clearDrawableStatus(bit: DrawableStatus): void { return untranslated('Drawable::clearDrawableStatus') }
  testDrawableStatus(bit: DrawableStatus): boolean { return untranslated('Drawable::testDrawableStatus') }
  setShroudClearFrame(frame: number): void { return untranslated('Drawable::setShroudClearFrame') }
  getShroudClearFrame(): number { return untranslated('Drawable::getShroudClearFrame') }
  setShadowsEnabled(enable: boolean): void { return untranslated('Drawable::setShadowsEnabled') }
  getShadowsEnabled(): boolean { return untranslated('Drawable::getShadowsEnabled') }
  releaseShadows(): void { return untranslated('Drawable::releaseShadows') }
  allocateShadows(): void { return untranslated('Drawable::allocateShadows') }
  setFullyObscuredByShroud(fullyObscured: boolean): void { return untranslated('Drawable::setFullyObscuredByShroud') }
  getFullyObscuredByShroud(): boolean { return untranslated('Drawable::getFullyObscuredByShroud') }
  getDrawsInMirror(): boolean { return untranslated('Drawable::getDrawsInMirror') }
  colorFlash(color: RGBColor | null, decayFrames?: number, attackFrames?: number, sustainAtPeak?: number): void { return untranslated('Drawable::colorFlash') }
  colorTint(color: RGBColor | null): void { return untranslated('Drawable::colorTint') }
  setTintEnvelope(color: RGBColor | null, attack: number, decay: number): void { return untranslated('Drawable::setTintEnvelope') }
  flashAsSelected(color?: RGBColor | null): void { return untranslated('Drawable::flashAsSelected') }
  isSelected(): boolean { return untranslated('Drawable::isSelected') }
  onSelected(): void { return untranslated('Drawable::onSelected') }
  onUnselected(): void { return untranslated('Drawable::onUnselected') }
  setInstanceMatrix(instance: Matrix3D | null): void { return untranslated('Drawable::setInstanceMatrix') }
  getInstanceMatrix(): Matrix3D | null { return untranslated('Drawable::getInstanceMatrix') }
  isInstanceIdentity(): boolean { return untranslated('Drawable::isInstanceIdentity') }
  getInstanceScale(): number { return untranslated('Drawable::getInstanceScale') }
  setInstanceScale(value: number): void { return untranslated('Drawable::setInstanceScale') }
  override getTransformMatrix(): Matrix3D | null { return untranslated('Drawable::getTransformMatrix') }
  draw(view: View | null): void { return untranslated('Drawable::draw') }
  updateDrawable(): void { return untranslated('Drawable::updateDrawable') }
  drawIconUI(): void { return untranslated('Drawable::drawIconUI') }
  startAmbientSound(onlyIfPermanent?: boolean): void { return untranslated('Drawable::startAmbientSound') }
  stopAmbientSound(): void { return untranslated('Drawable::stopAmbientSound') }
  enableAmbientSound(enable: boolean): void { return untranslated('Drawable::enableAmbientSound') }
  setTimeOfDay(tod: TimeOfDay): void { return untranslated('Drawable::setTimeOfDay') }
  getAmbientSoundEnabledFromScript(): boolean { return untranslated('Drawable::getAmbientSoundEnabledFromScript') }
  prependToList(pListHead: Drawable | null): void { return untranslated('Drawable::prependToList') }
  removeFromList(pListHead: Drawable | null): void { return untranslated('Drawable::removeFromList') }
  setID(id: DrawableID): void { return untranslated('Drawable::setID') }
  getModelConditionFlags(): ModelConditionFlags { return untranslated('Drawable::getModelConditionFlags') }
  clearModelConditionState(a: ModelConditionFlagType): void { return untranslated('Drawable::clearModelConditionState') }
  setModelConditionState(a: ModelConditionFlagType): void { return untranslated('Drawable::setModelConditionState') }
  clearAndSetModelConditionState(clr: ModelConditionFlagType, set: ModelConditionFlagType): void { return untranslated('Drawable::clearAndSetModelConditionState') }
  clearModelConditionFlags(clr: ModelConditionFlags): void { return untranslated('Drawable::clearModelConditionFlags') }
  setModelConditionFlags(set: ModelConditionFlags): void { return untranslated('Drawable::setModelConditionFlags') }
  clearAndSetModelConditionFlags(clr: ModelConditionFlags, set: ModelConditionFlags): void { return untranslated('Drawable::clearAndSetModelConditionFlags') }
  replaceModelConditionFlags(flags: ModelConditionFlags, forceReplace?: boolean): void { return untranslated('Drawable::replaceModelConditionFlags') }
  handleWeaponFireFX(wslot: WeaponSlotType, specificBarrelToUse: number, fxl: FXList | null, weaponSpeed: number, recoilAmount: number, recoilAngle: number, victimPos: Coord3D | null, damageRadius: number): boolean { return untranslated('Drawable::handleWeaponFireFX') }
  getBarrelCount(wslot: WeaponSlotType): number { return untranslated('Drawable::getBarrelCount') }
  changedTeam(): void { return untranslated('Drawable::changedTeam') }
  getWheelInfo(): TWheelInfo | null { return untranslated('Drawable::getWheelInfo') }
  getLocoInfo(): DrawableLocoInfo | null { return untranslated('Drawable::getLocoInfo') }
  clientOnly_getFirstRenderObjInfo(pos: Coord3D | null, boundingSphereRadius: Ref<number> | null, transform: Matrix3D | null): boolean { return untranslated('Drawable::clientOnly_getFirstRenderObjInfo') }
  getPristineBonePositions(boneNamePrefix: string | null, startIndex: number, positions: Coord3D[] | null, transforms: Matrix3D[] | null, maxBones: number): number { return untranslated('Drawable::getPristineBonePositions') }
  getCurrentClientBonePositions(boneNamePrefix: string | null, startIndex: number, positions: Coord3D | null, transforms: Matrix3D | null, maxBones: number): number { return untranslated('Drawable::getCurrentClientBonePositions') }
  getCurrentWorldspaceClientBonePositions(boneName: string | null, transform: Matrix3D): boolean { return untranslated('Drawable::getCurrentWorldspaceClientBonePositions') }
  getProjectileLaunchOffset(wslot: WeaponSlotType, specificBarrelToUse: number, launchPos: Matrix3D | null, tur: WhichTurretType, turretRotPos: Coord3D | null, turretPitchPos?: Coord3D | null): boolean { return untranslated('Drawable::getProjectileLaunchOffset') }
  setAnimationLoopDuration(numFrames: number): void { return untranslated('Drawable::setAnimationLoopDuration') }
  setAnimationCompletionTime(numFrames: number): void { return untranslated('Drawable::setAnimationCompletionTime') }
  setAnimationFrame(frame: number): void { return untranslated('Drawable::setAnimationFrame') }
  updateSubObjects(): void { return untranslated('Drawable::updateSubObjects') }
  showSubObject(name: string, show: boolean): void { return untranslated('Drawable::showSubObject') }
  getExpirationDate(): number { return untranslated('Drawable::getExpirationDate') }
  setExpirationDate(frame: number): void { return untranslated('Drawable::setExpirationDate') }
  friend_setSelected(): void { return untranslated('Drawable::friend_setSelected') }
  friend_clearSelected(): void { return untranslated('Drawable::friend_clearSelected') }
  getAmbientLight(): Vector3 | null { return untranslated('Drawable::getAmbientLight') }
  setAmbientLight(ambient: Vector3 | null): void { return untranslated('Drawable::setAmbientLight') }
  getTintColor(): Vector3 | null { return untranslated('Drawable::getTintColor') }
  getSelectionColor(): Vector3 | null { return untranslated('Drawable::getSelectionColor') }
  getTerrainDecalType(): TerrainDecalType { return untranslated('Drawable::getTerrainDecalType') }
  setDrawableOpacity(value: number): void { return untranslated('Drawable::setDrawableOpacity') }
  getEffectiveOpacity(): number { return untranslated('Drawable::getEffectiveOpacity') }
  setEffectiveOpacity(pulseFactor: number, explicitOpacity?: number): void { return untranslated('Drawable::setEffectiveOpacity') }
  getSecondMaterialPassOpacity(): number { return untranslated('Drawable::getSecondMaterialPassOpacity') }
  setSecondMaterialPassOpacity(op: number): void { return untranslated('Drawable::setSecondMaterialPassOpacity') }
  fadeOut(frames: number): void { return untranslated('Drawable::fadeOut') }
  fadeIn(frames: number): void { return untranslated('Drawable::fadeIn') }
  preloadAssets(timeOfDay: TimeOfDay): void { return untranslated('Drawable::preloadAssets') }
  isVisible(): boolean { return untranslated('Drawable::isVisible') }
  getShouldAnimate(considerPower: boolean): boolean { return untranslated('Drawable::getShouldAnimate') }
  getFlashCount(): number { return untranslated('Drawable::getFlashCount') }
  setFlashCount(count: number): void { return untranslated('Drawable::setFlashCount') }
  setFlashColor(color: number): void { return untranslated('Drawable::setFlashColor') }
  saturateRGB(color: RGBColor, factor: number): void { return untranslated('Drawable::saturateRGB') }
  setCaptionText(captionText: string): void { return untranslated('Drawable::setCaptionText') }
  clearCaptionText(): void { return untranslated('Drawable::clearCaptionText') }
  getCaptionText(): string { return untranslated('Drawable::getCaptionText') }
  getIconInfo(): DrawableIconInfo | null { return untranslated('Drawable::getIconInfo') }
  killIcon(t: DrawableIconType): void { return untranslated('Drawable::killIcon') }
  hasIconInfo(): boolean { return untranslated('Drawable::hasIconInfo') }
  getReceivesDynamicLights(): boolean { return untranslated('Drawable::getReceivesDynamicLights') }
  setReceivesDynamicLights(set: boolean): void { return untranslated('Drawable::setReceivesDynamicLights') }
  getBaseSoundAmbientInfo(): AudioEventInfo | null { return untranslated('Drawable::getBaseSoundAmbientInfo') }
  enableAmbientSoundFromScript(enable: boolean): void { return untranslated('Drawable::enableAmbientSoundFromScript') }
  getAmbientSound(): AudioEventRTS | null { return untranslated('Drawable::getAmbientSound') }
  setCustomSoundAmbientOff(): void { return untranslated('Drawable::setCustomSoundAmbientOff') }
  setCustomSoundAmbientInfo(customAmbientInfo: DynamicAudioEventInfo | null): void { return untranslated('Drawable::setCustomSoundAmbientInfo') }
  clearCustomSoundAmbient(): void { return untranslated('Drawable::clearCustomSoundAmbient') }
  getAmbientSoundEnabled(): boolean { return untranslated('Drawable::getAmbientSoundEnabled') }
  mangleCustomAudioName(audioToMangle: DynamicAudioEventInfo | null): void { return untranslated('Drawable::mangleCustomAudioName') }
  friend_getStealthOpacity(): number { return untranslated('Drawable::friend_getStealthOpacity') }
  friend_getExplicitOpacity(): number { return untranslated('Drawable::friend_getExplicitOpacity') }
  friend_getEffectiveStealthOpacity(): number { return untranslated('Drawable::friend_getEffectiveStealthOpacity') }
  crc(xfer: Xfer | null): void { return untranslated('Drawable::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('Drawable::xfer') }
  loadPostProcess(): void { return untranslated('Drawable::loadPostProcess') }
  xferDrawableModules(xfer: Xfer | null): void { return untranslated('Drawable::xferDrawableModules') }
  startAmbientSound_BodyDamageType_TimeOfDay_Bool(dt: BodyDamageType, tod: TimeOfDay, onlyIfPermanent?: boolean): void { return untranslated('Drawable::startAmbientSound(BodyDamageType, TimeOfDay, Bool)') }
  override asDrawableMeth(): Drawable | null { return untranslated('Drawable::asDrawableMeth') }
  getModuleList(i: ModuleType): Module | null { return untranslated('Drawable::getModuleList') }
  applyPhysicsXform(mtx: Matrix3D | null): void { return untranslated('Drawable::applyPhysicsXform') }
  calcPhysicsXform(info: Drawable_PhysicsXformInfo): boolean { return untranslated('Drawable::calcPhysicsXform') }
  calcPhysicsXformThrust(locomotor: Locomotor | null, info: Drawable_PhysicsXformInfo): void { return untranslated('Drawable::calcPhysicsXformThrust') }
  calcPhysicsXformHoverOrWings(locomotor: Locomotor | null, info: Drawable_PhysicsXformInfo): void { return untranslated('Drawable::calcPhysicsXformHoverOrWings') }
  calcPhysicsXformTreads(locomotor: Locomotor | null, info: Drawable_PhysicsXformInfo): void { return untranslated('Drawable::calcPhysicsXformTreads') }
  calcPhysicsXformWheels(locomotor: Locomotor | null, info: Drawable_PhysicsXformInfo): void { return untranslated('Drawable::calcPhysicsXformWheels') }
  calcPhysicsXformMotorcycle(locomotor: Locomotor | null, info: Drawable_PhysicsXformInfo): void { return untranslated('Drawable::calcPhysicsXformMotorcycle') }
  getAmbientSoundByDamage(dt: BodyDamageType): AudioEventRTS { return untranslated('Drawable::getAmbientSoundByDamage') }
  clearCustomSoundAmbient_bool(restartSound: boolean): void { return untranslated('Drawable::clearCustomSoundAmbient(bool)') }
  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void { return untranslated('Drawable::reactToTransformChange') }
  updateHiddenStatus(): void { return untranslated('Drawable::updateHiddenStatus') }
  static killStaticImages(): void { return untranslated('Drawable::killStaticImages') }
  static friend_lockDirtyStuffForIteration(): void { return untranslated('Drawable::friend_lockDirtyStuffForIteration') }
  static friend_unlockDirtyStuffForIteration(): void { return untranslated('Drawable::friend_unlockDirtyStuffForIteration') }
  clearEmoticon(): void { return untranslated('Drawable::clearEmoticon') }
  setEmoticon(name: string, duration: number): void { return untranslated('Drawable::setEmoticon') }
  drawUIText(): void { return untranslated('Drawable::drawUIText') }
  drawConstructPercent(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawConstructPercent') }
  drawCaption(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawCaption') }
  drawAmmo(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawAmmo') }
  drawContained(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawContained') }
  drawVeterancy(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawVeterancy') }
  drawEmoticon(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawEmoticon') }
  drawHealthBar(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawHealthBar') }
  drawHealing(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawHealing') }
  drawEnthusiastic(healthBarRegin: IRegion2D | null): void { return untranslated('Drawable::drawEnthusiastic') }
  drawBombed(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawBombed') }
  drawDisabled(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawDisabled') }
  drawBattlePlans(healthBarRegion: IRegion2D | null): void { return untranslated('Drawable::drawBattlePlans') }
  drawsAnyUIText(): boolean { return untranslated('Drawable::drawsAnyUIText') }
  static initStaticImages(): void { return untranslated('Drawable::initStaticImages') }
}

export class Drawable_PhysicsXformInfo {
  m_totalPitch: number = 0
  m_totalRoll: number = 0
  m_totalYaw: number = 0
  m_totalZ: number = 0
  constructor() {  }
}

export class StDrawableDirtyStuffLocker {
  constructor() {  }
  destroy(): void { return untranslated('StDrawableDirtyStuffLocker::~StDrawableDirtyStuffLocker') }
}
