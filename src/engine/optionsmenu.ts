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

// Translated to TypeScript and changed: OptionsMenu.cpp, and what GUICallbacks.h declares of it. Its class OptionPreferences stands in userpreferences.ts.
//
// Left out, since a browser cannot have them: the addresses of this computer, the delay when sending, the port and the proxy of games over a network. Their part of the menu is out of sight, and what
// Options.ini says of them stays. Left out with GameSpy: that the menu also opens over its lobby.
// Of the reference: the list of resolutions shows the one that is there, also when no mode of the display has it, and to open the menu changes nothing of it.

import {
  AudioAffect, type AudioSettings, G, GAME_SHELL, GadgetCheckBoxIsChecked, GadgetCheckBoxSetChecked, GadgetComboBoxAddEntry, GadgetComboBoxGetSelectedPos, GadgetComboBoxReset, GadgetComboBoxSetSelectedPos,
  GadgetGameMessage, GadgetSliderGetMinMax, GadgetSliderGetPosition, GadgetSliderSetPosition, GadgetStaticTextSetText, GameMakeColor, type GameWindow, GameWindowMessage, GetRegistryVersion, KEY_STATE_UP,
  KeyDefType, NAMEKEY, NameKeyType, OptionPreferences, REAL_TO_INT, type Ref, SHELL_SCRIPT_HOOK_OPTIONS_CLOSED, SHELL_SCRIPT_HOOK_OPTIONS_OPENED, Shell, SignalUIInteraction, StaticGameLODLevel,
  type WindowLayout, type WindowMsgData, WindowMsgHandledType, DoResolutionDialog, _DisplaySettings, atoi, destroyQuitMenu, format, ref, RTS,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType
const { STATIC_GAME_LOD_UNKNOWN, STATIC_GAME_LOD_LOW, STATIC_GAME_LOD_MEDIUM, STATIC_GAME_LOD_HIGH, STATIC_GAME_LOD_CUSTOM } = StaticGameLODLevel
const fround = Math.fround

/** The rows of the list of details. */
const HIGHDETAIL = 0
const MEDIUMDETAIL = 1
const LOWDETAIL = 2
const CUSTOMDETAIL = 3

const NUM_ALIASING_MODES = 3

/** The C++'s variable for each window, with the name of the window. */
const WINDOWS = {
  comboBoxAntiAliasing: 'ComboBoxAntiAliasing',
  comboBoxResolution: 'ComboBoxResolution',
  comboBoxDetail: 'ComboBoxDetail',
  checkAlternateMouse: 'CheckAlternateMouse',
  checkRetaliation: 'Retaliation',
  checkDoubleClickAttackMove: 'CheckDoubleClickAttackMove',
  sliderScrollSpeed: 'SliderScrollSpeed',
  checkLanguageFilter: 'CheckLanguageFilter',
  checkUseCamera: 'CheckBoxUseCamera',
  checkSaveCamera: 'CheckBoxSaveCamera',
  checkDrawAnchor: 'CheckBoxDrawAnchor',
  checkMoveAnchor: 'CheckBoxMoveAnchor',
  sliderMusicVolume: 'SliderMusicVolume',
  sliderSFXVolume: 'SliderSFXVolume',
  sliderVoiceVolume: 'SliderVoiceVolume',
  sliderGamma: 'SliderGamma',

  // Advanced Options Screen
  WinAdvancedDisplay: 'WinAdvancedDisplayOptions',
  ButtonAdvancedAccept: 'ButtonAdvanceAccept',
  ButtonAdvancedCancel: 'ButtonAdvanceBack',
  sliderTextureResolution: 'LowResSlider',
  sliderParticleCap: 'ParticleCapSlider',
  check3DShadows: 'Check3DShadows',
  check2DShadows: 'Check2DShadows',
  checkCloudShadows: 'CheckCloudShadows',
  checkGroundLighting: 'CheckGroundLighting',
  checkSmoothWater: 'CheckSmoothWater',
  checkBuildingOcclusion: 'CheckBehindBuilding',
  checkProps: 'CheckShowProps',
  checkExtraAnimations: 'CheckExtraAnimations',
  checkNoDynamicLod: 'CheckNoDynamicLOD',
  checkUnlockFps: 'CheckUnlockFPS',
  checkHeatEffects: 'CheckHeatEffects',
} as const
type WindowName = keyof typeof WINDOWS

const forEachWindow = <T>(value: T): Record<WindowName, T> => Object.fromEntries(Object.keys(WINDOWS).map(name => [name, value])) as Record<WindowName, T>

export const OptionsMenuFile = {
  ids: forEachWindow<NameKeyType>(NameKeyType.NAMEKEY_INVALID),
  windows: forEachWindow<GameWindow | null>(null),

  // for the resolution confirmation dialog box
  oldDispSettings: new _DisplaySettings(),
  newDispSettings: new _DisplaySettings(),
  dispChanged: false,
  /** Did Options.ini name a resolution before this one? Without one the picture takes the size of the browser's window. */
  hadResolution: false,
  /**
   * The page puts the size of its window here. Then the list of resolutions has a first row for a picture as large as the window, whatever size that has: Options.ini names no resolution for it. The original has no such
   * row, and a resolution that was once accepted would hold for good.
   */
  windowSize: null as { width: number; height: number } | null,
  /** The row of the resolution when the menu was opened. The window of the browser may have another size since: that is no choice of the player. */
  resolutionIndex: -1,

  ignoreSelected: false,
  OptionsLayout: null as WindowLayout | null,
  pref: null as OptionPreferences | null,

  buttonBack: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonDefaults: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonAccept: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonKeyboardOptionsMenu: NameKeyType.NAMEKEY_INVALID as NameKeyType,
}
const file = OptionsMenuFile

const windowOf = (name: string): GameWindow | null => G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY(`OptionsMenu.wnd:${name}`))
const fetch = (label: string): string => G.TheGameText!.fetch(label)
const yesNo = (value: boolean): string => (value ? 'yes' : 'no')
const audioSettings = (): AudioSettings => G.TheAudio!.getAudioSettings()!

