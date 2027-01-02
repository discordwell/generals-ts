// The window of the browser has another size, or the player wants texts and windows otherwise. The original changes its resolution only in the options, and begins the menus anew for it (OptionsMenu.cpp). Here it may come at any time, so
// the windows that are there grow or shrink, whatever stands in them, and only the control bar is made again.

import { Comfort, G, type GameFont, type GameWindow, HIWORD, HideControlBar, InGameUIFile, LOWORD, MAKELONG, NAMEKEY, type Win32Mouse, ref } from '../../engine/all.ts'
import { applyLayout, BARS, type Layout, limitCamera } from './comfort.ts'

/** Says whether it could be done now. The game stays as it is while it loads and while a film runs. */
export function changeSize(width: number, height: number, layout: Layout): boolean {
  const TheDisplay = G.TheDisplay!
  const before = { screen: TheDisplay.getWidth(), width: TheDisplay.getUILayoutWidth(), height: TheDisplay.getHeight(), left: TheDisplay.getUILayoutOriginX() }
  const isLaidOut = Comfort.m_largeText === (layout.text === 'large') && Comfort.m_centerWindows === (layout.windows === 'middle') && Comfort.m_barScale === BARS[layout.bar]
  if (before.screen === width && before.height === height && isLaidOut) return true
  if (G.TheGameLogic!.isLoadingMap() || TheDisplay.isMoviePlaying() || G.TheGameEngine!.isWaiting()) return false

  // A scene of a film, for one, has no control bar.
  const isBarHidden = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ControlBarParent'))?.winIsHidden() ?? false
  const fontScale = G.TheGlobalLanguageData!.adjustFontSize(1000)
  applyLayout(layout)
  if (!TheDisplay.setDisplayMode(width, height, TheDisplay.getBitDepth(), TheDisplay.getWindowed())) return true
  G.TheWritableGlobalData!.m_xResolution = width
  G.TheWritableGlobalData!.m_yResolution = height
  G.TheHeaderTemplateManager!.headerNotifyResolutionChange()
  G.TheMouse!.mouseNotifyResolutionChange()
  G.TheMouse!.setMouseLimits()
  moveMouse(width / before.screen, height / before.height)
  const newFontScale = G.TheGlobalLanguageData!.adjustFontSize(1000) / fontScale
  scaleTexts(width / before.screen, height / before.height, newFontScale)
  scaleWindows(TheDisplay.getUILayoutWidth() / before.width, height / before.height, newFontScale, before.left, TheDisplay.getUILayoutOriginX())

  limitCamera()
  G.TheInGameUI!.recreateControlBar()
  const replay = InGameUIFile.m_replayWindow // It lies upon the bar, and goes with its size.
  if (replay) {
    const isHidden = replay.winIsHidden()
    G.TheWindowManager!.winDestroy(replay)
    G.TheInGameUI!.createReplayControl()
    InGameUIFile.m_replayWindow?.winHide(isHidden)
  }
  if (G.TheGameLogic!.isInGame() && !G.TheGameLogic!.isInShellGame()) {
    const player = G.ThePlayerList!.getLocalPlayer()
    G.TheControlBar!.setControlBarSchemeByPlayer(player)
    G.TheControlBar!.initSpecialPowershortcutBar(player)
    if (isBarHidden) HideControlBar()
    G.TheControlBar!.markUIDirty()
    InGameUIFile.lastMoney = -1 // It is only written when it has changed.
    G.TheInGameUI!.m_currentIdleWorkerDisplay = -1 // And so is the button of the idle workers.
    G.TheRadar!.m_radarWindow = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:LeftHUD')) // By it the radar cuts off what the camera sees.
  }
  return true
}

/** The mouse, and what it did but nobody has looked at yet, stays where it was in the picture, but not at an edge: the page tells the right place when it has the new picture (refit in input-page.ts). */
function moveMouse(x: number, y: number): void {
  const inside = (at: number, size: number): number => Math.max(3, Math.min(size - 4, Math.round(at)))
  const placeX = (at: number): number => inside(at * x, G.TheDisplay!.getWidth())
  const placeY = (at: number): number => inside(at * y, G.TheDisplay!.getHeight())
  const mouse = G.TheMouse as Win32Mouse
  G.TheGameEngine!.serviceWindowsOS()
  for (const event of mouse.m_eventBuffer) event.lParam = MAKELONG(placeX(LOWORD(event.lParam)), placeY(HIWORD(event.lParam)))
  const { pos } = mouse.getMouseStatus()
  pos.x = placeX(pos.x)
  pos.y = placeY(pos.y)
}

/** Messages, captions, clocks and all else that is written. A text keeps the polygons that it was drawn with, and they were laid out for the pixels of before. */
function scaleTexts(x: number, y: number, font: number): void {
  for (let string = G.TheDisplayStringManager!.m_stringList; string; string = string.next()) {
    const old = string.getFont()
    if (old) string.setFont(G.TheWindowManager!.winFindFont(old.nameString, Math.round(old.pointSize * font), old.bold))
    string.notifyTextChanged()
  }
  const caption = G.TheInGameUI!.m_militarySubtitle
  if (!caption) return
  caption.position.x = Math.round(caption.position.x * x)
  caption.position.y = Math.round(caption.position.y * y)
  const [width, height] = [ref(0), ref(0)]
  caption.blockPos.y = caption.position.y
  for (let line = 0; line <= caption.currentDisplayString; line++) {
    caption.blockPos.y += height.value
    caption.displayStrings[line]?.getSize(width, height)
  }
  caption.blockPos.x = caption.position.x + width.value
}

/** `from` and `to` are the left edges of the part of the screen that windows are laid out for. */
function scaleWindows(x: number, y: number, font: number, from: number, to: number): void {
  // A gadget moves its parts when its own size changes, and gives them its font, so all is read before the first is set. Parents come before their children.
  const places: { window: GameWindow; old: GameFont | null; left: number; top: number; right: number; bottom: number }[] = []
  const walk = (first: GameWindow | null): void => {
    for (let window = first; window; window = window.winGetNext()) {
      const [left, top, width, height] = [ref(0), ref(0), ref(0), ref(0)]
      window.winGetPosition(left, top)
      window.winGetSize(width, height)
      places.push({ window, old: window.winGetFont(), left: left.value, top: top.value, right: left.value + width.value, bottom: top.value + height.value })
      walk(window.winGetChild())
    }
  }
  walk(G.TheWindowManager!.winGetWindowList())

  for (const { window, old, left, top, right, bottom } of places) {
    const isInWindow = window.winGetParent() !== null
    const placeX = (at: number): number => (isInWindow ? Math.round(at * x) : Math.round((at - from) * x) + to)
    window.winSetPosition(placeX(left), Math.round(top * y))
    window.winSetSize(placeX(right) - placeX(left), Math.round(bottom * y) - Math.round(top * y))
    const { m_headerTemplateName } = window.winGetInstanceData()
    const template = m_headerTemplateName === '' ? null : G.TheHeaderTemplateManager!.getFontFromTemplate(m_headerTemplateName)
    if (template ?? old) window.winSetFont(template ?? G.TheWindowManager!.winFindFont(old!.nameString, Math.round(old!.pointSize * font), old!.bold))
  }
}
