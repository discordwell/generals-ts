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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/InGameUI.h. Take this line away when the file is translated.

import { Anim2D, Anim2DTemplate, type Bool, CanAttackResult, CommandButton, Coord2D, Coord3D, DisplayString, Drawable, DrawableID, type FieldParse, GameMessage, GameWindow, ICoord2D, IRegion2D, InGameUI_ActionType, InGameUI_HintType, InGameUI_MouseMode, InGameUI_SelectionRules, type Int, KindOfMaskType, KindOfType, LegalBuildCode, Mouse_MouseCursor, Object, ObjectID, RGBAColorInt, RGBColor, RadiusCursorType, RadiusDecal, RadiusDecalTemplate, Snapshot, SpecialPowerTemplate, SpecialPowerType, SubsystemInterface, ThingTemplate, VideoBuffer, VideoStreamInterface, View, WeaponSlotType, WindowLayout, WorldAnimationOptions, Xfer, blank, format, untranslated } from './all.ts'

export class BuildProgress {
  m_thingTemplate: ThingTemplate | null = null
  m_percentComplete: number = 0
  m_control: GameWindow | null = null
}

export class SuperweaponInfo {
  m_nameDisplayString: DisplayString | null = null
  m_timeDisplayString: DisplayString | null = null
  m_color: number = 0
  m_powerTemplate: SpecialPowerTemplate | null = null
  m_powerName: string = ''
  m_id: ObjectID = 0 as ObjectID
  m_timestamp: number = 0
  m_hiddenByScript: boolean = false
  m_hiddenByScience: boolean = false
  m_ready: boolean = false
  m_evaReadyPlayed: boolean = false
  m_forceUpdateText: boolean = false
  constructor(id: ObjectID, timestamp: number, hiddenByScript: boolean, hiddenByScience: boolean, ready: boolean, evaReadyPlayed: boolean, superweaponNormalFont: string, superweaponNormalPointSize: number, superweaponNormalBold: boolean, c: number, spt: SpecialPowerTemplate | null) { untranslated('SuperweaponInfo::SuperweaponInfo') }
  destroy(): void { return untranslated('SuperweaponInfo::~SuperweaponInfo') }
  getSpecialPowerTemplate(): SpecialPowerTemplate | null { return untranslated('SuperweaponInfo::getSpecialPowerTemplate') }
  setFont(superweaponNormalFont: string, superweaponNormalPointSize: number, superweaponNormalBold: boolean): void { return untranslated('SuperweaponInfo::setFont') }
  setText(name: string, time: string): void { return untranslated('SuperweaponInfo::setText') }
  drawName(x: number, y: number, color: number, dropColor: number): void { return untranslated('SuperweaponInfo::drawName') }
  drawTime(x: number, y: number, color: number, dropColor: number): void { return untranslated('SuperweaponInfo::drawTime') }
  getHeight(): number { return untranslated('SuperweaponInfo::getHeight') }
}

export class PopupMessageData {
  message: string = ''
  x: number = 0
  y: number = 0
  width: number = 0
  textColor: number = 0
  pause: boolean = false
  pauseMusic: boolean = false
  layout: WindowLayout | null = null
  destroy(): void { return untranslated('PopupMessageData::~PopupMessageData') }
}

export class NamedTimerInfo {
  m_timerName: string = ''
  timerText: string = ''
  displayString: DisplayString | null = null
  timestamp: number = 0
  color: number = 0
  isCountdown: boolean = false
  destroy(): void { return untranslated('NamedTimerInfo::~NamedTimerInfo') }
}

export class FloatingTextData {
  m_color: number = 0
  m_text: string = ''
  m_dString: DisplayString | null = null
  m_pos3D: Coord3D = blank(() => new Coord3D())
  m_frameTimeOut: number = 0
  m_frameCount: number = 0
  constructor() {  }
  destroy(): void { return untranslated('FloatingTextData::~FloatingTextData') }
}

export class WorldAnimationData {
  m_anim: Anim2D | null = null
  m_worldPos: Coord3D = blank(() => new Coord3D())
  m_expireFrame: number = 0
  m_options: WorldAnimationOptions = 0 as WorldAnimationOptions
  m_zRisePerSecond: number = 0
  constructor() {  }
  destroy(): void { return untranslated('WorldAnimationData::~WorldAnimationData') }
}

