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

// Translated to TypeScript and changed: ControlBar.h, ControlBar.cpp, and of ControlBarObserver.cpp, ControlBarPopupDescription.cpp, ControlBarCommand.cpp and INICommandButton.cpp the functions
// that say so.

import {
  AnimateWindowManager, AnimTypes, AudioEventRTS, type CBCommandStatus, CommandAvailability, CommandButtonMappedBorderType, CommandButtonMappedBorderTypeNames, CommandOption,
  type CommandSourceType, ContextParent, type ControlBar_Command, ControlBarContext, ControlBarSchemeManager, ControlBarStages, Coord3D, type DisplayString, DOUBLE_TO_INT,
  type Drawable, DrawableID, DrawableStatus, type FieldParse, format, G, GadgetButtonDrawOverlayImage, GadgetButtonEnableCheckLike, GadgetButtonGetData, GadgetButtonSetAltSound,
  GadgetButtonSetBorder, GadgetButtonSetData, GadgetButtonSetDisabledImage, GadgetButtonSetEnabledImage, GadgetButtonSetHiliteImage, GadgetButtonSetHiliteSelectedImage,
  GadgetButtonSetText, type GadgetGameMessage, GadgetProgressBarSetProgress, GadgetPushButtonInput, GadgetStaticTextSetText, GAME_COLOR_UNDEFINED, GAME_INTERNET, GAME_LAN,
  GameMakeColor, type GameWindow, type GameWindowTransitionsHandler, GUICommandType, GWS_PUSH_BUTTON, ICoord2D, type Image, INI, INILoadType, IsInGameChatActive, KindOfType,
  LOGICFRAMES_PER_SECOND, MAX_BUILD_QUEUE_BUTTONS, MAX_COMMANDS_PER_SET, MAX_PLAYER_COUNT, MAX_PURCHASE_SCIENCE_RANK_1, MAX_PURCHASE_SCIENCE_RANK_3, MAX_PURCHASE_SCIENCE_RANK_8,
  MAX_RIGHT_HUD_UPGRADE_CAMEOS, MAX_SLOTS, MAX_SPECIAL_POWER_SHORTCUTS, MAX_UPGRADE_CAMEO_UPGRADES, NAMEKEY, NameKeyType, type Object, ObjectID, ObjectStatusTypes, Overridable,
  type Player, type PlayerTemplate, PlayerType, ProductionID, ProductionType, RadiusCursorType, REAL_TO_INT, RecorderModeType, ref, type Ref, refTo, Relationship,
  ScienceType, type SpecialPowerTemplate, StaticNameKey, StealthLookType, SubsystemInterface, TheCommandOptionNames, TheGuiCommandNames,
  TheRadiusCursorNames, TheWeaponSlotTypeNamesLookupList, type ThingTemplate, TimeOfDay, untranslated, type UpgradeTemplate, type VeterancyGainCreateModuleData, VeterancyLevel,
  WeaponSlotType, WIN_STATUS_ALWAYS_COLOR, WIN_STATUS_ENABLED, WIN_STATUS_FLASHING, WIN_STATUS_IMAGE, WIN_STATUS_NOT_READY, WIN_STATUS_SHORTCUT_BUTTON,
  WIN_STATUS_USE_OVERLAY_STATES, type WindowLayout, WindowVideoManager, type WinInstanceData,
} from './all.ts'

const fround = Math.fround

// convenient bit masks to group some command options together
export const COMMAND_OPTION_NEED_TARGET =
  CommandOption.NEED_TARGET_ENEMY_OBJECT | CommandOption.NEED_TARGET_NEUTRAL_OBJECT | CommandOption.NEED_TARGET_ALLY_OBJECT | CommandOption.NEED_TARGET_POS | CommandOption.CONTEXTMODE_COMMAND
export const COMMAND_OPTION_NEED_OBJECT_TARGET = CommandOption.NEED_TARGET_ENEMY_OBJECT | CommandOption.NEED_TARGET_NEUTRAL_OBJECT | CommandOption.NEED_TARGET_ALLY_OBJECT

const RADAR_ATTACK_GLOW_FRAMES = 150
const RADAR_ATTACK_GLOW_NUM_TIMES = 15 // number of times we'll flash

/** The windows, apart from the communicator, that init gives a tooltip, and the button whose text it shows. */
const windowsWithTooltip = [
  ['ControlBar.wnd:ButtonOptions', 'NonCommand_Options'],
  ['ControlBar.wnd:ButtonIdleWorker', 'NonCommand_IdleWorker'],
  ['ControlBar.wnd:ButtonPlaceBeacon', 'NonCommand_Beacon'],
  ['ControlBar.wnd:ButtonGeneral', 'NonCommand_GeneralsExperience'],
  ['ControlBar.wnd:ButtonLarge', 'NonCommand_UpDown'],
  ['ControlBar.wnd:PowerWindow', null],
  ['ControlBar.wnd:MoneyDisplay', null],
  ['ControlBar.wnd:GeneralsExp', null],
] as const

/** of rank 1, 3 and 8 */
const purchaseScienceCounts = [MAX_PURCHASE_SCIENCE_RANK_1, MAX_PURCHASE_SCIENCE_RANK_3, MAX_PURCHASE_SCIENCE_RANK_8]

const parentsOfContexts = [
  ContextParent.CP_COMMAND, ContextParent.CP_BUILD_QUEUE, ContextParent.CP_BEACON, ContextParent.CP_UNDER_CONSTRUCTION, ContextParent.CP_OCL_TIMER, ContextParent.CP_OBSERVER_INFO,
  ContextParent.CP_OBSERVER_LIST,
]

const controlBarParentID = new StaticNameKey('ControlBar.wnd:ControlBarParent')
const buttonPlaceBeaconID = new StaticNameKey('ControlBar.wnd:ButtonPlaceBeacon')
const buttonIdleWorkerID = new StaticNameKey('ControlBar.wnd:ButtonIdleWorker')
const buttonGeneralID = new StaticNameKey('ControlBar.wnd:ButtonGeneral')
export const buildQueueIDs = Array.from({ length: MAX_BUILD_QUEUE_BUTTONS }, (_, i) => new StaticNameKey(format('ControlBar.wnd:ButtonQueue%02d', i + 1)))

const progressBarExperienceID = new StaticNameKey('GeneralsExpPoints.wnd:ProgressBarExperience')
const key_OCLUpdate = new StaticNameKey('OCLUpdate')

/** Of functions that run each frame. */
const useOnPos = new Coord3D()
const beaconTemplate: (ThingTemplate | null)[] = [null]
const beaconCount = [0]
const mostReadyPercentage = ref(0)
const overrideButton: Ref<CommandButton | null> = ref(null)

// ControlBarObserver.cpp
const MAX_BUTTONS = 8
export const ControlBarObserverFile = {
  buttonPlayerID: new Array<NameKeyType>(MAX_BUTTONS).fill(NameKeyType.NAMEKEY_INVALID),
  staticTextPlayerID: new Array<NameKeyType>(MAX_BUTTONS).fill(NameKeyType.NAMEKEY_INVALID),
  ObserverPlayerInfoWindow: null as GameWindow | null,
  ObserverPlayerListWindow: null as GameWindow | null,
  buttonPlayer: new Array<GameWindow | null>(MAX_BUTTONS).fill(null),
  staticTextPlayer: new Array<GameWindow | null>(MAX_BUTTONS).fill(null),
  buttonCancelID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  winFlag: null as GameWindow | null,
  winGeneralPortrait: null as GameWindow | null,
  staticTextNumberOfUnits: null as GameWindow | null,
  staticTextNumberOfBuildings: null as GameWindow | null,
  staticTextNumberOfUnitsKilled: null as GameWindow | null,
  staticTextNumberOfUnitsLost: null as GameWindow | null,
  staticTextPlayerName: null as GameWindow | null,
}

// ControlBarPopupDescription.cpp
export const ControlBarPopupDescriptionFile = {
  theAnimateWindowManager: null as AnimateWindowManager | null,
  prevWindow: null as GameWindow | null,
  useAnimation: false,
}

export function ControlBarPopupDescriptionUpdateFunc(layout: WindowLayout | null, param: unknown): void {
  const file = ControlBarPopupDescriptionFile
  const bar = G.TheControlBar!
  if (G.TheScriptEngine!.isGameEnding()) bar.hideBuildTooltipLayout()

  if (file.theAnimateWindowManager && !bar.getShowBuildTooltipLayout() && !file.theAnimateWindowManager.isReversed()) file.theAnimateWindowManager.reverseAnimateWindow()
  else if (!bar.getShowBuildTooltipLayout() && (!G.TheWritableGlobalData!.m_animateWindows || !file.useAnimation)) bar.deleteBuildTooltipLayout()

  if (file.useAnimation && file.theAnimateWindowManager && G.TheWritableGlobalData!.m_animateWindows) {
    const wasFinished = file.theAnimateWindowManager.isFinished()
    file.theAnimateWindowManager.update()
    if (file.theAnimateWindowManager && file.theAnimateWindowManager.isFinished() && !wasFinished && file.theAnimateWindowManager.isReversed()) {
      file.theAnimateWindowManager.destroy()
      file.theAnimateWindowManager = null
      bar.deleteBuildTooltipLayout()
    }
  }
}

function commandButtonTooltip(window: GameWindow | null, instData: WinInstanceData | null, mouse: number): void {
  G.TheControlBar!.showBuildTooltipLayout(window)
}

/** How far the player is on the way to his next rank, in percent. The C++ divides by 0 where a script made two ranks begin with the same points; that gives 0, as in the reference. */
export function getExperienceProgress(player: Player): number {
  const levelDown = player.getSkillPointsLevelDown()
  return (Math.imul((player.getSkillPoints() - levelDown) | 0, 100) / ((player.getSkillPointsLevelUp() - levelDown) | 0)) | 0
}

/** Enable or disable the window of a command. */
export function setCommandAvailability(win: GameWindow, availability: CommandAvailability): void {
  switch (availability) {
    case CommandAvailability.COMMAND_HIDDEN:
      win.winHide(true)
      break
    case CommandAvailability.COMMAND_RESTRICTED:
      win.winEnable(false)
      break
    case CommandAvailability.COMMAND_NOT_READY:
      win.winEnable(false)
      win.winSetStatus(WIN_STATUS_NOT_READY)
      break
    case CommandAvailability.COMMAND_CANT_AFFORD:
      win.winEnable(false)
      win.winSetStatus(WIN_STATUS_ALWAYS_COLOR)
      break
    default:
      win.winEnable(true)
      break
  }
}

export class CommandButton extends Overridable {
  static s_commandButtonFieldParseTable: readonly FieldParse<CommandButton>[] = [
    ['Command', CommandButton.parseCommand, null, 'm_command'],
    ['Options', INI.parseBitString32, TheCommandOptionNames, 'm_options'],
    ['Object', INI.parseThingTemplate, null, 'm_thingTemplate'],
    ['Upgrade', INI.parseUpgradeTemplate, null, 'm_upgradeTemplate'],
    ['WeaponSlot', INI.parseLookupList, TheWeaponSlotTypeNamesLookupList, 'm_weaponSlot'],
    ['MaxShotsToFire', INI.parseInt, null, 'm_maxShotsToFire'],
    ['Science', INI.parseScienceVector, null, 'm_science'],
    ['SpecialPower', INI.parseSpecialPowerTemplate, null, 'm_specialPower'],
    ['TextLabel', INI.parseAsciiString, null, 'm_textLabel'],
    ['DescriptLabel', INI.parseAsciiString, null, 'm_descriptionLabel'],
    ['PurchasedLabel', INI.parseAsciiString, null, 'm_purchasedLabel'],
    ['ConflictingLabel', INI.parseAsciiString, null, 'm_conflictingLabel'],
    ['ButtonImage', INI.parseAsciiString, null, 'm_buttonImageName'],
    ['CursorName', INI.parseAsciiString, null, 'm_cursorName'],
    ['InvalidCursorName', INI.parseAsciiString, null, 'm_invalidCursorName'],
    ['ButtonBorderType', INI.parseLookupList, CommandButtonMappedBorderTypeNames, 'm_commandButtonBorder'],
    ['RadiusCursorType', INI.parseIndexList, TheRadiusCursorNames, 'm_radiusCursor'],
    ['UnitSpecificSound', INI.parseAudioEventRTS, null, 'm_unitSpecificSound'],
    [null, null, null, 0],
  ]

  m_name: string = ''
  m_command: GUICommandType = GUICommandType.GUI_COMMAND_NONE
  m_next: CommandButton | null = null
  m_options: number = 0
  m_thingTemplate: ThingTemplate | null = null
  m_upgradeTemplate: UpgradeTemplate | null = null
  m_specialPower: SpecialPowerTemplate | null = null
  m_radiusCursor: RadiusCursorType = RadiusCursorType.RADIUSCURSOR_NONE
  m_cursorName: string = ''
  m_invalidCursorName: string = ''
  m_textLabel: string = ''
  m_descriptionLabel: string = ''
  m_purchasedLabel: string = ''
  m_conflictingLabel: string = ''
  m_weaponSlot: WeaponSlotType = WeaponSlotType.PRIMARY_WEAPON
  m_maxShotsToFire: number = 0x7fffffff // huge number
  m_science: ScienceType[] = []
  m_commandButtonBorder: CommandButtonMappedBorderType = CommandButtonMappedBorderType.COMMAND_BUTTON_BORDER_NONE
  m_buttonImageName: string = ''
  m_window: GameWindow | null = null
  m_unitSpecificSound: AudioEventRTS = new AudioEventRTS()
  m_buttonImage: Image | null = null
  m_flashCount: number = 0

