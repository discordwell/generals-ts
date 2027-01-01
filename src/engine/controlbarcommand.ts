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

// Translated to TypeScript and changed: ControlBarCommand.cpp.

import {
  BattlePlanStatus, type BattlePlanUpdate, BuildableStatus, CanMakeType, type CommandButton, CommandAvailability, CommandOption, type CommandSet, ContextParent, ControlBar, DisabledType, DozerTask, G,
  GadgetButtonDrawInverseClock, GadgetButtonDrawOverlayImage, GadgetButtonGetData, GadgetButtonSetEnabledImage, GadgetButtonSetText, GadgetCheckLikeButtonSetVisualCheck, type GameWindow, GUICommandType,
  KindOfType, MAX_BUILD_QUEUE_BUTTONS, MAX_COMMANDS_PER_SET, type Object, ObjectID, ObjectScriptStatusBit, PlayerType, ProductionID, ProductionType, REAL_TO_INT, ScienceType, SpecialPowerType,
  StaticNameKey, UpgradeType, WIN_STATUS_ALWAYS_COLOR, WIN_STATUS_NOT_READY, WIN_STATUS_USE_OVERLAY_STATES, WeaponSetType, WeaponStatus, buildQueueIDs, mixin, setCommandAvailability, RTS,
  isCommandForbidden, isReplacementOutOfReach, opensTunnel,
} from './all.ts'

const fround = Math.fround

const key_BattlePlanUpdate = new StaticNameKey('BattlePlanUpdate')

/** Note, this iterate callback assumes that the inventory exit buttons appear in a continuous order in the layout of the command set */
interface PopulateInvButtonData {
  /** index that represents the control we're talking about */
  currIndex: number
  /** this is the last valid control we can use */
  maxIndex: number
  controls: (GameWindow | null)[]
}

/** Used for the callback iterator on transport contents to do the actual GUI fill */
function populateInvDataCallback(obj: Object, data: PopulateInvButtonData): void {
  //
  // if we're beyond the max the GUI can support, design needs to change the parameters
  // of the transport object to carry less things
  //
  if (data.currIndex > data.maxIndex) return

  // get the window control that we're going to put our smiling faces in
  const control = data.controls[data.currIndex]!

  // assign our control and object id to the transport data
  const entry = ControlBar.m_containData[data.currIndex]!
  entry.control = control
  entry.objectID = obj.getID()
  data.currIndex++

  // fill out the control enabled, hilite, and pushed images
  GadgetButtonSetEnabledImage(control, obj.getTemplate()!.getButtonImage())

  //Show the contained object's veterancy symbol!
  GadgetButtonDrawOverlayImage(control, ControlBar.calculateVeterancyOverlayForObject(obj))

  // enable the control
  control.winEnable(true)
}

function getRappellerCount(obj: Object): number {
  let num = 0
  const contain = obj.getContain()
  const items = contain && contain.getContainedItemsList()
  if (items) for (const it of items) if (it!.isKindOf(KindOfType.KINDOF_CAN_RAPPEL)) ++num
  return num
}

