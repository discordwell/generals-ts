/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**	Copyright 2025 TheSuperHackers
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

// What a player of today expects beside the original. Written anew after W3DView.cpp, LookAtXlat.cpp, GlobalLanguage.cpp, MetaEvent.cpp and CommandXlat.cpp of GeneralsX.
//
// Nothing of it is on until somebody switches it on: the page does (src/browser/page/settings.ts), and the comparisons with the original do not. All of it belongs to the client.

import {
  ContextParent, DiplomacyFile, G, GWS_COMBO_BOX, GadgetComboBoxGetListBox, GadgetGameMessage, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, type GameWindow, HideDiplomacy, type Image, KEY_STATE_ALT, KEY_STATE_AUTOREPEAT, KEY_STATE_CONTROL, KEY_STATE_SHIFT,
  KeyDefType, LOGICFRAMES_PER_SECOND, MAP_XY_FACTOR, PI, WorldHeightMap_NORMAL_DRAW_WIDTH, Reach, gm_cos, gm_sin, gm_tan, isAmongOthers,
} from './all.ts'

const fround = Math.fround

/** The original's behaviour. */
export const Comfort = {
  /** The camera may stand higher before a picture wider than 4:3, so that it shows as much from its top to its bottom as one of 4:3. The original shows less. */
  m_fitWideScreens: false,
  /** By this number is multiplied how high the camera may stand. */
  m_cameraHeight: 1,
  /** With so many notches the wheel goes from the lowest camera to the highest. 0: each is a step of 10, as in the original. */
  m_wheelSteps: 0,
  /** The view scrolls when the mouse is at the edge of the picture. */
  m_edgeScroll: true,
  /** Text grows with the picture, but not more than the height of the windows in which it stands: in the original it is cut off when the picture is wide. There it also ends at twice its size, which is small in a large picture. So do the parts of windows that have one size there. */
  m_largeText: false,
  /** On a screen that is wider than 16:9 menus and the control bar stand in its middle, 16:9 wide. The original makes them as wide as the screen. */
  m_centerWindows: false,
  /** How large the control bar is: 1 as in the original, which makes it as wide as the screen. 0: by itself, as barScale says. */
  m_barScale: 1,
  /** So many points has the screen from the top of the picture to its bottom, where the picture itself has fewer since the card is too slow for all. 0: as many as the picture. */
  m_screenLines: 0,
  /** The pictures of the radar have more points than its cells, from the next map on: W3DRadar. */
  m_fineRadar: false,
  /** Of two textures that show the same the larger one is taken, whichever archive has it. Only before the archives are opened. */
  m_sharpTextures: false,
  /** What stands in the list of CUSTOM MISSION when it is empty. In the original nothing does, and START GAME can be pressed all the same. */
  m_noMissions: '',
  /** Faults of the original that are only heard are gone. docs/holes.md lists them. */
  m_repairSounds: false,
  /** What is spoken in a mission is shown as text: spoken.ts. */
  m_showSpoken: false,
  /** The keys of ComfortTranslator. */
  m_moreKeys: false,
  m_translator: null as ComfortTranslator | null,
}

/** How much larger things are drawn that have the same size in the original on every screen: the arrows beside a list, the marks above a unit. */
export function partScale(): number {
  return Comfort.m_largeText ? fround(Math.max(1, Math.min(G.TheDisplay!.getUILayoutWidth() / 800, G.TheDisplay!.getHeight() / 600))) : 1
}
export const sizeOfPart = (pixels: number): number => Math.round(pixels * partScale())
/** So wide and high is a picture that the original draws with its own points: the ends of a button, the corner of a frame. A window grows with the screen, and its ends with it. */
export const partWidth = (image: Image): number => sizeOfPart(image.getImageWidth())
export const partHeight = (image: Image): number => sizeOfPart(image.getImageHeight())

/** So many points high is the screen on which a line of one point is as the players of today know it. */
export const USUAL_HEIGHT = 1080
/** How wide a line is, and the shadow of a letter: on a screen of twice as many points two of them. Always whole ones, or it would be blurred. */
export const sizeOfLine = (pixels: number): number => (Comfort.m_largeText ? pixels * Math.max(1, Math.round(G.TheDisplay!.getHeight() / USUAL_HEIGHT)) : pixels)

/** From so many points from top to bottom on the control bar by itself is so large, of what it is in the original. Between them it goes evenly. */
const BARS = [[1439, 1], [1440, 0.9], [2160, 0.8]] as const
/**
 * How large the control bar is. In the original it always has a third of the height, and on a large screen one wants to see the map. Its letters, which shrink half as much, are as large to the eye on 27 inches with 2160 lines as on 24 with
 * 1080, and its buttons as on 22.
 */
