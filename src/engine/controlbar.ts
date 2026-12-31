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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/ControlBar.h. Take this line away when the file is translated.

import { AnimateWindowManager, type AudioEventRTS, CBCommandStatus, CommandAvailability, CommandButtonMappedBorderType, CommandOption, CommandSourceType, ControlBarContext, ControlBarSchemeManager, ControlBarStages, Coord3D, DisplayString, Drawable, DrawableID, type FieldParse, G, GUICommandType, GadgetGameMessage, GameWindow, GameWindowTransitionsHandler, ICoord2D, INI, INILoadType, IRegion2D, Image, Object, ObjectID, Overridable, Player, PlayerTemplate, ProductionType, RadiusCursorType, type Ref, Relationship, ScienceType, SpecialPowerTemplate, SubsystemInterface, ThingTemplate, TimeOfDay, type UpgradeTemplate, WeaponSlotType, WindowLayout, WindowVideoManager, blank, untranslated } from './all.ts'

export const COMMAND_OPTION_NEED_OBJECT_TARGET = CommandOption.NEED_TARGET_ENEMY_OBJECT | CommandOption.NEED_TARGET_NEUTRAL_OBJECT | CommandOption.NEED_TARGET_ALLY_OBJECT

export class CommandButton extends Overridable {
  static s_commandButtonFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_name: string = ''
  m_command: GUICommandType = 0 as GUICommandType
  m_next: CommandButton | null = null
  m_options: number = 0
  m_thingTemplate: ThingTemplate | null = null
  m_upgradeTemplate: UpgradeTemplate | null = null
  m_specialPower: SpecialPowerTemplate | null = null
  m_radiusCursor: RadiusCursorType = 0 as RadiusCursorType
  m_cursorName: string = ''
  m_invalidCursorName: string = ''
  m_textLabel: string = ''
  m_descriptionLabel: string = ''
  m_purchasedLabel: string = ''
  m_conflictingLabel: string = ''
  m_weaponSlot: WeaponSlotType = 0 as WeaponSlotType
  m_maxShotsToFire: number = 0
  m_science: (ScienceType)[] = []
  m_commandButtonBorder: CommandButtonMappedBorderType = 0 as CommandButtonMappedBorderType
  m_buttonImageName: string = ''
  m_window: GameWindow | null = null
  m_unitSpecificSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_buttonImage: Image | null = null
  m_flashCount: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Overridable>));  }
  override destroy(): void { return untranslated('CommandButton::~CommandButton') }
  getFieldParse(): readonly FieldParse<CommandButton>[] { return untranslated('CommandButton::getFieldParse') }
  static parseCommand(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('CommandButton::parseCommand') }
  isContextCommand(): boolean { return untranslated('CommandButton::isContextCommand') }
  isValidRelationshipTarget(r: Relationship): boolean { return untranslated('CommandButton::isValidRelationshipTarget') }
  isValidObjectTarget(sourcePlayer: Player | null, targetObj: Object | null): boolean { return untranslated('CommandButton::isValidObjectTarget') }
  isValidObjectTarget_Object_Object(sourceObj: Object | null, targetObj: Object | null): boolean { return untranslated('CommandButton::isValidObjectTarget(const Object *, const Object *)') }
  isValidObjectTarget_Drawable_Drawable(source: Drawable | null, target: Drawable | null): boolean { return untranslated('CommandButton::isValidObjectTarget(const Drawable *, const Drawable *)') }
  isValidToUseOn(sourceObj: Object | null, targetObj: Object | null, targetLocation: Coord3D | null, commandSource: CommandSourceType): boolean { return untranslated('CommandButton::isValidToUseOn') }
  isReady(sourceObj: Object | null): boolean { return untranslated('CommandButton::isReady') }
  getName(): string { return untranslated('CommandButton::getName') }
  getCursorName(): string { return untranslated('CommandButton::getCursorName') }
  getInvalidCursorName(): string { return untranslated('CommandButton::getInvalidCursorName') }
  getTextLabel(): string { return untranslated('CommandButton::getTextLabel') }
  getDescriptionLabel(): string { return untranslated('CommandButton::getDescriptionLabel') }
  getPurchasedLabel(): string { return untranslated('CommandButton::getPurchasedLabel') }
  getConflictingLabel(): string { return untranslated('CommandButton::getConflictingLabel') }
  getUnitSpecificSound(): AudioEventRTS | null { return untranslated('CommandButton::getUnitSpecificSound') }
  getCommandType(): GUICommandType { return untranslated('CommandButton::getCommandType') }
  getOptions(): number { return untranslated('CommandButton::getOptions') }
  getThingTemplate(): ThingTemplate | null { return untranslated('CommandButton::getThingTemplate') }
  getUpgradeTemplate(): UpgradeTemplate | null { return untranslated('CommandButton::getUpgradeTemplate') }
  getSpecialPowerTemplate(): SpecialPowerTemplate | null { return untranslated('CommandButton::getSpecialPowerTemplate') }
  getRadiusCursorType(): RadiusCursorType { return untranslated('CommandButton::getRadiusCursorType') }
  getWeaponSlot(): WeaponSlotType { return untranslated('CommandButton::getWeaponSlot') }
  getMaxShotsToFire(): number { return untranslated('CommandButton::getMaxShotsToFire') }
  getScienceVec(): (ScienceType)[] { return untranslated('CommandButton::getScienceVec') }
  getCommandButtonMappedBorderType(): CommandButtonMappedBorderType { return untranslated('CommandButton::getCommandButtonMappedBorderType') }
  getButtonImage(): Image | null { return untranslated('CommandButton::getButtonImage') }
  cacheButtonImage(): void { return untranslated('CommandButton::cacheButtonImage') }
  getWindow(): GameWindow | null { return untranslated('CommandButton::getWindow') }
  getFlashCount(): number { return untranslated('CommandButton::getFlashCount') }
  getNext(): CommandButton | null { return untranslated('CommandButton::getNext') }
  setName(n: string): void { return untranslated('CommandButton::setName') }
  setButtonImage(image: Image | null): void { return untranslated('CommandButton::setButtonImage') }
  copyImagesFrom(button: CommandButton | null, markUIDirtyIfChanged: boolean): void { return untranslated('CommandButton::copyImagesFrom') }
  copyButtonTextFrom(button: CommandButton | null, shortcutButton: boolean, markUIDirtyIfChanged: boolean): void { return untranslated('CommandButton::copyButtonTextFrom') }
  setFlashCount(c: number): void { return untranslated('CommandButton::setFlashCount') }
  friend_addToList(list: CommandButton | null): void { return untranslated('CommandButton::friend_addToList') }
  friend_getNext(): CommandButton | null { return untranslated('CommandButton::friend_getNext') }
}