/** The levels stored by the LOD Manager are inverted compared to GUI */
function selectDetail(level: StaticGameLODLevel): void {
  const { comboBoxDetail } = file.windows
  switch (level) {
    case STATIC_GAME_LOD_LOW:
      GadgetComboBoxSetSelectedPos(comboBoxDetail, LOWDETAIL)
      break
    case STATIC_GAME_LOD_MEDIUM:
      GadgetComboBoxSetSelectedPos(comboBoxDetail, MEDIUMDETAIL)
      break
    case STATIC_GAME_LOD_HIGH:
      GadgetComboBoxSetSelectedPos(comboBoxDetail, HIGHDETAIL)
      break
    case STATIC_GAME_LOD_CUSTOM:
      GadgetComboBoxSetSelectedPos(comboBoxDetail, CUSTOMDETAIL)
      break
  }
}

/** The advanced options as TheGlobalData has them now. */
function showAdvancedSettings(textureReduction: number): void {
  const win = file.windows
  const globalData = G.TheWritableGlobalData!
  GadgetSliderSetPosition(win.sliderTextureResolution, 2 - textureReduction)
  GadgetCheckBoxSetChecked(win.check3DShadows, globalData.m_useShadowVolumes)
  GadgetCheckBoxSetChecked(win.check2DShadows, globalData.m_useShadowDecals)
  GadgetCheckBoxSetChecked(win.checkCloudShadows, globalData.m_useCloudMap)
  GadgetCheckBoxSetChecked(win.checkGroundLighting, globalData.m_useLightMap)
  GadgetCheckBoxSetChecked(win.checkSmoothWater, globalData.m_showSoftWaterEdge)
  GadgetCheckBoxSetChecked(win.checkExtraAnimations, !globalData.m_useDrawModuleLOD)
  GadgetCheckBoxSetChecked(win.checkNoDynamicLod, !globalData.m_enableDynamicLOD)
  GadgetCheckBoxSetChecked(win.checkUnlockFps, !globalData.m_useFpsLimit)
  if (!RTS.GENERALS) GadgetCheckBoxSetChecked(win.checkHeatEffects, globalData.m_useHeatEffects)
  GadgetCheckBoxSetChecked(win.checkBuildingOcclusion, globalData.m_enableBehindBuildingMarkers)
  GadgetSliderSetPosition(win.sliderParticleCap, globalData.m_maxParticleCount)
  GadgetCheckBoxSetChecked(win.checkProps, globalData.m_useTrees)
}