export function barScale(): number {
  if (Comfort.m_barScale > 0) return Comfort.m_barScale
  const height = Math.max(Comfort.m_screenLines, G.TheDisplay!.getHeight()), above = BARS.findIndex(([lines]) => height <= lines)
  if (above <= 0) return above === 0 ? 1 : BARS.at(-1)![1]
  const [from, large] = BARS[above - 1]!, [to, small] = BARS[above]!
  return fround(large + ((small - large) * (height - from)) / (to - from))
}
/** Where windows are laid out, in points of the screen, and how large they and their letters are. */
export interface Frame { x: number; y: number; width: number; height: number; scale: number; letters: number }
export const wholeFrame = (): Frame => ({ x: G.TheDisplay!.getUILayoutOriginX(), y: 0, width: G.TheDisplay!.getUILayoutWidth(), height: G.TheDisplay!.getHeight(), scale: 1, letters: 1 })
/** That of the control bar: in the middle of the lower edge. What a button does stands at the left (`aside` 0), where the window of the powers ends, and the powers at the right (1). */
export function barFrame(aside = 0.5): Frame {
  const all = wholeFrame(), scale = barScale()
  if (scale === 1) return all
  const width = Math.round(all.width * scale), height = Math.round(all.height * scale)
  return { x: all.x + Math.round((all.width - width) * aside), y: all.height - height, width, height, scale, letters: (1 + scale) / 2 } // There is room for them, and they are small enough.
}
/** Whether one looks past the control bar down to the lower edge: on both sides of a small one, and through the one of a mod that was made for a wide screen, which has holes between its parts. The game's own were made for 4:3 and cover all of it. */
export function isBarOpen(): boolean {
  const made = G.TheControlBar?.getControlBarSchemeManager()?.m_currentScheme?.m_ScreenCreationRes
  return barFrame().x > 0 || (made !== undefined && made.x * 3 > made.y * 4 * 1.05)
}
/** By the name of the file that describes them. */
export const frameOf = (file: string): Frame => (/^(ControlBar|ReplayControl)\.wnd$/i.test(file) ? barFrame() : /^ControlBarPopupDescription\.wnd$/i.test(file) ? barFrame(0) : /^GenPowersShortcutBar/i.test(file) ? barFrame(1) : wholeFrame())
/** So high is the view above the control bar, whose lower part has a fifth of the original's screen. */
export function heightAboveBar(): number {
  const height = G.TheDisplay!.getHeight(), scale = barScale()
  return Math.trunc(scale === 1 ? fround(height * fround(0.8)) : height * (1 - 0.2 * scale))
}

/** How much wider the picture is than one of this shape. */
const shapeOver = (width: number, height: number): number => Math.max(1, (G.TheDisplay!.getWidth() * height) / (G.TheDisplay!.getHeight() * width))
const widerThan = (width: number, height: number): number => (Comfort.m_fitWideScreens ? shapeOver(width, height) : 1)
/** How much higher than in the original the camera stands when a game begins. */
export const usualHeightFactor = (): number => fround(widerThan(4, 3) * (Reach.isForAll ? Math.min(Comfort.m_cameraHeight, Reach.times) : Comfort.m_cameraHeight))
/** And how much higher it may go. */
export const cameraHeightFactor = (): number => (Reach.times === 1 ? usualHeightFactor() : fround(Math.max(usualHeightFactor(), shapeOver(4, 3) * Reach.times)))
/** The same for a camera that scripts lead. They were made for a picture of 4:3 with bars above and below, which leave 16:9. */
export const filmHeightFactor = (): number => fround(widerThan(16, 9))

/** So many cells deep may the lowest ground of a map lie below the one that the camera's height is counted from. */
const LOWER = 6
/** How many vertices of the ground are drawn on each side. A camera that stands higher than in the original can see more than that draws, whichever way it looks. */
export function terrainDrawSize(): number {
  const factor = cameraHeightFactor()
  if (factor === 1) return WorldHeightMap_NORMAL_DRAW_WIDTH
  const height = (G.TheTacticalView?.m_maxHeightAboveGround ?? factor * G.TheWritableGlobalData!.m_maxCameraHeight) / MAP_XY_FACTOR + LOWER
  const pitch = (G.TheWritableGlobalData!.m_cameraPitch * PI) / 180
  // The far edge of the view, in cells. The control bar has a fifth of the picture.
  const halfWidth = gm_tan((25 * PI) / 180)
  const halfHeight = (halfWidth * 0.8 * G.TheDisplay!.getHeight()) / G.TheDisplay!.getWidth()
  const cells = (2 * halfWidth * height) / Math.max(0.1, gm_sin(pitch) - halfHeight * gm_cos(pitch))
  const TILE = 32 // a buffer of vertices has so many cells on each side
  return Math.max(WorldHeightMap_NORMAL_DRAW_WIDTH, Math.ceil((cells + TILE / 4) / TILE) * TILE + 1)
}