/** The functions of ControlBar that stand in ControlBarCommand.cpp. */
export class ControlBar_Command {
  /**
   * Transports have an extra special manipulation of the user interface.  They get to look
   * at the available command set, and any of the commands that are TransportExit commands *AND*
   * there is actually an object to represent that slot contained in the transport, the
   * inventory picture of the contained object will be displayed in the window control for
   * that TransportExit command.  Also, transports will HIDE any TransportExit controls found
   * in the command set that represent slots that *DO NOT EXIST* for the transport (that is,
   * the transport can only hold 4 things, but the GUI has buttons for 8 things).  For slots
   * that are empty but present in the transport the UI will show a disabled button to show
   * the user that there is an open "slot"
   */
  doTransportInventoryUI(this: ControlBar, transport: Object | null, commandSet: CommandSet | null): void {
    // sanity
    if (transport === null || commandSet === null) return

    // get the transport contain module
    const contain = transport.getContain()
    if (contain === null) return

    //
    // first, hide any windows in 'm_commandWindows' that correspond to TransportExit commands
    // within the 'commandSet' that are overflow slots (the ui could be showing more inventory
    // exit button slots than there are slots in the transport)
    //
    // The extra slots bit means that a tank that takes up three slots will make two transport
    // buttons disappear off the end to show he takes up more room.
    const transportMax = contain.getContainMax() - contain.getExtraSlotsInUse()

    let firstInventoryIndex = -1
    let lastInventoryIndex = -1
    let inventoryCommandCount = 0

    for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
      // our implementation doesn't necessarily make use of the max possible command buttons
      const win = this.m_commandWindows[i]
      if (!win) continue

      // is this an inventory exit command
      const commandButton = commandSet.getCommandButton(i)
      if (commandButton && commandButton.getCommandType() === GUICommandType.GUI_COMMAND_EXIT_CONTAINER) {
        // record the index of the control for the first inventory exit command we found
        if (firstInventoryIndex === -1) firstInventoryIndex = i

        //
        // since we're assuming all inventory exit commands appear in a continuous order,
        // we need to also need to keep track of what is the last valid inventory commadn index
        //
        lastInventoryIndex = i

        // increment our count of available inventory exit commands found for the set
        inventoryCommandCount++

        // show the window, but disable by default unless something is actually loaded in there
        win.winHide(false)
        win.winEnable(false)

        //Clear any potential veterancy rank, or else we'll see it when it's empty!
        GadgetButtonDrawOverlayImage(win, null)

        //Unmanned vehicles don't have any commands available -- in fact they are hidden!
        if (transport.isDisabledByType(DisabledType.DISABLED_UNMANNED)) win.winHide(true)

        // if we've counted more UI spots than the transport can hold, hide this command window
        if (inventoryCommandCount > transportMax) win.winHide(true)

        //
        // set the inventory exit command into the window (even if it's one of the hidden ones
        // it's OK cause we'll never see it to click it
        //
        this.setControlCommand(win, commandButton)
      }
    }

    //
    // now, iterate the contained items of the transport and for each one we find we will
    // populate a user interface button with its inventory picture and store the inventory
    // data inside the control bar so we can respond to the button when its clicked
    //
    if (lastInventoryIndex >= 0) {
      const data: PopulateInvButtonData = { controls: this.m_commandWindows, currIndex: firstInventoryIndex, maxIndex: lastInventoryIndex }
      // One's own people first: in the tunnels of several who play together there are more places than buttons.
      for (const isOwn of [true, false]) contain.iterateContained((obj: Object) => { if (obj.isLocallyControlled() === isOwn) populateInvDataCallback(obj, data) }, null, false)
    }

