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

// Translated to TypeScript and changed: ControlBarUnderConstruction.cpp. Methods specific to the control bar under construction context.

import { ContextParent, ControlBar, format, G, GadgetStaticTextSetText, mixin, NAMEKEY, type Object, ObjectStatusTypes, StaticNameKey, WIN_STATUS_USE_OVERLAY_STATES } from './all.ts'

const descID = new StaticNameKey('ControlBar.wnd:UnderConstructionDesc')

/** The functions of ControlBar that stand in ControlBarUnderConstruction.cpp. */
export class ControlBar_UnderConstruction {
  updateConstructionTextDisplay(this: ControlBar, obj: Object | null): void {
    const descWindow = G.TheWindowManager!.winGetWindowFromId(null, descID.key())

    // format the message
    GadgetStaticTextSetText(descWindow, format(G.TheGameText!.fetch('CONTROLBAR:UnderConstructionDesc'), obj!.getConstructionPercent()))

    // record this as the last percentage displayed
    this.m_displayedConstructPercent = obj!.getConstructionPercent()
  }

  /** Populate the interface for an under construction context. */
  populateUnderConstruction(this: ControlBar, objectUnderConstruction: Object | null): void {
    // sanity
    if (objectUnderConstruction === null) return

    // get our parent window
    const parent = this.m_contextParent[ContextParent.CP_UNDER_CONSTRUCTION]!

    // set the cancel construction button
    const win = G.TheWindowManager!.winGetWindowFromId(parent, NAMEKEY('ControlBar.wnd:ButtonCancelConstruction'))!
    this.setControlCommand(win, this.findCommandButton('Command_CancelConstruction'))
    win.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)

    // set the text description of what is building
    this.updateConstructionTextDisplay(objectUnderConstruction)

    // set the portrait for the thing being constructed
    this.setPortraitByObject(objectUnderConstruction)

    // and show the rally point, if it should have one,
    const exit = objectUnderConstruction.getObjectExitInterface()
    if (exit) this.showRallyPoint(exit.getRallyPoint())
  }

  updateContextUnderConstruction(this: ControlBar): void {
    const obj = this.m_currentSelectedDrawable!.getObject()!

    // if the object is no longer under construction switch to a new appropriate context
    if (!obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
      this.evaluateContextUI()
      return
    }

    // if the construction percent has changed since what was last shown to the user update the text
    if (this.m_displayedConstructPercent !== obj.getConstructionPercent()) this.updateConstructionTextDisplay(obj)
  }
}
mixin(ControlBar, ControlBar_UnderConstruction)