/** Frames of the logic a second, from one press of the key to the next. */
const SPEEDS = [15, 20, 30, 45, 60, 90]

function changeSpeed(way: number): void {
  if (isAmongOthers()) return
  const now = G.TheGameEngine!.getFramesPerSecondLimit()
  const speed = way > 0 ? SPEEDS.find(speed => speed > now) : SPEEDS.findLast(speed => speed < now)
  if (speed !== undefined) G.TheGameEngine!.setFramesPerSecondLimit(speed)
  G.TheInGameUI!.message(`Speed ${Math.round(((speed ?? now) / LOGICFRAMES_PER_SECOND) * 100) / 100}`)
}

/** One can look around meanwhile. What is ordered is done afterwards. */
function pause(): void {
  if (G.TheInGameUI!.isQuitMenuVisible() || G.TheInGameUI!.getPopupMessageData()?.pause) return
  if (isAmongOthers()) return G.TheLAN?.TogglePause()
  const isPaused = !G.TheGameLogic!.isGamePaused()
  const isInputEnabled = G.TheInGameUI!.getInputEnabled()
  G.TheGameLogic!.setGamePaused(isPaused, false)
  if (isPaused && isInputEnabled) G.TheInGameUI!.setInputEnabled(true)
  G.TheInGameUI!.message(isPaused ? 'Paused' : 'Resumed')
}

/** The button of the menu in front that leads back. */
const WAY_BACK = /:Button\w*(Back|Cancel|No)$/
/** That of a box that only tells something. */
const SEEN = /^MessageBox\.wnd:ButtonOk$/

function findButton(first: GameWindow | null, name: RegExp): GameWindow | null {
  for (let window = first; window; window = window.winGetNext()) {
    if (window.winIsHidden() || !window.winGetEnabled()) continue
    if (name.test(window.winGetInstanceData()!.m_decoratedNameString)) return window
    const inside = findButton(window.winGetChild(), name)
    if (inside) return inside
  }
  return null
}

/** The list of a box, such as that of the colors, lies open. */
function isListOpen(): boolean {
  const box = G.TheWindowManager!.m_loneWindow
  return box !== null && (box.winGetStyle() & GWS_COMBO_BOX) !== 0 && GadgetComboBoxGetListBox(box)?.winIsHidden() === false
}
/** Between games. Many of the menus wait for Escape in the original too, but have not got the keyboard. */
function leaveMenu(): boolean {
  if (!G.TheShell!.isShellActive() || G.TheDisplay!.isMoviePlaying()) return false
  if (isListOpen()) {
    G.TheWindowManager!.winSetLoneWindow(null)
    return true
  }
  // What lies behind a box has to wait for it.
  const modal = G.TheWindowManager!.m_modalHead?.window
  const button = modal ? findButton(modal.winGetChild(), WAY_BACK) ?? findButton(modal.winGetChild(), SEEN) : findButton(G.TheWindowManager!.winGetWindowList(), WAY_BACK)
  if (button) G.TheWindowManager!.winSendSystemMsg(button.winGetOwner(), GadgetGameMessage.GBM_SELECTED, button, 0)
  return button !== null
}

const isOpen = (window: GameWindow | null | undefined): boolean => window != null && !window.winIsHidden()
const isPurchaseOpen = (): boolean => isOpen(G.TheControlBar!.m_contextParent[ContextParent.CP_PURCHASE_SCIENCE])
/** In a game Escape first closes what the player has opened, as the input function of each of these windows means to. In the original they have not got the keyboard, and the menu takes their place. */
const isWindowOpen = (): boolean => !G.TheInGameUI!.isQuitMenuVisible() && (isPurchaseOpen() || isOpen(DiplomacyFile.theWindow))
function closeWindow(): void {
  if (isPurchaseOpen()) G.TheControlBar!.hidePurchaseScience()
  else HideDiplomacy(false)
}

/** So many frames at 30 a second does an eighth of a circle take. */
const TURN_FRAMES = 12