  /** operator=, which copies m_nextOverride and m_isOverride too */
  set(that: CommandButton): this {
    this.m_nextOverride = that.m_nextOverride
    this.m_isOverride = that.m_isOverride
    this.m_name = that.m_name
    this.m_command = that.m_command
    this.m_next = that.m_next
    this.m_options = that.m_options
    this.m_thingTemplate = that.m_thingTemplate
    this.m_upgradeTemplate = that.m_upgradeTemplate
    this.m_specialPower = that.m_specialPower
    this.m_radiusCursor = that.m_radiusCursor
    this.m_cursorName = that.m_cursorName
    this.m_invalidCursorName = that.m_invalidCursorName
    this.m_textLabel = that.m_textLabel
    this.m_descriptionLabel = that.m_descriptionLabel
    this.m_purchasedLabel = that.m_purchasedLabel
    this.m_conflictingLabel = that.m_conflictingLabel
    this.m_weaponSlot = that.m_weaponSlot
    this.m_maxShotsToFire = that.m_maxShotsToFire
    this.m_science = that.m_science.slice()
    this.m_commandButtonBorder = that.m_commandButtonBorder
    this.m_buttonImageName = that.m_buttonImageName
    this.m_window = that.m_window
    this.m_unitSpecificSound.set(that.m_unitSpecificSound)
    this.m_buttonImage = that.m_buttonImage
    this.m_flashCount = that.m_flashCount
    return this
  }

  getFieldParse(): readonly FieldParse<CommandButton>[] { return CommandButton.s_commandButtonFieldParseTable }

  /** parse command definition */
  static parseCommand(ini: INI, instance: unknown, store: Ref<GUICommandType>, userData: unknown): void {
    store.value = INI.scanIndexList(ini.getNextToken(), TheGuiCommandNames) as GUICommandType
  }

  /** determines if this is a context sensitive command. */
  isContextCommand(): boolean { return (this.m_options & CommandOption.CONTEXTMODE_COMMAND) !== 0 }

  isValidRelationshipTarget(r: Relationship): boolean {
    let mask = 0
    if (r === Relationship.ENEMIES) mask |= CommandOption.NEED_TARGET_ENEMY_OBJECT
    else if (r === Relationship.ALLIES) mask |= CommandOption.NEED_TARGET_ALLY_OBJECT
    else if (r === Relationship.NEUTRAL) mask |= CommandOption.NEED_TARGET_NEUTRAL_OBJECT

    return (this.m_options & mask) !== 0
  }

  isValidObjectTarget(sourcePlayer: Player | null, targetObj: Object | null): boolean {
    if (!sourcePlayer || !targetObj) return false

    const r = sourcePlayer.getRelationship(targetObj.getTeam())

    return this.isValidRelationshipTarget(r)
  }

  isValidObjectTarget_Object_Object(sourceObj: Object | null, targetObj: Object | null): boolean {
    if (!sourceObj || !targetObj) return false

    const r = sourceObj.getRelationship(targetObj)

    return this.isValidRelationshipTarget(r)
  }

  isValidObjectTarget_Drawable_Drawable(source: Drawable | null, target: Drawable | null): boolean {
    return this.isValidObjectTarget_Object_Object(source ? source.getObject() : null, target ? target.getObject() : null)
  }

  // Note: It is perfectly valid for either (or both!) of targetObj and targetLocation to be NULL.
  // This is a convenience function to make several calls to other functions.
  isValidToUseOn(sourceObj: Object | null, targetObj: Object | null, targetLocation: Coord3D | null, commandSource: CommandSourceType): boolean {
    if (this.m_upgradeTemplate) {
      const pui = sourceObj!.getProductionUpdateInterface()
      if (pui) {
        let pe = pui.firstProduction()
        while (pe) {
          if (pe.getProductionUpgrade() !== null) return false
          pe = pui.nextProduction(pe)
        }
        return sourceObj!.affectedByUpgrade(this.m_upgradeTemplate) && !sourceObj!.hasUpgrade(this.m_upgradeTemplate)
      }
      // No ProductionUpdateInterface means we can't do this.
      return false
    }

    if ((this.m_options & COMMAND_OPTION_NEED_OBJECT_TARGET) !== 0 && !targetObj) return false

    const pos = useOnPos
    if (targetLocation) pos.set(targetLocation)

    if ((this.m_options & CommandOption.NEED_TARGET_POS) !== 0 && !targetLocation) {
      if (targetObj) pos.set(targetObj.getPosition()!)
      else return false
    }

    if ((this.m_options & COMMAND_OPTION_NEED_OBJECT_TARGET) !== 0) {
      return G.TheActionManager!.canDoSpecialPowerAtObject(sourceObj, targetObj, commandSource, this.m_specialPower, this.m_options, false)
    }

    if ((this.m_options & CommandOption.NEED_TARGET_POS) !== 0) {
      return G.TheActionManager!.canDoSpecialPowerAtLocation(sourceObj, pos, commandSource, this.m_specialPower, null, this.m_options, false)
    }

    return G.TheActionManager!.canDoSpecialPower(sourceObj, this.m_specialPower, commandSource, this.m_options, false)
  }

  isReady(sourceObj: Object | null): boolean {
    const mod = sourceObj!.getSpecialPowerModule(this.m_specialPower)
    if (mod && mod.getPercentReady() === 1) return true

    if (this.m_upgradeTemplate && sourceObj!.affectedByUpgrade(this.m_upgradeTemplate) && !sourceObj!.hasUpgrade(this.m_upgradeTemplate)) return true

    return false
  }

  getName(): string { return this.m_name }
  getCursorName(): string { return this.m_cursorName }
  getInvalidCursorName(): string { return this.m_invalidCursorName }
  getTextLabel(): string { return this.m_textLabel }
  getDescriptionLabel(): string { return this.m_descriptionLabel }
  getPurchasedLabel(): string { return this.m_purchasedLabel }
  getConflictingLabel(): string { return this.m_conflictingLabel }
  getUnitSpecificSound(): AudioEventRTS { return this.m_unitSpecificSound }
  getCommandType(): GUICommandType { return this.m_command }
  getOptions(): number { return this.m_options }
  getThingTemplate(): ThingTemplate | null { return this.m_thingTemplate && this.m_thingTemplate.getFinalOverride() }
  getUpgradeTemplate(): UpgradeTemplate | null { return this.m_upgradeTemplate }
  getSpecialPowerTemplate(): SpecialPowerTemplate | null { return this.m_specialPower }
  getRadiusCursorType(): RadiusCursorType { return this.m_radiusCursor }
  getWeaponSlot(): WeaponSlotType { return this.m_weaponSlot }
  getMaxShotsToFire(): number { return this.m_maxShotsToFire }
  getScienceVec(): ScienceType[] { return this.m_science }
  getCommandButtonMappedBorderType(): CommandButtonMappedBorderType { return this.m_commandButtonBorder }
  getButtonImage(): Image | null { return this.m_buttonImage }

  cacheButtonImage(): void {
    if (!G.TheMappedImageCollection) return
    if (this.m_buttonImageName !== '') {
      this.m_buttonImage = G.TheMappedImageCollection.findImageByName(this.m_buttonImageName)
      this.m_buttonImageName = '' // we're done with this, so nuke it
    }
  }

  getWindow(): GameWindow | null { return this.m_window }
  getFlashCount(): number { return this.m_flashCount }
  getNext(): CommandButton | null { return this.m_next }
  setName(n: string): void { this.m_name = n }
  setButtonImage(image: Image | null): void { this.m_buttonImage = image }

  copyImagesFrom(button: CommandButton, markUIDirtyIfChanged: boolean): void {
    if (this.m_buttonImage !== button.getButtonImage()) {
      this.m_buttonImage = button.getButtonImage()

      if (markUIDirtyIfChanged) G.TheControlBar!.markUIDirty()
    }
  }

  copyButtonTextFrom(button: CommandButton, shortcutButton: boolean, markUIDirtyIfChanged: boolean): void {
    //This function was added to change the strings when you upgrade from a DaisyCutter to a MOAB. All other special
    //powers are the same.
    let change = false
    if (shortcutButton) {
      //Not the best code, but conflicting label means shortcut label (most won't have any string specified).
      if (button.getConflictingLabel() !== '' && this.m_textLabel !== button.getConflictingLabel()) {
        this.m_textLabel = button.getConflictingLabel()
        change = true
      }
    } else {
      //Copy the text from the purchase science button if it exists (most won't).
      if (button.getTextLabel() !== '' && this.m_textLabel !== button.getTextLabel()) {
        this.m_textLabel = button.getTextLabel()
        change = true
      }
    }
    if (button.getDescriptionLabel() !== '' && this.m_descriptionLabel !== button.getDescriptionLabel()) {
      this.m_descriptionLabel = button.getDescriptionLabel()
      change = true
    }
    if (markUIDirtyIfChanged && change) G.TheControlBar!.markUIDirty()
  }

  setFlashCount(c: number): void { this.m_flashCount = c }

  // only for ControlBar!
  friend_addToList(list: Ref<CommandButton | null>): void {
    this.m_next = list.value
    list.value = this
  }

  friend_getNext(): CommandButton | null { return this.m_next }
}

export class CommandSet extends Overridable {
  /** These are the fields you can define in a command set, they correspond to physical buttons in the GUI */
  static m_commandSetFieldParseTable: readonly FieldParse<CommandSet>[] = [
    ['1', CommandSet.parseCommandButton, 0, 'm_command'],
    ['2', CommandSet.parseCommandButton, 1, 'm_command'],
    ['3', CommandSet.parseCommandButton, 2, 'm_command'],
    ['4', CommandSet.parseCommandButton, 3, 'm_command'],
    ['5', CommandSet.parseCommandButton, 4, 'm_command'],
    ['6', CommandSet.parseCommandButton, 5, 'm_command'],
    ['7', CommandSet.parseCommandButton, 6, 'm_command'],
    ['8', CommandSet.parseCommandButton, 7, 'm_command'],
    ['9', CommandSet.parseCommandButton, 8, 'm_command'],
    ['10', CommandSet.parseCommandButton, 9, 'm_command'],
    ['11', CommandSet.parseCommandButton, 10, 'm_command'],
    ['12', CommandSet.parseCommandButton, 11, 'm_command'],
    ['13', CommandSet.parseCommandButton, 12, 'm_command'],
    ['14', CommandSet.parseCommandButton, 13, 'm_command'],
    ['15', CommandSet.parseCommandButton, 14, 'm_command'],
    ['16', CommandSet.parseCommandButton, 15, 'm_command'],
    ['17', CommandSet.parseCommandButton, 16, 'm_command'],
    ['18', CommandSet.parseCommandButton, 17, 'm_command'],
    [null, null, null, 0],
  ]

  m_name: string = ''
  m_command: (CommandButton | null)[] = Array.from({ length: MAX_COMMANDS_PER_SET }, () => null)
  m_next: CommandSet | null = null

  constructor(name: string) {
    super()
    this.m_name = name
  }

  /** operator=, which copies m_nextOverride and m_isOverride too */
  set(that: CommandSet): this {
    this.m_nextOverride = that.m_nextOverride
    this.m_isOverride = that.m_isOverride
    this.m_name = that.m_name
    for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) this.m_command[i] = that.m_command[i]!
    this.m_next = that.m_next
    return this
  }

  getName(): string { return this.m_name }

  getCommandButton(i: number): CommandButton | null {
    // Check for TheGameLogic == null, cause it is in Worldbuilder, and wb gets command bar info. jba.
    if (G.TheGameLogic && G.TheGameLogic.findControlBarOverride(this.m_name, i, overrideButton)) return overrideButton.value

    return this.m_command[i]!
  }

  friend_getNext(): CommandSet | null { return this.m_next }
  friend_getFieldParse(): readonly FieldParse<CommandSet>[] { return CommandSet.m_commandSetFieldParseTable }

  friend_addToList(listHead: Ref<CommandSet | null>): void {
    this.m_next = listHead.value
    listHead.value = this
  }

  /** Parse a single command button definition */
  static parseCommandButton(ini: INI, instance: unknown, store: Ref<(CommandButton | null)[]>, userData: number): void {
    const token = ini.getNextToken()

    // get find the command button from this name
    const commandButton = G.TheControlBar!.findCommandButton(token)
    if (commandButton === null) throw new Error('INI_INVALID_DATA')

    // save it
    store.value[userData] = commandButton
  }
}

export class ControlBar_ContainEntry {
  control: GameWindow | null = null
  objectID: ObjectID = ObjectID.INVALID_ID
}

/** The functions that fill and update the buttons of the selected object stand in ControlBarCommand.cpp. */
export interface ControlBar extends ControlBar_Command {}
export class ControlBar extends SubsystemInterface {
  m_videoManager: WindowVideoManager | null = null
  m_animateWindowManager: AnimateWindowManager | null = null
  m_animateWindowManagerForGenShortcuts: AnimateWindowManager | null = null
  m_generalsScreenAnimate: AnimateWindowManager | null = null
  m_defaultControlBarPosition: ICoord2D = new ICoord2D()
  m_currentControlBarStage: ControlBarStages = ControlBarStages.CONTROL_BAR_STAGE_DEFAULT
  m_UIDirty: boolean = false
  m_commandButtons: CommandButton | null = null
  m_commandSets: CommandSet | null = null
  m_controlBarSchemeManager: ControlBarSchemeManager | null = null
  m_contextParent: (GameWindow | null)[] = Array.from({ length: 9 }, () => null)
  m_currentSelectedDrawable: Drawable | null = null
  m_currContext: ControlBarContext = ControlBarContext.CB_CONTEXT_NONE
  m_rallyPointDrawableID: DrawableID = DrawableID.INVALID_DRAWABLE_ID
  m_displayedConstructPercent: number = -1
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