    //
    // save the last recorded inventory count so we know when we have to redo the gui when
    // something exits or enters
    //
    this.m_lastRecordedInventoryCount = contain.getContainCount()
  }

  populateCommand(this: ControlBar, obj: Object | null): void {
    const player = obj!.getControllingPlayer()

    // reset contain data
    this.resetContainData()

    // reset the build queue data
    this.resetBuildQueueData()

    // get command set
    const commandSet = this.findCommandSet(obj!.getCommandSetString())

    // if no command set match is found hide all the buttons
    if (commandSet === null) {
      for (const win of this.m_commandWindows) win?.winHide(true)
      return
    }

    // transports do extra special things with the user interface buttons
    const contain = obj!.getContain()
    if (contain && contain.isDisplayedOnControlBar()) this.doTransportInventoryUI(obj, commandSet)

    // populate the button with commands defined
    for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
      // our implementation doesn't necessarily make use of the max possible command buttons
      const win = this.m_commandWindows[i]
      if (!win) continue

      // get command button
      const commandButton = commandSet.getCommandButton(i)

      // if button is not present, just hide the window
      //Script only command -- don't show it in the UI.
      if (commandButton === null || (commandButton.getOptions() & CommandOption.SCRIPT_ONLY) !== 0) {
        win.winHide(true)
        continue
      }

      //
      // inventory exit commands were a special case already taken care above ... we needed
      // to iterage through the containment for transport objects and fill out any available
      // inventory exit buttons on the UI
      //
      const commandType = commandButton.getCommandType()
      if (commandType === GUICommandType.GUI_COMMAND_EXIT_CONTAINER) continue

      // make sure the window is not hidden
      win.winHide(false)

      // enable by default
      win.winEnable(true)

      // populate the visible button with data from the command button
      this.setControlCommand(win, commandButton)

      //
      // commands that require sciences we don't have are hidden so they never show up
      // cause we can never pick "another" general technology throughout the game
      //
      if ((commandButton.getOptions() & CommandOption.NEED_SPECIAL_POWER_SCIENCE) !== 0) {
        const power = commandButton.getSpecialPowerTemplate()
        if (
          power && power.getRequiredScience() !== ScienceType.SCIENCE_INVALID && (RTS.GENERALS || (commandType !== GUICommandType.GUI_COMMAND_PURCHASE_SCIENCE &&
          commandType !== GUICommandType.GUI_COMMAND_PLAYER_UPGRADE && commandType !== GUICommandType.GUI_COMMAND_OBJECT_UPGRADE))
        ) {
          //Hide the power
          if (!player!.hasScience(power.getRequiredScience())) win.winHide(true)
          else this.copyFromPurchaseButton(player!, commandButton, false)
        }
      }
    }

    //
    // for objects that have a production exit interface, we may have a rally point set.
    // if we do, we want to show that rally point in the world, if we don't have it set hide any rally
    // point we might have visible
    //
    const exit = obj!.getObjectExitInterface()
    if (exit) this.showRallyPoint(exit.getRallyPoint())

    //
    // to avoid a one frame delay where windows may become enabled/disabled, run the update
    // at once to get it all in the correct state immediately
    //
    this.updateContextCommand()
  }

  /** reset transport data */
  resetContainData(): void {
    for (const entry of ControlBar.m_containData) {
      entry.control = null
      entry.objectID = ObjectID.INVALID_ID
    }
  }

  /** reset the build queue data we use to die queue entires to control */
  resetBuildQueueData(this: ControlBar): void {
    for (const entry of this.m_queueData) {
      entry.control = null
      entry.type = ProductionType.PRODUCTION_INVALID
      entry.productionID = ProductionID.PRODUCTIONID_INVALID
      entry.upgradeToResearch = null
    }
  }

  populateBuildQueue(this: ControlBar, producer: Object | null): void {
    // reset the build queue data
    this.resetBuildQueueData()

    // get window pointers to all the buttons for the build queue
    for (let i = 0; i < MAX_BUILD_QUEUE_BUTTONS; i++) {
      const control = G.TheWindowManager!.winGetWindowFromId(this.m_contextParent[ContextParent.CP_BUILD_QUEUE]!, buildQueueIDs[i]!.key())!
      this.m_queueData[i]!.control = control

      // disable window by default
      control.winEnable(false)

      //Clear the status because this button doesn't use it -- and if it's set, it'll
      //become invisible meaning the image that was there will be showed.
      control.winClearStatus(WIN_STATUS_USE_OVERLAY_STATES)

      // set the text of the window to nothing by default
      GadgetButtonSetText(control, '')

      //Clear any potential veterancy rank, or else we'll see it when it's empty!
      GadgetButtonDrawOverlayImage(control, null)
    }

    // step through each object being built and set the image data for the buttons
    const pu = producer!.getProductionUpdateInterface()
    if (pu === null) return // sanity
    let windowIndex = 0
    for (let production = pu.firstProduction(); production; production = pu.nextProduction(production)) {
      // don't go above how many queue windows we have
      if (windowIndex >= MAX_BUILD_QUEUE_BUTTONS) break

      // set the command into the queue button
      const entry = this.m_queueData[windowIndex]!
      const control = entry.control!
      const isUnit = production.getProductionType() === ProductionType.PRODUCTION_UNIT
      this.setControlCommand(control, this.findCommandButton(isUnit ? 'Command_CancelUnitCreate' : 'Command_CancelUpgradeCreate'))
      if (isUnit) {
        entry.type = ProductionType.PRODUCTION_UNIT
        entry.productionID = production.getProductionID()
      } else {
        entry.type = ProductionType.PRODUCTION_UPGRADE
        entry.upgradeToResearch = production.getProductionUpgrade()
      }

      //
      // set the images. note we're not setting a disabled image into the queue button ... when there is
      // nothing in the queue we set the button to disabled, we want to leave the disabled
      // queue button graphic we already have in place
      //
      control.winEnable(true)
      control.winSetStatus(WIN_STATUS_USE_OVERLAY_STATES)
      GadgetButtonSetEnabledImage(control, isUnit ? production.getProductionObject()!.getButtonImage() : production.getProductionUpgrade()!.getButtonImage())

      //Show the veterancy rank of the object being constructed in the queue
      if (isUnit) GadgetButtonDrawOverlayImage(control, ControlBar.calculateVeterancyOverlayForThing(production.getProductionObject()))

      // we have filled up this window now
      windowIndex++
    }

    //
    // save the count of things being produced in the build queue, when it changes we will
    // repopulate the queue to visually show the change
    //
    this.m_displayedQueueCount = pu.getProductionCount()
  }

  updateContextCommand(this: ControlBar): void {
    // get object
    const obj = this.m_currentSelectedDrawable ? this.m_currentSelectedDrawable.getObject() : null

    //
    // the contents of objects are ususally showed on the UI, when those contents change
    // we always to update the UI
    //
    const contain = obj ? obj.getContain() : null
    if (contain && contain.getContainMax() > 0 && this.m_lastRecordedInventoryCount !== contain.getContainCount()) {
      // record this ast the last known number
      this.m_lastRecordedInventoryCount = contain.getContainCount()

      // re-evaluate the UI because something has changed
      this.evaluateContextUI()
    }

    // get production update for those objects that have one
    const pu = obj ? obj.getProductionUpdateInterface() : null

    //
    // when we have a production update, we show the build queue when there is actually
    // something in the queue, otherwise we show the selection portrait for the object ... so if
    // the queue is visible we need to check to see if we should hide it and show the portrait,
    // and if the queue is hidden, we need to check and see if it should become shown
    //
    const buildQueue = this.m_contextParent[ContextParent.CP_BUILD_QUEUE]!
    if (buildQueue.winIsHidden()) {
      if (pu && pu.firstProduction() !== null) {
        // don't show the portrait image
        this.setPortraitByObject(null)

        // show the build queue
        buildQueue.winHide(false)
        this.populateBuildQueue(obj)
      }
    } else if (pu && pu.firstProduction() === null) {
      // hide the build queue
      buildQueue.winHide(true)

      // show the portrait image
      this.setPortraitByObject(obj)
    }

    // update a visible production queue
    if (!buildQueue.winIsHidden()) {
      // when the build queue is enabled, the selected portrait cannot be shown
      this.setPortraitByObject(null)

      //
      // when showing a production queue, when the production count changes of the producer
      // object (the thing we have selected for the control bar) we will repopulate the
      // windows to visually show the new production linup
      //
      if (pu) {
        // update the whole queue as necessary
        if (pu.getProductionCount() !== this.m_displayedQueueCount) this.populateBuildQueue(obj)

        //
        // update the build percentage on the first thing (the thing that's being built)
        // in the queue
        //
        const produce = pu.firstProduction()
        if (produce) {
          const win = G.TheWindowManager!.winGetWindowFromId(buildQueue, buildQueueIDs[0]!.key())
          GadgetButtonDrawInverseClock(win, REAL_TO_INT(produce.getPercentComplete()), this.m_buildUpClockColor)
        }
      }
    }

    // evaluate each command on whether or not it should be enabled
    for (const win of this.m_commandWindows) {
      // our implementation doesn't necessarily make use of the max possible command buttons
      // only consider commands for windows that are actually shown
      if (!win || win.winIsHidden()) continue

      // get the command from the control
      const command = GadgetButtonGetData(win) as CommandButton | null
      if (command === null) continue

      win.winClearStatus(WIN_STATUS_NOT_READY)
      win.winClearStatus(WIN_STATUS_ALWAYS_COLOR)

      // is the command available
      const availability = this.getCommandAvailability(command, obj, win)

      // enable/disable the window control
      setCommandAvailability(win, availability)

      //Determine by the production type of this button, whether or not the created object
      //will have a veterancy rank
      if (command.getCommandType() !== GUICommandType.GUI_COMMAND_EXIT_CONTAINER) {
        //Already handled for contained members -- see ControlBar::populateButtonProc()
        GadgetButtonDrawOverlayImage(win, ControlBar.calculateVeterancyOverlayForThing(command.getThingTemplate()))
      }

      //
      // for check-like commands we will keep the push button "pushed" or "unpushed" depending
      // on the current running status of the command
      //
      if ((command.getOptions() & CommandOption.CHECK_LIKE) !== 0) GadgetCheckLikeButtonSetVisualCheck(win, availability === CommandAvailability.COMMAND_ACTIVE)
    }
  }

  /**
   * What's the status between 'obj' and the 'command' at present.  Can we do it?  Are
   * we already doing it?  Can ya dig it?
   */
  getCommandAvailability(
    this: ControlBar, command: CommandButton, obj: Object | null, win: GameWindow | null, applyToWin: GameWindow | null = null, forceDisabledEvaluation = false,
  ): CommandAvailability {
    const {
      COMMAND_RESTRICTED, COMMAND_AVAILABLE, COMMAND_ACTIVE, COMMAND_HIDDEN, COMMAND_NOT_READY, COMMAND_CANT_AFFORD,
    } = CommandAvailability
    const commandType = command.getCommandType()
    const options = command.getOptions()

    if (commandType === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT || commandType === GUICommandType.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT_FROM_SHORTCUT) {
      const localPlayer = G.ThePlayerList && G.ThePlayerList.getLocalPlayer()
      obj = localPlayer ? localPlayer.findMostReadyShortcutSpecialPowerOfType(command.getSpecialPowerTemplate()!.getSpecialPowerType()) : null
    }

    //If we modify the button (like a gadget clock overlay), then sometimes we may wish to apply it to a specific different button.
    //But if we don't specify anything (default), then make them the same.
    if (!applyToWin) applyToWin = win

    if (obj === null) return COMMAND_HIDDEN // probably better than crashing....

    const player = obj.getControllingPlayer()!
    if (isCommandForbidden(player, obj, command)) return COMMAND_HIDDEN
    // The tunnels of one's partner: one opens them, and the rest is his.
    const isOpening = commandType === GUICommandType.GUI_COMMAND_EVACUATE || commandType === GUICommandType.GUI_COMMAND_EXIT_CONTAINER
    if (!isOpening && !obj.isLocallyControlled() && opensTunnel(G.ThePlayerList!.getLocalPlayer(), obj)) return COMMAND_HIDDEN

    // if the object status is disabled or unpowered, you cannot do anything to it.
    if (obj.testScriptStatusBit(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_DISABLED) || obj.testScriptStatusBit(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNPOWERED)) return COMMAND_HIDDEN

    //Unmanned vehicles don't have any commands available -- in fact they are hidden!
    if (obj.isDisabledByType(DisabledType.DISABLED_UNMANNED)) return COMMAND_HIDDEN

    //It's possible for command buttons to be a single use only type of a button -- like detonating a nuke from a convoy truck.
    if (obj.hasSingleUseCommandBeenUsed()) return COMMAND_RESTRICTED

    if ((options & CommandOption.MUST_BE_STOPPED) !== 0) {
      //This button can only be activated when the unit isn't moving!
      const ai = obj.getAI()
      if (ai && ai.isMoving()) return COMMAND_RESTRICTED
    }

    //Other disabled objects are unable to use buttons -- so gray them out.
    let disabled = obj.isDisabled()

    // if we are only disabled by being underpowered, and this button doesn't care, well, fix it
    if (
      disabled && (options & CommandOption.IGNORES_UNDERPOWERED) !== 0 && obj.getDisabledFlags().test(DisabledType.DISABLED_UNDERPOWERED) &&
      obj.getDisabledFlags().count() === 1
    ) disabled = false

    if (disabled && !forceDisabledEvaluation) {
      if (
        commandType !== GUICommandType.GUI_COMMAND_SELL && commandType !== GUICommandType.GUI_COMMAND_EVACUATE && commandType !== GUICommandType.GUI_COMMAND_EXIT_CONTAINER &&
        commandType !== GUICommandType.GUI_COMMAND_BEACON_DELETE && commandType !== GUICommandType.GUI_COMMAND_SET_RALLY_POINT && commandType !== GUICommandType.GUI_COMMAND_STOP &&
        commandType !== GUICommandType.GUI_COMMAND_SWITCH_WEAPON
      ) {
        if (this.getCommandAvailability(command, obj, win, applyToWin, true) === COMMAND_HIDDEN) return COMMAND_HIDDEN
        return COMMAND_RESTRICTED
      }
    }

    // if the command requires an upgrade and we don't have it we can't do it
    if ((options & CommandOption.NEED_UPGRADE) !== 0) {
      const upgradeT = command.getUpgradeTemplate()
      if (upgradeT) {
        // upgrades come in the form of player upgrades and object upgrades
        if (upgradeT.getUpgradeType() === UpgradeType.UPGRADE_TYPE_PLAYER) {
          if (!player.hasUpgradeComplete(upgradeT)) return COMMAND_RESTRICTED
        } else if (upgradeT.getUpgradeType() === UpgradeType.UPGRADE_TYPE_OBJECT && !obj.hasUpgrade(upgradeT)) return COMMAND_RESTRICTED
      }
    }

    //This button is designated so that it is incapable of building this upgrade/object
    //when anything is in the production queue.
    const pu = obj.getProductionUpdateInterface()
    if (pu && pu.firstProduction() && (options & CommandOption.NOT_QUEUEABLE) !== 0) return COMMAND_RESTRICTED

    const queueMaxed = pu ? pu.getProductionCount() === MAX_BUILD_QUEUE_BUTTONS : false

    switch (commandType) {
      case GUICommandType.GUI_COMMAND_DOZER_CONSTRUCT: {
        const whatToBuild = command.getThingTemplate()
        // if the command is a dozer construct task and the object dozer is building anything
        // this command is not available
        if (whatToBuild) {
          const bStatus = whatToBuild.getBuildable()
          if (bStatus === BuildableStatus.BSTATUS_NO || (bStatus === BuildableStatus.BSTATUS_ONLY_BY_AI && player.getPlayerType() !== PlayerType.PLAYER_COMPUTER)) return COMMAND_HIDDEN
        }

        // sanity, non dozer object
        if (!obj.isKindOf(KindOfType.KINDOF_DOZER)) return COMMAND_RESTRICTED

        // get the dozer ai update interface
        const ai = obj.getAIUpdateInterface()
        const dozerAI = ai && ai.getDozerAIInterface()
        if (!dozerAI) return COMMAND_RESTRICTED

        // if building anything at all right now we can't build another
        if (dozerAI.isTaskPending(DozerTask.DOZER_TASK_BUILD)) return COMMAND_RESTRICTED

        // return whether or not the player can build this thing
        if (!player.canBuild(whatToBuild)) return COMMAND_RESTRICTED

        if (!player.canAffordBuild(whatToBuild)) return COMMAND_RESTRICTED

        break
      }

      case GUICommandType.GUI_COMMAND_SELL:
        // if this is a sell command, is the object marked as "This cannot be sold?"
        // if so, remove the button, otherwise, its available
        if (obj.testScriptStatusBit(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNSELLABLE)) return COMMAND_HIDDEN

        //since the container can be subdued, , M Lorenzen 8/11
        if (obj.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return COMMAND_RESTRICTED

        break

      case GUICommandType.GUI_COMMAND_UNIT_BUILD: {
        // command is a unit build
        const whatToBuild = command.getThingTemplate()
        if (whatToBuild) {
          const bStatus = whatToBuild.getBuildable()
          if (bStatus === BuildableStatus.BSTATUS_NO || (bStatus === BuildableStatus.BSTATUS_ONLY_BY_AI && player.getPlayerType() !== PlayerType.PLAYER_COMPUTER)) return COMMAND_HIDDEN
        }

        if (queueMaxed) return COMMAND_RESTRICTED

        // return whether or not the player can build this thing
        //NOTE: Player::canBuild() only checks prerequisites!
        if (!player.canBuild(whatToBuild)) return COMMAND_RESTRICTED

        //Disable the button if the player has a max amount of these units in build queue or existance.
        const makeType = G.TheBuildAssistant!.canMakeUnit(obj, whatToBuild)
        if (makeType === CanMakeType.CANMAKE_MAXED_OUT_FOR_PLAYER || makeType === CanMakeType.CANMAKE_PARKING_PLACES_FULL) return COMMAND_RESTRICTED
        if (makeType === CanMakeType.CANMAKE_NO_MONEY) return COMMAND_RESTRICTED

        break
      }

      case GUICommandType.GUI_COMMAND_PLAYER_UPGRADE:
      case GUICommandType.GUI_COMMAND_OBJECT_UPGRADE: {
        if (queueMaxed) return COMMAND_RESTRICTED

        const upgradeT = command.getUpgradeTemplate()
        if (commandType === GUICommandType.GUI_COMMAND_PLAYER_UPGRADE) {
          // if we can build it, we must also NOT already have it or be building it
          if (player.hasUpgradeComplete(upgradeT) || player.hasUpgradeInProduction(upgradeT)) return COMMAND_CANT_AFFORD
        } else {
          // no production update, can't possibly do this command
          if (pu === null) return COMMAND_RESTRICTED

          //
          // if this object already has this upgrade, or is researching it already in the queue
          // we will disable the button so you can't build another one
          //
          if (obj.hasUpgrade(upgradeT) || pu.isUpgradeInQueue(upgradeT) || !obj.affectedByUpgrade(upgradeT)) return COMMAND_CANT_AFFORD
          if (isReplacementOutOfReach(obj, upgradeT)) return COMMAND_RESTRICTED
        }

        // if this is an upgrade create we must be able to build it.
        if (!G.TheUpgradeCenter!.canAffordUpgrade(player, upgradeT)) return COMMAND_RESTRICTED

        if (!RTS.GENERALS) for (const st of command.getScienceVec()) if (!player.hasScience(st)) return COMMAND_RESTRICTED
        break
      }

      case GUICommandType.GUI_COMMAND_FIRE_WEAPON: {
        // no ai, can't possibly fire weapon
        if (obj.getAIUpdateInterface() === null) return COMMAND_RESTRICTED

        // ask the ai if the weapon is ready to fire
        const w = obj.getWeaponInWeaponSlot(command.getWeaponSlot())
        const now = G.TheGameLogic!.getFrame()

        /// @Kris -- We need to show the button as always available for anything with a 0 clip reload time.
        if (w && w.getClipReloadTime(obj) === 0) return COMMAND_AVAILABLE

        if (w === null) {
          // if this is a mine-clearing button but we don't have the right weaponset,
          // just declare it available... we'll switch weaponsets when the time comes
          if ((options & CommandOption.USES_MINE_CLEARING_WEAPONSET) !== 0 && !obj.testWeaponSetFlag(WeaponSetType.WEAPONSET_MINE_CLEARING_DETAIL)) return COMMAND_AVAILABLE

          // no weapon in the slot means "gray me out"
          return COMMAND_RESTRICTED
        }

        /// @todo srj -- not sure why this next check is necessary, but the Comanche missile buttons will flicker without it. figure out someday.
        /// @todo ml  -- and note: that the "now-1" below causes zero-clip-reload weapons to never be ready, so I added this
        /// If you make changes to this code, make sure that the DragonTank's firewall weapon can be retargeted while active,
        /// that is, while the tank is squirting out flames all over the floor, you can click the firewall button (or "F"),
        /// and re-target the firewall without having to stop or move in-betwen.. Thanks for reading
        if (
          w.getStatus() !== WeaponStatus.READY_TO_FIRE || // Weapon not ready
          w.getPossibleNextShotFrame() === now || // Weapon ready, but could fire this exact frame (handle button flicker since it may be going to fire anyway)
          w.getPossibleNextShotFrame() === (now - 1) >>> 0
        ) {
          // only draw the clock when reloading a clip, not when merely between shots, since that's usually a tiny amount of time
          if (w.getStatus() === WeaponStatus.RELOADING_CLIP) GadgetButtonDrawInverseClock(applyToWin, REAL_TO_INT(fround(w.getPercentReadyToFire() * 100)), this.m_buildUpClockColor)
          return COMMAND_NOT_READY
        }

        break
      }

      case GUICommandType.GUI_COMMAND_COMBATDROP:
        if (getRappellerCount(obj) <= 0) return COMMAND_RESTRICTED
        break

      case GUICommandType.GUI_COMMAND_EXIT_CONTAINER:
        //
        // this method is really used as a per frame update to see if we should enable
        // disable a control ... inventory of objects shows as buttons have that enable
        // disable logic handled elsewhere, where if the contained count of the entire
        // container changes the UI is completely repopulated
        //
        //since the container can be subdued, the above is no longer true, M Lorenzen 8/11
        if (obj.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return COMMAND_RESTRICTED

        break

      case GUICommandType.GUI_COMMAND_EVACUATE:
        // if we have no contained objects we can't evacuate anything
        if (!obj.getContain() || obj.getContain()!.getContainCount() <= 0) return COMMAND_RESTRICTED

        if (obj.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return COMMAND_RESTRICTED

        break

      case GUICommandType.GUI_COMMAND_EXECUTE_RAILED_TRANSPORT: {
        // if the dock is closed or not present this command is invalid
        const dui = obj.getDockUpdateInterface()
        if (dui === null || !dui.isDockOpen()) return COMMAND_RESTRICTED
        break
      }

      case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
      case GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT:
      case GUICommandType.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT:
      case GUICommandType.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT_FROM_SHORTCUT: {
        // get special power module from the object to execute it
        const mod = obj.getSpecialPowerModule(command.getSpecialPowerTemplate())
        // sanity ... we must have a module for the special power, if we don't somebody probably
        // forgot to put it in the object
        if (mod === null) break

        if (!mod.isReady()) {
          GadgetButtonDrawInverseClock(applyToWin, REAL_TO_INT(fround(mod.getPercentReady() * 100)), this.m_buildUpClockColor)
          return COMMAND_NOT_READY
        }

        const spUpdate = obj.findSpecialAbilityUpdate(command.getSpecialPowerTemplate()!.getSpecialPowerType())
        if (spUpdate) {
          if (spUpdate.isPowerCurrentlyInUse(command)) return COMMAND_RESTRICTED
        } else if (mod.getSpecialPowerTemplate()!.getSpecialPowerType() === SpecialPowerType.SPECIAL_CHANGE_BATTLE_PLANS) {
          const update = obj.findUpdateModule(key_BattlePlanUpdate.key()) as BattlePlanUpdate | null
          if (update && (update.getCommandOption() & options) !== 0) return COMMAND_ACTIVE
        }

        break
      }

      case GUICommandType.GUI_COMMAND_TOGGLE_OVERCHARGE:
        for (const bmi of obj.getBehaviorModules()) {
          // we're looking for the overcharge interface
          const obi = bmi.getOverchargeBehaviorInterface()
          if (obi && obi.isOverchargeActive()) return COMMAND_ACTIVE
        }
        break

      // switch weapon command
      case GUICommandType.GUI_COMMAND_SWITCH_WEAPON:
        // ask the ai which weapon is in the current slot
        if (obj.getWeaponInWeaponSlot(command.getWeaponSlot()) === null) return COMMAND_RESTRICTED

        for (const draw of G.TheInGameUI!.getAllSelectedDrawables()) {
          const selected = draw && draw.getObject()
          if (selected && selected.isLocallyControlled() && selected.getCurrentWeapon()) {
            if (selected.getCurrentWeapon()!.getWeaponSlot() !== command.getWeaponSlot()) return COMMAND_AVAILABLE
          }
        }

        return COMMAND_ACTIVE

      case GUICommandType.GUI_COMMAND_HACK_INTERNET: {
        const ai = obj.getAI()
        const hackAI = ai && ai.getHackInternetAIInterface()
        if (hackAI && hackAI.isHackingPackingOrUnpacking()) return COMMAND_RESTRICTED
        return COMMAND_AVAILABLE
      }

      case GUICommandType.GUI_COMMAND_STOP: {
        if ((options & CommandOption.OPTION_ONE) === 0) return COMMAND_AVAILABLE

        //We're dealing with a strategy center stop button. Only show the button
        //if we're in bombardment mode (to stop the artillery cannon).
        const bpUpdate = obj.findUpdateModule(key_BattlePlanUpdate.key()) as BattlePlanUpdate | null
        if (bpUpdate && bpUpdate.getActiveBattlePlan() !== BattlePlanStatus.PLANSTATUS_BOMBARDMENT) return COMMAND_RESTRICTED
        return COMMAND_AVAILABLE
      }
    }

    // all is well with the command
    return COMMAND_AVAILABLE
  }
}
mixin(ControlBar, ControlBar_Command)
