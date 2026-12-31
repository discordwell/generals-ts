// The window of the browser has another size: what OptionsMenu.cpp does for another resolution, and the same in a running game.

import { G, Shell, WinMainFile, compareNoCase } from '../../engine/all.ts'

const MAIN_MENU = 'Menus/MainMenu.wnd'

/** Says whether it could be done now. A menu that somebody is filling in stays as it is, and so does the game while it loads. */
export function changeSize(width: number, height: number): boolean {
  const TheDisplay = G.TheDisplay!
  const TheGameLogic = G.TheGameLogic!
  const TheInGameUI = G.TheInGameUI!
  if (TheDisplay.getWidth() === width && TheDisplay.getHeight() === height) return true
  const isPlaying = TheGameLogic.isInGame() && !TheGameLogic.isInShellGame()
  const menu = G.TheShell!.top()
  if (TheGameLogic.isLoadingMap() || TheDisplay.isMoviePlaying() || G.TheGameEngine!.isWaiting()) return false
  if (isPlaying ? TheInGameUI.isQuitMenuVisible() : menu === null || compareNoCase(menu.getFilename(), MAIN_MENU) !== 0) return false

  if (!TheDisplay.setDisplayMode(width, height, TheDisplay.getBitDepth(), TheDisplay.getWindowed())) return true
  WinMainFile.clientWidth = width
  WinMainFile.clientHeight = height
  G.TheWritableGlobalData!.m_xResolution = width
  G.TheWritableGlobalData!.m_yResolution = height
  G.TheHeaderTemplateManager!.headerNotifyResolutionChange()
  G.TheMouse!.mouseNotifyResolutionChange()
  G.TheMouse!.setMouseLimits()

  if (isPlaying) {
    TheInGameUI.recreateControlBar()
    const player = G.ThePlayerList!.getLocalPlayer()
    G.TheControlBar!.setControlBarSchemeByPlayer(player)
    G.TheControlBar!.initSpecialPowershortcutBar(player)
    G.TheControlBar!.markUIDirty()
  } else {
    G.TheShell!.destroy()
    G.TheShell = new Shell()
    G.TheShell.init()
    TheInGameUI.recreateControlBar()
    G.TheShell.push(MAIN_MENU)
  }
  return true
}