  /** inventory buttons integrated into the regular command set for buildings/transports */
  static m_containData: ControlBar_ContainEntry[] = Array.from({ length: MAX_COMMANDS_PER_SET }, () => new ControlBar_ContainEntry())
  m_queueData: ControlBar_QueueEntry[] = Array.from({ length: MAX_BUILD_QUEUE_BUTTONS }, () => new ControlBar_QueueEntry())
  m_flash: boolean = false
  m_sideSelectAnimateDown: boolean = false
  m_animateDownWin1Size: ICoord2D = new ICoord2D()
  m_animateDownWin2Size: ICoord2D = new ICoord2D()
  m_animateDownWin1Pos: ICoord2D = new ICoord2D()
  m_animateDownWin2Pos: ICoord2D = new ICoord2D()
  m_animateDownWindow: GameWindow | null = null
  m_animTime: number = 0
  m_buildUpClockColor: number = GameMakeColor(0, 0, 0, 100)
  m_isObserverCommandBar: boolean = false
  m_observerLookAtPlayer: Player | null = null
  m_buildToolTipLayout: WindowLayout | null = null
  m_showBuildToolTipLayout: boolean = false
  m_commandButtonBorderBuildColor: number = 0
  m_commandButtonBorderActionColor: number = 0
  m_commandButtonBorderUpgradeColor: number = 0
  m_commandButtonBorderSystemColor: number = 0
  m_commandBarBorderColor: number = GameMakeColor(0, 0, 0, 100)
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
  m_controlBarForegroundMarkerPos: ICoord2D = new ICoord2D()
  m_controlBarBackgroundMarkerPos: ICoord2D = new ICoord2D()
  m_radarAttackGlowOn: boolean = false
  m_remainingRadarAttackGlowFrames: number = 0
  m_radarAttackGlowWindow: GameWindow | null = null

  constructor() {
    super()
    this.resetBuildQueueData()
    this.resetContainData()
    this.updateCommanBarBorderColors(GAME_COLOR_UNDEFINED, GAME_COLOR_UNDEFINED, GAME_COLOR_UNDEFINED, GAME_COLOR_UNDEFINED)
  }

  override destroy(): void {
    if (this.m_scienceLayout) {
      this.m_scienceLayout.destroyWindows()
      this.m_scienceLayout.destroy()
    }
    this.m_scienceLayout = null
    this.m_genArrow = null
    if (this.m_videoManager) this.m_videoManager.destroy()
    this.m_videoManager = null

    if (this.m_animateWindowManagerForGenShortcuts) this.m_animateWindowManagerForGenShortcuts.destroy()
    this.m_animateWindowManagerForGenShortcuts = null
    if (this.m_animateWindowManager) this.m_animateWindowManager.destroy()
    this.m_animateWindowManager = null

    if (this.m_generalsScreenAnimate) this.m_generalsScreenAnimate.destroy()
    this.m_generalsScreenAnimate = null

    if (this.m_controlBarSchemeManager) this.m_controlBarSchemeManager.destroy()
    this.m_controlBarSchemeManager = null

    // destroy all the command set definitions
    while (this.m_commandSets) {
      const set = this.m_commandSets.friend_getNext()
      this.m_commandSets.destroy()
      this.m_commandSets = set
    }

    // destroy all our command button definitions
    while (this.m_commandButtons) {
      const button = this.m_commandButtons.friend_getNext()
      this.m_commandButtons.destroy()
      this.m_commandButtons = button
    }
    if (this.m_buildToolTipLayout) {
      this.m_buildToolTipLayout.destroyWindows()
      this.m_buildToolTipLayout.destroy()
      this.m_buildToolTipLayout = null
    }

    if (this.m_specialPowerLayout) {
      this.m_specialPowerLayout.destroyWindows()
      this.m_specialPowerLayout.destroy()
      this.m_specialPowerLayout = null
    }

    this.m_radarAttackGlowWindow = null

    if (this.m_rightHUDCameoWindow && this.m_rightHUDCameoWindow.winGetUserData()) this.m_rightHUDCameoWindow.winSetUserData(null)

    super.destroy()
  }

  /** Initialzie the control bar, this is our interface to the context sinsitive GUI */
  override init(): void {
    const ini = new INI()
    this.m_sideSelectAnimateDown = false
    // load the command buttons
    ini.load('Data\\INI\\Default\\CommandButton.ini', INILoadType.INI_LOAD_OVERWRITE, null)
    ini.load('Data\\INI\\CommandButton.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    // load the command sets
    ini.load('Data\\INI\\CommandSet.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    // post process step after loading the command buttons and command sets
    this.postProcessCommands()

    // Init the scheme manager, this will call it's won INI init funciton.
    this.m_controlBarSchemeManager = new ControlBarSchemeManager()
    this.m_controlBarSchemeManager.init()

    //Added this check because the builder uses the ControlBar, but doesn't care about
    //the GUI.
    if (G.TheWindowManager) {
      const manager = G.TheWindowManager
      const parents = this.m_contextParent
      //
      // the control bar has several windows that make up our context sensitive interface, we
      // want those parent windows so that we can easily hide and show them to make the
      // interface context sensitive
      //
      parents[ContextParent.CP_MASTER] = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ControlBarParent'))
      parents[ContextParent.CP_MASTER]!.winGetPosition(refTo(this.m_defaultControlBarPosition, 'x'), refTo(this.m_defaultControlBarPosition, 'y'))

      this.m_scienceLayout = manager.winCreateLayout('GeneralsExpPoints.wnd')
      this.m_scienceLayout!.hide(true)

      parents[ContextParent.CP_PURCHASE_SCIENCE] = manager.winGetWindowFromId(null, NAMEKEY('GeneralsExpPoints.wnd:GenExpParent'))
      parents[ContextParent.CP_UNDER_CONSTRUCTION] = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:UnderConstructionWindow'))
      parents[ContextParent.CP_OCL_TIMER] = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:OCLTimerWindow'))
      parents[ContextParent.CP_BEACON] = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:BeaconWindow'))
      parents[ContextParent.CP_COMMAND] = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:CommandWindow'))
      parents[ContextParent.CP_BUILD_QUEUE] = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ProductionQueueWindow'))
      parents[ContextParent.CP_OBSERVER_LIST] = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ObserverPlayerListWindow'))
      parents[ContextParent.CP_OBSERVER_INFO] = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ObserverPlayerInfoWindow'))

      // get the command windows and save for easy access later
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        const id = NAMEKEY(format('ControlBar.wnd:ButtonCommand%02d', i + 1))
        this.m_commandWindows[i] = manager.winGetWindowFromId(parents[ContextParent.CP_COMMAND]!, id)
        // The C++ asks for its place and size too, and does nothing with them.
        if (this.m_commandWindows[i]) this.m_commandWindows[i]!.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)
      }

      for (let i = 0; i < MAX_PURCHASE_SCIENCE_RANK_1; i++) {
        const id = NAMEKEY(format('GeneralsExpPoints.wnd:ButtonRank1Number%d', i))
        this.m_sciencePurchaseWindowsRank1[i] = manager.winGetWindowFromId(parents[ContextParent.CP_PURCHASE_SCIENCE]!, id)
        this.m_sciencePurchaseWindowsRank1[i]?.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)
      }
      for (let i = 0; i < MAX_PURCHASE_SCIENCE_RANK_3; i++) {
        const id = NAMEKEY(format('GeneralsExpPoints.wnd:ButtonRank3Number%d', i))
        this.m_sciencePurchaseWindowsRank3[i] = manager.winGetWindowFromId(parents[ContextParent.CP_PURCHASE_SCIENCE]!, id)
        this.m_sciencePurchaseWindowsRank3[i]?.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)
      }

