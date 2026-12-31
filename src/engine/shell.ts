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

// Translated to TypeScript and changed: Shell.h and Shell.cpp. Left out: GameSpy's windows.
//
// Taken over from the reference: reset takes the screens away at once. Electronic Arts' pop() waits for the shutdown function of the screen, which a dummy's layout does not have, so its loop would not end.
// destroyScreenStack is the reference's too: the destructor does not begin the screen below the one that it takes away, since the parts that it needs are gone.
// And doPush: when the file of a screen is missing, the screen that made room for it comes back. Electronic Arts' code follows the null pointer.

import {
  type AnimTypes, AnimateWindowManager, Clock, G, GAME_SHELL, GameMessage_Type, type GameWindow, INI, INILoadType, InitGameLogicRandom, ShellMenuSchemeManager, Shell_MAX_SHELL_STACK,
  SubsystemInterface, WIN_STATUS_IMAGE, type WindowLayout, compareNoCase, ref,
} from './all.ts'

const fround = Math.fround

const MAX_SHELL_STACK = Shell_MAX_SHELL_STACK

const shellUpdateDelay = 30 // try to update 30 frames a second

/** The variable that Shell::update keeps to itself. It gets its value at the first call. */
export const ShellFile = {
  lastUpdate: null as number | null,
}

