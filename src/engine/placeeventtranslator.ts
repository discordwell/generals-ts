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

// Translated to TypeScript and changed: PlaceEventTranslator.h and PlaceEventTranslator.cpp.

import {
  answerPlacing, AudioEventRTS, BuildAssistant_LocalLegalToBuildOptions, CanMakeType, Coord3D, EvaMessage, G, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, ICoord2D,
  LegalBuildCode, ObjectID, pickAndPlayUnitVoiceResponse, PlayedBy, Pro,
} from './all.ts'

const { USE_QUICK_PATHFIND, TERRAIN_RESTRICTIONS, CLEAR_PATH, NO_OBJECT_OVERLAP, SHROUD_REVEALED, IGNORE_STEALTHED, FAIL_STEALTHED_WITHOUT_FEEDBACK } = BuildAssistant_LocalLegalToBuildOptions

const start = new ICoord2D()

export class PlaceEventTranslator extends GameMessageTranslator {
  /** Translator to process raw input messages into the "place something" message(s) */
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    let disp: GameMessageDisposition = GameMessageDisposition.KEEP_MESSAGE
    const TheInGameUI = G.TheInGameUI!

    switch (msg.getType()) {
      case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_DOWN: {
        // if we're in a building placement mode, do the place and send to all players
        const build = TheInGameUI.getPendingPlaceType()
        if (build && !TheInGameUI.isPlacementAnchored()) {
          const mouse = msg.getArgument(0).pixel
          const world = new Coord3D()

          // translate mouse position to world position
          G.TheTacticalView!.screenToTerrain(mouse, world)

          //
          // placing things causes a dozer to go over and build it ... get the dozer in question
          // from the in game UI
          //
          const builderObject = G.TheGameLogic!.findObjectByID(TheInGameUI.getPendingPlaceSourceObjectID())

          // if our source object is gone cancel this whole placement process
          if (builderObject === null) {
            TheInGameUI.placeBuildAvailable(null, null)
            break
          }

          // set this location as the placement anchor
          TheInGameUI.setPlacementStart(mouse)

          // used the input
          disp = GameMessageDisposition.DESTROY_MESSAGE
        }
        break
      }

      case GameMessage_Type.MSG_MOUSE_LEFT_DOUBLE_CLICK:
      case GameMessage_Type.MSG_MOUSE_LEFT_CLICK: {
        // if we're in a building placement mode, do the place and send to all players
        const build = TheInGameUI.getPendingPlaceType()

        // ... and also remove any radius cursor that is active.
        // (srj sez: not sure if this is always necessary... more of a failsafe to make it go away.)
        TheInGameUI.setRadiusCursorNone()

        if (build && TheInGameUI.isPlacementAnchored()) {
          let placeMsg: GameMessage
          const world = new Coord3D()
          const anchorStart = new ICoord2D()
          const anchorEnd = new ICoord2D()
          const isLineBuild = G.TheBuildAssistant!.isLineBuildTemplate(build)

          // get the angle of the drawable at the cursor to use as the initial angle
          const angle = TheInGameUI.getPlacementAngle()

          // get start point from the anchor arrow used to place and select angles
          TheInGameUI.getPlacementPoints(anchorStart, anchorEnd)

          // translate the screen position of start to world target location
          G.TheTacticalView!.screenToTerrain(anchorStart, world)

          // get the source object ID of the thing that is "building" the object
          const builderObj = G.TheGameLogic!.findObjectByID(TheInGameUI.getPendingPlaceSourceObjectID())

          //Kris: September 27, 2002
          //Make sure we have enough CASH to build it! It's possible that between the
          //time we initiated it and the time we confirm it, a hacker has stolen some of
          //our cash!
          const cmt = G.TheBuildAssistant!.canMakeUnit(builderObj, build)
          if (cmt !== CanMakeType.CANMAKE_OK) {
            if (cmt === CanMakeType.CANMAKE_NO_MONEY) {
              G.TheEva!.setShouldPlay(EvaMessage.EVA_InsufficientFunds)
              TheInGameUI.message_AsciiString('GUI:NotEnoughMoneyToBuild')
              break
            } else if (cmt === CanMakeType.CANMAKE_QUEUE_FULL) {
              TheInGameUI.message_AsciiString('GUI:ProductionQueueFull')
              break
            } else if (cmt === CanMakeType.CANMAKE_PARKING_PLACES_FULL) {
              TheInGameUI.message_AsciiString('GUI:ParkingPlacesFull')
              break
            } else if (cmt === CanMakeType.CANMAKE_MAXED_OUT_FOR_PLAYER) {
              TheInGameUI.message_AsciiString('GUI:UnitMaxedOut')
              break
            }
            // get out of pending placement mode, this will also clear the arrow anchor status
            TheInGameUI.placeBuildAvailable(null, null)
            break
          }

          // check to see if this is a legal location to build something at
          const lbc = G.TheBuildAssistant!.isLocationLegalToBuild(
            world, build, angle,
            // Not in the C++: since the repairs of number 9 the engine in Rust refuses nobody because somebody hides there. His builder finds out (isSomebodyHidden in buildassistant.rs).
            USE_QUICK_PATHFIND | TERRAIN_RESTRICTIONS | CLEAR_PATH | NO_OBJECT_OVERLAP | SHROUD_REVEALED | IGNORE_STEALTHED | (PlayedBy.engine !== '' && Pro.repairs >= 9 ? 0 : FAIL_STEALTHED_WITHOUT_FEEDBACK),
            builderObj, null,
          )
          if (lbc === LegalBuildCode.LBC_OK) {
            //Are we building this structure via the special power system? (special case for sneak attack)
            if (builderObj) {
              const puInterface = builderObj.getProductionUpdateInterface()
              if (puInterface) {
                const commandButton = puInterface.getSpecialPowerConstructionCommandButton()
                if (commandButton) {
                  //If we get this far, then we aren't going to really build the object using the production update
                  //interface. Instead, we're going to trigger the special power to create it magically without a
                  //dozer/worker.
                  placeMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_SPECIAL_POWER_AT_LOCATION)
                  placeMsg.appendIntegerArgument(commandButton.getSpecialPowerTemplate()!.getID()) //The ID of the special power template.
                  placeMsg.appendLocationArgument(world) //Position of special to be fired.
                  placeMsg.appendRealArgument(angle) //Angle of special to be fired.
                  placeMsg.appendObjectIDArgument(ObjectID.INVALID_ID) //There is no object in the way.
                  placeMsg.appendIntegerArgument(commandButton.getOptions()) //Command button options.
                  placeMsg.appendObjectIDArgument(builderObj.getID()) //The source object responsible for firing the special.
                  answerPlacing(null, world, angle)

                  // get out of pending placement mode, this will also clear the arrow anchor status
                  TheInGameUI.placeBuildAvailable(null, null)

                  // used the input. The C++ leaves the switch here, past clearAttackMoveToMode.
                  disp = GameMessageDisposition.DESTROY_MESSAGE
                  break
                }
              }
            }

            // create the right kind of message
            if (isLineBuild) placeMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DOZER_CONSTRUCT_LINE)
            else placeMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DOZER_CONSTRUCT)

            placeMsg.appendIntegerArgument(build.getTemplateID())
            placeMsg.appendLocationArgument(world)
            placeMsg.appendRealArgument(angle)
            if (isLineBuild) {
              const worldEnd = new Coord3D()

              G.TheTacticalView!.screenToTerrain(anchorEnd, worldEnd)
              placeMsg.appendLocationArgument(worldEnd)
            }

            pickAndPlayUnitVoiceResponse(TheInGameUI.getAllSelectedDrawables(), placeMsg.getType())
            answerPlacing(builderObj, world, angle)

            // get out of pending placement mode, this will also clear the arrow anchor status
            TheInGameUI.placeBuildAvailable(null, null)
          } // location legal to build at
          else {
            // can't place, display why
            TheInGameUI.displayCantBuildMessage(lbc, builderObj, build, world)

            //Cannot build here -- play the voice sound from the dozer
            const sound = builderObj!.getTemplate()!.getPerUnitSound('VoiceNoBuild').clone()
            sound.setObjectID(builderObj!.getID())
            G.TheAudio!.addAudioEvent(sound)

            // play a can't do that sound (UI beep type sound)
            const noCanDoSound = new AudioEventRTS('NoCanDoSound')
            G.TheAudio!.addAudioEvent(noCanDoSound)

            // unhook the anchor so they can try again
            TheInGameUI.setPlacementStart(null)
          }

          // used the input
          disp = GameMessageDisposition.DESTROY_MESSAGE
        }

        if (disp === GameMessageDisposition.DESTROY_MESSAGE) TheInGameUI.clearAttackMoveToMode()

        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_POSITION: {
        // if a building placement is in progress update the destination position
        if (TheInGameUI.isPlacementAnchored()) {
          const PLACEMENT_DRAG_THRESHOLD_DIST = 5 // in pixels away from anchor point
          const mouse = msg.getArgument(0).pixel

          //
          // we will only process placement end point sets (clicking, and dragging to set angles)
          // if we have moved far enough away from the start point
          //
          TheInGameUI.getPlacementPoints(start, null)

          const x = (mouse.x - start.x) | 0
          const y = (mouse.y - start.y) | 0
          if (Math.sqrt((Math.imul(x, x) + Math.imul(y, y)) | 0) >= PLACEMENT_DRAG_THRESHOLD_DIST) {
            TheInGameUI.setPlacementEnd(mouse)
            disp = GameMessageDisposition.DESTROY_MESSAGE
          }
        }
        break
      }
    }

    return disp
  }
}