function setDefaults(): void {
  const win = file.windows
  const inShell = G.TheGameLogic!.isInGame() === false || G.TheGameLogic!.isInShellGame() === true

  // language filter
  GadgetCheckBoxSetChecked(win.checkLanguageFilter, true)

  // LOD
  if (inShell) selectDetail(G.TheGameLODManager!.findStaticLODLevel())

  // Resolution
  // Find index of 800x600 mode.
  if (inShell && file.windowSize) GadgetComboBoxSetSelectedPos(win.comboBoxResolution, 0)
  else if (inShell) {
    const numResolutions = G.TheDisplay!.getDisplayModeCount()
    let defaultResIndex = 0
    const xres = ref(0)
    const yres = ref(0)
    for (let i = 0; i < numResolutions; ++i) {
      G.TheDisplay!.getDisplayModeDescription(i, xres, yres, ref(0))
      if (xres.value === 800 && yres.value === 600) {
        // keep track of default mode in case we need it.
        defaultResIndex = i
        break
      }
    }
    GadgetComboBoxSetSelectedPos(win.comboBoxResolution, defaultResIndex) // should be 800x600 (our lowest supported mode)
  }

  // Mouse Mode
  GadgetCheckBoxSetChecked(win.checkAlternateMouse, false)
  if (!RTS.GENERALS) {
    GadgetCheckBoxSetChecked(win.checkRetaliation, true)
    GadgetCheckBoxSetChecked(win.checkDoubleClickAttackMove, false)
  }

  // scroll speed val
  GadgetSliderSetPosition(win.sliderScrollSpeed, REAL_TO_INT(fround(G.TheWritableGlobalData!.m_keyboardDefaultScrollFactor * 100)))

  // slider music volume
  GadgetSliderSetPosition(win.sliderMusicVolume, REAL_TO_INT(fround(audioSettings().m_defaultMusicVolume * 100)))

  // slider SFX volume
  const maxVolume = Math.max(audioSettings().m_defaultSoundVolume, audioSettings().m_default3DSoundVolume)
  GadgetSliderSetPosition(win.sliderSFXVolume, REAL_TO_INT(fround(maxVolume * 100)))

  // slider Voice volume
  GadgetSliderSetPosition(win.sliderVoiceVolume, REAL_TO_INT(fround(audioSettings().m_defaultSpeechVolume * 100)))

  // slider Gamma
  const valMin = ref(0)
  const valMax = ref(0)
  GadgetSliderGetMinMax(win.sliderGamma, valMin, valMax)
  GadgetSliderSetPosition(win.sliderGamma, Math.trunc((valMax.value - valMin.value) / 2) + valMin.value)

  if (inShell) showAdvancedSettings(G.TheGameLODManager!.getRecommendedTextureReduction())
}

