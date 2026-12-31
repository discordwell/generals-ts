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

// Translated to TypeScript and changed: ControlBarOCLTimer.cpp. Methods specific to the control bar OCL Timer display.

import {
  ContextParent, ControlBar, format, G, GadgetProgressBarSetProgress, GadgetStaticTextSetText, KindOfType, LOGICFRAMES_PER_SECOND, mixin, NAMEKEY, type Object, type OCLUpdate, REAL_TO_INT,
  RTS, StaticNameKey, WIN_STATUS_USE_OVERLAY_STATES,
} from './all.ts'

const fround = Math.fround

const descID = new StaticNameKey('ControlBar.wnd:OCLTimerStaticText')
const barID = new StaticNameKey('ControlBar.wnd:OCLTimerProgressBar')
const key_OCLUpdate = new StaticNameKey('OCLUpdate')

/** The functions of ControlBar that stand in ControlBarOCLTimer.cpp. */
export class ControlBar_OCLTimer {
  updateOCLTimerTextDisplay(this: ControlBar, totalSeconds: number, percent: number): void {
    const descWindow = G.TheWindowManager!.winGetWindowFromId(null, descID.key())
    const barWindow = G.TheWindowManager!.winGetWindowFromId(null, barID.key())

    const minutes = Math.trunc(totalSeconds / 60)
    const seconds = totalSeconds - minutes * 60

    // format the message
    const label = seconds < 10 ? 'CONTROLBAR:OCLTimerDescWithPadding' : 'CONTROLBAR:OCLTimerDesc'
    GadgetStaticTextSetText(descWindow, format(G.TheGameText!.fetch(label), minutes, seconds))

    GadgetProgressBarSetProgress(barWindow, REAL_TO_INT(fround(percent * 100)))

    // record this as the last time displayed
    this.m_displayedOCLTimerSeconds = totalSeconds
  }

  /** Populate the interface for an OCL Timer context. */
  populateOCLTimer(this: ControlBar, creatorObject: Object | null): void {
    // sanity
    if (creatorObject === null) return

    // get our parent window
    const parent = this.m_contextParent[ContextParent.CP_OCL_TIMER]!

    // set the sell button
    const win = G.TheWindowManager!.winGetWindowFromId(parent, NAMEKEY('ControlBar.wnd:OCLTimerSellButton'))!

    if (RTS.GENERALS || !creatorObject.isKindOf(KindOfType.KINDOF_TECH_BUILDING)) {
      // Surgical bug fix.  srj is right, this is stupid.
      this.setControlCommand(win, this.findCommandButton('Command_Sell'))
      win.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)
    } else if (creatorObject.isKindOf(KindOfType.KINDOF_AUTO_RALLYPOINT)) {
      // Another last minute hack due to time constraint and feature creep
      // This time we want a rally point button to show up instead of a sell button
      this.setControlCommand(win, this.findCommandButton('Command_SetRallyPoint'))
      win.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)

      //
      // if a rally point is set, show the rally point, if we don't have it set hide any rally
      // point we might have visible
      //
      const exit = creatorObject.getObjectExitInterface()
      if (exit) this.showRallyPoint(exit.getRallyPoint())
    } else win.winHide(true)

    // set the text percent and bar of our timer we are displaying
    this.updateContextOCLTimer()

    // set the portrait for the thing being constructed
    this.setPortraitByObject(creatorObject)
  }

  updateContextOCLTimer(this: ControlBar): void {
    const obj = this.m_currentSelectedDrawable!.getObject()!

    const update = obj.findUpdateModule(key_OCLUpdate.key()) as OCLUpdate | null

    const seconds = Math.trunc(update!.getRemainingFrames() / LOGICFRAMES_PER_SECOND)
    const percent = update!.getCountdownPercent()

    // if the time has changed since what was last shown to the user update the text
    if (this.m_displayedOCLTimerSeconds !== seconds) this.updateOCLTimerTextDisplay(seconds, percent)
  }
}
mixin(ControlBar, ControlBar_OCLTimer)