export class InGameUI extends SubsystemInterface implements Snapshot {
  m_superweaponHiddenByScript: boolean = false
  m_inputEnabled: boolean = false
  m_windowLayouts: (WindowLayout | null)[] = []
  m_currentlyPlayingMovie: string = ''
  m_selectedDrawables: (Drawable | null)[] = []
  m_selectedLocalDrawables: (Drawable | null)[] = []
  m_isDragSelecting: boolean = false
  m_dragSelectRegion: IRegion2D = blank(() => new IRegion2D())
  m_displayedMaxWarning: boolean = false
  m_moveHint: (InGameUI_MoveHintStruct)[] = Array.from({ length: 256 }, () => blank(() => new InGameUI_MoveHintStruct()))
  m_nextMoveHint: number = 0
  m_pendingGUICommand: CommandButton | null = null
  m_buildProgress: (BuildProgress)[] = Array.from({ length: 64 }, () => blank(() => new BuildProgress()))
  m_pendingPlaceType: ThingTemplate | null = null
  m_pendingPlaceSourceObjectID: ObjectID = 0 as ObjectID
  m_preventLeftClickDeselectionInAlternateMouseModeForOneClick: boolean = false
  m_placeIcon: Drawable | null = null
  m_placeAnchorInProgress: boolean = false
  m_placeAnchorStart: ICoord2D = blank(() => new ICoord2D())
  m_placeAnchorEnd: ICoord2D = blank(() => new ICoord2D())
  m_selectCount: number = 0
  m_maxSelectCount: number = 0
  m_frameSelectionChanged: number = 0
  m_duringDoubleClickAttackMoveGuardHintTimer: number = 0
  m_duringDoubleClickAttackMoveGuardHintStashedPosition: Coord3D = blank(() => new Coord3D())
  m_videoBuffer: VideoBuffer | null = null
  m_videoStream: VideoStreamInterface | null = null
  m_cameoVideoBuffer: VideoBuffer | null = null
  m_cameoVideoStream: VideoStreamInterface | null = null
  m_uiMessages: (InGameUI_UIMessage)[] = Array.from({ length: 6 }, () => blank(() => new InGameUI_UIMessage()))
  m_superweapons: (Map<string, (SuperweaponInfo | null)[]>)[] = Array.from({ length: 16 }, () => new Map())
  m_superweaponPosition: Coord2D = blank(() => new Coord2D())
  m_superweaponFlashDuration: number = 0
  m_superweaponNormalFont: string = ''
  m_superweaponNormalPointSize: number = 0
  m_superweaponNormalBold: boolean = false
  m_superweaponReadyFont: string = ''
  m_superweaponReadyPointSize: number = 0
  m_superweaponReadyBold: boolean = false
  m_superweaponLastFlashFrame: number = 0
  m_superweaponFlashColor: number = 0
  m_superweaponUsedFlashColor: boolean = false
  m_namedTimers: Map<string, NamedTimerInfo | null> = new Map()
  m_namedTimerPosition: Coord2D = blank(() => new Coord2D())
  m_namedTimerFlashDuration: number = 0
  m_namedTimerLastFlashFrame: number = 0
  m_namedTimerFlashColor: number = 0
  m_namedTimerUsedFlashColor: boolean = false
  m_showNamedTimers: boolean = false
  m_namedTimerNormalFont: string = ''
  m_namedTimerNormalPointSize: number = 0
  m_namedTimerNormalBold: boolean = false
  m_namedTimerNormalColor: number = 0
  m_namedTimerReadyFont: string = ''
  m_namedTimerReadyPointSize: number = 0
  m_namedTimerReadyBold: boolean = false
  m_namedTimerReadyColor: number = 0
  m_drawableCaptionFont: string = ''
  m_drawableCaptionPointSize: number = 0
  m_drawableCaptionBold: boolean = false
  m_drawableCaptionColor: number = 0
  m_tooltipsDisabledUntil: number = 0
  m_militarySubtitle: InGameUI_MilitarySubtitleData | null = null
  m_isScrolling: boolean = false
  m_isSelecting: boolean = false
  m_mouseMode: InGameUI_MouseMode = 0 as InGameUI_MouseMode
  m_mouseModeCursor: number = 0
  m_mousedOverDrawableID: DrawableID = 0 as DrawableID
  m_scrollAmt: Coord2D = blank(() => new Coord2D())
  m_isQuitMenuVisible: boolean = false
  m_messagesOn: boolean = false
  m_messageColor1: number = 0
  m_messageColor2: number = 0
  m_messagePosition: ICoord2D = blank(() => new ICoord2D())
  m_messageFont: string = ''
  m_messagePointSize: number = 0
  m_messageBold: boolean = false
  m_messageDelayMS: number = 0
  m_militaryCaptionColor: RGBAColorInt = blank(() => new RGBAColorInt())
  m_militaryCaptionPosition: ICoord2D = blank(() => new ICoord2D())
  m_militaryCaptionTitleFont: string = ''
  m_militaryCaptionTitlePointSize: number = 0
  m_militaryCaptionTitleBold: boolean = false
  m_militaryCaptionFont: string = ''
  m_militaryCaptionPointSize: number = 0
  m_militaryCaptionBold: boolean = false
  m_militaryCaptionRandomizeTyping: boolean = false
  m_militaryCaptionSpeed: number = 0
  m_radiusCursors: (RadiusDecalTemplate)[] = Array.from({ length: 30 }, () => blank(() => new RadiusDecalTemplate()))
  m_curRadiusCursor: RadiusDecal = blank(() => new RadiusDecal())
  m_curRcType: RadiusCursorType = 0 as RadiusCursorType
  m_floatingTextList: (FloatingTextData | null)[] = []
  m_floatingTextTimeOut: number = 0
  m_floatingTextMoveUpSpeed: number = 0
  m_floatingTextMoveVanishRate: number = 0
  m_popupMessageData: PopupMessageData | null = null
  m_popupMessageColor: number = 0
  m_waypointMode: boolean = false
  m_forceAttackMode: boolean = false
  m_forceMoveToMode: boolean = false
  m_attackMoveToMode: boolean = false
  m_preferSelection: boolean = false
  m_cameraRotatingLeft: boolean = false
  m_cameraRotatingRight: boolean = false
  m_cameraZoomingIn: boolean = false
  m_cameraTrackingDrawable: boolean = false
  m_cameraZoomingOut: boolean = false
  m_drawRMBScrollAnchor: boolean = false
  m_moveRMBScrollAnchor: boolean = false
  m_clientQuiet: boolean = false
  m_worldAnimationList: (WorldAnimationData | null)[] = []
  m_idleWorkers: ((Object | null)[])[] = Array.from({ length: 16 }, () => [])
  m_idleWorkerWin: GameWindow | null = null
  m_currentIdleWorkerDisplay: number = 0
  m_soloNexusSelectedDrawableID: DrawableID = 0 as DrawableID
  static s_fieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('InGameUI::~InGameUI') }
  override init(): void { return untranslated('InGameUI::init') }
  override update(): void { return untranslated('InGameUI::update') }
  override reset(): void { return untranslated('InGameUI::reset') }
  popupMessage(message: string, x: number, y: number, width: number, pause: boolean, pauseMusic: boolean): void { return untranslated('InGameUI::popupMessage') }
  popupMessage_AsciiString_Int_Int_Int_Color_Bool_Bool(message: string, x: number, y: number, width: number, textColor: number, pause: boolean, pauseMusic: boolean): void { return untranslated('InGameUI::popupMessage(const AsciiString &, Int, Int, Int, Color, Bool, Bool)') }
  getPopupMessageData(): PopupMessageData | null { return untranslated('InGameUI::getPopupMessageData') }
  clearPopupMessageData(): void { return untranslated('InGameUI::clearPopupMessageData') }
  messageColor(rgbColor: RGBColor | null, format: string): void { return untranslated('InGameUI::messageColor') }
  message(format: string): void { return untranslated('InGameUI::message') }
  message_AsciiString(stringManagerLabel: string, ...args: (number | string | boolean | null)[]): void { return untranslated('InGameUI::message(AsciiString)') }
  toggleMessages(): void { return untranslated('InGameUI::toggleMessages') }
  isMessagesOn(): boolean { return untranslated('InGameUI::isMessagesOn') }
  freeMessageResources(): void { return untranslated('InGameUI::freeMessageResources') }
  getMessageColor(altColor: boolean): number { return untranslated('InGameUI::getMessageColor') }
  militarySubtitle(label: string, duration: number): void { return untranslated('InGameUI::militarySubtitle') }
  removeMilitarySubtitle(): void { return untranslated('InGameUI::removeMilitarySubtitle') }
  displayCantBuildMessage(lbc: LegalBuildCode): void { return untranslated('InGameUI::displayCantBuildMessage') }
  beginAreaSelectHint(msg: GameMessage | null): void { return untranslated('InGameUI::beginAreaSelectHint') }
  endAreaSelectHint(msg: GameMessage | null): void { return untranslated('InGameUI::endAreaSelectHint') }
  createMoveHint(msg: GameMessage | null): void { return untranslated('InGameUI::createMoveHint') }
  createAttackHint(msg: GameMessage | null): void { return untranslated('InGameUI::createAttackHint') }
  createForceAttackHint(msg: GameMessage | null): void { return untranslated('InGameUI::createForceAttackHint') }
  createMouseoverHint(msg: GameMessage | null): void { return untranslated('InGameUI::createMouseoverHint') }
  createCommandHint(msg: GameMessage | null): void { return untranslated('InGameUI::createCommandHint') }
  createGarrisonHint(msg: GameMessage | null): void { return untranslated('InGameUI::createGarrisonHint') }
  addSuperweapon(playerIndex: number, powerName: string, id: ObjectID, powerTemplate: SpecialPowerTemplate | null): void { return untranslated('InGameUI::addSuperweapon') }
  removeSuperweapon(playerIndex: number, powerName: string, id: ObjectID, powerTemplate: SpecialPowerTemplate | null): boolean { return untranslated('InGameUI::removeSuperweapon') }
  objectChangedTeam(obj: Object | null, oldPlayerIndex: number, newPlayerIndex: number): void { return untranslated('InGameUI::objectChangedTeam') }
  setSuperweaponDisplayEnabledByScript(enable: boolean): void { return untranslated('InGameUI::setSuperweaponDisplayEnabledByScript') }
  getSuperweaponDisplayEnabledByScript(): boolean { return untranslated('InGameUI::getSuperweaponDisplayEnabledByScript') }
  hideObjectSuperweaponDisplayByScript(obj: Object | null): void { return untranslated('InGameUI::hideObjectSuperweaponDisplayByScript') }
  showObjectSuperweaponDisplayByScript(obj: Object | null): void { return untranslated('InGameUI::showObjectSuperweaponDisplayByScript') }
  addNamedTimer(timerName: string, text: string, isCountdown: boolean): void { return untranslated('InGameUI::addNamedTimer') }
  removeNamedTimer(timerName: string): void { return untranslated('InGameUI::removeNamedTimer') }
  showNamedTimerDisplay(show: boolean): void { return untranslated('InGameUI::showNamedTimerDisplay') }
  setScrolling(isScrolling: boolean): void { return untranslated('InGameUI::setScrolling') }
  isScrolling(): boolean { return untranslated('InGameUI::isScrolling') }
  setSelecting(isSelecting: boolean): void { return untranslated('InGameUI::setSelecting') }
  isSelecting(): boolean { return untranslated('InGameUI::isSelecting') }
  setScrollAmount(amt: Coord2D): void { return untranslated('InGameUI::setScrollAmount') }
  getScrollAmount(): Coord2D { return untranslated('InGameUI::getScrollAmount') }
  setGUICommand(command: CommandButton | null): void { return untranslated('InGameUI::setGUICommand') }
  getGUICommand(): CommandButton | null { return untranslated('InGameUI::getGUICommand') }
  placeBuildAvailable(build: ThingTemplate | null, buildDrawable: Drawable | null): void { return untranslated('InGameUI::placeBuildAvailable') }
  getPendingPlaceType(): ThingTemplate | null { return untranslated('InGameUI::getPendingPlaceType') }
  getPendingPlaceSourceObjectID(): ObjectID { return untranslated('InGameUI::getPendingPlaceSourceObjectID') }
  getPreventLeftClickDeselectionInAlternateMouseModeForOneClick(): boolean { return untranslated('InGameUI::getPreventLeftClickDeselectionInAlternateMouseModeForOneClick') }
  setPreventLeftClickDeselectionInAlternateMouseModeForOneClick(set: boolean): void { return untranslated('InGameUI::setPreventLeftClickDeselectionInAlternateMouseModeForOneClick') }
  setPlacementStart(start: ICoord2D | null): void { return untranslated('InGameUI::setPlacementStart') }
  setPlacementEnd(end: ICoord2D | null): void { return untranslated('InGameUI::setPlacementEnd') }
  isPlacementAnchored(): boolean { return untranslated('InGameUI::isPlacementAnchored') }
  getPlacementPoints(start: ICoord2D | null, end: ICoord2D | null): void { return untranslated('InGameUI::getPlacementPoints') }
  getPlacementAngle(): number { return untranslated('InGameUI::getPlacementAngle') }
  selectDrawable(draw: Drawable | null): void { return untranslated('InGameUI::selectDrawable') }
  deselectDrawable(draw: Drawable | null): void { return untranslated('InGameUI::deselectDrawable') }
  deselectAllDrawables(postMsg?: boolean): void { return untranslated('InGameUI::deselectAllDrawables') }
  getSelectCount(): number { return untranslated('InGameUI::getSelectCount') }
  getMaxSelectCount(): number { return untranslated('InGameUI::getMaxSelectCount') }
  getFrameSelectionChanged(): number { return untranslated('InGameUI::getFrameSelectionChanged') }
  getAllSelectedDrawables(): (Drawable | null)[] | null { return untranslated('InGameUI::getAllSelectedDrawables') }
  getAllSelectedLocalDrawables(): (Drawable | null)[] | null { return untranslated('InGameUI::getAllSelectedLocalDrawables') }
  getFirstSelectedDrawable(): Drawable | null { return untranslated('InGameUI::getFirstSelectedDrawable') }
  getSoloNexusSelectedDrawableID(): DrawableID { return untranslated('InGameUI::getSoloNexusSelectedDrawableID') }
  isDrawableSelected(idToCheck: DrawableID): boolean { return untranslated('InGameUI::isDrawableSelected') }
  isAnySelectedKindOf(kindOf: KindOfType): boolean { return untranslated('InGameUI::isAnySelectedKindOf') }
  isAllSelectedKindOf(kindOf: KindOfType): boolean { return untranslated('InGameUI::isAllSelectedKindOf') }
  setRadiusCursor(r: RadiusCursorType, sp: SpecialPowerTemplate | null, wslot: WeaponSlotType): void { return untranslated('InGameUI::setRadiusCursor') }
  setRadiusCursorNone(): void { return untranslated('InGameUI::setRadiusCursorNone') }
  setInputEnabled(enable: boolean): void { return untranslated('InGameUI::setInputEnabled') }
  getInputEnabled(): boolean { return untranslated('InGameUI::getInputEnabled') }
  disregardDrawable(draw: Drawable | null): void { return untranslated('InGameUI::disregardDrawable') }
  preDraw(): void { return untranslated('InGameUI::preDraw') }
  override draw(): void { return untranslated('InGameUI::draw = 0') }
  postDraw(): void { return untranslated('InGameUI::postDraw') }
  playMovie(movieName: string): void { return untranslated('InGameUI::playMovie') }
  stopMovie(): void { return untranslated('InGameUI::stopMovie') }
  videoBuffer(): VideoBuffer | null { return untranslated('InGameUI::videoBuffer') }
  playCameoMovie(movieName: string): void { return untranslated('InGameUI::playCameoMovie') }
  stopCameoMovie(): void { return untranslated('InGameUI::stopCameoMovie') }
  cameoVideoBuffer(): VideoBuffer | null { return untranslated('InGameUI::cameoVideoBuffer') }
  getMousedOverDrawableID(): DrawableID { return untranslated('InGameUI::getMousedOverDrawableID') }
  setQuitMenuVisible(t: boolean): void { return untranslated('InGameUI::setQuitMenuVisible') }
  isQuitMenuVisible(): boolean { return untranslated('InGameUI::isQuitMenuVisible') }
  getFieldParse(): FieldParse | null { return untranslated('InGameUI::getFieldParse') }
  areSelectedObjectsControllable(): boolean { return untranslated('InGameUI::areSelectedObjectsControllable') }
  canSelectedObjectsNonAttackInteractWithObject(objectToInteractWith: Object | null, rule: InGameUI_SelectionRules): boolean { return untranslated('InGameUI::canSelectedObjectsNonAttackInteractWithObject') }
  getCanSelectedObjectsAttack(action: InGameUI_ActionType, objectToInteractWith: Object | null, rule: InGameUI_SelectionRules, additionalChecking?: boolean): CanAttackResult { return untranslated('InGameUI::getCanSelectedObjectsAttack') }
  canSelectedObjectsDoAction(action: InGameUI_ActionType, objectToInteractWith: Object | null, rule: InGameUI_SelectionRules, additionalChecking?: boolean): boolean { return untranslated('InGameUI::canSelectedObjectsDoAction') }
  canSelectedObjectsDoSpecialPower(command: CommandButton | null, objectToInteractWith: Object | null, position: Coord3D | null, rule: InGameUI_SelectionRules, commandOptions: number, ignoreSelObj: Object | null): boolean { return untranslated('InGameUI::canSelectedObjectsDoSpecialPower') }
  canSelectedObjectsEffectivelyUseWeapon(command: CommandButton | null, objectToInteractWith: Object | null, position: Coord3D | null, rule: InGameUI_SelectionRules): boolean { return untranslated('InGameUI::canSelectedObjectsEffectivelyUseWeapon') }
  canSelectedObjectsOverrideSpecialPowerDestination(loc: Coord3D | null, rule: InGameUI_SelectionRules, spType?: SpecialPowerType): boolean { return untranslated('InGameUI::canSelectedObjectsOverrideSpecialPowerDestination') }
  selectUnitsMatchingCurrentSelection(): number { return untranslated('InGameUI::selectUnitsMatchingCurrentSelection') }
  selectMatchingAcrossScreen(): number { return untranslated('InGameUI::selectMatchingAcrossScreen') }
  selectMatchingAcrossMap(): number { return untranslated('InGameUI::selectMatchingAcrossMap') }
  selectMatchingAcrossRegion(region: IRegion2D | null): number { return untranslated('InGameUI::selectMatchingAcrossRegion') }
  selectAllUnitsByType(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): number { return untranslated('InGameUI::selectAllUnitsByType') }
  selectAllUnitsByTypeAcrossScreen(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): number { return untranslated('InGameUI::selectAllUnitsByTypeAcrossScreen') }
  selectAllUnitsByTypeAcrossMap(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): number { return untranslated('InGameUI::selectAllUnitsByTypeAcrossMap') }
  selectAllUnitsByTypeAcrossRegion(region: IRegion2D | null, mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): number { return untranslated('InGameUI::selectAllUnitsByTypeAcrossRegion') }
  buildRegion(anchor: ICoord2D | null, dest: ICoord2D | null, region: IRegion2D | null): void { return untranslated('InGameUI::buildRegion') }
  getDisplayedMaxWarning(): boolean { return untranslated('InGameUI::getDisplayedMaxWarning') }
  setDisplayedMaxWarning(selected: boolean): void { return untranslated('InGameUI::setDisplayedMaxWarning') }
  addFloatingText(text: string, pos: Coord3D | null, color: number): void { return untranslated('InGameUI::addFloatingText') }
  getDrawableCaptionFontName(): string { return untranslated('InGameUI::getDrawableCaptionFontName') }
  getDrawableCaptionPointSize(): number { return untranslated('InGameUI::getDrawableCaptionPointSize') }
  isDrawableCaptionBold(): boolean { return untranslated('InGameUI::isDrawableCaptionBold') }
  getDrawableCaptionColor(): number { return untranslated('InGameUI::getDrawableCaptionColor') }
  shouldMoveRMBScrollAnchor(): boolean { return untranslated('InGameUI::shouldMoveRMBScrollAnchor') }
  isClientQuiet(): boolean { return untranslated('InGameUI::isClientQuiet') }
  isInWaypointMode(): boolean { return untranslated('InGameUI::isInWaypointMode') }
  isInForceAttackMode(): boolean { return untranslated('InGameUI::isInForceAttackMode') }
  isInForceMoveToMode(): boolean { return untranslated('InGameUI::isInForceMoveToMode') }
  isInPreferSelectionMode(): boolean { return untranslated('InGameUI::isInPreferSelectionMode') }
  setClientQuiet(enabled: boolean): void { return untranslated('InGameUI::setClientQuiet') }
  setWaypointMode(enabled: boolean): void { return untranslated('InGameUI::setWaypointMode') }
  setForceMoveMode(enabled: boolean): void { return untranslated('InGameUI::setForceMoveMode') }
  setForceAttackMode(enabled: boolean): void { return untranslated('InGameUI::setForceAttackMode') }
  setPreferSelectionMode(enabled: boolean): void { return untranslated('InGameUI::setPreferSelectionMode') }
  toggleAttackMoveToMode(): void { return untranslated('InGameUI::toggleAttackMoveToMode') }
  isInAttackMoveToMode(): boolean { return untranslated('InGameUI::isInAttackMoveToMode') }
  clearAttackMoveToMode(): void { return untranslated('InGameUI::clearAttackMoveToMode') }
  setCameraRotateLeft(set: boolean): void { return untranslated('InGameUI::setCameraRotateLeft') }
  setCameraRotateRight(set: boolean): void { return untranslated('InGameUI::setCameraRotateRight') }
  setCameraZoomIn(set: boolean): void { return untranslated('InGameUI::setCameraZoomIn') }
  setCameraZoomOut(set: boolean): void { return untranslated('InGameUI::setCameraZoomOut') }
  setCameraTrackingDrawable(set: boolean): void { return untranslated('InGameUI::setCameraTrackingDrawable') }
  isCameraRotatingLeft(): boolean { return untranslated('InGameUI::isCameraRotatingLeft') }
  isCameraRotatingRight(): boolean { return untranslated('InGameUI::isCameraRotatingRight') }
  isCameraZoomingIn(): boolean { return untranslated('InGameUI::isCameraZoomingIn') }
  isCameraZoomingOut(): boolean { return untranslated('InGameUI::isCameraZoomingOut') }
  isCameraTrackingDrawable(): boolean { return untranslated('InGameUI::isCameraTrackingDrawable') }
  resetCamera(): void { return untranslated('InGameUI::resetCamera') }
  addIdleWorker(obj: Object | null): void { return untranslated('InGameUI::addIdleWorker') }
  removeIdleWorker(obj: Object | null, playerNumber: number): void { return untranslated('InGameUI::removeIdleWorker') }
  selectNextIdleWorker(): void { return untranslated('InGameUI::selectNextIdleWorker') }
  recreateControlBar(): void { return untranslated('InGameUI::recreateControlBar') }
  disableTooltipsUntil(frameNum: number): void { return untranslated('InGameUI::disableTooltipsUntil') }
  clearTooltipsDisabled(): void { return untranslated('InGameUI::clearTooltipsDisabled') }
  areTooltipsDisabled(): boolean { return untranslated('InGameUI::areTooltipsDisabled') }
  getDrawRMBScrollAnchor(): boolean { return untranslated('InGameUI::getDrawRMBScrollAnchor') }
  getMoveRMBScrollAnchor(): boolean { return untranslated('InGameUI::getMoveRMBScrollAnchor') }
  setDrawRMBScrollAnchor(b: boolean): void { return untranslated('InGameUI::setDrawRMBScrollAnchor') }
  setMoveRMBScrollAnchor(b: boolean): void { return untranslated('InGameUI::setMoveRMBScrollAnchor') }
  getIdleWorkerCount(): number { return untranslated('InGameUI::getIdleWorkerCount') }
  findIdleWorker(obj: Object | null): Object | null { return untranslated('InGameUI::findIdleWorker') }
  showIdleWorkerLayout(): void { return untranslated('InGameUI::showIdleWorkerLayout') }
  hideIdleWorkerLayout(): void { return untranslated('InGameUI::hideIdleWorkerLayout') }
  updateIdleWorker(): void { return untranslated('InGameUI::updateIdleWorker') }
  resetIdleWorker(): void { return untranslated('InGameUI::resetIdleWorker') }
  registerWindowLayout(layout: WindowLayout | null): void { return untranslated('InGameUI::registerWindowLayout') }
  unregisterWindowLayout(layout: WindowLayout | null): void { return untranslated('InGameUI::unregisterWindowLayout') }
  triggerDoubleClickAttackMoveGuardHint(): void { return untranslated('InGameUI::triggerDoubleClickAttackMoveGuardHint') }
  addWorldAnimation(animTemplate: Anim2DTemplate | null, pos: Coord3D | null, options: WorldAnimationOptions, durationInSeconds: number, zRisePerSecond: number): void { return untranslated('InGameUI::addWorldAnimation') }
  crc(xfer: Xfer | null): void { return untranslated('InGameUI::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('InGameUI::xfer') }
  loadPostProcess(): void { return untranslated('InGameUI::loadPostProcess') }
  destroyPlacementIcons(): void { return untranslated('InGameUI::destroyPlacementIcons') }
  handleBuildPlacements(): void { return untranslated('InGameUI::handleBuildPlacements') }
  handleRadiusCursor(): void { return untranslated('InGameUI::handleRadiusCursor') }
  incrementSelectCount(): void { return untranslated('InGameUI::incrementSelectCount') }
  decrementSelectCount(): void { return untranslated('InGameUI::decrementSelectCount') }
  createView(): View | null { return untranslated('InGameUI::createView = 0') }
  evaluateSoloNexus(newlyAddedDrawable?: Drawable | null): void { return untranslated('InGameUI::evaluateSoloNexus') }
  expireHint(type: InGameUI_HintType, hintIndex: number): void { return untranslated('InGameUI::expireHint') }
  createControlBar(): void { return untranslated('InGameUI::createControlBar') }
  createReplayControl(): void { return untranslated('InGameUI::createReplayControl') }
  setMouseCursor(c: Mouse_MouseCursor): void { return untranslated('InGameUI::setMouseCursor') }
  addMessageText(formattedMessage: string, rgbColor?: RGBColor | null): void { return untranslated('InGameUI::addMessageText') }
  removeMessageAtIndex(i: number): void { return untranslated('InGameUI::removeMessageAtIndex') }
  updateFloatingText(): void { return untranslated('InGameUI::updateFloatingText') }
  drawFloatingText(): void { return untranslated('InGameUI::drawFloatingText') }
  clearFloatingText(): void { return untranslated('InGameUI::clearFloatingText') }
  clearWorldAnimations(): void { return untranslated('InGameUI::clearWorldAnimations') }
  updateAndDrawWorldAnimations(): void { return untranslated('InGameUI::updateAndDrawWorldAnimations') }
  findSWInfo(playerIndex: number, powerName: string, id: ObjectID, powerTemplate: SpecialPowerTemplate | null): SuperweaponInfo | null { return untranslated('InGameUI::findSWInfo') }
}

export class InGameUI_MoveHintStruct {
  pos: Coord3D = blank(() => new Coord3D())
  sourceID: number = 0
  frame: number = 0
}

export class InGameUI_UIMessage {
  fullText: string = ''
  displayString: DisplayString | null = null
  timestamp: number = 0
  color: number = 0
}

export class InGameUI_MilitarySubtitleData {
  subtitle: string = ''
  index: number = 0
  position: ICoord2D = blank(() => new ICoord2D())
  displayStrings: (DisplayString | null)[] = Array.from({ length: 4 }, () => null)
  currentDisplayString: number = 0
  lifetime: number = 0
  blockDrawn: boolean = false
  blockBeginFrame: number = 0
  blockPos: ICoord2D = blank(() => new ICoord2D())
  incrementOnFrame: number = 0
  color: number = 0
}