export class CommandSet extends Overridable {
  static m_commandSetFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_name: string = ''
  m_command: (CommandButton | null)[] = Array.from({ length: 18 }, () => null)
  m_next: CommandSet | null = null
  constructor(name: string) { super(...([] as unknown as ConstructorParameters<typeof Overridable>)); untranslated('CommandSet::CommandSet') }
  override destroy(): void { return untranslated('CommandSet::~CommandSet') }
  getName(): string { return untranslated('CommandSet::getName') }
  getCommandButton(i: number): CommandButton | null { return untranslated('CommandSet::getCommandButton') }
  friend_getNext(): CommandSet | null { return untranslated('CommandSet::friend_getNext') }
  friend_getFieldParse(): FieldParse | null { return untranslated('CommandSet::friend_getFieldParse') }
  friend_addToList(listHead: CommandSet | null): void { return untranslated('CommandSet::friend_addToList') }
  static parseCommandButton(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('CommandSet::parseCommandButton') }
}

export class SideSelectWindowData {
  sideWindow: GameWindow | null = null
  m_animWindowWin: GameWindow | null = null
  generalSpeak: AudioEventRTS | null = null
  m_pTemplate: PlayerTemplate | null = null
  m_gereralsNameWin: GameWindow | null = null
  m_sideNameWin: GameWindow | null = null
  m_upgradeLabel1Win: GameWindow | null = null
  m_upgradeLabel2Win: GameWindow | null = null
  m_upgradeLabel3Win: GameWindow | null = null
  m_upgradeLabel4Win: GameWindow | null = null
  m_upgradeImage1Win: GameWindow | null = null
  m_upgradeImage2Win: GameWindow | null = null
  m_upgradeImage3Win: GameWindow | null = null
  m_upgradeImage4Win: GameWindow | null = null
  m_upgradeImage1: Image | null = null
  m_upgradeImage2: Image | null = null
  m_upgradeImage3: Image | null = null
  m_upgradeImage4: Image | null = null
  m_leftLineFromButton: IRegion2D = blank(() => new IRegion2D())
  m_rightLineFromButton: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine1a: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine2a: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine3a: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine4a: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine1: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine2: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine3: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine4: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine1MidReg: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine2MidReg: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine3MidReg: IRegion2D = blank(() => new IRegion2D())
  m_upgradeLine4MidReg: IRegion2D = blank(() => new IRegion2D())
  m_upgrade1Clip: IRegion2D = blank(() => new IRegion2D())
  m_upgrade2Clip: IRegion2D = blank(() => new IRegion2D())
  m_upgrade3Clip: IRegion2D = blank(() => new IRegion2D())
  m_upgrade4Clip: IRegion2D = blank(() => new IRegion2D())
  m_currColor: number = 0
  m_line1End: ICoord2D = blank(() => new ICoord2D())
  m_line2End: ICoord2D = blank(() => new ICoord2D())
  m_upgradeLine1Mid: ICoord2D = blank(() => new ICoord2D())
  m_upgradeLine2Mid: ICoord2D = blank(() => new ICoord2D())
  m_upgradeLine3Mid: ICoord2D = blank(() => new ICoord2D())
  m_upgradeLine4Mid: ICoord2D = blank(() => new ICoord2D())
  m_upgradeLine1End: ICoord2D = blank(() => new ICoord2D())
  m_upgradeLine2End: ICoord2D = blank(() => new ICoord2D())
  m_upgradeLine3End: ICoord2D = blank(() => new ICoord2D())
  m_upgradeLine4End: ICoord2D = blank(() => new ICoord2D())
  m_upgradeImagePos1: ICoord2D = blank(() => new ICoord2D())
  m_upgradeImagePos2: ICoord2D = blank(() => new ICoord2D())
  m_upgradeImagePos3: ICoord2D = blank(() => new ICoord2D())
  m_upgradeImagePos4: ICoord2D = blank(() => new ICoord2D())
  m_upgradeImageSize: ICoord2D = blank(() => new ICoord2D())
  m_state: number = 0
  m_lastTime: number = 0
  m_startTime: number = 0
  constructor() {  }
  destroy(): void { return untranslated('SideSelectWindowData::~SideSelectWindowData') }
  init(science: ScienceType, control: GameWindow | null): void { return untranslated('SideSelectWindowData::init') }
  reset(): void { return untranslated('SideSelectWindowData::reset') }
  update(): void { return untranslated('SideSelectWindowData::update') }
  draw(): void { return untranslated('SideSelectWindowData::draw') }
}