function saveOptions(): void {
  const win = file.windows
  const pref = file.pref!
  const globalData = G.TheWritableGlobalData!
  const index = ref(0)
  let val: number

  // language filter
  globalData.m_languageFilterPref = GadgetCheckBoxIsChecked(win.checkLanguageFilter)
  pref.set('LanguageFilter', globalData.m_languageFilterPref ? 'true' : 'false')

  // Custom game detail settings.
  GadgetComboBoxGetSelectedPos(win.comboBoxDetail, index)
  if (index.value === CUSTOMDETAIL) {
    // Texture resolution slider
    val = 2 - GadgetSliderGetPosition(win.sliderTextureResolution)
    pref.set('TextureReduction', format('%d', val))

    if (globalData.m_textureReductionFactor !== val) {
      G.TheGameClient!.adjustLOD(val - globalData.m_textureReductionFactor) // apply the new setting
    }

    globalData.m_useShadowVolumes = GadgetCheckBoxIsChecked(win.check3DShadows)
    pref.set('UseShadowVolumes', yesNo(globalData.m_useShadowVolumes))

    globalData.m_useShadowDecals = GadgetCheckBoxIsChecked(win.check2DShadows)
    pref.set('UseShadowDecals', yesNo(globalData.m_useShadowDecals))

    globalData.m_useCloudMap = GadgetCheckBoxIsChecked(win.checkCloudShadows)
    pref.set('UseCloudMap', yesNo(globalData.m_useCloudMap))

    globalData.m_useLightMap = GadgetCheckBoxIsChecked(win.checkGroundLighting)
    pref.set('UseLightMap', yesNo(globalData.m_useLightMap))

    globalData.m_showSoftWaterEdge = GadgetCheckBoxIsChecked(win.checkSmoothWater)
    pref.set('ShowSoftWaterEdge', yesNo(globalData.m_showSoftWaterEdge))

    globalData.m_useDrawModuleLOD = !GadgetCheckBoxIsChecked(win.checkExtraAnimations)
    globalData.m_useTreeSway = !globalData.m_useDrawModuleLOD // borrow same setting.
    pref.set('ExtraAnimations', yesNo(!globalData.m_useDrawModuleLOD))

    globalData.m_enableDynamicLOD = !GadgetCheckBoxIsChecked(win.checkNoDynamicLod)
    pref.set('DynamicLOD', yesNo(globalData.m_enableDynamicLOD))

    if (!RTS.GENERALS) {
      globalData.m_useHeatEffects = GadgetCheckBoxIsChecked(win.checkHeatEffects)
      pref.set('HeatEffects', yesNo(globalData.m_useHeatEffects))
    }

    // Never write the FPS limit out

    globalData.m_enableBehindBuildingMarkers = GadgetCheckBoxIsChecked(win.checkBuildingOcclusion)
    pref.set('BuildingOcclusion', yesNo(globalData.m_enableBehindBuildingMarkers))

    globalData.m_useTrees = GadgetCheckBoxIsChecked(win.checkProps)
    pref.set('ShowTrees', yesNo(globalData.m_useTrees))

    // Particle Cap slider
    val = GadgetSliderGetPosition(win.sliderParticleCap)
    pref.set('MaxParticleCount', format('%d', val))
    globalData.m_maxParticleCount = val
  }

  // LOD
  let levelChanged = false
  GadgetComboBoxGetSelectedPos(win.comboBoxDetail, index)
  // The levels stored by the LOD Manager are inverted compared to GUI so find correct one:
  switch (index.value) {
    case HIGHDETAIL:
      levelChanged = G.TheGameLODManager!.setStaticLODLevel(STATIC_GAME_LOD_HIGH)
      break
    case MEDIUMDETAIL:
      levelChanged = G.TheGameLODManager!.setStaticLODLevel(STATIC_GAME_LOD_MEDIUM)
      break
    case LOWDETAIL:
      levelChanged = G.TheGameLODManager!.setStaticLODLevel(STATIC_GAME_LOD_LOW)
      break
    case CUSTOMDETAIL:
      levelChanged = G.TheGameLODManager!.setStaticLODLevel(STATIC_GAME_LOD_CUSTOM)
      break
  }

  if (levelChanged) pref.set('StaticGameLOD', G.TheGameLODManager!.getStaticGameLODLevelName(G.TheGameLODManager!.getStaticLODLevel()))

  // Resolution
  GadgetComboBoxGetSelectedPos(win.comboBoxResolution, index)

  const display = G.TheDisplay!
  const { oldDispSettings, newDispSettings } = file
  oldDispSettings.xRes = display.getWidth()
  oldDispSettings.yRes = display.getHeight()
  oldDispSettings.bitDepth = display.getBitDepth()
  oldDispSettings.windowed = display.getWindowed()

  const { windowSize } = file
  const mode = index.value - (windowSize ? 1 : 0) // -1 is the window
  if (mode < display.getDisplayModeCount() && index.value >= 0 && index.value !== file.resolutionIndex) {
    const xres = ref(windowSize?.width ?? 0)
    const yres = ref(windowSize?.height ?? 0)
    const bitDepth = ref(display.getBitDepth())
    if (mode >= 0) display.getDisplayModeDescription(mode, xres, yres, bitDepth)
    const isSame = globalData.m_xResolution === xres.value && globalData.m_yResolution === yres.value
    if (isSame || display.setDisplayMode(xres.value, yres.value, bitDepth.value, display.getWindowed())) {
      file.hadResolution = pref.has('Resolution')
      if (mode >= 0) pref.set('Resolution', format('%d %d', xres.value, yres.value))
      else pref.delete('Resolution')

      if (!isSame) {
        file.dispChanged = true
        globalData.m_xResolution = xres.value
        globalData.m_yResolution = yres.value

        G.TheHeaderTemplateManager!.headerNotifyResolutionChange()
        G.TheMouse!.mouseNotifyResolutionChange()

        // Save new settings for a dialog box confirmation after options are accepted
        newDispSettings.xRes = xres.value
        newDispSettings.yRes = yres.value
        newDispSettings.bitDepth = bitDepth.value
        newDispSettings.windowed = display.getWindowed()

        // delete the shell
        G.TheShell!.destroy()
        G.TheShell = null

        // create the shell
        G.TheShell = new Shell()
        G.TheShell.init()

        G.TheInGameUI!.recreateControlBar()

        G.TheShell.push('Menus/MainMenu.wnd')
      }
    }
  }

  // antialiasing
  GadgetComboBoxGetSelectedPos(win.comboBoxAntiAliasing, index)
  if (index.value >= 0 && globalData.m_antiAliasBoxValue !== index.value) {
    globalData.m_antiAliasBoxValue = index.value
    pref.set('AntiAliasing', format('%d', index.value))
  }

  // mouse mode
  globalData.m_useAlternateMouse = GadgetCheckBoxIsChecked(win.checkAlternateMouse)
  pref.set('UseAlternateMouse', yesNo(globalData.m_useAlternateMouse))

  if (!RTS.GENERALS) {
    globalData.m_clientRetaliationModeEnabled = GadgetCheckBoxIsChecked(win.checkRetaliation)
    pref.set('Retaliation', yesNo(globalData.m_clientRetaliationModeEnabled))

    globalData.m_doubleClickAttackMove = GadgetCheckBoxIsChecked(win.checkDoubleClickAttackMove)
    pref.set('UseDoubleClickAttackMove', yesNo(globalData.m_doubleClickAttackMove))
  }

  // scroll speed val
  val = GadgetSliderGetPosition(win.sliderScrollSpeed)
  if (val !== -1) {
    globalData.m_keyboardScrollFactor = fround(val / 100)
    pref.set('ScrollFactor', format('%d', val))
  }

  const { AudioAffect_Music, AudioAffect_Sound, AudioAffect_Sound3D, AudioAffect_Speech, AudioAffect_SystemSetting } = AudioAffect
  const setVolume = (volume: number, affect: number): void => G.TheAudio!.setVolume(volume, (affect | AudioAffect_SystemSetting) as AudioAffect)

  // slider music volume
  val = GadgetSliderGetPosition(win.sliderMusicVolume)
  if (val !== -1) {
    pref.set('MusicVolume', format('%d', val))
    setVolume(fround(val / 100), AudioAffect_Music)
  }

  // slider SFX volume
  val = GadgetSliderGetPosition(win.sliderSFXVolume)
  if (val !== -1) {
    // Both 2D and 3D sound effects are sharing the same slider. However, there is a
    // relative slider that gets applied to one of these values to lower that sound volume.
    let sound2DVolume = fround(val / 100)
    let sound3DVolume = fround(val / 100)
    const relative2DVolume = Math.min(1, Math.max(-1, audioSettings().m_relative2DVolume))
    if (relative2DVolume < 0) {
      // Lower the 2D volume
      sound2DVolume = fround(sound2DVolume * fround(1 + relative2DVolume))
    } else {
      // Lower the 3D volume
      sound3DVolume = fround(sound3DVolume * fround(1 - relative2DVolume))
    }

    // Apply the sound volumes in the audio system now.
    setVolume(sound2DVolume, AudioAffect_Sound)
    setVolume(sound3DVolume, AudioAffect_Sound3D)

    // Save the settings in the options.ini.
    pref.set('SFXVolume', format('%d', REAL_TO_INT(fround(sound2DVolume * 100))))
    pref.set('SFX3DVolume', format('%d', REAL_TO_INT(fround(sound3DVolume * 100))))
  }

  // slider Voice volume
  val = GadgetSliderGetPosition(win.sliderVoiceVolume)
  if (val !== -1) {
    pref.set('VoiceVolume', format('%d', val))
    setVolume(fround(val / 100), AudioAffect_Speech)
  }

  // slider Gamma
  val = GadgetSliderGetPosition(win.sliderGamma)
  if (val !== -1) {
    let gammaval = 1
    // generate a value between 0.6 and 2.0.
    if (val < 50) {
      // darker gamma
      if (val <= 0) gammaval = fround(0.6)
      else gammaval = fround(1 - fround(fround(fround(0.4) * (50 - val)) / 50))
    } else if (val > 50) gammaval = fround(1 + fround((val - 50) / 50))

    pref.set('Gamma', format('%d', val))

    if (globalData.m_displayGamma !== gammaval) {
      globalData.m_displayGamma = gammaval
      display.setGamma(globalData.m_displayGamma, 0, 1, false)
    }
  }
}

