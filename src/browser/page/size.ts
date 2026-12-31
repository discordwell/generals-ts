// The window of the browser has another size. The original changes its resolution only in the options, and begins the menus anew for it (OptionsMenu.cpp). Here it may come at any time, so
// the windows that are there grow or shrink, whatever stands in them, and only the control bar is made again.

import { G, type GameWindow, InGameUIFile, WinMainFile, ref } from '../../engine/all.ts'

/** Says whether it could be done now. The game stays as it is while it loads and while a film runs. */
export function changeSize(width: number, height: number): boolean {
  const TheDisplay = G.TheDisplay!
  const before = { width: TheDisplay.getWidth(), height: TheDisplay.getHeight() }
  if (before.width === width && before.height === height) return true
  if (G.TheGameLogic!.isLoadingMap() || TheDisplay.isMoviePlaying() || G.TheGameEngine!.isWaiting()) return false

  const fontScale = G.TheGlobalLanguageData!.adjustFontSize(1000)
  if (!TheDisplay.setDisplayMode(width, height, TheDisplay.getBitDepth(), TheDisplay.getWindowed())) return true
  WinMainFile.clientWidth = width
  WinMainFile.clientHeight = height
  G.TheWritableGlobalData!.m_xResolution = width
  G.TheWritableGlobalData!.m_yResolution = height
  G.TheHeaderTemplateManager!.headerNotifyResolutionChange()
  G.TheMouse!.mouseNotifyResolutionChange()
  G.TheMouse!.setMouseLimits()
  scaleWindows(width / before.width, height / before.height, G.TheGlobalLanguageData!.adjustFontSize(1000) / fontScale)

  G.TheInGameUI!.recreateControlBar()
  if (G.TheGameLogic!.isInGame() && !G.TheGameLogic!.isInShellGame()) {
    const player = G.ThePlayerList!.getLocalPlayer()
    G.TheControlBar!.setControlBarSchemeByPlayer(player)
    G.TheControlBar!.initSpecialPowershortcutBar(player)
    G.TheControlBar!.markUIDirty()
    InGameUIFile.lastMoney = -1 // It is only written when it has changed.
  }
  return true
}

function scaleWindows(x: number, y: number, font: number): void {
  // A gadget moves its parts when its own size changes, so all places are read before the first is set. Parents come before their children.
  const places: { window: GameWindow; left: number; top: number; right: number; bottom: number }[] = []
  const walk = (first: GameWindow | null): void => {
    for (let window = first; window; window = window.winGetNext()) {
      const [left, top, width, height] = [ref(0), ref(0), ref(0), ref(0)]
      window.winGetPosition(left, top)
      window.winGetSize(width, height)
      places.push({ window, left: left.value, top: top.value, right: left.value + width.value, bottom: top.value + height.value })
      walk(window.winGetChild())
    }
  }
  walk(G.TheWindowManager!.winGetWindowList())

  for (const { window, left, top, right, bottom } of places) {
    const [atX, atY] = [Math.round(left * x), Math.round(top * y)]
    window.winSetPosition(atX, atY)
    window.winSetSize(Math.round(right * x) - atX, Math.round(bottom * y) - atY)
    const { m_headerTemplateName } = window.winGetInstanceData()
    const old = window.winGetFont()
    const template = m_headerTemplateName === '' ? null : G.TheHeaderTemplateManager!.getFontFromTemplate(m_headerTemplateName)
    if (template ?? old) window.winSetFont(template ?? G.TheWindowManager!.winFindFont(old!.nameString, Math.round(old!.pointSize * font), old!.bold))
  }
}
