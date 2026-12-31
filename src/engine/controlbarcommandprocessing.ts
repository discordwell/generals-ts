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

// Translated to TypeScript and changed: ControlBarCommandProcessing.cpp.

import {
  CanMakeType, CBCommandStatus, COMMAND_OPTION_NEED_TARGET, type CommandButton, CommandOption, ControlBar, ControlBarContext, EvaMessage, G, GadgetButtonGetData, GadgetButtonSetEnabledImage,
  type GadgetGameMessage, GadgetPushButtonInput, type GameMessage, GameMessage_Type, type GameWindow, GUICommandType, mixin, type Object, ObjectID, PickAndPlayInfo, pickAndPlayUnitVoiceResponse,
  ProductionType, ScienceType, type ThingTemplate,
} from './all.ts'

interface SelectObjectsInfo {
  thingTemplate: ThingTemplate
  msg: GameMessage
}

function selectObjectOfType(obj: Object | null, soInfo: SelectObjectsInfo): void {
  if (!obj) return

  //Do the templates match?
  if (obj.getTemplate()!.isEquivalentTo(soInfo.thingTemplate)) {
    //Okay, then add it to the selected group.
    soInfo.msg.appendObjectIDArgument(obj.getID())

    const draw = obj.getDrawable()
    if (draw) G.TheInGameUI!.selectDrawable(draw)
  }
}

const append = (type: GameMessage_Type): GameMessage => G.TheMessageStream!.appendMessage_GameMessage_Type(type)

/** Tells the player why the thing cannot be made. False if there is nothing to tell. The C++ has these lines four times. */
function messageCannotMake(cmt: CanMakeType): boolean {
  switch (cmt) {
    case CanMakeType.CANMAKE_NO_MONEY:
      G.TheEva!.setShouldPlay(EvaMessage.EVA_InsufficientFunds)
      G.TheInGameUI!.message_AsciiString('GUI:NotEnoughMoneyToBuild')
      return true
    case CanMakeType.CANMAKE_QUEUE_FULL:
      G.TheInGameUI!.message_AsciiString('GUI:ProductionQueueFull')
      return true
    case CanMakeType.CANMAKE_PARKING_PLACES_FULL:
      G.TheInGameUI!.message_AsciiString('GUI:ParkingPlacesFull')
      return true
    case CanMakeType.CANMAKE_MAXED_OUT_FOR_PLAYER:
      G.TheInGameUI!.message_AsciiString('GUI:UnitMaxedOut')
      return true
  }
  return false
}

/** These commands need no object that is selected. */
function needsNoSource(type: GUICommandType): boolean {
  return type === GUICommandType.GUI_COMMAND_PURCHASE_SCIENCE || type === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT ||
    type === GUICommandType.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT_FROM_SHORTCUT || type === GUICommandType.GUI_COMMAND_SELECT_ALL_UNITS_OF_TYPE
}

/** The functions of ControlBar that stand in ControlBarCommandProcessing.cpp. */
export class ControlBar_CommandProcessing {
  /** Process a button transition message from the window system that should be for one of our GUI commands */
  processCommandTransitionUI(this: ControlBar, control: GameWindow | null, gadgetMessage: GadgetGameMessage): CBCommandStatus {
    // sanity, we won't process messages if we have no source object
    if (this.m_currContext !== ControlBarContext.CB_CONTEXT_MULTI_SELECT && (this.m_currentSelectedDrawable === null || this.m_currentSelectedDrawable.getObject() === null)) {
      if (this.m_currContext !== ControlBarContext.CB_CONTEXT_NONE && this.m_currContext !== ControlBarContext.CB_CONTEXT_OBSERVER_INFO && this.m_currContext !== ControlBarContext.CB_CONTEXT_OBSERVER_LIST) {
        this.switchToContext(ControlBarContext.CB_CONTEXT_NONE, null)
      }
      return CBCommandStatus.CBC_COMMAND_NOT_USED
    }

    return CBCommandStatus.CBC_COMMAND_USED
  }