const faster = (): void => changeSpeed(1), slower = (): void => changeSpeed(-1)

/**
 * Keys that the original does not have: control and I the next worker without work, control and + or - the speed of the game, shift and P a pause, control and 4 or 6 of the number pad, or control, shift and an arrow,
 * an eighth of a circle around what the camera looks at, and control, shift and the arrow down the way it looked at first. Escape leaves every menu, but shuts a list that is open there first, and closes a window of the game.
 */
export class ComfortTranslator extends GameMessageTranslator {
  /** What is left of the turn. */
  private m_turn = 0
  private m_turnPerFrame = 0
  /** The speed of the game before the player has changed it in a scene, and the one that he has chosen. */
  private m_hurry: { from: number; to: number } | null = null

  constructor() {
    super()
    Comfort.m_translator = this
  }

  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    const logic = G.TheGameLogic!
    if (Comfort.m_moreKeys && msg.getType() === GameMessage_Type.MSG_RAW_KEY_UP && (msg.getArgument(0).integer & 0xff) === KeyDefType.KEY_ESC && leaveMenu()) return GameMessageDisposition.DESTROY_MESSAGE
    if (!Comfort.m_moreKeys || msg.getType() !== GameMessage_Type.MSG_RAW_KEY_DOWN || !logic.isInGame() || logic.isInShellGame() || G.TheGameClient!.getFrame() < 1) return GameMessageDisposition.KEEP_MESSAGE
    const state = msg.getArgument(1).integer
    const act = state & KEY_STATE_ALT ? null : this.actOf(msg.getArgument(0).integer & 0xff, (state & KEY_STATE_CONTROL) !== 0, (state & KEY_STATE_SHIFT) !== 0)
    // While a script has the camera, only the pause and the speed are the player's: whoever plays a mission again need not see its scene at the pace of the first time.
    const isHeld = !G.TheInGameUI!.getInputEnabled(), isHurry = isHeld && !logic.isGamePaused() && (act === faster || act === slower), from = this.m_hurry?.from ?? G.TheGameEngine!.getFramesPerSecondLimit()
    if (act === null || (isHeld && !isHurry && act !== pause)) return GameMessageDisposition.KEEP_MESSAGE
    if (!(state & KEY_STATE_AUTOREPEAT)) act()
    if (isHurry) this.m_hurry = { from, to: G.TheGameEngine!.getFramesPerSecondLimit() }
    return GameMessageDisposition.DESTROY_MESSAGE
  }

  private actOf(key: number, isControl: boolean, isShift: boolean): (() => void) | null {
    const K = KeyDefType
    if (key === K.KEY_ESC) return isWindowOpen() ? closeWindow : null
    if (!isControl) return isShift && key === K.KEY_P ? pause : null
    switch (key) {
      case K.KEY_I: return isShift ? null : () => G.TheInGameUI!.selectNextIdleWorker()
      case K.KEY_EQUAL:
      case K.KEY_KPPLUS: return faster
      case K.KEY_MINUS:
      case K.KEY_KPMINUS: return slower
      case K.KEY_KP4: return () => this.turn(-1)
      case K.KEY_KP6: return () => this.turn(1)
      case K.KEY_LEFT: return isShift ? () => this.turn(-1) : null
      case K.KEY_RIGHT: return isShift ? () => this.turn(1) : null
      case K.KEY_DOWN: return isShift ? () => this.turnBack() : null
    }
    return null
  }

  private turn(way: number): void {
    this.m_turn += (way * PI) / 4
    this.m_turnPerFrame = Math.abs(this.m_turn) / TURN_FRAMES
  }

  /** As the key 5 of the number pad does. */
  private turnBack(): void {
    this.m_turn = 0
    G.TheInGameUI!.resetCamera()
  }

  /** With each picture. */
  update(): void {
    if (this.m_hurry && G.TheInGameUI!.getInputEnabled()) {
      // A script may have set another one meanwhile.
      if (G.TheGameEngine!.getFramesPerSecondLimit() === this.m_hurry.to) G.TheGameEngine!.setFramesPerSecondLimit(this.m_hurry.from)
      this.m_hurry = null
    }
    if (this.m_turn === 0) return
    const step = Math.min(Math.abs(this.m_turn), this.m_turnPerFrame * G.TheFramePacer!.getCameraFpsRatio()) * Math.sign(this.m_turn)
    this.m_turn -= step
    G.TheTacticalView!.setAngle(fround(G.TheTacticalView!.getAngle() + step))
  }
}
