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

// Translated to TypeScript and changed: ControlBarStructureInventory.cpp. Methods specific to the control bar garrison display.

import {
  ControlBar, G, GadgetButtonDrawOverlayImage, GadgetButtonSetEnabledImage, type GameWindow, MAX_STRUCTURE_INVENTORY_BUTTONS, mixin, type Object, Relationship, WIN_STATUS_ALWAYS_COLOR,
  WIN_STATUS_NOT_READY,
} from './all.ts'

const STOP_ID = 10
const EVACUATE_ID = 11

interface PopulateButtonInfo {
  buttonIndex: number
  inventoryButtons: (GameWindow | null)[]
}

function populateButtonProc(obj: Object, info: PopulateButtonInfo): void {
  const button = info.inventoryButtons[info.buttonIndex]!

  // put object in inventory data
  const entry = ControlBar.m_containData[info.buttonIndex]!
  entry.control = button
  entry.objectID = obj.getID()

  // set the UI button that will allow us to press it and cause the object to exit the container
  GadgetButtonSetEnabledImage(button, obj.getTemplate()!.getButtonImage())

  //Show the auto-contained object's veterancy symbol!
  GadgetButtonDrawOverlayImage(button, ControlBar.calculateVeterancyOverlayForObject(obj))

  // Enable the button
  button.winEnable(true)

  // move to the next button index
  info.buttonIndex++
}

/** The functions of ControlBar that stand in ControlBarStructureInventory.cpp. */
export class ControlBar_StructureInventory {
  populateStructureInventory(this: ControlBar, building: Object | null): void {
    // reset the inventory data
    this.resetContainData()

    // reset hotkeys -- seeing it only is reset in switching contexts. This is a special case
    // because we are building the hotkeys on the fly sort of... and it changes as guys enter
    // and leave. Taking this call out will cause multiple hotkeys to be added.
    G.TheHotKeyManager?.reset()

    // Start by hiding all the buttons.  Otherwise buttons we don't use will have the buttons
    // the last thing selected left behind.
    const windows = this.m_commandWindows
    for (const win of windows) win?.winHide(true)

    // get the contain module of the object
    const contain = building!.getContain()
    if (!contain) return

    const evacuate = windows[EVACUATE_ID]!
    this.setControlCommand(evacuate, this.findCommandButton('Command_Evacuate'))
    evacuate.winEnable(false)

    const stop = windows[STOP_ID]!
    this.setControlCommand(stop, this.findCommandButton('Command_Stop'))
    stop.winEnable(false)

    // get the inventory exit command to assign into the button
    const exitCommand = this.findCommandButton('Command_StructureExit')

    // get window handles for each of the inventory buttons
    for (let i = 0; i < MAX_STRUCTURE_INVENTORY_BUTTONS; i++) {
      const win = windows[i]!

      // show the window
      win.winHide(false)

      //
      // disable the button for now, it will be enabled if there is something there
      // for its contents
      //
      win.winEnable(false)
      win.winSetStatus(WIN_STATUS_ALWAYS_COLOR)
      win.winClearStatus(WIN_STATUS_NOT_READY)

      // set an inventory command into the game window UI element
      this.setControlCommand(win, exitCommand)

      // Clear any veterancy icon incase the unit leaves!
      GadgetButtonDrawOverlayImage(win, null)

      //
      // if the structure can hold a lesser amount inside it than what the GUI displays
      // we will completely hide the buttons that can't contain anything
      //
      if (i + 1 > contain.getContainMax()) win.winHide(true)
    }

    // show the window
    evacuate.winHide(false)
    stop.winHide(false)

    // if there is at least one item in there enable the evacuate and stop buttons
    if (contain.getContainCount() !== 0) {
      evacuate.winEnable(true)
      stop.winEnable(true)
    }

    contain.iterateContained(populateButtonProc, { buttonIndex: 0, inventoryButtons: windows }, false)

    //
    // save how many items were contained by the object at this time so that we can update
    // it if they change in the future while selected
    //
    this.m_lastRecordedInventoryCount = contain.getContainCount()
  }

  updateContextStructureInventory(this: ControlBar): void {
    const source = this.m_currentSelectedDrawable!.getObject()!

    //
    // we're visible, so there is something selected.  It is possible that we had a building
    // selected that can be garrisoned, and while it was selected the enemy occupied it.
    // in that case we want to unselect the building so that we can't see the contents
    //
    const localPlayer = G.ThePlayerList!.getLocalPlayer()!
    if (!source.isLocallyControlled() && localPlayer.getRelationship(source.getTeam()) !== Relationship.NEUTRAL) {
      const draw = source.getDrawable()
      if (draw) G.TheInGameUI!.deselectDrawable(draw)
      return
    }

    //
    // if the object being displayed in the interface has a different count than we last knew
    // about we need to repopulate the buttons of the interface
    //
    const contain = source.getContain()
    if (!contain) return
    if (this.m_lastRecordedInventoryCount !== contain.getContainCount()) this.populateStructureInventory(source)
  }
}
mixin(ControlBar, ControlBar_StructureInventory)