  /** Process a button selected message from the window system that should be for one of our GUI commands */
  processCommandUI(this: ControlBar, control: GameWindow | null, gadgetMessage: GadgetGameMessage): CBCommandStatus {
    // get the command pointer from the control user data we put in the button
    const commandButton = GadgetButtonGetData(control) as CommandButton | null
    if (!commandButton) return CBCommandStatus.CBC_COMMAND_NOT_USED
    const commandType = commandButton.getCommandType()

    // sanity, we won't process messages if we have no source object,
    // unless we're CB_CONTEXT_PURCHASE_SCIENCE or GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT
    if (this.m_currContext !== ControlBarContext.CB_CONTEXT_MULTI_SELECT && !needsNoSource(commandType) && (this.m_currentSelectedDrawable === null || this.m_currentSelectedDrawable.getObject() === null)) {
      if (this.m_currContext !== ControlBarContext.CB_CONTEXT_NONE) this.switchToContext(ControlBarContext.CB_CONTEXT_NONE, null)
      return CBCommandStatus.CBC_COMMAND_NOT_USED
    }

    // the context sensitive gui only is only made of buttons ... sanity
    if (control === null || control.winGetInputFunc() !== GadgetPushButtonInput) return CBCommandStatus.CBC_COMMAND_NOT_USED

    // if the button is flashing, tell it to stop flashing
    commandButton.setFlashCount(0)
    G.TheControlBar!.setFlash(false)

    if (commandType !== GUICommandType.GUI_COMMAND_EXIT_CONTAINER) GadgetButtonSetEnabledImage(control, commandButton.getButtonImage())

    //
    // get the object that is driving the context sensitive UI if we're not in a multi
    // select context
    //
    let obj: Object | null = null
    if (this.m_currContext !== ControlBarContext.CB_CONTEXT_MULTI_SELECT && !needsNoSource(commandType)) obj = this.m_currentSelectedDrawable!.getObject()

    //Make sure the command button is marked as used if it's a single use command. That way
    //we can never press the button again. This was added specifically for nuke convoy trucks.
    //When you click to detonate the nuke, it takes a few seconds to detonate in order to play
    //a sound. But we want to disable the button after the first click.
    if (obj && commandButton.getOptions() & CommandOption.SINGLE_USE_COMMAND) obj.markSingleUseCommandUsed() //Yeah, an object can only use one single use command...

    G.TheInGameUI!.placeBuildAvailable(null, null)

    //Play any available unit specific sound for button
    const localPlayer = G.ThePlayerList!.getLocalPlayer()
    if (localPlayer) {
      const sound = commandButton.getUnitSpecificSound().clone()
      sound.setPlayerIndex(localPlayer.getPlayerIndex())
      G.TheAudio!.addAudioEvent(sound)
    }

    if (commandButton.getOptions() & COMMAND_OPTION_NEED_TARGET) {
      if (commandButton.getOptions() & CommandOption.USES_MINE_CLEARING_WEAPONSET) append(GameMessage_Type.MSG_SET_MINE_CLEARING_DETAIL)

      //June 06, 2002 -- Major change
      //I've added support for specific context sensitive commands which need targets just like
      //other options may need. When we need a target, the user must move the cursor to a position
      //where he wants the GUI command to take place. Older commands such as napalm strikes or daisy
      //cutter drops simply needed the user to click anywhere he desired.
      //
      //Now, we have new commands that will only work when the user clicks on valid targets to interact
      //with. For example, the terrorist can jack a car and convert it into a carbomb, but he has to
      //click on a valid car. In this case the doCommandOrHint code will determine if the mode is valid
      //or not and the cursor modes will be set appropriately.
      G.TheInGameUI!.setGUICommand(commandButton)
      return CBCommandStatus.CBC_COMMAND_USED
    }

    switch (commandType) {
      case GUICommandType.GUI_COMMAND_DOZER_CONSTRUCT: {
        // sanity
        if (this.m_currentSelectedDrawable === null) break

        //Kris: September 27, 2002
        //Make sure we have enough CASH to build it WHEN we click the button to build it,
        //before actually previewing the purchase, otherwise, cancel altogether.
        const whatToBuild = commandButton.getThingTemplate()
        if (messageCannotMake(G.TheBuildAssistant!.canMakeUnit(obj, whatToBuild))) break

        // tell the UI that we want to build something so we get a building at the cursor
        G.TheInGameUI!.placeBuildAvailable(whatToBuild, this.m_currentSelectedDrawable)
        break
      }

      case GUICommandType.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT_FROM_SHORTCUT: {
        //Determine the object that would construct it.
        const spType = commandButton.getSpecialPowerTemplate()!.getSpecialPowerType()
        const builder = localPlayer!.findMostReadyShortcutSpecialPowerOfType(spType)
        if (!builder) break
        const draw = builder.getDrawable()

        const whatToBuild = commandButton.getThingTemplate()
        if (messageCannotMake(G.TheBuildAssistant!.canMakeUnit(builder, whatToBuild))) break

        // tell the UI that we want to build something so we get a building at the cursor
        G.TheInGameUI!.placeBuildAvailable(whatToBuild, draw)

        builder.getProductionUpdateInterface()?.setSpecialPowerConstructionCommandButton(commandButton)
        break
      }

      case GUICommandType.GUI_COMMAND_SPECIAL_POWER_CONSTRUCT: {
        // sanity
        if (this.m_currentSelectedDrawable === null) break

        const whatToBuild = commandButton.getThingTemplate()
        if (messageCannotMake(G.TheBuildAssistant!.canMakeUnit(obj, whatToBuild))) break

        // tell the UI that we want to build something so we get a building at the cursor
        G.TheInGameUI!.placeBuildAvailable(whatToBuild, this.m_currentSelectedDrawable)

        obj!.getProductionUpdateInterface()?.setSpecialPowerConstructionCommandButton(commandButton)
        break
      }

      case GUICommandType.GUI_COMMAND_DOZER_CONSTRUCT_CANCEL: {
        // get the object we have selected
        const building = obj
        if (building === null) break

        // sanity check, the building must be under our control to cancel construction
        if (building.getControllingPlayer() !== G.ThePlayerList!.getLocalPlayer()) break

        // do the message
        append(GameMessage_Type.MSG_DOZER_CANCEL_CONSTRUCT)
        break
      }

      case GUICommandType.GUI_COMMAND_UNIT_BUILD: {
        const whatToBuild = commandButton.getThingTemplate()!

        // get the "factory" object that is going to make the thing
        const factory = obj
        if (factory === null) break

        const cmt = G.TheBuildAssistant!.canMakeUnit(factory, whatToBuild)
        if (messageCannotMake(cmt) || cmt !== CanMakeType.CANMAKE_OK) break

        // get the production interface from the factory object
        const pu = factory.getProductionUpdateInterface()

        // sanity, we can't build things if we can't produce units
        if (pu === null) break

        // get a new production id to assign to this
        // The C++ asks requestUniqueUnitID here, which counts on in the logic, and on this machine only.
        const productionID = (0x40000000 + ((G.TheGameLogic!.getFrame() << 5) | (this.m_productionsOfClient++ & 31))) as number

        // create a message to build this thing
        const msg = append(GameMessage_Type.MSG_QUEUE_UNIT_CREATE)
        msg.appendIntegerArgument(whatToBuild.getTemplateID())
        msg.appendIntegerArgument(productionID)
        break
      }

      case GUICommandType.GUI_COMMAND_CANCEL_UNIT_BUILD: {
        // find out which entry in the queue represents the button clicked
        const entry = this.m_queueData.find(({ control: button }) => button === control)

        // sanity, control not found
        if (!entry) break

        // sanity
        if (entry.type !== ProductionType.PRODUCTION_UNIT) break

        // the the production ID to cancel
        const productionIDToCancel = entry.productionID

        // get the object that is the producer
        const producer = obj
        if (producer === null) break

        // sanity, we must control the producer ... if this isn't true they might be hacking the game
        if (producer.getControllingPlayer() !== G.ThePlayerList!.getLocalPlayer()) break

        // send a message to cancel that particular production entry
        append(GameMessage_Type.MSG_CANCEL_UNIT_CREATE).appendIntegerArgument(productionIDToCancel)
        break
      }

      case GUICommandType.GUI_COMMAND_PLAYER_UPGRADE:
      case GUICommandType.GUI_COMMAND_OBJECT_UPGRADE: {
        const upgradeT = commandButton.getUpgradeTemplate()

        // sanity
        if (upgradeT === null || (obj === null && commandType === GUICommandType.GUI_COMMAND_PLAYER_UPGRADE)) break

        // make sure the player can really make this
        if (!G.TheUpgradeCenter!.canAffordUpgrade(G.ThePlayerList!.getLocalPlayer(), upgradeT, true)) break

        const pu = obj ? obj.getProductionUpdateInterface() : null
        if (pu !== null) {
          if (pu.canQueueUpgrade(upgradeT) === CanMakeType.CANMAKE_QUEUE_FULL) {
            G.TheInGameUI!.message_AsciiString('GUI:ProductionQueueFull')
            break
          }
        }

        // make sure that the this object can actually build the upgrade
        if (commandType === GUICommandType.GUI_COMMAND_OBJECT_UPGRADE && obj && (obj.hasUpgrade(upgradeT) || !obj.affectedByUpgrade(upgradeT))) break

        // send the message
        const msg = append(GameMessage_Type.MSG_QUEUE_UPGRADE)
        msg.appendObjectIDArgument(obj ? obj.getID() : ObjectID.INVALID_ID)
        msg.appendIntegerArgument(upgradeT.getUpgradeNameKey())
        break
      }

      case GUICommandType.GUI_COMMAND_CANCEL_UPGRADE: {
        // find out which entry in the queue represents the button clicked
        const entry = this.m_queueData.find(({ control: button }) => button === control)

        // sanity, control not found
        if (!entry) break

        // sanity
        if (entry.type !== ProductionType.PRODUCTION_UPGRADE) break

        // get the upgrade to cancel
        const upgradeT = entry.upgradeToResearch

        // get producer object (the thing driving our UI)
        if (upgradeT === null || obj === null) break

        // send the message
        append(GameMessage_Type.MSG_CANCEL_UPGRADE).appendIntegerArgument(upgradeT.getUpgradeNameKey())
        break
      }

      case GUICommandType.GUI_COMMAND_ATTACK_MOVE:
        append(GameMessage_Type.MSG_META_TOGGLE_ATTACKMOVE)
        break

      case GUICommandType.GUI_COMMAND_STOP:
        // This message always works on the currently selected team
        append(GameMessage_Type.MSG_DO_STOP)
        break

      case GUICommandType.GUI_COMMAND_SELECT_ALL_UNITS_OF_TYPE: {
        if (!localPlayer) break

        const thing = commandButton.getThingTemplate()
        if (!thing) break

        //deselect other units
        G.TheInGameUI!.deselectAllDrawables()

        // create a new group.
        const teamMsg = append(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)

        //New group or add to group? Passed in value is true if we are creating a new group.
        teamMsg.appendBooleanArgument(true)

        //Iterate through the player's entire team and select each member that matches the template.
        localPlayer.iterateObjects(selectObjectOfType, { thingTemplate: thing, msg: teamMsg })
        break
      }

      case GUICommandType.GUI_COMMAND_WAYPOINTS:
        break

      case GUICommandType.GUI_COMMAND_EXIT_CONTAINER: {
        //
        // find the object ID that wants to exit by scanning through the transport data and looking
        // for the matching control button
        //
        const entry = ControlBar.m_containData.find(({ control: button }) => button === control)
        // As in the reference: the C++ goes on without an ID, and writes behind its table.
        if (!entry || entry.objectID === ObjectID.INVALID_ID) break

        // get the actual object
        const objWantingExit = G.TheGameLogic!.findObjectByID(entry.objectID)

        // if object is not found remove inventory entry and exit
        if (objWantingExit === null) {
          //
          // remove from inventory data to avoid future matches ... the inventory update
          // cycle of the UI will repopulate any buttons as the contents of objects
          // change so this is only an edge case that will be visually corrected next frame
          //
          entry.control = null
          entry.objectID = ObjectID.INVALID_ID
          break
        }

        // send message to exit
        append(GameMessage_Type.MSG_EXIT).appendObjectIDArgument(objWantingExit.getID()) // 0 is the thing inside coming out
        break
      }

      case GUICommandType.GUI_COMMAND_EVACUATE:
        // Cancel GUI command mode.
        G.TheInGameUI!.setGUICommand(null)

        if (!(commandButton.getOptions() & CommandOption.NEED_TARGET_POS)) {
          pickAndPlayUnitVoiceResponse(G.TheInGameUI!.getAllSelectedDrawables(), GameMessage_Type.MSG_EVACUATE)
          append(GameMessage_Type.MSG_EVACUATE)
        }
        break

      case GUICommandType.GUI_COMMAND_EXECUTE_RAILED_TRANSPORT:
        append(GameMessage_Type.MSG_EXECUTE_RAILED_TRANSPORT)
        break

      case GUICommandType.GUI_COMMAND_HACK_INTERNET:
        pickAndPlayUnitVoiceResponse(G.TheInGameUI!.getAllSelectedDrawables(), GameMessage_Type.MSG_INTERNET_HACK)
        append(GameMessage_Type.MSG_INTERNET_HACK)
        break

      case GUICommandType.GUI_COMMAND_SET_RALLY_POINT:
        break

      case GUICommandType.GUI_COMMAND_SELL:
        // command needs no additional data, send the message
        append(GameMessage_Type.MSG_SELL)
        break

      case GUICommandType.GUI_COMMAND_TOGGLE_OVERCHARGE:
        append(GameMessage_Type.MSG_TOGGLE_OVERCHARGE)
        break

      case GUICommandType.GUI_COMMAND_BEACON_DELETE:
        break

      case GUICommandType.GUI_COMMAND_GUARD:
      case GUICommandType.GUI_COMMAND_GUARD_WITHOUT_PURSUIT:
      case GUICommandType.GUI_COMMAND_GUARD_FLYING_UNITS_ONLY:
      case GUICommandType.GUI_COMMAND_COMBATDROP:
        break

      case GUICommandType.GUI_COMMAND_SWITCH_WEAPON: {
        // command needs no additional data, send the message
        const msg = append(GameMessage_Type.MSG_SWITCH_WEAPONS)

        //Play mode change acknowledgement
        const info = new PickAndPlayInfo()
        info.m_weaponSlot = commandButton.getWeaponSlot()
        pickAndPlayUnitVoiceResponse(G.TheInGameUI!.getAllSelectedDrawables(), GameMessage_Type.MSG_SWITCH_WEAPONS, info)

        msg.appendIntegerArgument(commandButton.getWeaponSlot())
        break
      }

      case GUICommandType.GUI_COMMAND_FIRE_WEAPON: {
        // command needs no additional data, send the message
        const msg = append(GameMessage_Type.MSG_DO_WEAPON)
        msg.appendIntegerArgument(commandButton.getWeaponSlot())
        msg.appendIntegerArgument(commandButton.getMaxShotsToFire())
        break
      }

      case GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT: {
        const spTemplate = commandButton.getSpecialPowerTemplate()!
        const source = localPlayer!.findMostReadyShortcutSpecialPowerOfType(spTemplate.getSpecialPowerType())
        if (!source) break

        // command needs no additional data, send the message
        const msg = append(GameMessage_Type.MSG_DO_SPECIAL_POWER)
        msg.appendIntegerArgument(spTemplate.getID())
        msg.appendIntegerArgument(commandButton.getOptions())
        msg.appendObjectIDArgument(source.getID())
        break
      }

      case GUICommandType.GUI_COMMAND_SPECIAL_POWER: {
        // command needs no additional data, send the message
        const msg = append(GameMessage_Type.MSG_DO_SPECIAL_POWER)
        msg.appendIntegerArgument(commandButton.getSpecialPowerTemplate()!.getID())
        msg.appendIntegerArgument(commandButton.getOptions())
        msg.appendObjectIDArgument(ObjectID.INVALID_ID) // no specific source
        break
      }

      case GUICommandType.GUI_COMMAND_PURCHASE_SCIENCE: {
        // loop through all the sciences on the button and select the one we don't have
        let st: ScienceType = ScienceType.SCIENCE_INVALID
        const player = localPlayer!
        for (st of commandButton.getScienceVec()) {
          if (!player.hasScience(st) && G.TheScienceStore!.playerHasPrereqsForScience(player, st) && G.TheScienceStore!.getSciencePurchaseCost(st) <= player.getSciencePurchasePoints()) break
        }

        if (st === ScienceType.SCIENCE_INVALID) {
          this.switchToContext(ControlBarContext.CB_CONTEXT_NONE, null)
          break
        }

        append(GameMessage_Type.MSG_PURCHASE_SCIENCE).appendIntegerArgument(st)

        this.markUIDirty()
        break
      }

      default:
        return CBCommandStatus.CBC_COMMAND_NOT_USED
    }

    return CBCommandStatus.CBC_COMMAND_USED
  }
}
mixin(ControlBar, ControlBar_CommandProcessing)