function DestroyOptionsLayout(): void {
  SignalUIInteraction(SHELL_SCRIPT_HOOK_OPTIONS_CLOSED)

  G.TheShell!.destroyOptionsLayout()
  file.OptionsLayout = null
}

function showAdvancedOptions(): void { file.windows.WinAdvancedDisplay!.winHide(false) }

function acceptAdvancedOptions(): void { file.windows.WinAdvancedDisplay!.winHide(true) }

function cancelAdvancedOptions(): void {
  // restore the detail selection back to initial state
  selectDetail(G.TheGameLODManager!.getStaticLODLevel())

  file.windows.WinAdvancedDisplay!.winHide(true)
}

/** Hides the group in which the addresses of the network stand, with what is drawn over it. */
function hideNetworkOptions(): void {
  const group = windowOf('ComboBoxIP')?.winGetParent()
  if (!group) return

  const [x, y, width, height] = [ref(0), ref(0), ref(0), ref(0)]
  group.winGetPosition(x, y)
  group.winGetSize(width, height)
  const [left, top, right, bottom] = [x.value, y.value, x.value + width.value, y.value + height.value]
  group.winHide(true)
  for (let win = group.winGetParent()?.winGetChild() ?? null; win; win = win.winGetNext()) {
    win.winGetPosition(x, y)
    win.winGetSize(width, height)
    if (x.value >= left && y.value >= top && x.value + width.value <= right && y.value + height.value <= bottom) win.winHide(true)
  }
}