export class Shell extends SubsystemInterface {
  m_screenStack: (WindowLayout | null)[] = Array.from({ length: 16 }, () => null)
  m_screenCount: number = 0
  m_background: WindowLayout | null = null
  m_clearBackground: boolean = false
  m_pendingPush: boolean = false
  m_pendingPop: boolean = false
  m_pendingPushName: string = ''
  m_isShellActive: boolean = false
  m_shellMapOn: boolean = false
  m_animateWindowManager: AnimateWindowManager | null = null
  m_schemeManager: ShellMenuSchemeManager | null = null
  m_saveLoadMenuLayout: WindowLayout | null = null
  m_popupReplayLayout: WindowLayout | null = null
  m_optionsLayout: WindowLayout | null = null
  constructor() {
    super()
    this.m_isShellActive = true
    this.m_animateWindowManager = new AnimateWindowManager()
    this.m_schemeManager = new ShellMenuSchemeManager()
  }
  override destroy(): void {
    this.destroyScreenStack()

    if (this.m_background) {
      this.m_background.destroyWindows()
      this.m_background.destroy()
      this.m_background = null
    }

    if (this.m_animateWindowManager) this.m_animateWindowManager.destroy()
    this.m_animateWindowManager = null

    if (this.m_schemeManager) this.m_schemeManager.destroy()
    this.m_schemeManager = null

    // delete the save/load menu if present
    if (this.m_saveLoadMenuLayout) {
      this.m_saveLoadMenuLayout.destroyWindows()
      this.m_saveLoadMenuLayout.destroy()
      this.m_saveLoadMenuLayout = null
    }

    // delete the replay save menu if present
    if (this.m_popupReplayLayout) {
      this.m_popupReplayLayout.destroyWindows()
      this.m_popupReplayLayout.destroy()
      this.m_popupReplayLayout = null
    }

    // delete the options menu if present.
    if (this.m_optionsLayout !== null) {
      this.m_optionsLayout.destroyWindows()
      this.m_optionsLayout.destroy()
      this.m_optionsLayout = null
    }
    super.destroy()
  }
  override init(): void {
    const ini = new INI()
    // Read from INI all the ShellMenuScheme
    ini.load('Data\\INI\\Default\\ShellMenuScheme.ini', INILoadType.INI_LOAD_OVERWRITE, null)
    ini.load('Data\\INI\\ShellMenuScheme.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    if (this.m_schemeManager) this.m_schemeManager.init()
  }
  override reset(): void {
    if (G.TheIMEManager) G.TheIMEManager.detatch()

    // pop all screens
    while (this.m_screenCount) this.popImmediate()

    this.m_animateWindowManager!.reset()
  }
  override update(): void {
    if (ShellFile.lastUpdate === null) ShellFile.lastUpdate = Clock.timeGetTime() | 0
    const now = Clock.timeGetTime() | 0

    //
    // we keep the shell updates fixed in time so that we can write consitent animation
    // speeds during the screen update functions
    //
    if (((now - ShellFile.lastUpdate) | 0) >= fround(fround(1000 / shellUpdateDelay) - 1)) {
      // run the updates for every window layout on the stack
      for (let i = this.m_screenCount - 1; i >= 0; i--) {
        this.m_screenStack[i]!.runUpdate(null)
      }
      if (G.TheWritableGlobalData!.m_shellMapOn && this.m_shellMapOn && this.m_background) {
        this.m_background.destroyWindows()
        this.m_background.destroy()
        this.m_background = null
      }

      // Update the animate window manager
      this.m_animateWindowManager!.update()

      this.m_schemeManager!.update()

      // mark last time we ran the updates
      ShellFile.lastUpdate = now
    }
  }
  showShellMap(useShellMap: boolean): void {
    const TheGlobalData = G.TheWritableGlobalData!
    // we don't want any of this to show if we're loading straight into a file
    if (TheGlobalData.m_initialFile !== '' || !G.TheGameLogic) return
    if (useShellMap && TheGlobalData.m_shellMapOn) {
      // we're already in a shell game, return
      if (G.TheGameLogic.isInGame() && G.TheGameLogic.getGameMode() === GAME_SHELL) return
      // we're in some other kind of game, clear it out foo!
      if (G.TheGameLogic.isInGame()) G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)

      TheGlobalData.m_pendingFile = TheGlobalData.m_shellMapName
      InitGameLogicRandom(0)
      const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
      msg.appendIntegerArgument(GAME_SHELL)
      this.m_shellMapOn = true
    } else {
      // we're in a shell game, stop it!
      if (G.TheGameLogic.isInGame() && G.TheGameLogic.getGameMode() === GAME_SHELL) G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)

      // if the shell is active,we need a background
      if (!this.m_isShellActive) return
      if (!this.m_background) this.m_background = G.TheWindowManager!.winCreateLayout('Menus/BlankWindow.wnd')

      this.m_background!.getFirstWindow()!.winSetStatus(WIN_STATUS_IMAGE)
      this.m_background!.hide(false)
      if (this.top()) this.top()!.bringForward()
      this.m_shellMapOn = false
      this.m_clearBackground = false
    }
  }
  hide(hide: boolean): void {
    for (let i = 0; i < MAX_SHELL_STACK; i++) if (this.m_screenStack[i]) this.m_screenStack[i]!.hide(hide)

    if (G.TheIMEManager) G.TheIMEManager.detatch()
  }
  push(filename: string, shutdownImmediate: boolean = false): void {
    // sanity
    if (filename === '') return

    // make sure we have an available spot for another screen
    if (this.m_screenCount >= MAX_SHELL_STACK) return

    // set a push as pending with the layout name passed in
    this.m_pendingPush = true
    this.m_pendingPushName = filename

    // get the top of the current stack
    const currentTop = this.top()

    //
    // if we have someting on the top of the stack we won't do the push
    // right now, we will instead shutdown the top, and when the top tells
    // us it's done shutting down (via the shutdownComplete() method) we do
    // the push then
    //
    if (currentTop && !currentTop.isHidden()) {
      // run the shutdown
      currentTop.runShutdown(ref(shutdownImmediate))
    } else {
      // just call shutdownComplete() which will immediately cause the push to happen
      this.shutdownComplete(null)
    }
  }
  pop(): void {
    const screen = this.top()

    // sanity
    if (screen === null) return

    // set a pop as pending
    this.m_pendingPop = true

    //
    // run the shutdown function for the screen, when it's actually shutdown it
    // will call Shell::shutdownComplete(), where the pending pop will be seen
    // and the actual pop will occur
    //
    const immediatePop = ref(false)
    screen.runShutdown(immediatePop)

    if (G.TheIMEManager) G.TheIMEManager.detatch()
  }
  popImmediate(): void {
    const screen = this.top()

    // sanity
    if (screen === null) return

    // do NOT set pending pop, we are going to force a pop after the shutdown is run
    this.m_pendingPop = false

    // run the shutdown
    const immediatePop = ref(true)
    screen.runShutdown(immediatePop)

    // pop the screen of the stack
    this.doPop(false)

    if (G.TheIMEManager) G.TheIMEManager.detatch()
  }
  showShell(runInit: boolean = true): void {
    if (G.TheWritableGlobalData!.m_initialFile !== '') {
      return
    }

    // runInit is used if we want show shell to run
    if (runInit) {
      const layout = this.top()

      if (layout) {
        layout.runInit(null)
      }
    }

    if (!G.TheWritableGlobalData!.m_shellMapOn && this.m_screenCount === 0) G.TheShell!.push('Menus/MainMenu.wnd')
    this.m_isShellActive = true
  }
  hideShell(): void {
    // If we have the 3d background running, mark it to close
    this.m_clearBackground = true

    const layout = this.top()

    if (layout) {
      const immediatePop = ref(true)

      layout.runShutdown(immediatePop)
    }

    if (G.TheIMEManager) G.TheIMEManager.detatch()

    // Mark that the shell is no longer up.
    this.m_isShellActive = false
  }
  top(): WindowLayout | null {
    // emtpy stack
    if (this.m_screenCount === 0) return null

    // top layout is at count index
    return this.m_screenStack[this.m_screenCount - 1]!
  }
  /**
   * This is called when a layout has finished its shutdown process.  Layouts are
   * shutdown when a new screen is being pushed on the stack, or when we are
   * popping the current screen off the top of the stack.  It is here that we
   * can look for any pending push or pop operations and actually do them
   *
   * NOTE: It is possible for the screen parameter to be NULL when we are
   *       short circuiting the shutdown logic because there is no layout
   *       to actually shutdown (ie, the stack is empty and we push)
   */
  shutdownComplete(layout: WindowLayout | null, impendingPush: boolean = false): void {
    // Reset the AnimateWindowManager
    this.m_animateWindowManager!.reset()

    // check for pending push or pop
    if (this.m_pendingPush) {
      // do the push
      this.doPush(this.m_pendingPushName, layout !== null)

      // no more pending pushy for you!
      this.m_pendingPush = false
      this.m_pendingPushName = ''
    } else if (this.m_pendingPop) {
      // do the pop
      this.doPop(impendingPush)

      // no more pending pop for you!
      this.m_pendingPop = false
    }

    if (this.m_clearBackground) {
      if (this.m_background) {
        this.m_background.destroyWindows()
        this.m_background.destroy()
        this.m_background = null
        this.m_clearBackground = false
      }
    }
  }
  findScreenByFilename(filename: string): WindowLayout | null {
    if (filename === '') return null

    // search screen list
    for (let i = 0; i < MAX_SHELL_STACK; i++) {
      const screen = this.m_screenStack[i]!
      if (screen && compareNoCase(filename, screen.getFilename()) === 0) return screen
    }

    return null
  }
  isShellActive(): boolean { return this.m_isShellActive }
  getScreenCount(): number { return this.m_screenCount }
  registerWithAnimateManager(win: GameWindow | null, animType: AnimTypes, needsToFinish: boolean, delayMS: number = 0): void {
    if (!this.m_animateWindowManager) {
      return
    }
    if (G.TheWritableGlobalData!.m_animateWindows) this.m_animateWindowManager.registerGameWindow(win, animType, needsToFinish, 500, delayMS)
  }
  isAnimFinished(): boolean {
    // check the new way also.
    if (!G.TheTransitionHandler!.isFinished()) return false

    if (!this.m_animateWindowManager) {
      return true
    }
    if (G.TheWritableGlobalData!.m_animateWindows) return this.m_animateWindowManager.isFinished()
    else return true
  }
  reverseAnimatewindow(): void {
    if (!this.m_animateWindowManager) {
      return
    }
    if (G.TheWritableGlobalData!.m_animateWindows) this.m_animateWindowManager.reverseAnimateWindow()
  }
  isAnimReversed(): boolean {
    if (!this.m_animateWindowManager) {
      return true
    }
    if (G.TheWritableGlobalData!.m_animateWindows) return this.m_animateWindowManager.isReversed()
    else return true
  }
  loadScheme(name: string): void {
    if (!this.m_schemeManager) return

    this.m_schemeManager.setShellMenuScheme(name)
  }
  getShellMenuSchemeManager(): ShellMenuSchemeManager | null { return this.m_schemeManager }
  getSaveLoadMenuLayout(): WindowLayout | null {
    // if layout has not been created, create it now
    if (this.m_saveLoadMenuLayout === null) this.m_saveLoadMenuLayout = G.TheWindowManager!.winCreateLayout('Menus/PopupSaveLoad.wnd')

    // return the layout
    return this.m_saveLoadMenuLayout
  }
  getPopupReplayLayout(): WindowLayout | null {
    // if layout has not been created, create it now
    if (this.m_popupReplayLayout === null) this.m_popupReplayLayout = G.TheWindowManager!.winCreateLayout('Menus/PopupReplay.wnd')

    // return the layout
    return this.m_popupReplayLayout
  }
  getOptionsLayout(create: boolean): WindowLayout | null {
    // if layout has not been created, create it now
    if (this.m_optionsLayout === null && create) {
      this.m_optionsLayout = G.TheWindowManager!.winCreateLayout('Menus/OptionsMenu.wnd')
    }

    // return the layout
    return this.m_optionsLayout
  }
  destroyOptionsLayout(): void {
    if (this.m_optionsLayout !== null) {
      this.m_optionsLayout.destroyWindows()
      this.m_optionsLayout.destroy()
      this.m_optionsLayout = null
    }
  }
  linkScreen(screen: WindowLayout | null): void {
    // sanity
    if (screen === null) return

    // check to see if at top already
    if (this.m_screenCount === MAX_SHELL_STACK) {
      return
    }

    // add to array at top index
    this.m_screenStack[this.m_screenCount++] = screen
  }
  unlinkScreen(screen: WindowLayout | null): void {
    // sanity
    if (screen === null) return

    // remove reference to screen and decrease count
    if (this.m_screenStack[this.m_screenCount - 1] === screen) this.m_screenStack[--this.m_screenCount] = null
  }
  doPush(layoutFile: string, restoreTopOnFail: boolean): void {
    // create new layout and load from window manager
    const newScreen = G.TheWindowManager!.winCreateLayout(layoutFile)
    if (newScreen === null) {
      const currentTop = restoreTopOnFail ? this.top() : null
      if (currentTop) {
        currentTop.runInit(null)
        currentTop.hide(false)
        currentTop.bringForward()
      }
      return
    }

    // link screen to the top
    this.linkScreen(newScreen)

    if (G.TheIMEManager) G.TheIMEManager.detatch()

    // run the init function automatically
    newScreen.runInit(null)
    newScreen.bringForward()
  }
  doPop(impendingPush: boolean): void {
    const currentTop = this.top()!

    // remove this screen from our list
    this.unlinkScreen(currentTop)

    // delete all the windows in the screen
    currentTop.destroyWindows()

    // release the screen object back to the memory pool
    currentTop.destroy()

    // run the init for the new top of the stack if present
    const newTop = this.top()
    if (newTop && !impendingPush) {
      newTop.runInit(null)
    }

    if (G.TheIMEManager) G.TheIMEManager.detatch()
  }

  destroyScreenStack(): void {
    let screen: WindowLayout | null
    while ((screen = this.top()) !== null) {
      // do NOT set pending pop, we are going to force a pop after the shutdown is run
      this.m_pendingPop = false
      screen.runShutdown(ref(true))
      this.unlinkScreen(screen)
      screen.destroyWindows()
      screen.destroy()
    }

    if (G.TheIMEManager) G.TheIMEManager.detatch()
  }
}
