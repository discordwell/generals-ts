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

// Translated to TypeScript and changed: ControlBarMultiSelect.cpp. Context sensitive GUI for when you select multiple objects. What we do is show the commands that you can use between them all.

import {
  CommandAvailability, type CommandButton, CommandOption, ControlBar, type Drawable, G, GadgetButtonDrawOverlayImage, GadgetButtonGetData, GadgetCheckLikeButtonSetVisualCheck, type GameWindow,
  GUICommandType, KindOfType, MAX_COMMANDS_PER_SET, mixin, type Object, ObjectStatusTypes, WIN_STATUS_ALWAYS_COLOR, WIN_STATUS_NOT_READY,
} from './all.ts'

const objectsThatCanDoCommand = new Int32Array(MAX_COMMANDS_PER_SET)

/** The functions of ControlBar that stand in ControlBarMultiSelect.cpp. */
export class ControlBar_MultiSelect {
  /** Reset the common command data */
  resetCommonCommandData(this: ControlBar): void {
    for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
      this.m_commonCommands[i] = null
      //Clear out any remnant overlays.
      GadgetButtonDrawOverlayImage(this.m_commandWindows[i]!, null)
    }
  }

  /** add the common commands of this drawable to the common command set */
  addCommonCommands(this: ControlBar, draw: Drawable | null, firstDrawable: boolean): void {
    // sanity
    if (draw === null) return

    const obj = draw.getObject()
    if (!obj) return

    if (obj.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) return // ignore these guys

    // get the command set of this drawable
    const commandSet = this.findCommandSet(obj.getCommandSetString())
    if (commandSet === null) {
      //
      // if there is no command set for this drawable, none of the selected drawables
      // can possibly have matching commands so we'll get rid of them all
      //
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        this.m_commonCommands[i] = null
        this.m_commandWindows[i]?.winHide(true)
      }
      return
    }

    const addCommand = (i: number, win: GameWindow, command: CommandButton | null): void => {
      // put it in the common command set
      this.m_commonCommands[i] = command

      // show and enable this control
      win.winHide(false)
      win.winEnable(true)

      // set the command into the control
      this.setControlCommand(win, command)
    }

    for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
      // our implementation doesn't necessarily make use of the max possible command buttons
      const win = this.m_commandWindows[i]
      if (!win) continue

      const command = commandSet.getCommandButton(i)
      const common = this.m_commonCommands[i] ?? null

      //
      // easy case, if we're adding the first drawable we simply just add any of the commands
      // in its set that can be multi-select commands to the common command set
      //
      if (firstDrawable) {
        if (command && command.getOptions() & CommandOption.OK_FOR_MULTI_SELECT) addCommand(i, win, command)
        continue
      }

      const attackMove = (command && command.getCommandType() === GUICommandType.GUI_COMMAND_ATTACK_MOVE) || (common && common.getCommandType() === GUICommandType.GUI_COMMAND_ATTACK_MOVE)

      // Kris: When any units have attack move, they all get it. This is to allow
      // combat units to be selected with the odd dozer or pilot and still retain that ability.
      if (attackMove && !common) addCommand(i, win, command)
      else if (command !== common && !attackMove) {
        //
        // if this command does not match the command that is in the common command set then
        // *neither* this command OR the command in the common command set are really common
        // commands, so we will remove the one that has been stored in the common set
        //
        this.m_commonCommands[i] = null

        //
        // hide the window control cause it should have been made visible from a command
        // that was placed in this common 'slot' earlier
        //
        win.winHide(true)
      }
    }
  }

  /** Populate the visible command bar with commands that are common to all the objects that are selected in the UI */
  populateMultiSelect(this: ControlBar): void {
    let firstDrawable = true
    let portraitObj: Object | null = null

    // first reset the common command data
    this.resetCommonCommandData()

    // by default, hide all the controls in the command section
    for (const win of this.m_commandWindows) win?.winHide(true)

    // loop through all the selected drawables
    for (const draw of G.TheInGameUI!.getAllSelectedDrawables()) {
      const obj = draw.getObject()!
      if (obj.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) continue // ignore these guys

      // NOTE that we're not considering objects that are currently in the process of
      // being sold as those objects can't be issued anymore commands
      if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_SOLD)) continue

      // add the common commands of this drawable to the common command set
      this.addCommonCommands(draw, firstDrawable)

      // The C++ also finds out whether all have the same portrait, and does nothing with it.
      if (firstDrawable) portraitObj = obj

      // not adding the first drawble anymore
      firstDrawable = false
    }

    // set the portrait image
    this.setPortraitByObject(portraitObj)
  }

  /** Update logic for the multi select context sensitive GUI */
  updateContextMultiSelect(this: ControlBar): void {
    // zero the array that counts how many objects can do each command
    objectsThatCanDoCommand.fill(0)

    // loop through all the selected drawable IDs
    for (const draw of G.TheInGameUI!.getAllSelectedDrawables()) {
      const obj = draw.getObject()!
      if (obj.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) continue // ignore these guys

      // for each of the visible command windows make sure the object can execute the command
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        // our implementation doesn't necessarily make use of the max possible command buttons
        const win = this.m_commandWindows[i]
        if (!win) continue

        // don't consider hidden windows
        if (win.winIsHidden()) continue

        const command = GadgetButtonGetData(win) as CommandButton | null
        if (command === null) continue

        // can we do the command
        const availability = this.getCommandAvailability(command, obj, win)

        win.winClearStatus(WIN_STATUS_NOT_READY)
        win.winClearStatus(WIN_STATUS_ALWAYS_COLOR)

        // enable/disable the window control
        switch (availability) {
          case CommandAvailability.COMMAND_HIDDEN:
            win.winHide(true)
            break
          case CommandAvailability.COMMAND_RESTRICTED:
            win.winEnable(false)
            break
          case CommandAvailability.COMMAND_NOT_READY:
            win.winEnable(false)
            win.winSetStatus(WIN_STATUS_NOT_READY)
            break
          case CommandAvailability.COMMAND_CANT_AFFORD:
            win.winEnable(false)
            win.winSetStatus(WIN_STATUS_ALWAYS_COLOR)
            break
          default:
            win.winEnable(true)
        }

        //If button is a CHECK_LIKE, then update it's status now.
        if (command.getOptions() & CommandOption.CHECK_LIKE) GadgetCheckLikeButtonSetVisualCheck(win, availability === CommandAvailability.COMMAND_ACTIVE)

        if (availability === CommandAvailability.COMMAND_AVAILABLE || availability === CommandAvailability.COMMAND_ACTIVE) objectsThatCanDoCommand[i]!++
      }
    }

    //
    // for each command, if any objects can do the command we enable the window, otherwise
    // we disable it
    //
    for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
      const win = this.m_commandWindows[i]
      if (!win) continue

      // don't consider hidden commands
      if (win.winIsHidden()) continue

      // don't consider slots that don't have commands
      if (this.m_commonCommands[i] === null) continue

      // check the count of objects that can do the command and enable/disable the control,
      win.winEnable(objectsThatCanDoCommand[i]! > 0)
    }
  }
}
mixin(ControlBar, ControlBar_MultiSelect)
