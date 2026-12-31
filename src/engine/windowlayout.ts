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

// Translated to TypeScript and changed: WindowLayout.cpp and WindowLayout.h.

import { G, type GameWindow, WindowLayoutInfo } from './all.ts'

type WindowLayoutFunc = ((...args: any[]) => any) | null

/** The representation of a screen layout loaded from a .wnd layout script file */
export class WindowLayout {
  /** layout filename */
  m_filenameString = 'EmptyLayout'
  /** list of windows in this layout */
  m_windowList: GameWindow | null = null
  /** end of m_windowList */
  m_windowTail: GameWindow | null = null
  /** how man windows are in the list */
  m_windowCount = 0
  /** visible state of this screen */
  m_hidden = false

  // These are callbacks you can attach to a "layout file" ... they are not automatically called when using the WindowManager to load and create the layout.
  // You can incorporate when and where init, shutdown and update should be called for any system or code that is uses these window layouts
  m_init: WindowLayoutFunc = null
  m_update: WindowLayoutFunc = null
  m_shutdown: WindowLayoutFunc = null

  /** it is the users responsability to remove windows from the layout beforing destroying the layout itself. */
  destroy(): void {}

  getFilename(): string {
    return this.m_filenameString
  }
  getFirstWindow(): GameWindow | null {
    return this.m_windowList
  }
  isHidden(): boolean {
    return this.m_hidden
  }

  runInit(userData: unknown = null): void {
    if (this.m_init) this.m_init(this, userData)
  }
  runUpdate(userData: unknown = null): void {
    if (this.m_update) this.m_update(this, userData)
  }
  runShutdown(userData: unknown = null): void {
    if (this.m_shutdown) this.m_shutdown(this, userData)
  }

  setInit(init: WindowLayoutFunc): void {
    this.m_init = init
  }
  setUpdate(update: WindowLayoutFunc): void {
    this.m_update = update
  }
  setShutdown(shutdown: WindowLayoutFunc): void {
    this.m_shutdown = shutdown
  }

  /** Set the hidden/visible status of all the windows in this layout */
  hide(hide: boolean): void {
    // hide or unhide all windows in this layout
    for (let window = this.m_windowList; window; window = window.winGetNextInLayout()) window.winHide(hide)

    // save the new visible state of the system
    this.m_hidden = hide
  }

  /** Add window to this layout */
  addWindow(window: GameWindow | null): void {
    const win = this.findWindow(window)

    // only add window if window is not in this layout already
    if (win === null) {
      window!.winSetPrevInLayout(null)
      window!.winSetNextInLayout(this.m_windowList)
      if (this.m_windowList) this.m_windowList.winSetPrevInLayout(window)
      this.m_windowList = window

      // set layout into window
      window!.winSetLayout(this)

      // if no tail pointer, this is it
      if (this.m_windowTail === null) this.m_windowTail = window

      // we gots another window now
      this.m_windowCount++
    }
  }

  /** Remove window from this layout */
  removeWindow(window: GameWindow | null): void {
    const win = this.findWindow(window)

    // can't remove window unless it's really part of this layout
    if (win) {
      const prev = win.winGetPrevInLayout()
      const next = win.winGetNextInLayout()

      if (next) next.winSetPrevInLayout(prev)
      if (prev) prev.winSetNextInLayout(next)
      else this.m_windowList = next

      // set window as having no layout info
      win.winSetLayout(null)
      win.winSetNextInLayout(null)
      win.winSetPrevInLayout(null)

      // if we removed the tail, set the new tail
      if (this.m_windowTail === win) this.m_windowTail = prev

      // we lost one sir!
      this.m_windowCount--
    }
  }

  /** Destroy all the windows in a layout. The C++ allows a call on a null pointer: `layout?.destroyWindows()`. */
  destroyWindows(): void {
    let window: GameWindow | null

    while ((window = this.getFirstWindow()) !== null) {
      // remove window from this layout
      this.removeWindow(window)

      // destroy window in window system
      G.TheWindowManager!.winDestroy(window)
    }
  }

  /** Create the windows using the .wnd file script and load all windows into this layout */
  load(filename: string): boolean {
    // sanity
    if (filename === '') return false

    // when we create new windows they are always placed on the top of the window stack. The load layout from script will return the FIRST window loaded from the script
    const info = new WindowLayoutInfo()

    const target = G.TheWindowManager!.winCreateFromScript(filename, info)
    if (target === null) return false

    // add windows loaded from .wnd file to the layout, via info.windows.
    for (const window of info.windows) this.addWindow(window)

    // copy filename
    this.m_filenameString = filename

    // assign script info to the layout
    this.setInit(info.init)
    this.setUpdate(info.update)
    this.setShutdown(info.shutdown)

    return true // success
  }

  /** Bring all windows in this layout forward */
  bringForward(): void {
    // loop through all our windows and bring each of them to the top of the window stack, note that we are getting a prev pointer because the action of bringing a window
    // to the top of the stack does detach it from the window list and the layout window list ... it is then re-attached at the top.
    // Also note, to preserve the ordering of the windows we pull from the tail and add to the top
    let countLeft = this.m_windowCount

    for (let window = this.m_windowTail; countLeft; ) {
      const prev: GameWindow | null = window!.winGetPrevInLayout()
      window!.winBringToTop()
      countLeft--
      window = prev
    }
  }

  /** Find window within this layout */
  findWindow(window: GameWindow | null): GameWindow | null {
    for (let win = this.m_windowList; win; win = win.winGetNextInLayout()) if (win === window) return win

    return null // window not found
  }
}