      for (let i = 0; i < MAX_PURCHASE_SCIENCE_RANK_8; i++) {
        const id = NAMEKEY(format('GeneralsExpPoints.wnd:ButtonRank8Number%d', i))
        this.m_sciencePurchaseWindowsRank8[i] = manager.winGetWindowFromId(parents[ContextParent.CP_PURCHASE_SCIENCE]!, id)
        this.m_sciencePurchaseWindowsRank8[i]?.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)
      }

      // keep a pointer to the window making up the right HUD display
      this.m_rightHUDWindow = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:RightHUD'))
      this.m_rightHUDUnitSelectParent = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:WinUnitSelected'))
      this.m_rightHUDCameoWindow = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:CameoWindow'))
      for (let i = 0; i < MAX_RIGHT_HUD_UPGRADE_CAMEOS; i++) {
        const id = NAMEKEY(format('ControlBar.wnd:UnitUpgrade%d', i + 1))
        this.m_rightHUDUpgradeCameos[i] = manager.winGetWindowFromId(this.m_rightHUDWindow, id)
        this.m_rightHUDUpgradeCameos[i]!.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)
      }

      // don't forget about the communicator button CCB
      this.m_communicatorButton = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:PopupCommunicator'))
      this.setControlCommand(this.m_communicatorButton!, this.findCommandButton('NonCommand_Communicator'))
      this.m_communicatorButton!.winSetTooltipFunc(commandButtonTooltip)

      for (const [name, command] of windowsWithTooltip) {
        const win = manager.winGetWindowFromId(null, NAMEKEY(name))
        if (win) {
          if (command !== null) this.setControlCommand(win, this.findCommandButton(command))
          win.winSetTooltipFunc(commandButtonTooltip)
        }
      }

      this.m_radarAttackGlowWindow = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:WinUAttack'))

      let win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:BackgroundMarker'))!
      win.winGetScreenPosition(refTo(this.m_controlBarForegroundMarkerPos, 'x'), refTo(this.m_controlBarForegroundMarkerPos, 'y'))
      win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:BackgroundMarker'))!
      win.winGetScreenPosition(refTo(this.m_controlBarBackgroundMarkerPos, 'x'), refTo(this.m_controlBarBackgroundMarkerPos, 'y'))

      if (!this.m_videoManager) this.m_videoManager = new WindowVideoManager()
      if (!this.m_animateWindowManager) this.m_animateWindowManager = new AnimateWindowManager()
      if (!this.m_generalsScreenAnimate) this.m_generalsScreenAnimate = new AnimateWindowManager()
      if (!this.m_animateWindowManagerForGenShortcuts) this.m_animateWindowManagerForGenShortcuts = new AnimateWindowManager()
      this.m_buildToolTipLayout = manager.winCreateLayout('ControlBarPopupDescription.wnd')
      if (this.m_buildToolTipLayout) {
        this.m_buildToolTipLayout.hide(true)
        this.m_buildToolTipLayout.setUpdate(ControlBarPopupDescriptionUpdateFunc)
      }

      const images = G.TheMappedImageCollection
      this.m_genStarOn = images ? images.findImageByName('BarButtonGenStarON') : null
      this.m_genStarOff = images ? images.findImageByName('BarButtonGenStarOFF') : null
      this.m_genStarFlash = true
      this.m_lastFlashedAtPointValue = -1

      ControlBar.m_rankVeteranIcon = images ? images.findImageByName('SSChevron1L') : null
      ControlBar.m_rankEliteIcon = images ? images.findImageByName('SSChevron2L') : null
      ControlBar.m_rankHeroicIcon = images ? images.findImageByName('SSChevron3L') : null

      // Initialize the Observer controls
      this.initObserverControls()

      // by default switch to the none context
      this.switchToContext(ControlBarContext.CB_CONTEXT_NONE, null)
    }
  }

  /** Reset the context sensitive control bar GUI */
  override reset(): void {
    this.hideSpecialPowerShortcut()
    // do not destroy the rally drawable, it will get destroyed with everythign else during a reset
    this.m_rallyPointDrawableID = DrawableID.INVALID_DRAWABLE_ID
    if (this.m_radarAttackGlowWindow) this.m_radarAttackGlowWindow.winEnable(true)
    this.m_radarAttackGlowOn = false
    this.m_remainingRadarAttackGlowFrames = 0

    this.m_displayedConstructPercent = -1
    this.m_displayedOCLTimerSeconds = 0

    this.m_isObserverCommandBar = false // reset us to use a normal command bar
    this.m_observerLookAtPlayer = null

    if (this.m_buildToolTipLayout) this.m_buildToolTipLayout.hide(true)
    this.m_showBuildToolTipLayout = false

    if (this.m_animateWindowManager) this.m_animateWindowManager.reset()
    if (this.m_animateWindowManagerForGenShortcuts) this.m_animateWindowManagerForGenShortcuts.reset()
    if (this.m_generalsScreenAnimate) this.m_generalsScreenAnimate.reset()

    if (this.m_videoManager) this.m_videoManager.reset()

    // go back to default context
    this.switchToContext(ControlBarContext.CB_CONTEXT_NONE, null)
    this.m_sideSelectAnimateDown = false
    if (this.m_animateDownWindow) {
      G.TheWindowManager!.winDestroy(this.m_animateDownWindow)
      this.m_animateDownWindow = null
    }

    // Of the reference: a window may hold a command button that is taken away below.
    for (const win of this.m_commandWindows) if (win) GadgetButtonSetData(win, null)

    // Remove any overridden sets.
    let set = this.m_commandSets
    while (set) {
      const nextSet: CommandSet | null = set.friend_getNext()
      const possibleAdjustment = set === this.m_commandSets

      const stillValid = set.deleteOverrides()
      if (stillValid === null && possibleAdjustment) this.m_commandSets = nextSet

      set = nextSet
    }

    // Remove any overridden command buttons.
    let button = this.m_commandButtons
    while (button) {
      const nextButton: CommandButton | null = button.friend_getNext()
      const possibleAdjustment = button === this.m_commandButtons

      // Of the reference: a button that a script lets flash would go on flashing in the next game.
      button.setFlashCount(0)
      const stillValid = button.deleteOverrides()
      if (stillValid === null && possibleAdjustment) this.m_commandButtons = nextButton

      button = nextButton
    }
    if (G.TheTransitionHandler) G.TheTransitionHandler.remove('ControlBarArrow')
    this.m_genArrow = null

    this.m_lastFlashedAtPointValue = -1
    this.m_genStarFlash = true
  }

  override update(): void {
    // As in the reference: without a screen there is nothing to do.
    if (G.TheWritableGlobalData!.m_headless) return
    this.getStarImage()
    this.updateRadarAttackGlow()
    if (this.m_controlBarSchemeManager) this.m_controlBarSchemeManager.update()

    // Update our video manager
    if (this.m_videoManager) this.m_videoManager.update()

    if (this.m_animateWindowManager) {
      this.m_animateWindowManager.update()
      if (this.m_animateWindowManager.isFinished() && this.m_animateWindowManager.isReversed()) {
        const window = G.TheWindowManager!.winGetWindowFromId(null, controlBarParentID.key())
        if (window && !window.winIsHidden()) window.winHide(true)
      }
    }

    if (this.m_animateWindowManagerForGenShortcuts) {
      this.m_animateWindowManagerForGenShortcuts.update()
      if (this.m_specialPowerShortcutParent && this.m_animateWindowManagerForGenShortcuts.isFinished() && this.m_animateWindowManagerForGenShortcuts.isReversed()) {
        if (!this.m_specialPowerShortcutParent.winIsHidden()) this.m_specialPowerShortcutParent.winHide(true)
      }
    }

    if (!this.m_buildToolTipLayout!.isHidden()) {
      this.m_buildToolTipLayout!.runUpdate()
      this.m_showBuildToolTipLayout = false
    }

    this.updateSpecialPowerShortcut()
    // if we're an observer, don't do the complete update
    if (this.m_isObserverCommandBar) {
      if (G.TheGameLogic!.getFrame() % (LOGICFRAMES_PER_SECOND / 2) === 0) this.populateObserverInfoWindow()

      const drawToEvaluateFor = this.getDrawableToEvaluate()
      this.setPortraitByObject(drawToEvaluateFor ? drawToEvaluateFor.getObject() : null)

      return
    }

    // check flashing
    if (this.m_flash) {
      // go through all the command buttons to see which one needs to flash
      for (const button of this.m_commandWindows) {
        if (button === null) continue
        const commandButton = GadgetButtonGetData(button) as CommandButton | null
        if (commandButton !== null && commandButton.getFlashCount() > 0 && G.TheGameClient!.getFrame() % 10 === 0) {
          const flash = commandButton.getFlashCount() % 2 === 0
          commandButton.setFlashCount(commandButton.getFlashCount() - 1)
          if (flash) {
            button.winSetStatus(WIN_STATUS_FLASHING)
          } else {
            button.winClearStatus(WIN_STATUS_FLASHING)
            if (commandButton.getFlashCount() === 0) this.setFlash(false)
          }
        }
      }
    }

    if (!this.m_contextParent[ContextParent.CP_PURCHASE_SCIENCE]!.winIsHidden()) this.updateContextPurchaseScience()

    //
    // first, if the UI is dirty repopulate the UI with what the user should see for all the
    // selected drawables
    //
    if (this.m_UIDirty) {
      this.evaluateContextUI()
      this.populateSpecialPowerShortcut(G.ThePlayerList!.getLocalPlayer())
      // if we have a build tooltip layout, update it with the new data.
      this.repopulateBuildTooltipLayout()
    }

    // enable/disable the beacon button depending on if the max has been reached
    const player = G.ThePlayerList && G.ThePlayerList.getLocalPlayer()
    if (player && player.getPlayerTemplate()) {
      beaconTemplate[0] = G.TheThingFactory!.findTemplate(player.getPlayerTemplate()!.getBeaconTemplate())
      player.countObjectsByThingTemplate(1, beaconTemplate, false, beaconCount)
      const win = G.TheWindowManager!.winGetWindowFromId(null, buttonPlaceBeaconID.key())
      if (win) win.winEnable(beaconCount[0]! < G.TheMultiplayerSettings!.getMaxBeaconsPerPlayer())
    }

    //
    // most control bar contexts have one selected thing that we switch on and update
    // based on if that thing changed in some way ... the exception is when multi selected
    //
    if (this.m_currContext === ControlBarContext.CB_CONTEXT_MULTI_SELECT) {
      this.updateContextMultiSelect()
      return
    }

    // if nothing is selected get out of here except if we're in the Purchase science context... that requires
    // us to not have anything selected
    if (this.m_currentSelectedDrawable === null) return

    // if our selected drawable has no object get out of here
    if (this.m_currentSelectedDrawable.getObject() === null) {
      this.switchToContext(ControlBarContext.CB_CONTEXT_NONE, null)
      return
    }

    switch (this.m_currContext) {
      case ControlBarContext.CB_CONTEXT_COMMAND:
        this.updateContextCommand()
        break
      case ControlBarContext.CB_CONTEXT_STRUCTURE_INVENTORY:
        this.updateContextStructureInventory()
        break
      case ControlBarContext.CB_CONTEXT_BEACON:
        this.updateContextBeacon()
        break
      case ControlBarContext.CB_CONTEXT_UNDER_CONSTRUCTION:
        this.updateContextUnderConstruction()
        break
      case ControlBarContext.CB_CONTEXT_OCL_TIMER:
        this.updateContextOCLTimer()
        break
    }
  }

  /**
   * The first and only drawable in the selection list. The need for more arises when selected is an AngryMob, whose selection actually consists of varied units but is represented in the UI as a single
   * unit, so we must isolate and evaluate only the Nexus. Null when several are selected that are not one. That nothing may be selected is a repair of the reference.
   */
  private getDrawableToEvaluate(): Drawable | null {
    if (G.TheInGameUI!.getSelectCount() > 1) return G.TheGameClient!.findDrawableByID(G.TheInGameUI!.getSoloNexusSelectedDrawableID())
    return G.TheInGameUI!.getAllSelectedDrawables()[0] ?? null
  }

  /** mark the UI as dirty so the context of everything is re-evaluated */
  markUIDirty(): void { this.m_UIDirty = true }

  onDrawableSelected(draw: Drawable | null): void {
    // set a dirty flag so next time we update we can reconstruct the UI
    this.markUIDirty()

    // cancel any pending GUI commands
    G.TheInGameUI!.setGUICommand(null)
  }

  onDrawableDeselected(draw: Drawable | null): void {
    // set a dirty flag so next time we update we can reconstruct the UI
    this.markUIDirty()

    // we just deselected everything - cancel any pending GUI commands
    if (G.TheInGameUI!.getSelectCount() === 0) G.TheInGameUI!.setGUICommand(null)

    //
    // always when becoming unselected should we remove any build placement icons because if
    // we have some and are in the middle of a build process, it must obiously be over now
    // because we are no longer selecting the dozer or worker
    //
    G.TheInGameUI!.placeBuildAvailable(null, null)
  }

  onPlayerRankChanged(p: Player): void {
    if (!p.isLocalPlayer()) return

    if (!(this.m_lastFlashedAtPointValue > G.ThePlayerList!.getLocalPlayer()!.getSciencePurchasePoints())) {
      if (G.TheTransitionHandler && G.TheInGameUI!.getInputEnabled()) G.TheTransitionHandler.setGroup('ControlBarArrow')
    }
    this.m_genStarFlash = true
    /// @todo implement me
    this.markUIDirty()
  }

  onPlayerSciencePurchasePointsChanged(p: Player): void {
    if (!p.isLocalPlayer()) return
    if (!(this.m_lastFlashedAtPointValue > G.ThePlayerList!.getLocalPlayer()!.getSciencePurchasePoints())) {
      if (G.TheTransitionHandler && G.TheInGameUI!.getInputEnabled()) G.TheTransitionHandler.setGroup('ControlBarArrow')
    }
    this.m_genStarFlash = true
    /// @todo implement me
    this.markUIDirty()
  }

  processContextSensitiveButtonClick(button: GameWindow | null, gadgetMessage: GadgetGameMessage): CBCommandStatus { return this.processCommandUI(button, gadgetMessage) }
  processContextSensitiveButtonTransition(button: GameWindow | null, gadgetMessage: GadgetGameMessage): CBCommandStatus { return this.processCommandTransitionUI(button, gadgetMessage) }

  /** is the drawable the currently selected drawable for the context sensitive UI? */
  isDrivingContextUI(draw: Drawable | null): boolean { return draw === this.m_currentSelectedDrawable }

  /** find existing command button if present */
  findCommandButton(name: string): CommandButton | null {
    const btn = this.findNonConstCommandButton(name)
    return btn && btn.friend_getFinalOverride()
  }

  /** Find existing command set by name */
  findCommandSet(name: string): CommandSet | null {
    const set = this.findNonConstCommandSet(name)
    return set && set.friend_getFinalOverride()
  }

  showPurchaseScience(): void {
    if (G.TheScriptEngine!.isGameEnding()) return
    this.populatePurchaseScience(G.ThePlayerList!.getLocalPlayer())
    this.m_genStarFlash = false
    const parent = this.m_contextParent[ContextParent.CP_PURCHASE_SCIENCE]!
    if (!parent.winIsHidden()) return
    parent.winHide(false)
    if (G.TheWritableGlobalData!.m_animateWindows) G.TheTransitionHandler!.setGroup('GenExpFade')
  }

  /** The second half of the two functions for the scheme of a player, which the C++ has twice. */
  private showBarOf(isObserver: () => boolean): void {
    const id0 = buttonPlaceBeaconID.key()
    const id1 = buttonIdleWorkerID.key()
    const id2 = buttonGeneralID.key()
    const buttonPlaceBeacon = G.TheWindowManager!.winGetWindowFromId(null, id0)
    const buttonIdleWorker = G.TheWindowManager!.winGetWindowFromId(null, id1)
    const buttonGeneral = G.TheWindowManager!.winGetWindowFromId(null, id2)

    if (isObserver()) {
      this.m_isObserverCommandBar = true
      this.switchToContext(ControlBarContext.CB_CONTEXT_OBSERVER_LIST, null)

      if (buttonPlaceBeacon) buttonPlaceBeacon.winHide(true)
      if (buttonIdleWorker) buttonIdleWorker.winHide(true)
      if (buttonGeneral) buttonGeneral.winEnable(false)
    } else {
      this.switchToContext(ControlBarContext.CB_CONTEXT_NONE, null)
      this.m_isObserverCommandBar = false

      if (buttonPlaceBeacon) {
        buttonPlaceBeacon.winHide((G.TheGameLogic!.getGameMode() !== GAME_LAN && G.TheGameLogic!.getGameMode() !== GAME_INTERNET) || !G.TheGameInfo!.isMultiPlayer())
      }
      if (buttonIdleWorker) buttonIdleWorker.winHide(false)
      if (buttonGeneral) {
        buttonGeneral.winHide(false)
        buttonGeneral.winEnable(true)
      }
    }
    this.switchControlBarStage(ControlBarStages.CONTROL_BAR_STAGE_DEFAULT)
  }

  hidePurchaseScience(): void {
    if (this.m_contextParent[ContextParent.CP_PURCHASE_SCIENCE]!.winIsHidden()) return

    this.m_contextParent[ContextParent.CP_PURCHASE_SCIENCE]!.winHide(true)
  }

  togglePurchaseScience(): void {
    if (this.m_contextParent[ContextParent.CP_PURCHASE_SCIENCE]!.winIsHidden()) this.showPurchaseScience()
    else this.hidePurchaseScience()
  }

  showSpecialPowerShortcut(): void {
    const player = G.ThePlayerList?.getLocalPlayer()
    if (G.TheScriptEngine!.isGameEnding() || !this.m_specialPowerShortcutParent || !player) return
    if (!this.anyShortcutButtonInUse() || (!player.hasAnyShortcutSpecialPower() && !this.hasAnyShortcutSelection())) return
    this.m_specialPowerShortcutParent.winHide(false)
    this.populateSpecialPowerShortcut(player)
  }

  /** The loop over the buttons that both functions around it have in the C++. */
  private anyShortcutButtonInUse(): boolean {
    for (let i = 0; i < this.m_currentlyUsedSpecialPowersButtons; ++i) if (this.m_specialPowerShortcutButtons[i]?.winGetUserData()) return true
    return false
  }

  hideSpecialPowerShortcut(): void {
    if (!this.m_specialPowerShortcutParent) return

    this.m_specialPowerShortcutParent.winHide(true)
  }

  animateSpecialPowerShortcut(isOn: boolean): void {
    if (!this.m_specialPowerShortcutParent || !this.m_animateWindowManagerForGenShortcuts || !this.m_currentlyUsedSpecialPowersButtons) return
    if (!this.anyShortcutButtonInUse()) return

    if (isOn) {
      this.m_animateWindowManagerForGenShortcuts.reset()
      this.m_animateWindowManagerForGenShortcuts.registerGameWindow(this.m_specialPowerShortcutParent, AnimTypes.WIN_ANIMATION_SLIDE_RIGHT, true, 500, 0)
    } else {
      this.m_animateWindowManagerForGenShortcuts.reverseAnimateWindow()
    }
  }

  getControlBarSchemeManager(): ControlBarSchemeManager | null { return this.m_controlBarSchemeManager }

  /** set the control bar to the proper scheme based off a player template that's passed in */
  setControlBarSchemeByPlayer(p: Player | null): void {
    if (this.m_controlBarSchemeManager) this.m_controlBarSchemeManager.setControlBarSchemeByPlayer(p)

    this.showBarOf(() => !p!.isPlayerActive())
  }

  setControlBarSchemeByName(name: string): void {
    if (this.m_controlBarSchemeManager) this.m_controlBarSchemeManager.setControlBarScheme(name)
    this.switchControlBarStage(ControlBarStages.CONTROL_BAR_STAGE_DEFAULT)
  }

  setControlBarSchemeByPlayerTemplate(pt: PlayerTemplate | null): void {
    if (this.m_controlBarSchemeManager) this.m_controlBarSchemeManager.setControlBarSchemeByPlayerTemplate(pt)

    this.showBarOf(() => pt === G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY('FactionObserver')))

    this.hidePurchaseScience()
  }

  updateBuildQueueDisabledImages(image: Image | null): void {
    if (!image) return
    // We have to do this because the build queue data might have been reset

    // get window pointers to all the buttons for the build queue
    for (const id of buildQueueIDs) id.key()
    for (let i = 0; i < MAX_BUILD_QUEUE_BUTTONS; i++) {
      // get window commented out cause I believe we already set this.  We'll see in a few minutes
      this.m_queueData[i]!.control = G.TheWindowManager!.winGetWindowFromId(this.m_contextParent[ContextParent.CP_BUILD_QUEUE]!, buildQueueIDs[i]!.key())

      GadgetButtonSetDisabledImage(this.m_queueData[i]!.control, image)
    }
  }

  updateRightHUDImage(image: Image | null): void {
    if (!this.m_rightHUDWindow || !image) return
    this.m_rightHUDWindow.winSetEnabledImage(0, image)
  }

  /** Empty in the C++ too: the markers were taken out. */
  updateCommandMarkerImage(image: Image | null): void {}

  /** The button images are overridden by a faction specific icon. */
  updateSlotExitImage(image: Image | null): void {
    //Hardcoding values here Not a good thing but there's no other way right now.
    if (!image) return

    for (const name of ['Command_StructureExit', 'Command_TransportExit', 'Command_BunkerExit', 'Command_FireBaseExit']) {
      const cmdButton = this.findNonConstCommandButton(name)
      if (cmdButton) cmdButton.setButtonImage(image)
    }
  }

  updateUpDownImages(
    toggleButtonUpIn: Image | null, toggleButtonUpOn: Image | null, toggleButtonUpPushed: Image | null, toggleButtonDownIn: Image | null, toggleButtonDownOn: Image | null,
    toggleButtonDownPushed: Image | null, generalButtonEnable: Image | null, generalButtonHighlight: Image | null,
  ): void {
    this.m_toggleButtonUpIn = toggleButtonUpIn
    this.m_toggleButtonUpOn = toggleButtonUpOn
    this.m_toggleButtonUpPushed = toggleButtonUpPushed
    this.m_toggleButtonDownIn = toggleButtonDownIn
    this.m_toggleButtonDownOn = toggleButtonDownOn
    this.m_toggleButtonDownPushed = toggleButtonDownPushed

    this.m_generalButtonEnable = generalButtonEnable
    this.m_generalButtonHighlight = generalButtonHighlight

    this.setUpDownImages()
  }

  preloadAssets(timeOfDay: TimeOfDay): void {
    if (this.m_controlBarSchemeManager) this.m_controlBarSchemeManager.preloadAssets(timeOfDay)
  }

  updateBuildUpClockColor(color: number): void { this.m_buildUpClockColor = color }

  /** Empty in the C++ too. */
  updatePurchaseScience(): void {}

  /** Initialize the Observer controls Must be called after we've already loaded the window. Translated from ControlBarObserver.cpp. */
  initObserverControls(): void {
    const manager = G.TheWindowManager!
    const file = ControlBarObserverFile
    file.ObserverPlayerInfoWindow = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ObserverPlayerInfoWindow'))
    file.ObserverPlayerListWindow = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ObserverPlayerListWindow'))

    for (let i = 0; i < MAX_BUTTONS; i++) {
      file.buttonPlayerID[i] = NAMEKEY(format('ControlBar.wnd:ButtonPlayer%d', i))
      file.buttonPlayer[i] = manager.winGetWindowFromId(file.ObserverPlayerListWindow, file.buttonPlayerID[i]!)
      file.staticTextPlayerID[i] = NAMEKEY(format('ControlBar.wnd:StaticTextPlayer%d', i))
      file.staticTextPlayer[i] = manager.winGetWindowFromId(file.ObserverPlayerListWindow, file.staticTextPlayerID[i]!)
    }

    file.staticTextNumberOfUnits = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:StaticTextNumberOfUnits'))
    file.staticTextNumberOfBuildings = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:StaticTextNumberOfBuildings'))
    file.staticTextNumberOfUnitsKilled = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:StaticTextNumberOfUnitsKilled'))
    file.staticTextNumberOfUnitsLost = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:StaticTextNumberOfUnitsLost'))
    file.staticTextPlayerName = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:StaticTextPlayerName'))
    file.winFlag = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:WinFlag'))
    file.winGeneralPortrait = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:WinGeneralPortrait'))

    file.buttonCancelID = NAMEKEY('ControlBar.wnd:ButtonCancel')
  }

  setObserverLookAtPlayer(p: Player | null): void { this.m_observerLookAtPlayer = p }
  getObserverLookAtPlayer(): Player | null { return this.m_observerLookAtPlayer }
  populateObserverInfoWindow(): void { return untranslated('ControlBar::populateObserverInfoWindow') }

  /** Translated from ControlBarObserver.cpp. */
  populateObserverList(): void {
    const { buttonPlayer, staticTextPlayer } = ControlBarObserverFile
    let currentButton = 0

    const showPlayer = (p: Player): GameWindow => {
      const button = buttonPlayer[currentButton]!
      GadgetButtonSetData(button, p)
      GadgetButtonSetEnabledImage(button, p.getPlayerTemplate()!.getEnabledImage())
      button.winSetTooltip(p.getPlayerDisplayName())
      button.winHide(false)
      button.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)
      return staticTextPlayer[currentButton]!
    }
    const showText = (staticText: GameWindow, p: Player): void => {
      const playerColor = p.getPlayerColor()
      const backColor = GameMakeColor(0, 0, 0, 255)
      staticText.winSetEnabledTextColors(playerColor, backColor)
      staticText.winHide(false)
    }

    if (G.TheRecorder!.isMultiplayer()) {
      for (let i = 0; i < MAX_SLOTS; ++i) {
        const p = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(format('player%d', i)))
        if (p) {
          if (p.isPlayerObserver()) continue
          const staticText = showPlayer(p)

          // A fault of the C++: with an observer or an empty slot before it, the team is that of another slot.
          const slot = G.TheGameInfo!.getConstSlot(currentButton)!
          showText(staticText, p)
          let teamStr = format('Team:%d', slot.getTeamNumber() + 1)
          if (slot.isAI() && slot.getTeamNumber() === -1) teamStr = 'Team:AI'

          const text = format(G.TheGameText!.fetch('CONTROLBAR:ObsPlayerLabel'), p.getPlayerDisplayName(), G.TheGameText!.fetch(teamStr))

          GadgetStaticTextSetText(staticText, text)

          ++currentButton
        }
      }
    } else {
      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
        const p = G.ThePlayerList!.getNthPlayer(i)
        if (p && !p.isPlayerObserver() && p.getPlayerType() === PlayerType.PLAYER_HUMAN) {
          const staticText = showPlayer(p)

          showText(staticText, p)
          GadgetStaticTextSetText(staticText, p.getPlayerDisplayName())

          ++currentButton
          break
        }
      }
    }
    for (; currentButton < MAX_BUTTONS; ++currentButton) {
      buttonPlayer[currentButton]!.winHide(true)
      staticTextPlayer[currentButton]!.winHide(true)
    }
  }

  isObserverControlBarOn(): boolean { return this.m_isObserverCommandBar }

  // Functions for repositioning/resizing the control bar
  switchControlBarStage(stage: ControlBarStages): void {
    if (stage < ControlBarStages.CONTROL_BAR_STAGE_DEFAULT || stage >= ControlBarStages.MAX_CONTROL_BAR_STAGES) return
    if (G.TheRecorder && G.TheRecorder.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK) return
    switch (stage) {
      case ControlBarStages.CONTROL_BAR_STAGE_DEFAULT:
        this.setDefaultControlBarConfig()
        break
      case ControlBarStages.CONTROL_BAR_STAGE_LOW:
        this.setLowControlBarConfig()
        break
      case ControlBarStages.CONTROL_BAR_STAGE_HIDDEN:
        this.setHiddenControlBar()
        break
    }
  }

  toggleControlBarStage(): void {
    if (this.m_currentControlBarStage === ControlBarStages.CONTROL_BAR_STAGE_DEFAULT) this.switchControlBarStage(ControlBarStages.CONTROL_BAR_STAGE_LOW)
    else this.switchControlBarStage(ControlBarStages.CONTROL_BAR_STAGE_DEFAULT)
  }

  /** Lets the button of the general flash. It gives no image in the C++ either. */
  getStarImage(): Image | null {
    const points = G.ThePlayerList!.getLocalPlayer()!.getSciencePurchasePoints()
    if (this.m_lastFlashedAtPointValue > points || points <= 0) this.m_genStarFlash = false
    else this.m_lastFlashedAtPointValue = points

    const win = G.TheWindowManager!.winGetWindowFromId(null, buttonGeneralID.key())
    if (!win) return null

    const highlight = this.m_genStarFlash && G.TheGameLogic!.getFrame() % LOGICFRAMES_PER_SECOND > LOGICFRAMES_PER_SECOND / 2
    GadgetButtonSetEnabledImage(win, highlight ? this.m_generalButtonHighlight : this.m_generalButtonEnable)
    return null
  }
  getBorderColor(): number { return this.m_commandBarBorderColor }
  updateBorderColor(color: number): void { this.m_commandBarBorderColor = color }

  /** Set the command data into the control */
  setControlCommand(button: GameWindow, commandButton: CommandButton | null): void {
    // the window must be a gadget button
    if (button.winGetInputFunc() !== GadgetPushButtonInput) return

    // sanity
    if (commandButton === null) return

    //
    // set the button gadget control to be a normal button or a check like button if
    // the command says it needs one
    //
    if ((commandButton.getOptions() & CommandOption.CHECK_LIKE) !== 0) GadgetButtonEnableCheckLike(button, true, false)
    else GadgetButtonEnableCheckLike(button, false, false)

    //
    // set the imagry ... note that for 99% of the command buttons it's sufficient to specify
    // only the disabled, enabled, hilite, and hilite pushed images.  For push-like buttons
    // we actually utilize all the state available to a GameWindow.  We will replicate the
    // hilite pushed image to be the enabled pushed image ... and we will also replicate
    // the disabled image to be the disabled pushed image.  For complete control over all
    // the states of these buttons we would add additional lines to the INI for a command
    // button and store those additional images in the command button
    //
    if (commandButton.getButtonImage()) GadgetButtonSetEnabledImage(button, commandButton.getButtonImage())

    // set the text
    if (commandButton.getTextLabel() !== '' || commandButton.getScienceVec().length !== 0) button.winSetTooltipFunc(commandButtonTooltip)
    else GadgetButtonSetText(button, '')

    // save the command in the user data of the window
    GadgetButtonSetData(button, commandButton)

    this.setCommandBarBorder(button, commandButton.getCommandButtonMappedBorderType())

    if (G.TheHotKeyManager) {
      const hotKey = G.TheHotKeyManager.searchHotKey(commandButton.getTextLabel())
      if (hotKey !== '') G.TheHotKeyManager.addHotKey(button, hotKey)
    }
    GadgetButtonSetAltSound(button, 'GUICommandBarClick')
  }

  getForegroundMarkerPos(x: Ref<number>, y: Ref<number>): void {
    x.value = this.m_controlBarForegroundMarkerPos.x
    y.value = this.m_controlBarForegroundMarkerPos.y
  }

  getBackgroundMarkerPos(x: Ref<number>, y: Ref<number>): void {
    x.value = this.m_controlBarBackgroundMarkerPos.x
    y.value = this.m_controlBarBackgroundMarkerPos.y
  }

  /** Parse a command set */
  static parseCommandSetDefinition(ini: INI): void {
    // read the name
    const name = ini.getNextToken()

    // find existing item if present
    let commandSet = G.TheControlBar!.findNonConstCommandSet(name)
    if (commandSet === null) {
      // allocate a new item
      commandSet = G.TheControlBar!.newCommandSet(name)
      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) commandSet.markAsOverride()
    } else if (ini.getLoadType() !== INILoadType.INI_LOAD_CREATE_OVERRIDES) {
      //Holy crap, this sucks to debug!!!
      //If you have two different command sets, the previous
      //code would simply allow you to define multiple command set
      //with the same name, and just nuke the old button with the new one.
      throw new Error('INI_INVALID_DATA')
    } else {
      commandSet = G.TheControlBar!.newCommandSetOverride(commandSet)
    }

    // parse the ini definition
    ini.initFromINI(commandSet, commandSet!.friend_getFieldParse())
  }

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

  /** Empty in the C++ too. */
  drawTransitionHandler(): void {}
  getArrowImage(): Image | null { return this.m_genArrow }
  setArrowImage(arrowImage: Image | null): void { this.m_genArrow = arrowImage }

  initSpecialPowershortcutBar(player: Player | null): void {
    for (let i = 0; i < MAX_SPECIAL_POWER_SHORTCUTS; ++i) {
      this.m_specialPowerShortcutButtonParents[i] = null
      this.m_specialPowerShortcutButtons[i] = null
    }

    if (this.m_specialPowerLayout) {
      this.m_specialPowerLayout.destroyWindows()
      this.m_specialPowerLayout.destroy()
      this.m_specialPowerLayout = null
    }
    this.m_specialPowerShortcutParent = null
    this.m_currentlyUsedSpecialPowersButtons = 0
    const pt = player!.getPlayerTemplate()

    if (!player || !pt || !player.isLocalPlayer() || pt.getSpecialPowerShortcutButtonCount() === 0 || pt.getSpecialPowerShortcutWinName() === '' || !player.isPlayerActive()) return
    this.m_currentlyUsedSpecialPowersButtons = pt.getSpecialPowerShortcutButtonCount()
    const layoutName = pt.getSpecialPowerShortcutWinName()
    this.m_specialPowerLayout = G.TheWindowManager!.winCreateLayout(layoutName)
    this.m_specialPowerLayout!.hide(true)

    this.m_specialPowerShortcutParent = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY(`${layoutName}:GenPowersShortcutBarParent`))

    const tempName = `${layoutName}:ButtonCommand%d`
    const parentName = `${layoutName}:ButtonParent%d`
    this.m_currentlyUsedSpecialPowersButtons = Math.min(pt.getSpecialPowerShortcutButtonCount(), MAX_SPECIAL_POWER_SHORTCUTS)
    for (let i = 0; i < MAX_SPECIAL_POWER_SHORTCUTS; i++) {
      const button = G.TheWindowManager!.winGetWindowFromId(this.m_specialPowerShortcutParent, NAMEKEY(format(tempName, i + 1)))
      this.m_specialPowerShortcutButtons[i] = button
      button?.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)
      // Oh god... this is a total hack for shortcut buttons to handle rendering text top left corner...
      button?.winSetStatus(WIN_STATUS_SHORTCUT_BUTTON)

      this.m_specialPowerShortcutButtonParents[i] = G.TheWindowManager!.winGetWindowFromId(this.m_specialPowerShortcutParent, NAMEKEY(format(parentName, i + 1)))
    }
  }

  triggerRadarAttackGlow(): void {
    if (!this.m_radarAttackGlowWindow) return
    this.m_radarAttackGlowOn = true
    this.m_remainingRadarAttackGlowFrames = RADAR_ATTACK_GLOW_FRAMES
    if ((this.m_radarAttackGlowWindow.winGetStatus() & WIN_STATUS_ENABLED) !== 0) this.m_radarAttackGlowWindow.winEnable(false)
  }

  /** Draw superweapon ready multipliers. */
  drawSpecialPowerShortcutMultiplierText(): void {
    for (let i = 0; i < this.m_currentlyUsedSpecialPowersButtons; i++) {
      const win = this.m_specialPowerShortcutButtons[i]
      if (!win || win.winIsHidden()) continue
      const command = GadgetButtonGetData(win) as CommandButton | null
      if (command === null) continue

      const spTemplate = command.getSpecialPowerTemplate()
      const numReady = spTemplate ? G.ThePlayerList!.getLocalPlayer()!.countReadyShortcutSpecialPowersOfType(spTemplate.getSpecialPowerType()) : 0
      GadgetButtonSetText(win, numReady > 1 ? `${numReady}` : '') // Lorenzen changed... Displaying a "1" is superfluous
    }
  }

  hasAnyShortcutSelection(): boolean {
    for (let i = 0; i < this.m_currentlyUsedSpecialPowersButtons; i++) {
      const win = this.m_specialPowerShortcutButtons[i]
      if (!win || win.winIsHidden()) continue
      const command = GadgetButtonGetData(win) as CommandButton | null
      if (command && command.getCommandType() === GUICommandType.GUI_COMMAND_SELECT_ALL_UNITS_OF_TYPE) return true
    }
    return false
  }

  updateRadarAttackGlow(): void {
    if (!this.m_radarAttackGlowOn || !this.m_radarAttackGlowWindow) return
    this.m_remainingRadarAttackGlowFrames--
    if (this.m_remainingRadarAttackGlowFrames <= 0) {
      this.m_radarAttackGlowOn = false
      this.m_radarAttackGlowWindow.winEnable(true)
      return
    }

    if (this.m_remainingRadarAttackGlowFrames % RADAR_ATTACK_GLOW_NUM_TIMES === 0) {
      this.m_radarAttackGlowWindow.winEnable((this.m_radarAttackGlowWindow.winGetStatus() & WIN_STATUS_ENABLED) === 0)
    }
  }

  setDefaultControlBarConfig(): void {
    this.m_currentControlBarStage = ControlBarStages.CONTROL_BAR_STAGE_DEFAULT
    G.TheTacticalView!.setHeight(REAL_TO_INT(fround(fround(G.TheDisplay!.getHeight()) * fround(0.8))))
    this.m_contextParent[ContextParent.CP_MASTER]!.winSetPosition(this.m_defaultControlBarPosition.x, this.m_defaultControlBarPosition.y)
    this.m_contextParent[ContextParent.CP_MASTER]!.winHide(false)
    this.repopulateBuildTooltipLayout()
    this.setUpDownImages()
  }

  setSquishedControlBarConfig(): void {
    if (this.m_currentControlBarStage === ControlBarStages.CONTROL_BAR_STAGE_SQUISHED) return
    this.m_currentControlBarStage = ControlBarStages.CONTROL_BAR_STAGE_SQUISHED
    this.m_contextParent[ContextParent.CP_MASTER]!.winSetPosition(this.m_defaultControlBarPosition.x, this.m_defaultControlBarPosition.y)

    this.repopulateBuildTooltipLayout()
    G.TheTacticalView!.setHeight(G.TheDisplay!.getHeight())
    this.m_controlBarSchemeManager!.setControlBarSchemeByPlayerTemplate(G.ThePlayerList!.getLocalPlayer()!.getPlayerTemplate(), true)
  }

  setLowControlBarConfig(): void {
    this.m_currentControlBarStage = ControlBarStages.CONTROL_BAR_STAGE_LOW
    const x = this.m_defaultControlBarPosition.x
    const y = DOUBLE_TO_INT(G.TheDisplay!.getHeight() - 0.1 * G.TheDisplay!.getHeight())
    G.TheTacticalView!.setHeight(G.TheDisplay!.getHeight())
    this.m_contextParent[ContextParent.CP_MASTER]!.winSetPosition(x, y)
    this.m_contextParent[ContextParent.CP_MASTER]!.winHide(false)
    this.setUpDownImages()
  }

  setHiddenControlBar(): void {
    this.m_currentControlBarStage = ControlBarStages.CONTROL_BAR_STAGE_HIDDEN
    this.m_contextParent[ContextParent.CP_MASTER]!.winHide(true)
  }

  /** Find a command button of the given name if present */
  findNonConstCommandButton(name: string): CommandButton | null {
    for (let command = this.m_commandButtons; command; command = command.getNext()) if (command.getName() === name) return command.getFinalOverride()

    return null // not found
  }

  /** Allocate a new command button, assign name, and tie to list */
  newCommandButton(name: string): CommandButton {
    // allocate new button
    const newButton = new CommandButton()

    // assign name
    newButton.setName(name)

    // link to list
    newButton.friend_addToList(refTo(this as ControlBar, 'm_commandButtons'))

    // return the new button
    return newButton
  }

  newCommandButtonOverride(buttonToOverride: CommandButton | null): CommandButton | null {
    if (!buttonToOverride) return null

    // allocate new button
    const newOverride = new CommandButton()

    newOverride.set(buttonToOverride)

    newOverride.markAsOverride()
    buttonToOverride.setNextOverride(newOverride)

    return newOverride
  }

  /** Allocate a new command set, link to list, initialize to default, and return it */
  newCommandSet(name: string): CommandSet {
    // allocate a new set
    const set = new CommandSet(name)
    // add it to the list.
    set.friend_addToList(refTo(this as ControlBar, 'm_commandSets'))
    // return the newly created set
    return set
  }

  /** Create an overridden command set. */
  newCommandSetOverride(setToOverride: CommandSet | null): CommandSet | null {
    if (!setToOverride) return null

    // allocate a new set
    const set = new CommandSet(setToOverride.getName())

    // it's an override; DON'T add it to the main list.
    // A fault of the C++: the copy takes m_nextOverride too. So of two overrides of one set in one map the first stays the final one.
    set.set(setToOverride)
    set.markAsOverride()

    setToOverride.setNextOverride(set)

    return set
  }

  /**
   * Given the drawables that we have selected into our context sensitive UI, evaluate
   * and perform all UI manipulations to make the GUI show to the user what we want them
   * to see
   */
  evaluateContextUI(): void {
    //
    // the UI has been "evaluated" and is now displaying the most current and correct
    // information to the player
    //
    this.m_UIDirty = false

    // if our purchase science window is up, we will want to update it by repopulating it.
    if (!this.m_contextParent[ContextParent.CP_PURCHASE_SCIENCE]!.winIsHidden()) this.showPurchaseScience()

    // erase any current state of the GUI by switching out to the empty context
    this.switchToContext(ControlBarContext.CB_CONTEXT_NONE, null)

    // sanity, nothing selected
    if (G.TheInGameUI!.getSelectCount() === 0) return
    const selectedDrawables = G.TheInGameUI!.getAllSelectedDrawables()
    if (selectedDrawables.length === 0) return

    const isBeacon = (obj: Object): boolean => obj.getControllingPlayer()!.getPlayerTemplate()!.getBeaconTemplate() === obj.getTemplate()!.getName()

    //Make sure the selected objects are in fact, controllable! If not, then
    //we don't show any GUI commands for them!!!
    //This is used when we select enemy objects or objects on another team.
    if (!G.TheInGameUI!.areSelectedObjectsControllable()) {
      //Also make sure the unit isn't a garrisonable neutral civ team building!
      const draw = selectedDrawables[0]!
      const obj = draw && draw.getObject()
      if (!obj) return

      const owner = obj.getControllingPlayer()
      if (owner && owner.getPlayerTemplate() && isBeacon(obj)) this.switchToContext(ControlBarContext.CB_CONTEXT_BEACON, draw)
      else this.switchToContext(ControlBarContext.CB_CONTEXT_NONE, draw)

      //Check for a contain interface and a enemy relationship and reject that!
      const contain = obj.getContain()
      if (!contain || contain.getContainMax() <= 0) return

      const player = G.ThePlayerList!.getLocalPlayer()
      const otherPlayer = contain.getApparentControllingPlayer(player) || obj.getControllingPlayer()
      if (!player || !otherPlayer) return
      const relation = player.getRelationship(otherPlayer.getDefaultTeam())

      //The only case we can actually see a non-controlled controlbar is a neutral garrisonable structure.
      //Can't peek inside enemy/allied containers period!
      if (!contain.isGarrisonable() || relation !== Relationship.NEUTRAL) return
    }

    //
    // when we have multiple things selected, we will only display the common commands
    // in the center command bar that can be displayed with multi-units selected
    //
    const drawToEvaluateFor = this.getDrawableToEvaluate()
    if (drawToEvaluateFor === null) {
      if (G.TheInGameUI!.getSelectCount() > 1) this.switchToContext(ControlBarContext.CB_CONTEXT_MULTI_SELECT, null)
      return
    }

    // either we have exactly one drawable, or we have isolated one to evaluate for...
    const obj = drawToEvaluateFor.getObject()
    if (obj === null) return

    // we show no interface for objects being sold
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return

    const update = obj.findUpdateModule(key_OCLUpdate.key())

    // under construction is more important than anything
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
      this.switchToContext(ControlBarContext.CB_CONTEXT_UNDER_CONSTRUCTION, drawToEvaluateFor)
      return
    }

    // check for a regular switch to the appropriate context
    const cmi = obj.getContain()
    if (cmi && cmi.isGarrisonable() && obj.getCommandSetString() === '') {
      //Kris: This is a convenient section to graft an inventory commandset for
      //garrisoned troops. However, we only want to use this if we DON'T have
      //a commandset defined. If we do, then trust that the commandset will
      //handle it!

      // we cannot select objects that are controlled by our enemies
      const relationship = G.ThePlayerList!.getLocalPlayer()!.getRelationship(obj.getTeam())
      if (obj.isLocallyControlled() || relationship === Relationship.NEUTRAL) this.switchToContext(ControlBarContext.CB_CONTEXT_STRUCTURE_INVENTORY, drawToEvaluateFor)
    } else if (update) this.switchToContext(ControlBarContext.CB_CONTEXT_OCL_TIMER, drawToEvaluateFor)
    else if (obj.getCommandSetString() !== '') this.switchToContext(ControlBarContext.CB_CONTEXT_COMMAND, drawToEvaluateFor)
    else if (isBeacon(obj)) this.switchToContext(ControlBarContext.CB_CONTEXT_BEACON, drawToEvaluateFor)
    else this.switchToContext(ControlBarContext.CB_CONTEXT_NONE, drawToEvaluateFor)
  }

  addCommonCommands(draw: Drawable | null, firstDrawable: boolean): void { return untranslated('ControlBar::addCommonCommands') }

  /** hide/un-hide the windows of the contexts: all are hidden but the one given */
  private showOnly(shown: ContextParent | null): void {
    for (const parent of parentsOfContexts) this.m_contextParent[parent]!.winHide(parent !== shown)
  }

  /**
   * Switch the user interface to the new context specified and fill out any of the
   * art and/or buttons that we need to for the new context using data from the object
   * passed in
   */
  switchToContext(context: ControlBarContext, draw: Drawable | null): void {
    // restore the right hud to a plain window
    this.setPortraitByObject(null)

    const obj = draw ? draw.getObject() : null
    this.setPortraitByObject(obj)

    // if we're switching context, we have to repopulate the hotkey manager
    if (G.TheHotKeyManager) G.TheHotKeyManager.reset()

    // ... and also remove any radius cursor that is active.
    G.TheInGameUI!.setRadiusCursorNone()

    // save a pointer for the currently selected drawable
    this.m_currentSelectedDrawable = draw

    if (IsInGameChatActive() === false && G.TheGameLogic && !G.TheGameLogic.isInShellGame()) G.TheWindowManager!.winSetFocus(null)

    // hide/un-hide the appropriate windows for the context
    switch (context) {
      case ControlBarContext.CB_CONTEXT_NONE:
        // show or hide the right window groups
        this.showOnly(null)

        //Clear any potentially flashing buttons!
        for (const win of this.m_commandWindows) {
          // the implementation won't necessarily use the max number of windows possible
          if (win) win.winClearStatus(WIN_STATUS_FLASHING)
        }
        // if there is a current selected drawable then we wil display a selection portrait if present
        //Set the correct portrait.
        if (draw) this.setPortraitByObject(draw.getObject())

        // do not show any rally point marker
        this.showRallyPoint(null)

        break

      case ControlBarContext.CB_CONTEXT_COMMAND:
        this.showOnly(ContextParent.CP_COMMAND)

        // fill the specific UI info
        this.populateCommand(draw!.getObject())

        //
        // for objects that are able to create units, we show a build queue if we actually
        // actually have something in production, otherwise we show the selection portrait
        //
        if (obj) {
          const pu = obj.getProductionUpdateInterface()

          if (pu && pu.firstProduction() !== null) {
            this.m_contextParent[ContextParent.CP_BUILD_QUEUE]!.winHide(false)
            this.populateBuildQueue(obj)
            this.setPortraitByObject(null)
          } else {
            this.setPortraitByObject(obj)
          }
        }

        break

      case ControlBarContext.CB_CONTEXT_STRUCTURE_INVENTORY:
        this.showOnly(ContextParent.CP_COMMAND)

        // fill the specific UI info
        this.populateStructureInventory(draw!.getObject())
        break

      case ControlBarContext.CB_CONTEXT_BEACON:
        this.showOnly(ContextParent.CP_BEACON)

        // fill the specific UI info
        this.populateBeacon(draw!.getObject())
        break

      case ControlBarContext.CB_CONTEXT_UNDER_CONSTRUCTION:
        this.showOnly(ContextParent.CP_UNDER_CONSTRUCTION)

        // fill the specific UI info
        this.populateUnderConstruction(draw!.getObject())
        break

      case ControlBarContext.CB_CONTEXT_OCL_TIMER:
        this.showOnly(ContextParent.CP_OCL_TIMER)

        // fill the specific UI info
        this.populateOCLTimer(draw!.getObject())
        break

      case ControlBarContext.CB_CONTEXT_MULTI_SELECT:
        this.showOnly(ContextParent.CP_COMMAND) // multi select shows common commands

        // fill the specific UI info
        this.populateMultiSelect()
        break

      case ControlBarContext.CB_CONTEXT_OBSERVER_LIST:
        this.showOnly(ContextParent.CP_OBSERVER_LIST)

        // fill the specific UI info
        this.populateObserverList()
        break
    }

    // save our context
    this.m_currContext = context
  }

  /**
   * set the command for the button identified by the window name
   * NOTE that parent may be NULL, it only helps to speed up the search for a particular
   * window ID
   */
  setControlCommand_AsciiString_GameWindow_CommandButton(buttonWindowName: string, parent: GameWindow | null, commandButton: CommandButton | null): void {
    const winID = NAMEKEY(buttonWindowName)
    const win = G.TheWindowManager!.winGetWindowFromId(parent, winID)

    if (win === null) return

    // call the workhorse
    this.setControlCommand(win, commandButton)
  }

  /** show/hide the portrait window image */
  setPortraitByImage(image: Image | null): void {
    if (image) {
      this.m_rightHUDUnitSelectParent!.winHide(false)
      this.m_rightHUDCameoWindow!.winSetEnabledImage(0, image)
      this.m_rightHUDWindow!.winClearStatus(WIN_STATUS_IMAGE)
      this.m_rightHUDCameoWindow!.winSetStatus(WIN_STATUS_IMAGE)
      for (let i = 0; i < MAX_UPGRADE_CAMEO_UPGRADES; ++i) this.m_rightHUDUpgradeCameos[i]!.winHide(true)
    } else {
      this.m_rightHUDWindow!.winSetStatus(WIN_STATUS_IMAGE)
      this.m_rightHUDCameoWindow!.winClearStatus(WIN_STATUS_IMAGE)
      this.m_rightHUDUnitSelectParent!.winHide(true)
      for (let i = 0; i < MAX_UPGRADE_CAMEO_UPGRADES; ++i) this.m_rightHUDUpgradeCameos[i]!.winHide(true)
    }
  }

  /**
   * show/hide the portrait image by object.  We like to use this method as opposed to the
   * plain image one above so that we can build more intelligence into what portrait to
   * show for an object given its current state or object type
   */
  setPortraitByObject(obj: Object | null): void {
    if (obj) {
      if (obj.isKindOf(KindOfType.KINDOF_SHOW_PORTRAIT_WHEN_CONTROLLED) && !obj.isLocallyControlled()) {
        //Handles civ vehicles without terrorists in them
        this.setPortraitByObject(null)
        return
      }

      let thing = obj.getTemplate()!
      let player = obj.getControllingPlayer()

      //If we have an enemy stealth disguised unit, swap portraits!
      const draw = obj.getDrawable()
      if (draw && draw.getStealthLook() === StealthLookType.STEALTHLOOK_DISGUISED_ENEMY) {
        thing = draw.getTemplate()!
        if (thing.isKindOf(KindOfType.KINDOF_SHOW_PORTRAIT_WHEN_CONTROLLED)) {
          //If a bomb truck disguises as a civ vehicle, don't use it's portrait (or else you'll see the terrorist).
          this.setPortraitByObject(null)
          return
        }
        const stealth = obj.getStealth()
        if (stealth && stealth.isDisguised()) {
          //Fake player upgrades too!
          player = G.ThePlayerList!.getNthPlayer(stealth.getDisguisedPlayerIndex())
        }
      }

      const portrait = thing.getSelectedPortraitImage()

      this.m_rightHUDUnitSelectParent!.winHide(false)
      // enable the window window as an image window and set the image
      this.m_rightHUDCameoWindow!.winSetEnabledImage(0, portrait)

      //Display the veterancy rank of the object on the portrait.
      const image = ControlBar.calculateVeterancyOverlayForObject(obj)
      GadgetButtonDrawOverlayImage(this.m_rightHUDCameoWindow, image)

      this.m_rightHUDWindow!.winClearStatus(WIN_STATUS_IMAGE)
      this.m_rightHUDCameoWindow!.winSetStatus(WIN_STATUS_IMAGE)

      for (let i = 0; i < MAX_UPGRADE_CAMEO_UPGRADES; ++i) {
        const cameo = this.m_rightHUDUpgradeCameos[i]!
        const upgradeName = thing.getUpgradeCameoName(i)
        if (upgradeName === '') {
          cameo.winHide(true)
          continue
        }
        const ut = G.TheUpgradeCenter!.findUpgrade(upgradeName)
        if (!ut) {
          cameo.winHide(true)
          continue
        }

        cameo.winHide(false)
        cameo.winSetEnabledImage(0, ut.getButtonImage())
        //Object level upgrades
        if (obj.hasUpgrade(ut)) cameo.winEnable(true)
        //Player level upgrades
        else if (player && player.hasUpgradeComplete(ut)) cameo.winEnable(true)
        //Failure
        else cameo.winEnable(false)
      }
    } else {
      this.m_rightHUDUnitSelectParent!.winHide(true)
      this.m_rightHUDWindow!.winSetStatus(WIN_STATUS_IMAGE)
      this.m_rightHUDCameoWindow!.winClearStatus(WIN_STATUS_IMAGE)
      for (let i = 0; i < MAX_UPGRADE_CAMEO_UPGRADES; ++i) this.m_rightHUDUpgradeCameos[i]!.winHide(true)

      //Clear any overlay the portrait had on it.
      GadgetButtonDrawOverlayImage(this.m_rightHUDCameoWindow, null)
    }
  }

  /**
   * Show a rally point marker at the world location specified.  If no location is specified
   * any marker that we might have visible is hidden
   */
  showRallyPoint(loc: Coord3D | null): void {
    // if loc is NULL, destroy any rally point drawble we have shown
    if (loc === null) {
      // destroy rally point drawable if present
      if (this.m_rallyPointDrawableID !== DrawableID.INVALID_DRAWABLE_ID) G.TheGameClient!.destroyDrawable(G.TheGameClient!.findDrawableByID(this.m_rallyPointDrawableID))
      this.m_rallyPointDrawableID = DrawableID.INVALID_DRAWABLE_ID
    } else {
      let marker: Drawable | null = null

      // create a rally point drawble if necessary
      if (this.m_rallyPointDrawableID === DrawableID.INVALID_DRAWABLE_ID) {
        const ttn = G.TheThingFactory!.findTemplate('RallyPointMarker')
        // Of the reference: data without the marker.
        if (!ttn) return
        marker = G.TheThingFactory!.newDrawable(ttn)
        marker.setDrawableStatus(DrawableStatus.DRAWABLE_STATUS_NO_SAVE)
        this.m_rallyPointDrawableID = marker.getID()
      } else marker = G.TheGameClient!.findDrawableByID(this.m_rallyPointDrawableID)

      // set the position of the rally point drawble to the position passed in
      marker!.setPosition(loc)
      marker!.setOrientation(G.TheWritableGlobalData!.m_downwindAngle) //To blow down wind -- ML

      // set the marker colors to that of the local player
      const player = G.ThePlayerList!.getLocalPlayer()!

      if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) marker!.setIndicatorColor(player.getPlayerNightColor())
      else marker!.setIndicatorColor(player.getPlayerColor())
    }
  }

  /** post process step, after all commands and command sets are loaded */
  postProcessCommands(): void {
    for (let button = this.m_commandButtons; button; button = button.friend_getNext()) button.cacheButtonImage()
  }

  resetCommonCommandData(): void { return untranslated('ControlBar::resetCommonCommandData') }

  static populateButtonProc(obj: Object | null, userData: void | null): void { return untranslated('ControlBar::populateButtonProc') }
  /** The command sets with the sciences of rank 1, 3 and 8 for a player, null for one that does not exist. Null when the template of the player does not name all three. */
  private getPurchaseScienceCommandSets(player: Player | null): (CommandSet | null)[] | null {
    const pt = player && player.getPlayerTemplate()
    if (!pt) return null
    const names = [pt.getPurchaseScienceCommandSetRank1(), pt.getPurchaseScienceCommandSetRank3(), pt.getPurchaseScienceCommandSetRank8()]
    return names.includes('') ? null : names.map(name => this.findCommandSet(name))
  }

  /**
   * The player does have the special power! Now determine if the images require
   * enhancement based on upgraded versions. This is determined by the command
   * button specifying a vector of sciences in the command button.
   * False where the C++ leaves the button and goes on with the next.
   */
  copyFromPurchaseButton(player: Player, commandButton: CommandButton, shortcutButton: boolean): boolean {
    //Keep going until we reach the end or don't have the required science!
    let science: ScienceType | null = null
    for (const next of commandButton.getScienceVec()) {
      if (!player.hasScience(next)) break
      science = next
    }
    if (science === null) return true

    const commandSets = this.getPurchaseScienceCommandSets(player)
    if (!commandSets || commandSets.includes(null)) return false

    for (let rank = 0; rank < commandSets.length; rank++) {
      for (let i = 0; i < purchaseScienceCounts[rank]!; i++) {
        const command = commandSets[rank]!.getCommandButton(i)
        //All purchase sciences specify a single science.
        if (command && command.getCommandType() === GUICommandType.GUI_COMMAND_PURCHASE_SCIENCE && command.getScienceVec()[0] === science) {
          commandButton.copyImagesFrom(command, true)
          commandButton.copyButtonTextFrom(command, shortcutButton, true)
          return true
        }
      }
    }
    return true
  }

  populatePurchaseScience(player: Player | null): void {
    if (G.TheScriptEngine!.isGameEnding()) return
    // get command set
    const commandSets = this.getPurchaseScienceCommandSets(player)
    if (!commandSets) return

    const windows = [this.m_sciencePurchaseWindowsRank1, this.m_sciencePurchaseWindowsRank3, this.m_sciencePurchaseWindowsRank8]
    for (const ofRank of windows) for (const win of ofRank) win?.winHide(true)

    // if no command set match is found hide all the buttons
    if (commandSets.includes(null)) return

    // populate the button with commands defined
    for (let rank = 0; rank < windows.length; rank++) {
      for (let i = 0; i < purchaseScienceCounts[rank]!; i++) {
        const win = windows[rank]![i]
        if (win) this.populatePurchaseScienceButton(player!, win, commandSets[rank]!.getCommandButton(i), rank === 0)
      }
    }

    const parent = this.m_contextParent[ContextParent.CP_PURCHASE_SCIENCE]!
    let win = G.TheWindowManager!.winGetWindowFromId(parent, NAMEKEY('GeneralsExpPoints.wnd:StaticTextRankPointsAvailable'))
    if (win) GadgetStaticTextSetText(win, `${player!.getSciencePurchasePoints()}`)

    win = G.TheWindowManager!.winGetWindowFromId(parent, progressBarExperienceID.key())
    if (win) GadgetProgressBarSetProgress(win, getExperienceProgress(player!))

    win = G.TheWindowManager!.winGetWindowFromId(parent, NAMEKEY('GeneralsExpPoints.wnd:StaticTextTitle'))
    if (win) GadgetStaticTextSetText(win, G.TheGameText!.fetch(`SCIENCE:Rank${player!.getRankLevel()}`))

    //
    // to avoid a one frame delay where windows may become enabled/disabled, run the update
    // at once to get it all in the correct state immediately
    //
    this.updateContextPurchaseScience()
  }

  /** The body of the three loops of the C++. A button without a science is shown by the first of them and hidden by the others. */
  private populatePurchaseScienceButton(player: Player, win: GameWindow, commandButton: CommandButton | null, showWithoutScience: boolean): void {
    // if button is not present, just hide the window
    if (commandButton === null || (commandButton.getOptions() & CommandOption.SCRIPT_ONLY) !== 0) {
      win.winHide(true)
      return
    }

    // make sure the window is not hidden
    win.winHide(false)

    // Disable by default
    win.winEnable(false)

    // populate the visible button with data from the command button
    this.setControlCommand(win, commandButton)
    const st = commandButton.getScienceVec()[0]
    if (st === undefined) {
      if (!showWithoutScience) win.winHide(true)
      return
    }

    //A script has deemed this science disabled.
    if (player.isScienceDisabled(st)) win.winEnable(false)
    //A script has deemed this science unavailable, thus hidden
    else if (player.isScienceHidden(st)) win.winHide(true)
    else {
      //Handle normal game logic cases!
      const store = G.TheScienceStore!
      const hasScience = player.hasScience(st)
      if (!hasScience && store.playerHasPrereqsForScience(player, st) && store.getSciencePurchaseCost(st) <= player.getSciencePurchasePoints()) win.winEnable(true)
      if (hasScience) win.winSetStatus(WIN_STATUS_ALWAYS_COLOR)
      else win.winClearStatus(WIN_STATUS_ALWAYS_COLOR)
      if (!store.playerHasRootPrereqsForScience(player, st)) win.winHide(true)
    }
  }

  populateMultiSelect(): void { return untranslated('ControlBar::populateMultiSelect') }
  populateStructureInventory(building: Object | null): void { return untranslated('ControlBar::populateStructureInventory') }
  populateBeacon(beacon: Object | null): void { return untranslated('ControlBar::populateBeacon') }
  populateUnderConstruction(objectUnderConstruction: Object | null): void { return untranslated('ControlBar::populateUnderConstruction') }
  populateOCLTimer(creatorObject: Object | null): void { return untranslated('ControlBar::populateOCLTimer') }
  updateContextMultiSelect(): void { return untranslated('ControlBar::updateContextMultiSelect') }

  updateContextPurchaseScience(): void {
    const win = G.TheWindowManager!.winGetWindowFromId(this.m_contextParent[ContextParent.CP_PURCHASE_SCIENCE]!, progressBarExperienceID.key())
    if (win) GadgetProgressBarSetProgress(win, getExperienceProgress(G.ThePlayerList!.getLocalPlayer()!))
  }

  updateContextStructureInventory(): void { return untranslated('ControlBar::updateContextStructureInventory') }
  updateContextBeacon(): void { return untranslated('ControlBar::updateContextBeacon') }
  updateContextUnderConstruction(): void { return untranslated('ControlBar::updateContextUnderConstruction') }
  updateContextOCLTimer(): void { return untranslated('ControlBar::updateContextOCLTimer') }

  populateSpecialPowerShortcut(player: Player | null): void {
    if (!player || !player.getPlayerTemplate() || !player.isLocalPlayer() || this.m_currentlyUsedSpecialPowersButtons === 0) return
    for (let i = 0; i < MAX_SPECIAL_POWER_SHORTCUTS; ++i) {
      this.m_specialPowerShortcutButtons[i]?.winHide(true)
      this.m_specialPowerShortcutButtonParents[i]?.winHide(true)
    }

    // get command set
    const commandSetName = player.getPlayerTemplate()!.getSpecialPowerShortcutCommandSet()
    if (commandSetName === '') return
    const commandSet = this.findCommandSet(commandSetName)
    if (!commandSet) return

    // populate the button with commands defined
    let currentButton = 0
    for (let i = 0; i < this.m_currentlyUsedSpecialPowersButtons; i++) {
      // get command button
      const commandButton = commandSet.getCommandButton(i)
      if (commandButton === null) continue

      if ((commandButton.getOptions() & CommandOption.NEED_UPGRADE) !== 0) {
        //Kris: 8/13/03 - Don't show shortcut buttons that require upgrades we don't have. As far as
        //I know, only the radar van scan has this. The MOAB is handled differently (sciences).
        const upgrade = commandButton.getUpgradeTemplate()
        if (upgrade && !player.hasUpgradeComplete(upgrade)) continue
      }

      //
      // commands that require sciences we don't have are hidden so they never show up
      // cause we can never pick "another" general technology throughout the game
      //
      if ((commandButton.getOptions() & CommandOption.NEED_SPECIAL_POWER_SCIENCE) !== 0) {
        const power = commandButton.getSpecialPowerTemplate()
        if (!power) continue

        //We just need to find something that has the power.
        if (!player.findMostReadyShortcutSpecialPowerOfType(power.getSpecialPowerType())) continue

        if (power.getRequiredScience() !== ScienceType.SCIENCE_INVALID) {
          if (!player.hasScience(power.getRequiredScience())) continue
          if (!this.copyFromPurchaseButton(player, commandButton, true)) continue
        }
      } else if (commandButton.getCommandType() === GUICommandType.GUI_COMMAND_SELECT_ALL_UNITS_OF_TYPE) {
        //Make sure we actually have an object of type that we want to be able to select.
        if (!player.findAnyExistingObjectWithThingTemplate(commandButton.getThingTemplate())) continue
      }

      const button = this.m_specialPowerShortcutButtons[currentButton]
      const parent = this.m_specialPowerShortcutButtonParents[currentButton]
      if (!button || !parent) continue

      // make sure the window is not hidden
      button.winHide(false)
      parent.winHide(false)
      // enable by default
      button.winEnable(true)
      parent.winEnable(true)

      // populate the visible button with data from the command button
      this.setControlCommand(button, commandButton)
      GadgetButtonSetAltSound(button, 'GUIGenShortcutClick')
      currentButton++
    }
    if (this.isMasterShown() && this.m_specialPowerShortcutParent!.winIsHidden()) {
      this.showSpecialPowerShortcut()
      this.animateSpecialPowerShortcut(true)
    }
    this.updateSpecialPowerShortcut()
  }

  private isMasterShown(): boolean {
    const master = this.m_contextParent[ContextParent.CP_MASTER]
    return !!master && !master.winIsHidden()
  }

  updateSpecialPowerShortcut(): void {
    const player = G.ThePlayerList && G.ThePlayerList.getLocalPlayer()
    const parent = this.m_specialPowerShortcutParent
    if (!parent || !player) return

    const hasValidShortcutButton = this.hasAnyShortcutSelection() || player.hasAnyShortcutSpecialPower()

    if (hasValidShortcutButton && parent.winIsHidden() && this.isMasterShown()) {
      this.showSpecialPowerShortcut()
      this.animateSpecialPowerShortcut(true)
    } else if (!hasValidShortcutButton && !parent.winIsHidden() && this.m_animateWindowManagerForGenShortcuts?.isFinished()) {
      this.animateSpecialPowerShortcut(false)
    }

    if (parent.winIsHidden()) return

    if (!player.isPlayerActive()) {
      this.hideSpecialPowerShortcut()
      return
    }

    for (let i = 0; i < this.m_currentlyUsedSpecialPowersButtons; i++) {
      // get the window
      const win = this.m_specialPowerShortcutButtons[i]
      if (!win || win.winIsHidden()) continue
      // get the command from the control
      const command = GadgetButtonGetData(win) as CommandButton | null
      if (command === null) continue

      win.winClearStatus(WIN_STATUS_NOT_READY)
      win.winClearStatus(WIN_STATUS_ALWAYS_COLOR)

      // is the command available
      let availability: CommandAvailability = CommandAvailability.COMMAND_RESTRICTED

      const spTemplate = command.getSpecialPowerTemplate()
      if (spTemplate) {
        const obj = player.findMostReadyShortcutSpecialPowerOfType(spTemplate.getSpecialPowerType())
        availability = this.getCommandAvailability(command, obj, win)
      } else if (command.getCommandType() === GUICommandType.GUI_COMMAND_SELECT_ALL_UNITS_OF_TYPE) {
        availability = CommandAvailability.COMMAND_HIDDEN
        if (player.findAnyExistingObjectWithThingTemplate(command.getThingTemplate())) {
          //Make command available if it isn't a special power template shortcut power.
          availability = CommandAvailability.COMMAND_AVAILABLE

          const obj = player.findMostReadyShortcutSpecialPowerForThing(command.getThingTemplate(), mostReadyPercentage)
          //Ugh... hacky.
          //Look for a command button for a special power and if so, then get the command availability for it.
          const commandSet = obj && this.findCommandSet(obj.getCommandSetString())
          if (commandSet) {
            for (let commandIndex = 0; commandIndex < MAX_COMMANDS_PER_SET; commandIndex++) {
              const evalButton = commandSet.getCommandButton(commandIndex)
              if (evalButton && evalButton.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER) {
                //We want to evaluate the special powerbutton... but apply the clock overlay to our button!
                availability = this.getCommandAvailability(evalButton, obj, this.m_commandWindows[commandIndex]!, win)
                break
              }
            }
          }
        }
      }

      // enable/disable the window control
      setCommandAvailability(win, availability)
    }
  }

  /** Both functions translated from ControlBarCommand.cpp. */
  static calculateVeterancyOverlayForThing(thingTemplate: ThingTemplate | null): Image | null {
    if (!thingTemplate) return null

    const player = G.ThePlayerList!.getLocalPlayer()
    if (!player) return null

    //See if the thingTemplate has a VeterancyGainCreate
    //This is HORROR CODE and needs to be optimized!
    let level: VeterancyLevel = VeterancyLevel.LEVEL_REGULAR
    const mi = thingTemplate.getBehaviorModuleInfo()
    for (let modIdx = 0; modIdx < mi.getCount(); ++modIdx) {
      if (mi.getNthName(modIdx) !== 'VeterancyGainCreate') continue
      const data = mi.getNthData(modIdx) as VeterancyGainCreateModuleData | null

      //It does, so see if the player has that upgrade
      //If no science is specified, he gets it automatically (or check the science).
      if (data && (data.m_scienceRequired === ScienceType.SCIENCE_INVALID || player.hasScience(data.m_scienceRequired))) {
        //We do! So now check to see what the veterancy level would be.
        if (data.m_startingLevel > level) level = data.m_startingLevel
      }
    }

    return ControlBar.veterancyIcon(level)
  }

  static calculateVeterancyOverlayForObject(obj: Object | null): Image | null { return obj ? ControlBar.veterancyIcon(obj.getVeterancyLevel()) : null }

  private static veterancyIcon(level: VeterancyLevel): Image | null {
    //Return the appropriate image (including NULL if no veterancy levels)
    switch (level) {
      case VeterancyLevel.LEVEL_VETERAN:
        return ControlBar.m_rankVeteranIcon
      case VeterancyLevel.LEVEL_ELITE:
        return ControlBar.m_rankEliteIcon
      case VeterancyLevel.LEVEL_HEROIC:
        return ControlBar.m_rankHeroicIcon
    }
    return null
  }

  processCommandUI(control: GameWindow | null, gadgetMessage: GadgetGameMessage): CBCommandStatus { return untranslated('ControlBar::processCommandUI') }
  processCommandTransitionUI(control: GameWindow | null, gadgetMessage: GadgetGameMessage): CBCommandStatus { return untranslated('ControlBar::processCommandTransitionUI') }
  updateConstructionTextDisplay(obj: Object | null): void { return untranslated('ControlBar::updateConstructionTextDisplay') }
  updateOCLTimerTextDisplay(totalSeconds: number, percent: number): void { return untranslated('ControlBar::updateOCLTimerTextDisplay') }

  setUpDownImages(): void {
    const win = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ButtonLarge'))
    if (!win) return
    // we only care if it's in it's low state, else we put the default images up
    if (this.m_currentControlBarStage === ControlBarStages.CONTROL_BAR_STAGE_LOW) {
      GadgetButtonSetEnabledImage(win, this.m_toggleButtonUpOn)
      GadgetButtonSetHiliteImage(win, this.m_toggleButtonUpIn)
      GadgetButtonSetHiliteSelectedImage(win, this.m_toggleButtonUpPushed)
      return
    }

    GadgetButtonSetEnabledImage(win, this.m_toggleButtonDownOn)
    GadgetButtonSetHiliteImage(win, this.m_toggleButtonDownIn)
    GadgetButtonSetHiliteSelectedImage(win, this.m_toggleButtonDownPushed)
  }

  setFlash(b: boolean): void { this.m_flash = b }

  /** get method for list of commandbuttons */
  getCommandButtons(): CommandButton | null { return this.m_commandButtons }

  /** hides the communicator button */
  hideCommunicator(b: boolean): void {
    //sanity
    if (this.m_communicatorButton !== null) this.m_communicatorButton.winHide(b)
  }

  showBuildTooltipLayout(cmdButton: GameWindow | null): void { return untranslated('ControlBar::showBuildTooltipLayout') }

  /** Translated from ControlBarPopupDescription.cpp, as are deleteBuildTooltipLayout and repopulateBuildTooltipLayout. */
  hideBuildTooltipLayout(): void {
    const file = ControlBarPopupDescriptionFile
    if (file.theAnimateWindowManager && file.theAnimateWindowManager.isReversed()) return
    if (file.useAnimation && file.theAnimateWindowManager && G.TheWritableGlobalData!.m_animateWindows) file.theAnimateWindowManager.reverseAnimateWindow()
    else this.deleteBuildTooltipLayout()
  }

  deleteBuildTooltipLayout(): void {
    this.m_showBuildToolTipLayout = false
    ControlBarPopupDescriptionFile.prevWindow = null
    this.m_buildToolTipLayout!.hide(true)
    if (ControlBarPopupDescriptionFile.theAnimateWindowManager) ControlBarPopupDescriptionFile.theAnimateWindowManager.destroy()
    ControlBarPopupDescriptionFile.theAnimateWindowManager = null
  }

  getShowBuildTooltipLayout(): boolean { return this.m_showBuildToolTipLayout }
  populateBuildTooltipLayout(commandButton: CommandButton | null, tooltipWin?: GameWindow | null): void { return untranslated('ControlBar::populateBuildTooltipLayout') }

  repopulateBuildTooltipLayout(): void {
    const prevWindow = ControlBarPopupDescriptionFile.prevWindow
    if (!prevWindow || !this.m_buildToolTipLayout) return
    if ((prevWindow.winGetStyle() & GWS_PUSH_BUTTON) === 0) return
    const commandButton = GadgetButtonGetData(prevWindow) as CommandButton | null
    this.populateBuildTooltipLayout(commandButton)
  }

  setCommandBarBorder(button: GameWindow | null, type: CommandButtonMappedBorderType): void {
    if (!button) return

    switch (type) {
      case CommandButtonMappedBorderType.COMMAND_BUTTON_BORDER_BUILD:
        GadgetButtonSetBorder(button, this.m_commandButtonBorderBuildColor, true)
        break
      case CommandButtonMappedBorderType.COMMAND_BUTTON_BORDER_UPGRADE:
        GadgetButtonSetBorder(button, this.m_commandButtonBorderUpgradeColor, true)
        break
      case CommandButtonMappedBorderType.COMMAND_BUTTON_BORDER_ACTION:
        GadgetButtonSetBorder(button, this.m_commandButtonBorderActionColor, true)
        break
      case CommandButtonMappedBorderType.COMMAND_BUTTON_BORDER_SYSTEM:
        GadgetButtonSetBorder(button, this.m_commandButtonBorderSystemColor, true)
        break
      default:
        GadgetButtonSetBorder(button, GAME_COLOR_UNDEFINED, false)
    }
  }

  updateCommanBarBorderColors(build: number, action: number, upgrade: number, system: number): void {
    this.m_commandButtonBorderBuildColor = build
    this.m_commandButtonBorderActionColor = action
    this.m_commandButtonBorderUpgradeColor = upgrade
    this.m_commandButtonBorderSystemColor = system
  }

  /** Find existing command set by name */
  findNonConstCommandSet(name: string): CommandSet | null {
    for (let set = this.m_commandSets; set !== null; set = set.friend_getNext()) if (set.getName() === name) return set

    return null // set not found
  }
}

export class ControlBar_QueueEntry {
  control: GameWindow | null = null
  type: ProductionType = ProductionType.PRODUCTION_INVALID

  /** A union in the C++: `type` says which of the two holds. */
  productionID: ProductionID = ProductionID.PRODUCTIONID_INVALID
  upgradeToResearch: UpgradeTemplate | null = null
}