export class ControlBar_ContainEntry {
  control: GameWindow | null = null
  objectID: ObjectID = 0 as ObjectID
}

export class ControlBar extends SubsystemInterface {
  m_videoManager: WindowVideoManager | null = null
  m_animateWindowManager: AnimateWindowManager | null = null
  m_animateWindowManagerForGenShortcuts: AnimateWindowManager | null = null
  m_generalsScreenAnimate: AnimateWindowManager | null = null
  m_defaultControlBarPosition: ICoord2D = blank(() => new ICoord2D())
  m_currentControlBarStage: ControlBarStages = 0 as ControlBarStages
  m_UIDirty: boolean = false
  m_commandButtons: CommandButton | null = null
  m_commandSets: CommandSet | null = null
  m_controlBarSchemeManager: ControlBarSchemeManager | null = null
  m_contextParent: (GameWindow | null)[] = Array.from({ length: 9 }, () => null)
  m_currentSelectedDrawable: Drawable | null = null
  m_currContext: ControlBarContext = 0 as ControlBarContext
  m_rallyPointDrawableID: DrawableID = 0 as DrawableID
  m_displayedConstructPercent: number = 0
  m_displayedOCLTimerSeconds: number = 0
  m_displayedQueueCount: number = 0
  m_lastRecordedInventoryCount: number = 0
  m_rightHUDWindow: GameWindow | null = null
  m_rightHUDCameoWindow: GameWindow | null = null
  m_rightHUDUpgradeCameos: (GameWindow | null)[] = Array.from({ length: 5 }, () => null)
  m_rightHUDUnitSelectParent: GameWindow | null = null
  m_communicatorButton: GameWindow | null = null
  m_scienceLayout: WindowLayout | null = null
  m_sciencePurchaseWindowsRank1: (GameWindow | null)[] = Array.from({ length: 4 }, () => null)
  m_sciencePurchaseWindowsRank3: (GameWindow | null)[] = Array.from({ length: 15 }, () => null)
  m_sciencePurchaseWindowsRank8: (GameWindow | null)[] = Array.from({ length: 4 }, () => null)
  m_specialPowerShortcutButtons: (GameWindow | null)[] = Array.from({ length: 11 }, () => null)
  m_specialPowerShortcutButtonParents: (GameWindow | null)[] = Array.from({ length: 11 }, () => null)
  m_shortcutDisplayStrings: (DisplayString | null)[] = Array.from({ length: 11 }, () => null)
  m_currentlyUsedSpecialPowersButtons: number = 0
  m_specialPowerLayout: WindowLayout | null = null
  m_specialPowerShortcutParent: GameWindow | null = null
  m_commandWindows: (GameWindow | null)[] = Array.from({ length: 18 }, () => null)
  m_commonCommands: (CommandButton | null)[] = Array.from({ length: 18 }, () => null)
  static m_containData: (ControlBar_ContainEntry)[] = Array.from({ length: 18 }, () => blank(() => new ControlBar_ContainEntry()))
  m_queueData: (ControlBar_QueueEntry)[] = Array.from({ length: 9 }, () => blank(() => new ControlBar_QueueEntry()))
  m_flash: boolean = false
  m_sideSelectAnimateDown: boolean = false
  m_animateDownWin1Size: ICoord2D = blank(() => new ICoord2D())
  m_animateDownWin2Size: ICoord2D = blank(() => new ICoord2D())
  m_animateDownWin1Pos: ICoord2D = blank(() => new ICoord2D())
  m_animateDownWin2Pos: ICoord2D = blank(() => new ICoord2D())
  m_animateDownWindow: GameWindow | null = null
  m_animTime: number = 0
  m_buildUpClockColor: number = 0
  m_isObserverCommandBar: boolean = false
  m_observerLookAtPlayer: Player | null = null
  m_buildToolTipLayout: WindowLayout | null = null
  m_showBuildToolTipLayout: boolean = false
  m_commandButtonBorderBuildColor: number = 0
  m_commandButtonBorderActionColor: number = 0
  m_commandButtonBorderUpgradeColor: number = 0
  m_commandButtonBorderSystemColor: number = 0
  m_commandBarBorderColor: number = 0
  m_genStarOn: Image | null = null
  m_genStarOff: Image | null = null
  m_toggleButtonUpIn: Image | null = null
  m_toggleButtonUpOn: Image | null = null
  m_toggleButtonUpPushed: Image | null = null
  m_toggleButtonDownIn: Image | null = null
  m_toggleButtonDownOn: Image | null = null
  m_toggleButtonDownPushed: Image | null = null
  m_transitionHandler: GameWindowTransitionsHandler | null = null
  m_genArrow: Image | null = null
  static m_rankVeteranIcon: Image | null = null
  static m_rankEliteIcon: Image | null = null
  static m_rankHeroicIcon: Image | null = null
  m_generalButtonEnable: Image | null = null
  m_generalButtonHighlight: Image | null = null
  m_genStarFlash: boolean = false
  m_lastFlashedAtPointValue: number = 0
  m_controlBarForegroundMarkerPos: ICoord2D = blank(() => new ICoord2D())
  m_controlBarBackgroundMarkerPos: ICoord2D = blank(() => new ICoord2D())
  m_radarAttackGlowOn: boolean = false
  m_remainingRadarAttackGlowFrames: number = 0
  m_radarAttackGlowWindow: GameWindow | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('ControlBar::~ControlBar') }
  override init(): void { return untranslated('ControlBar::init') }
  override reset(): void { return untranslated('ControlBar::reset') }
  override update(): void { return untranslated('ControlBar::update') }
  markUIDirty(): void { return untranslated('ControlBar::markUIDirty') }
  onDrawableSelected(draw: Drawable | null): void { return untranslated('ControlBar::onDrawableSelected') }
  onDrawableDeselected(draw: Drawable | null): void { return untranslated('ControlBar::onDrawableDeselected') }
  onPlayerRankChanged(p: Player | null): void { return untranslated('ControlBar::onPlayerRankChanged') }
  onPlayerSciencePurchasePointsChanged(p: Player | null): void { return untranslated('ControlBar::onPlayerSciencePurchasePointsChanged') }
  processContextSensitiveButtonClick(button: GameWindow | null, gadgetMessage: GadgetGameMessage): CBCommandStatus { return untranslated('ControlBar::processContextSensitiveButtonClick') }
  processContextSensitiveButtonTransition(button: GameWindow | null, gadgetMessage: GadgetGameMessage): CBCommandStatus { return untranslated('ControlBar::processContextSensitiveButtonTransition') }
  isDrivingContextUI(draw: Drawable | null): boolean { return untranslated('ControlBar::isDrivingContextUI') }
  findCommandButton(name: string): CommandButton | null { return untranslated('ControlBar::findCommandButton') }
  findCommandSet(name: string): CommandSet | null { return untranslated('ControlBar::findCommandSet') }
  showPurchaseScience(): void { return untranslated('ControlBar::showPurchaseScience') }
  hidePurchaseScience(): void { return untranslated('ControlBar::hidePurchaseScience') }
  togglePurchaseScience(): void { return untranslated('ControlBar::togglePurchaseScience') }
  showSpecialPowerShortcut(): void { return untranslated('ControlBar::showSpecialPowerShortcut') }
  hideSpecialPowerShortcut(): void { return untranslated('ControlBar::hideSpecialPowerShortcut') }
  animateSpecialPowerShortcut(isOn: boolean): void { return untranslated('ControlBar::animateSpecialPowerShortcut') }
  getControlBarSchemeManager(): ControlBarSchemeManager | null { return untranslated('ControlBar::getControlBarSchemeManager') }
  setControlBarSchemeByPlayer(p: Player | null): void { return untranslated('ControlBar::setControlBarSchemeByPlayer') }
  setControlBarSchemeByName(name: string): void { return untranslated('ControlBar::setControlBarSchemeByName') }
  setControlBarSchemeByPlayerTemplate(pt: PlayerTemplate | null): void { return untranslated('ControlBar::setControlBarSchemeByPlayerTemplate') }
  updateBuildQueueDisabledImages(image: Image | null): void { return untranslated('ControlBar::updateBuildQueueDisabledImages') }
  updateRightHUDImage(image: Image | null): void { return untranslated('ControlBar::updateRightHUDImage') }
  updateCommandMarkerImage(image: Image | null): void { return untranslated('ControlBar::updateCommandMarkerImage') }
  updateSlotExitImage(image: Image | null): void { return untranslated('ControlBar::updateSlotExitImage') }
  updateUpDownImages(toggleButtonUpIn: Image | null, toggleButtonUpOn: Image | null, toggleButtonUpPushed: Image | null, toggleButtonDownIn: Image | null, toggleButtonDownOn: Image | null, toggleButtonDownPushed: Image | null, generalButtonEnable: Image | null, generalButtonHighlight: Image | null): void { return untranslated('ControlBar::updateUpDownImages') }
  preloadAssets(timeOfDay: TimeOfDay): void { return untranslated('ControlBar::preloadAssets') }
  updateBuildUpClockColor(color: number): void { return untranslated('ControlBar::updateBuildUpClockColor') }
  updatePurchaseScience(): void { return untranslated('ControlBar::updatePurchaseScience') }
  initObserverControls(): void { return untranslated('ControlBar::initObserverControls') }
  setObserverLookAtPlayer(p: Player | null): void { return untranslated('ControlBar::setObserverLookAtPlayer') }
  getObserverLookAtPlayer(): Player | null { return untranslated('ControlBar::getObserverLookAtPlayer') }
  populateObserverInfoWindow(): void { return untranslated('ControlBar::populateObserverInfoWindow') }
  populateObserverList(): void { return untranslated('ControlBar::populateObserverList') }
  isObserverControlBarOn(): boolean { return untranslated('ControlBar::isObserverControlBarOn') }
  switchControlBarStage(stage: ControlBarStages): void { return untranslated('ControlBar::switchControlBarStage') }
  toggleControlBarStage(): void { return untranslated('ControlBar::toggleControlBarStage') }
  getStarImage(): Image | null { return untranslated('ControlBar::getStarImage') }
  getBorderColor(): number { return untranslated('ControlBar::getBorderColor') }
  updateBorderColor(color: number): void { return untranslated('ControlBar::updateBorderColor') }
  setControlCommand(button: GameWindow | null, commandButton: CommandButton | null): void { return untranslated('ControlBar::setControlCommand') }
  getForegroundMarkerPos(x: Ref<number> | null, y: Ref<number> | null): void { return untranslated('ControlBar::getForegroundMarkerPos') }
  getBackgroundMarkerPos(x: Ref<number> | null, y: Ref<number> | null): void { return untranslated('ControlBar::getBackgroundMarkerPos') }
  static parseCommandSetDefinition(ini: INI | null): void { return untranslated('ControlBar::parseCommandSetDefinition') }
  /** Parse a command button. Translated from INICommandButton.cpp. */
  static parseCommandButtonDefinition(ini: INI): void {
    // read the name
    const name = ini.getNextToken()

    // find existing item if present
    let button = G.TheControlBar!.findNonConstCommandButton(name)
    if (button === null) {
      // allocate a new item
      button = G.TheControlBar!.newCommandButton(name)
      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
        button!.markAsOverride()
      }
    } else if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
      button = G.TheControlBar!.newCommandButtonOverride(button)
    }

    // parse the ini definition
    ini.initFromINI(button, button!.getFieldParse())

    // What comes next in the C++ only warns the maker of a file whose button has a special power without NEED_SPECIAL_POWER_SCIENCE, or the other way round.
  }
  drawTransitionHandler(): void { return untranslated('ControlBar::drawTransitionHandler') }
  getArrowImage(): Image | null { return untranslated('ControlBar::getArrowImage') }
  setArrowImage(arrowImage: Image | null): void { return untranslated('ControlBar::setArrowImage') }
  initSpecialPowershortcutBar(player: Player | null): void { return untranslated('ControlBar::initSpecialPowershortcutBar') }
  triggerRadarAttackGlow(): void { return untranslated('ControlBar::triggerRadarAttackGlow') }
  drawSpecialPowerShortcutMultiplierText(): void { return untranslated('ControlBar::drawSpecialPowerShortcutMultiplierText') }
  hasAnyShortcutSelection(): boolean { return untranslated('ControlBar::hasAnyShortcutSelection') }
  updateRadarAttackGlow(): void { return untranslated('ControlBar::updateRadarAttackGlow') }
  setDefaultControlBarConfig(): void { return untranslated('ControlBar::setDefaultControlBarConfig') }
  setSquishedControlBarConfig(): void { return untranslated('ControlBar::setSquishedControlBarConfig') }
  setLowControlBarConfig(): void { return untranslated('ControlBar::setLowControlBarConfig') }
  setHiddenControlBar(): void { return untranslated('ControlBar::setHiddenControlBar') }
  findNonConstCommandButton(name: string): CommandButton | null { return untranslated('ControlBar::findNonConstCommandButton') }
  newCommandButton(name: string): CommandButton | null { return untranslated('ControlBar::newCommandButton') }
  newCommandButtonOverride(buttonToOverride: CommandButton | null): CommandButton | null { return untranslated('ControlBar::newCommandButtonOverride') }
  newCommandSet(name: string): CommandSet | null { return untranslated('ControlBar::newCommandSet') }
  newCommandSetOverride(setToOverride: CommandSet | null): CommandSet | null { return untranslated('ControlBar::newCommandSetOverride') }
  evaluateContextUI(): void { return untranslated('ControlBar::evaluateContextUI') }
  addCommonCommands(draw: Drawable | null, firstDrawable: boolean): void { return untranslated('ControlBar::addCommonCommands') }
  switchToContext(context: ControlBarContext, draw: Drawable | null): void { return untranslated('ControlBar::switchToContext') }
  setControlCommand_AsciiString_GameWindow_CommandButton(buttonWindowName: string, parent: GameWindow | null, commandButton: CommandButton | null): void { return untranslated('ControlBar::setControlCommand(const AsciiString &, GameWindow *, const CommandButton *)') }
  setPortraitByImage(image: Image | null): void { return untranslated('ControlBar::setPortraitByImage') }
  setPortraitByObject(obj: Object | null): void { return untranslated('ControlBar::setPortraitByObject') }
  showRallyPoint(loc: Coord3D | null): void { return untranslated('ControlBar::showRallyPoint') }
  postProcessCommands(): void { return untranslated('ControlBar::postProcessCommands') }
  resetCommonCommandData(): void { return untranslated('ControlBar::resetCommonCommandData') }
  resetContainData(): void { return untranslated('ControlBar::resetContainData') }
  resetBuildQueueData(): void { return untranslated('ControlBar::resetBuildQueueData') }
  static populateButtonProc(obj: Object | null, userData: void | null): void { return untranslated('ControlBar::populateButtonProc') }
  populatePurchaseScience(player: Player | null): void { return untranslated('ControlBar::populatePurchaseScience') }
  populateCommand(obj: Object | null): void { return untranslated('ControlBar::populateCommand') }
  populateMultiSelect(): void { return untranslated('ControlBar::populateMultiSelect') }
  populateBuildQueue(producer: Object | null): void { return untranslated('ControlBar::populateBuildQueue') }
  populateStructureInventory(building: Object | null): void { return untranslated('ControlBar::populateStructureInventory') }
  populateBeacon(beacon: Object | null): void { return untranslated('ControlBar::populateBeacon') }
  populateUnderConstruction(objectUnderConstruction: Object | null): void { return untranslated('ControlBar::populateUnderConstruction') }
  populateOCLTimer(creatorObject: Object | null): void { return untranslated('ControlBar::populateOCLTimer') }
  doTransportInventoryUI(transport: Object | null, commandSet: CommandSet | null): void { return untranslated('ControlBar::doTransportInventoryUI') }
  static populateInvDataCallback(obj: Object | null, userData: void | null): void { return untranslated('ControlBar::populateInvDataCallback') }
  getCommandAvailability(command: CommandButton | null, obj: Object | null, win: GameWindow | null, applyToWin?: GameWindow | null, forceDisabledEvaluation?: boolean): CommandAvailability { return untranslated('ControlBar::getCommandAvailability') }
  updateContextMultiSelect(): void { return untranslated('ControlBar::updateContextMultiSelect') }
  updateContextPurchaseScience(): void { return untranslated('ControlBar::updateContextPurchaseScience') }
  updateContextCommand(): void { return untranslated('ControlBar::updateContextCommand') }
  updateContextStructureInventory(): void { return untranslated('ControlBar::updateContextStructureInventory') }
  updateContextBeacon(): void { return untranslated('ControlBar::updateContextBeacon') }
  updateContextUnderConstruction(): void { return untranslated('ControlBar::updateContextUnderConstruction') }
  updateContextOCLTimer(): void { return untranslated('ControlBar::updateContextOCLTimer') }
  populateSpecialPowerShortcut(player: Player | null): void { return untranslated('ControlBar::populateSpecialPowerShortcut') }
  updateSpecialPowerShortcut(): void { return untranslated('ControlBar::updateSpecialPowerShortcut') }
  static calculateVeterancyOverlayForThing(thingTemplate: ThingTemplate | null): Image | null { return untranslated('ControlBar::calculateVeterancyOverlayForThing') }
  static calculateVeterancyOverlayForObject(obj: Object | null): Image | null { return untranslated('ControlBar::calculateVeterancyOverlayForObject') }
  processCommandUI(control: GameWindow | null, gadgetMessage: GadgetGameMessage): CBCommandStatus { return untranslated('ControlBar::processCommandUI') }
  processCommandTransitionUI(control: GameWindow | null, gadgetMessage: GadgetGameMessage): CBCommandStatus { return untranslated('ControlBar::processCommandTransitionUI') }
  updateConstructionTextDisplay(obj: Object | null): void { return untranslated('ControlBar::updateConstructionTextDisplay') }
  updateOCLTimerTextDisplay(totalSeconds: number, percent: number): void { return untranslated('ControlBar::updateOCLTimerTextDisplay') }
  setUpDownImages(): void { return untranslated('ControlBar::setUpDownImages') }
  setFlash(b: boolean): void { return untranslated('ControlBar::setFlash') }
  getCommandButtons(): CommandButton | null { return untranslated('ControlBar::getCommandButtons') }
  hideCommunicator(b: boolean): void { return untranslated('ControlBar::hideCommunicator') }
  showBuildTooltipLayout(cmdButton: GameWindow | null): void { return untranslated('ControlBar::showBuildTooltipLayout') }
  hideBuildTooltipLayout(): void { return untranslated('ControlBar::hideBuildTooltipLayout') }
  deleteBuildTooltipLayout(): void { return untranslated('ControlBar::deleteBuildTooltipLayout') }
  getShowBuildTooltipLayout(): boolean { return untranslated('ControlBar::getShowBuildTooltipLayout') }
  populateBuildTooltipLayout(commandButton: CommandButton | null, tooltipWin?: GameWindow | null): void { return untranslated('ControlBar::populateBuildTooltipLayout') }
  repopulateBuildTooltipLayout(): void { return untranslated('ControlBar::repopulateBuildTooltipLayout') }
  setCommandBarBorder(button: GameWindow | null, type: CommandButtonMappedBorderType): void { return untranslated('ControlBar::setCommandBarBorder') }
  updateCommanBarBorderColors(build: number, action: number, upgrade: number, system: number): void { return untranslated('ControlBar::updateCommanBarBorderColors') }
  findNonConstCommandSet(name: string): CommandSet | null { return untranslated('ControlBar::findNonConstCommandSet') }
}

export class ControlBar_QueueEntry {
  control: GameWindow | null = null
  type: ProductionType = 0 as ProductionType
}