/** Initialize the options menu */
export function OptionsMenuInit(layout: WindowLayout | null, userData: unknown): void {
  file.ignoreSelected = true
  if (G.TheGameEngine!.getQuitting()) return
  file.OptionsLayout = layout
  const pref = (file.pref ??= new OptionPreferences())

  SignalUIInteraction(SHELL_SCRIPT_HOOK_OPTIONS_OPENED)

  const win = file.windows
  for (const name of Object.keys(WINDOWS) as WindowName[]) {
    file.ids[name] = NAMEKEY(`OptionsMenu.wnd:${WINDOWS[name]}`)
    win[name] = G.TheWindowManager!.winGetWindowFromId(null, file.ids[name])
  }

  win.WinAdvancedDisplay!.winHide(true)
  hideNetworkOptions()

  const globalData = G.TheWritableGlobalData!
  const color = GameMakeColor(255, 255, 255, 255)

  const labelVersion = windowOf('LabelVersion')
  const versionString = format(fetch('Version:Format2'), GetRegistryVersion() >>> 16, GetRegistryVersion() & 0xffff)

  if (G.TheVersion!.showFullVersion()) {
    GadgetStaticTextSetText(labelVersion, `(${versionString}) ${G.TheVersion!.getFullUnicodeVersion()} -- ${G.TheVersion!.getUnicodeBuildTime()}`)
  } else {
    GadgetStaticTextSetText(labelVersion, versionString)
  }

  // populate anti aliasing modes
  const selectedAliasingMode = pref.getAsciiString('AntiAliasing', '')
  GadgetComboBoxReset(win.comboBoxAntiAliasing)
  for (let i = 0; i < NUM_ALIASING_MODES; ++i) GadgetComboBoxAddEntry(win.comboBoxAntiAliasing, fetch(`GUI:AntiAliasing${i}`), color)
  let val = atoi(selectedAliasingMode)
  if (val < 0 || val > NUM_ALIASING_MODES) globalData.m_antiAliasBoxValue = val = 0
  GadgetComboBoxSetSelectedPos(win.comboBoxAntiAliasing, val)

  // populate resolution modes
  const display = G.TheDisplay!
  const describe = (xres: number, yres: number): string => format('%d x %d', xres, yres)
  GadgetComboBoxReset(win.comboBoxResolution)
  if (file.windowSize) GadgetComboBoxAddEntry(win.comboBoxResolution, 'as the window', color)
  const first = file.windowSize ? 1 : 0
  const isAsWindow = file.windowSize !== null && !pref.has('Resolution')
  let selectedResIndex = isAsWindow ? 0 : -1
  const numResolutions = display.getDisplayModeCount()
  const xres = ref(0)
  const yres = ref(0)
  for (let i = 0; i < numResolutions; ++i) {
    display.getDisplayModeDescription(i, xres, yres, ref(0))
    GadgetComboBoxAddEntry(win.comboBoxResolution, describe(xres.value, yres.value), color)
    if (!isAsWindow && xres.value === display.getWidth() && yres.value === display.getHeight()) selectedResIndex = first + i
  }
  if (selectedResIndex === -1) {
    GadgetComboBoxAddEntry(win.comboBoxResolution, describe(display.getWidth(), display.getHeight()), color)
    selectedResIndex = first + numResolutions
  }
  GadgetComboBoxSetSelectedPos(win.comboBoxResolution, selectedResIndex)
  file.resolutionIndex = selectedResIndex

  // set the display detail
  GadgetComboBoxReset(win.comboBoxDetail)
  GadgetComboBoxAddEntry(win.comboBoxDetail, fetch('GUI:High'), color)
  GadgetComboBoxAddEntry(win.comboBoxDetail, fetch('GUI:Medium'), color)
  GadgetComboBoxAddEntry(win.comboBoxDetail, fetch('GUI:Low'), color)
  GadgetComboBoxAddEntry(win.comboBoxDetail, fetch('GUI:Custom'), color)

  // Check if level was never set and default to setting most suitable for system.
  const lodManager = G.TheGameLODManager!
  if (lodManager.getStaticLODLevel() === STATIC_GAME_LOD_UNKNOWN) lodManager.setStaticLODLevel(lodManager.findStaticLODLevel())

  selectDetail(lodManager.getStaticLODLevel())

  showAdvancedSettings(lodManager.getCurrentTextureReduction())

  // set language filter
  globalData.m_languageFilterPref = pref.getAsciiString('LanguageFilter', '') === 'true'
  GadgetCheckBoxSetChecked(win.checkLanguageFilter, globalData.m_languageFilterPref)

  // set replay camera
  globalData.m_saveCameraInReplay = pref.saveCameraInReplays()
  GadgetCheckBoxSetChecked(win.checkSaveCamera, globalData.m_saveCameraInReplay)
  globalData.m_useCameraInReplay = pref.useCameraInReplays()
  GadgetCheckBoxSetChecked(win.checkUseCamera, globalData.m_useCameraInReplay)

  // set scroll options
  const inGameUI = G.TheInGameUI!
  let test = pref.getAsciiString('DrawScrollAnchor', '')
  const draw = test === 'Yes' || (test === '' && inGameUI.getDrawRMBScrollAnchor())
  GadgetCheckBoxSetChecked(win.checkDrawAnchor, draw)
  inGameUI.setDrawRMBScrollAnchor(draw)
  test = pref.getAsciiString('MoveScrollAnchor', '')
  const move = test === 'Yes' || (test === '' && inGameUI.getMoveRMBScrollAnchor())
  GadgetCheckBoxSetChecked(win.checkMoveAnchor, move)
  inGameUI.setMoveRMBScrollAnchor(move)

  // set the mouse mode
  GadgetCheckBoxSetChecked(win.checkAlternateMouse, globalData.m_useAlternateMouse)
  if (!RTS.GENERALS) {
    GadgetCheckBoxSetChecked(win.checkRetaliation, globalData.m_clientRetaliationModeEnabled)
    GadgetCheckBoxSetChecked(win.checkDoubleClickAttackMove, globalData.m_doubleClickAttackMove)
  }

  // set scroll speed slider
  GadgetSliderSetPosition(win.sliderScrollSpeed, REAL_TO_INT(fround(globalData.m_keyboardScrollFactor * 100)))

  // set music volume slider
  GadgetSliderSetPosition(win.sliderMusicVolume, REAL_TO_INT(pref.getMusicVolume()))

  // set SFX volume slider
  GadgetSliderSetPosition(win.sliderSFXVolume, REAL_TO_INT(Math.max(pref.getSoundVolume(), pref.get3DSoundVolume())))

  // set voice volume slider
  GadgetSliderSetPosition(win.sliderVoiceVolume, REAL_TO_INT(pref.getSpeechVolume()))

  // set the gamma slider
  GadgetSliderSetPosition(win.sliderGamma, REAL_TO_INT(pref.getGammaValue()))

  // show menu
  layout!.hide(false)

  // set keyboard focus to main parent
  const parent = windowOf('OptionsMenuParent')
  G.TheWindowManager!.winSetFocus(parent)

  if (G.TheGameLogic!.isInGame() && G.TheGameLogic!.getGameMode() !== GAME_SHELL) {
    // disable controls that you can't change the options for in game
    win.comboBoxDetail?.winEnable(false)
    win.comboBoxResolution?.winEnable(false)
  }

  G.TheWindowManager!.winSetModal(parent)
  file.ignoreSelected = false
}

/** options menu shutdown method: moved into the back button stuff */
export function OptionsMenuShutdown(layout: WindowLayout | null, userData: unknown): void {}

/** options menu update method */
export function OptionsMenuUpdate(layout: WindowLayout | null, userData: unknown): void {}

/** Options menu input callback */
export function OptionsMenuInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    //
    // send a simulated selected event to the parent window of the
    // back/exit button
    //
    if ((mData2 as number) & KEY_STATE_UP) {
      const buttonID = NAMEKEY('OptionsMenu.wnd:ButtonBack')
      const button = G.TheWindowManager!.winGetWindowFromId(window, buttonID)

      G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, button, buttonID)
    }

    // don't let key fall through anywhere else
    return MSG_HANDLED
  }

  return MSG_IGNORED
}

/** options menu window system callback */
export function OptionsMenuSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const { ids } = file

  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
      // get ids for our children controls
      file.buttonBack = NAMEKEY('OptionsMenu.wnd:ButtonBack')
      file.buttonDefaults = NAMEKEY('OptionsMenu.wnd:ButtonDefaults')
      file.buttonAccept = NAMEKEY('OptionsMenu.wnd:ButtonAccept')
      file.buttonKeyboardOptionsMenu = NAMEKEY('OptionsMenu.wnd:ButtonKeyboardOptions')
      break

    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true

      return MSG_HANDLED

    case GadgetGameMessage.GCM_SELECTED: {
      if (file.ignoreSelected) break
      const controlID = (mData1 as GameWindow).winGetWindowId()

      if (controlID === ids.comboBoxDetail) {
        const index = ref(0)
        GadgetComboBoxGetSelectedPos(file.windows.comboBoxDetail, index)
        if (index.value !== CUSTOMDETAIL) break

        showAdvancedOptions()
      }
      break
    }

    case GadgetGameMessage.GBM_SELECTED: {
      if (file.ignoreSelected) break
      const control = mData1 as GameWindow
      const controlID = control.winGetWindowId()

      if (controlID === file.buttonBack) {
        // go back one screen
        file.pref = null

        DestroyOptionsLayout()
      } else if (controlID === file.buttonAccept) {
        saveOptions()

        if (file.pref) {
          file.pref.write()
          file.pref = null
        }

        if (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.isInShellGame()) destroyQuitMenu() // if we're in a game, the change res then enter the same kind of game, we nee the quit menu to be gone.

        DestroyOptionsLayout()
        if (file.dispChanged) DoResolutionDialog()
      } else if (controlID === file.buttonDefaults) {
        setDefaults()
      } else if (controlID === ids.ButtonAdvancedAccept) {
        acceptAdvancedOptions()
      } else if (controlID === ids.ButtonAdvancedCancel) {
        cancelAdvancedOptions()
      } else if (controlID === file.buttonKeyboardOptionsMenu) {
        G.TheShell!.push('Menus/KeyboardOptionsMenu.wnd')
      } else if (controlID === ids.checkDrawAnchor) {
        const checked = GadgetCheckBoxIsChecked(control)
        G.TheInGameUI!.setDrawRMBScrollAnchor(checked)
        file.pref!.set('DrawScrollAnchor', checked ? 'Yes' : 'No')
      } else if (controlID === ids.checkMoveAnchor) {
        const checked = GadgetCheckBoxIsChecked(control)
        G.TheInGameUI!.setMoveRMBScrollAnchor(checked)
        file.pref!.set('MoveScrollAnchor', checked ? 'Yes' : 'No')
      } else if (controlID === ids.checkSaveCamera) {
        const checked = GadgetCheckBoxIsChecked(control)
        G.TheWritableGlobalData!.m_saveCameraInReplay = checked
        file.pref!.set('SaveCameraInReplays', yesNo(checked))
      } else if (controlID === ids.checkUseCamera) {
        const checked = GadgetCheckBoxIsChecked(control)
        G.TheWritableGlobalData!.m_useCameraInReplay = checked
        file.pref!.set('UseCameraInReplays', yesNo(checked))
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
