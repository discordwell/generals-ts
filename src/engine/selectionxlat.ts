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

// Translated to TypeScript and changed: SelectionXlat.h and SelectionXlat.cpp.
//
// Left out: selectFriendsWrapper, killThemKillThemAllWrapper and canSelectWrapper, which nobody calls.

import {
  CommandTranslator_CommandEvaluateType, Coord3D, type Drawable, DrawableID, G, GUICommandType, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, type GameWindow,
  ICoord2D, IRegion2D, KEY_STATE_ALT, KindOfType, MAKE_OBJECT_STATUS_MASK, Mouse_MouseCursor, ObjectID, ObjectStatusTypes, PickDrawableStruct, PickType, Relationship, SelectionInfo,
  type ThingTemplate, WIN_STATUS_SEE_THRU, addDrawableToList, buildRegion, contextCommandForNewSelection, format, getPickTypesForContext,
} from './all.ts'

const fround = Math.fround

const unselectableOrMasked = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE, ObjectStatusTypes.OBJECT_STATUS_MASKED)

function currentlyLookingForSelection(): boolean {
  // This needs to check if we are currently targetting for special weapons fire.
  return G.TheInGameUI!.getGUICommand() === null
}

function areAllSelected(listToCheck: readonly Drawable[]): boolean {
  for (const it of listToCheck) {
    if (!it) continue

    if (!it.isSelected()) return false
  }

  return true
}

const canSelect_c2 = new ICoord2D()

/**
 * Returns true if the drawable can be selected under the current rules
 * of the system
 */
export function CanSelectDrawable(draw: Drawable | null, dragSelecting: boolean): boolean {
  if (!draw || !draw.getObject()) return false // can't select
  const obj = draw.getObject()!

  //Don't select dead/dying units.
  if (obj.isEffectivelyDead() && !obj.isKindOf(KindOfType.KINDOF_ALWAYS_SELECTABLE)) return false

  //Added this to support attacking cargo planes without being able to select them.
  //I added the KINDOF_FORCEATTACKABLE to them, but unsure if it's possible to select
  //something without the KINDOF_SELECTABLE -- so doing a LATE code change. My gut
  //says we should simply have the KINDOF_SELECTABLE check only... but best to be safe.
  if (!obj.isKindOf(KindOfType.KINDOF_SELECTABLE) && obj.isKindOf(KindOfType.KINDOF_FORCEATTACKABLE)) return false

  // hidden objects cannot be selected
  if (draw.isDrawableEffectivelyHidden()) return false // can't select

  // ignore objects obscured by the GUI
  let window: GameWindow | null = null
  if (G.TheWindowManager) {
    const c = draw.getPosition()
    const c2 = canSelect_c2
    c2.zero()
    G.TheTacticalView!.worldToScreen(c, c2)
    window = G.TheWindowManager.getWindowUnderCursor(c2.x, c2.y)
  }

  while (window) {
    // check to see if it or any of its parents are opaque.  If so, we can't select anything.
    if (!(window.winGetStatus() & WIN_STATUS_SEE_THRU)) return false

    window = window.winGetParent()
  }

  //
  // structures cannot be selected by a drag select, you must individually pick them
  // NOTE that this is really a convenience for the multi select context sensitive UI,
  // later we might want to allow you to drag select buildings if only one building is
  // actually in the selection area, but don't forget complications like holding down
  // a key to "add" to an already existing selection list
  //
  // not allowing you to have multiple buildings selected drastically simplifies the
  // user interface ... including all those context sensitive commands that we
  // can just assume are for a single building selected.
  //
  if (dragSelecting && draw.isKindOf(KindOfType.KINDOF_STRUCTURE)) return false

  // You cannot select something that has a logic override of unselectability or masked
  if (obj.getStatusBits().testForAny(unselectableOrMasked)) return false

  if (!obj.isSelectable()) return false

  //Now allowing the selection of everything including enemies... but only if not drag selecting.
  //In fact the only way you can drag select is if the unit is on your team.
  if (dragSelecting && !obj.isLocallyControlled()) return false

  //Now we can select anything that is selectable.
  return true
}

/**
 * Deselect all drawables, and emit a "TEAM_DESTROY" message, since
 * the "team" was the group of currently selected units.
 */
function deselectAll(): void {
  // deselect it all
  G.TheInGameUI!.deselectAllDrawables()
}

/**
 * Select the given drawable, without playing its sound.
 * Returns true.
 */
function selectSingleDrawableWithoutSound(draw: Drawable): boolean {
  // since we are single selecting a drawable, unselect everything else
  deselectAll()

  // do the drawble selection
  G.TheInGameUI!.selectDrawable(draw)

  const obj = draw.getObject()
  if (obj !== null) {
    const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP_NO_SOUND)
    msg.appendBooleanArgument(true)
    msg.appendObjectIDArgument(obj.getID())
  }

  return true
}

export class SelectionTranslator extends GameMessageTranslator {
  m_leftMouseButtonIsDown: boolean = false
  m_dragSelecting: boolean = false
  m_lastGroupSelTime: number = 0
  m_lastGroupSelGroup: number = -1
  /** Note: Used for drawing feedback only. */
  m_selectFeedbackAnchor: ICoord2D = new ICoord2D()
  /** Note: Used for drawing feedback only. */
  m_deselectFeedbackAnchor: ICoord2D = new ICoord2D()
  /** did we already display a warning about selecting too many units? */
  m_displayedMaxWarning: boolean = false
  /** timer used for checking double click for type selection */
  m_lastClick: number = 0
  m_selectCountMap: Map<ThingTemplate | null, number> = new Map()
  m_deselectDownCameraPosition: Coord3D = new Coord3D()
  constructor() {
    super()
    G.TheSelectionTranslator = this
  }
  override destroy(): void { super.destroy() }

  /** The warning that both functions below give, which the C++ has twice. */
  showMaxSelectionWarning(): void {
    if (!this.m_displayedMaxWarning) {
      this.m_displayedMaxWarning = true
      G.TheInGameUI!.message(format(G.TheGameText!.fetch('GUI:MaxSelectionSize'), G.TheInGameUI!.getMaxSelectCount()))
    }
  }

  /** If this drawable is a 'friend' of mine, select it. */
  selectFriends(draw: Drawable | null, createTeamMsg: GameMessage | null, dragSelecting: boolean): boolean {
    if (CanSelectDrawable(draw, dragSelecting)) {
      // enforce an optional selection size limit
      if (G.TheInGameUI!.getMaxSelectCount() > 0 && G.TheInGameUI!.getSelectCount() >= G.TheInGameUI!.getMaxSelectCount()) {
        this.showMaxSelectionWarning()
        return false
      }

      G.TheInGameUI!.selectDrawable(draw)

      this.m_selectCountMap.set(draw!.getTemplate(), (this.m_selectCountMap.get(draw!.getTemplate()) ?? 0) + 1)

      // add to message's argument list if an object is present
      if (draw!.getObject() && createTeamMsg) createTeamMsg.appendObjectIDArgument(draw!.getObject()!.getID())

      return true // selected
    }

    return false // not selected
  }

  killThemKillThemAll(draw: Drawable | null, killThemAllMsg: GameMessage | null): boolean {
    if (draw) {
      const obj = draw.getObject()
      if (obj) {
        // enforce an optional selection size limit
        if (G.TheInGameUI!.getMaxSelectCount() > 0 && G.TheInGameUI!.getSelectCount() >= G.TheInGameUI!.getMaxSelectCount()) {
          this.showMaxSelectionWarning()
          return false
        }

        // add to message's argument list if an object is present
        if (killThemAllMsg) killThemAllMsg.appendObjectIDArgument(draw.getObject()!.getID())

        return true // selected
      }
    }
    return false
  }

  /**
   * The SelectionTranslator is responsible for all selection semantics,
   * including click selection, area drag selection, right-click de-selection,
   * and CTRL-key group selection.
   * NOTE: This handler changes the event semantics for mouse buttons from
   * LEFT_DOWN -> LEFT_UP  to  LEFT_DOWN -> { LEFT_UP, AREA_SELECTION, or DRAWABLE_PICKED }
   */
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    let disp: GameMessageDisposition = GameMessageDisposition.KEEP_MESSAGE
    const TheInGameUI = G.TheInGameUI!

    if (!TheInGameUI.getInputEnabled()) {
      //Keep the message so the other translaters (WindowXlat) can handle.
      if (this.m_dragSelecting) {
        //Turn off drag select
        this.m_dragSelecting = false
        TheInGameUI.setSelecting(false)
        TheInGameUI.endAreaSelectHint(null)
        G.TheTacticalView!.setMouseLock(false)
      }
      return GameMessageDisposition.KEEP_MESSAGE
    }

    const TheMessageStream = G.TheMessageStream!
    const t = msg.getType()
    switch (t) {
      case GameMessage_Type.MSG_META_BEGIN_FORCEATTACK:
        TheInGameUI.setForceAttackMode(true)
        break

      case GameMessage_Type.MSG_META_END_FORCEATTACK:
        TheInGameUI.setForceAttackMode(false)
        break

      case GameMessage_Type.MSG_RAW_MOUSE_POSITION: {
        const pixel = msg.getArgument(0).pixel

        if (this.m_leftMouseButtonIsDown) {
          const deltaX = Math.abs((pixel.x - this.m_selectFeedbackAnchor.x) | 0)
          const deltaY = Math.abs((pixel.y - this.m_selectFeedbackAnchor.y) | 0)

          // if mouse has moved while left button is down, begin drag selection
          if (deltaX > G.TheMouse!.m_dragTolerance || deltaY > G.TheMouse!.m_dragTolerance) {
            if (this.m_dragSelecting === false) {
              this.m_dragSelecting = true
              G.TheTacticalView!.setMouseLock(true)
              TheInGameUI.setSelecting(true)
            }
          }

          // create "hint" messages defining selection region under construction
          if (this.m_dragSelecting) {
            // insert area selection "hint" message into stream
            const hintMsg = TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_AREA_SELECTION_HINT)

            // build rectangular region defined by the drag selection
            const pixelRegion = new IRegion2D()
            buildRegion(this.m_selectFeedbackAnchor, pixel, pixelRegion)
            hintMsg.appendPixelRegionArgument(pixelRegion)
          }
        } //left button is not down (not drag select)
        else {
          // insert Mouseover hint into stream for CommandTranslator and HintSpy to see.
          //Kris: We want to show information such as the popup text on objects that are forceattackable even
          //      when we're not in force attackable mode!
          const pickType = getPickTypesForContext(true /*TheInGameUI->isInForceAttackMode()*/)

          const underCursor = G.TheTacticalView!.pickDrawable(pixel, TheInGameUI.isInForceAttackMode(), pickType)
          const objUnderCursor = underCursor ? underCursor.getObject() : null

          if (objUnderCursor && (!objUnderCursor.isEffectivelyDead() || objUnderCursor.isKindOf(KindOfType.KINDOF_ALWAYS_SELECTABLE))) {
            const mouseoverMessage = TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_MOUSEOVER_DRAWABLE_HINT)
            mouseoverMessage.appendDrawableIDArgument(underCursor!.getID())
          } // else this is a mouseover terrain
          else {
            const position = new Coord3D()

            G.TheTacticalView!.screenToTerrain(pixel, position)
            const mouseoverMessage = TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_MOUSEOVER_LOCATION_HINT)
            mouseoverMessage.appendLocationArgument(position)
          }
        }

        break
      }

      case GameMessage_Type.MSG_MOUSE_LEFT_DOUBLE_CLICK: {
        const modifiers = msg.getArgument(1).integer

        // Pressing ctrl is disallowed for double clicking
        if (TheInGameUI.isInForceAttackMode()) break

        const region = msg.getArgument(0).pixelRegion

        // Single point. If there's a unit in there, double click will select all of them.
        if (region.height() === 0 && region.width() === 0) {
          const selectAcrossMap = (modifiers & KEY_STATE_ALT) !== 0

          // only allow things that are selectable. Also, we aren't allowed to
          const picked = G.TheTacticalView!.pickDrawable(region.lo, false, PickType.PICK_TYPE_SELECTABLE)

          // If there wasn't anyone to pick, then we want to propagate this double click.
          if (picked === null) break

          if (!picked.isMassSelectable()) break

          const pickedObj = picked.getObject()

          // We have to have an object in order to be able to do interesting double click stuff on
          // him. Also, if it is a structure, it is already selected, so don't select all the units
          // like him.
          if (pickedObj === null || !pickedObj.isLocallyControlled()) break

          // Ok. The logic is a little bit weird here. What we need to do is deselect everything
          // except for this one picked thing. Store off the old selection, pick the single clicked thing.
          // Then if
          let listOfSelectedDrawables: Drawable[] = []
          if (TheInGameUI.isInPreferSelectionMode()) listOfSelectedDrawables = [...TheInGameUI.getAllSelectedDrawables()]

          // Pick just that one guy.
          selectSingleDrawableWithoutSound(picked)

          // Yay. Either select across the screen or the world depending on selectAcrossMap
          if (selectAcrossMap) TheInGameUI.selectMatchingAcrossMap()
          else TheInGameUI.selectMatchingAcrossScreen()

          // emit "picked" message
          const pickMsg = TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_AREA_SELECTION)
          pickMsg.appendDrawableIDArgument(picked.getID()) /// note we are putting in a drawable id

          if (TheInGameUI.isInPreferSelectionMode() && listOfSelectedDrawables.length !== 0) {
            const selectMore = TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP_NO_SOUND)
            selectMore.appendBooleanArgument(false)
            for (const draw of listOfSelectedDrawables) {
              if (draw && draw.isSelectable()) {
                TheInGameUI.selectDrawable(draw)
                selectMore.appendObjectIDArgument(draw.getObject()!.getID())
              }
            }
          }

          disp = GameMessageDisposition.DESTROY_MESSAGE
        }
        break
      }

      case GameMessage_Type.MSG_MOUSEOVER_DRAWABLE_HINT: {
        // dont show this now.
        if (TheInGameUI.isScrolling()) break

        const id = msg.getArgument(0).drawableID
        const draw = G.TheGameClient!.findDrawableByID(id)
        if (!draw) break

        const msgType = G.TheGameClient!.evaluateContextCommand(draw, draw.getPosition(), CommandTranslator_CommandEvaluateType.EVALUATE_ONLY)
        if (msgType === GameMessage_Type.MSG_INVALID) {
          TheInGameUI.createMouseoverHint(msg) // this sets the cursor
          disp = GameMessageDisposition.DESTROY_MESSAGE
          const command = TheInGameUI.getGUICommand()

          let ignoreCommand = false
          if (command) {
            if (
              command.getCommandType() === GUICommandType.GUI_COMMAND_ATTACK_MOVE ||
              command.getCommandType() === GUICommandType.GUI_COMMAND_GUARD ||
              command.getCommandType() === GUICommandType.GUI_COMMAND_GUARD_WITHOUT_PURSUIT ||
              command.getCommandType() === GUICommandType.GUI_COMMAND_GUARD_FLYING_UNITS_ONLY
            ) {
              //These GUI commands can take care of themselves -- don't let
              //the selection translator meddle.
              ignoreCommand = true
            }
          }
          if (!ignoreCommand && !draw.getTemplate()!.isKindOf(KindOfType.KINDOF_SHRUBBERY)) {
            if (CanSelectDrawable(draw, false)) G.TheMouse!.setCursor(Mouse_MouseCursor.SELECTING)
            else G.TheMouse!.setCursor(Mouse_MouseCursor.ARROW)
          }
        }

        break
      }

      case GameMessage_Type.MSG_MOUSE_LEFT_CLICK: {
        // If the quit menu is visible, we need to not process left clicks through the selection translator.
        if (TheInGameUI.isQuitMenuVisible()) {
          disp = GameMessageDisposition.DESTROY_MESSAGE
          break
        }

        // Basically, we need to first determine if there are any drawables in the region of interest.
        // If there aren't then this click should move forward.
        const selectionRegion = msg.getArgument(0).pixelRegion
        const isPoint = selectionRegion.height() === 0 && selectionRegion.width() === 0

        const drawablesThatWillSelect: Drawable[] = []
        const pds = new PickDrawableStruct()
        pds.drawableListToFill = drawablesThatWillSelect
        G.TheTacticalView!.iterateDrawablesInRegion(selectionRegion, addDrawableToList, pds)

        if (drawablesThatWillSelect.length === 0) break

        // if there were drawables in the region, then we should determine if there is a context
        // sensitive command that should take place. If there is, then this isn't a selection thing
        const currentList = TheInGameUI.getAllSelectedDrawables()
        if (!currentlyLookingForSelection()) break

        const si = new SelectionInfo()
        if (contextCommandForNewSelection(currentList, drawablesThatWillSelect, si, isPoint)) break

        // There isn't a context command, so this is a selection thing. Now, based on the keys,
        // determine whether or not we should create a new group, or append these guys to our existing
        // group.

        let addToGroup = TheInGameUI.isInPreferSelectionMode()

        if (si.currentCountEnemies > 0 || si.currentCountCivilians > 0 || si.currentCountFriends > 0 || si.currentCountMineBuildings > 0) {
          // force a new group creation
          addToGroup = false
        }

        // If there are any of my units, then select those.
        if (si.newCountMine > 0) {
          si.selectMine = true

          // EXACTLY ONE CLICKED OR DRAGGED BUILDING
          if (si.newCountMineBuildings === 1 && si.newCountMine === 1) {
            addToGroup = false
            si.selectMineBuildings = true
          } else if (si.newCountMineBuildings > 0) {
            ////////////// SO SORRY, I KNOW THIS IS MICKEY MOUSE ///////////////////
            // What we are after here is to allow the drag select to get the building,
            // if the other things in the list are going to be ignored anyway
            // so we find out whether the other things are not selectible
            // this came up with a building which shows its contained
            // but does not let you select them. The selection is propagated to the container
            // in new code in SelectionInfo.cpp, in the static addDrawableToList();
            // -Mark Lorenzen, 6/12/03
            let onlyTheOneBuildingIsSelectableAnyway = true
            let buildingID: DrawableID = DrawableID.INVALID_DRAWABLE_ID
            for (const d of drawablesThatWillSelect) {
              if (d.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
                // make sure there is really only the one building in the list, as it may be multiply listed

                // this is the first building
                if (buildingID === DrawableID.INVALID_DRAWABLE_ID) buildingID = d.getID()
                //oops, more than one building!
                else if (buildingID !== d.getID()) onlyTheOneBuildingIsSelectableAnyway = false
              } else if (d.isSelectable()) onlyTheOneBuildingIsSelectableAnyway = false

              if (!onlyTheOneBuildingIsSelectableAnyway) break
            }
            if (onlyTheOneBuildingIsSelectableAnyway) {
              addToGroup = false
              si.selectMineBuildings = true
            }
          }
        } else if (si.newCountEnemies > 0 && si.newCountCivilians > 0 && si.newCountFriends > 0) {
          // No go here
          break
        } else if (si.newCountEnemies === 1) {
          addToGroup = false
          si.selectEnemies = true
        } else if (si.newCountCivilians === 1) {
          addToGroup = false
          si.selectCivilians = true
        } else if (si.newCountFriends === 1) {
          addToGroup = false
          si.selectFriends = true
        }

        // If we're not going to select anything, just bail now.
        if (!(si.selectMine || si.selectEnemies || si.selectCivilians || si.selectFriends)) break

        // If we've made it here, its time to do some selecting.
        disp = GameMessageDisposition.DESTROY_MESSAGE

        // Whenever we manually select something, reset the last selected group.
        this.m_lastGroupSelGroup = -1

        if (TheInGameUI.isInPreferSelectionMode() && isPoint && areAllSelected(drawablesThatWillSelect)) {
          // If this was a point, shift was pressed and we already have that unit selected, then we
          // need to deselect those units.
          const newMsg = TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_REMOVE_FROM_SELECTED_GROUP)
          for (const draw of drawablesThatWillSelect) {
            if (!draw) continue

            const objToDeselect = draw.getObject()
            if (!objToDeselect) continue

            newMsg.appendObjectIDArgument(objToDeselect.getID())
            TheInGameUI.deselectDrawable(draw)
          }
        } else {
          if (!addToGroup) deselectAll()

          const newMsg = TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
          newMsg.appendBooleanArgument(!addToGroup)

          const localPlayer = G.ThePlayerList!.getLocalPlayer()!

          let newDrawablesSelected = 0
          for (const draw of drawablesThatWillSelect) {
            if (!draw) continue

            const obj = draw.getObject()
            if (!obj) continue

            // we're contained, and so we shouldn't be selectable.
            if (obj.getContainedBy() !== null) continue

            let drawToSelect: Drawable | null = null
            let objToAppend: ObjectID = ObjectID.INVALID_ID
            if (si.selectMine && obj.isLocallyControlled()) {
              if (!obj.isKindOf(KindOfType.KINDOF_STRUCTURE) || si.selectMineBuildings) {
                drawToSelect = draw
                objToAppend = obj.getID()
              }
            } else {
              const rel = localPlayer.getRelationship(obj.getTeam())
              if (si.selectEnemies && rel === Relationship.ENEMIES) {
                drawToSelect = draw
                objToAppend = obj.getID()
              } else if (si.selectCivilians && rel === Relationship.NEUTRAL) {
                drawToSelect = draw
                objToAppend = obj.getID()
              } else if (si.selectFriends && rel === Relationship.ALLIES) {
                drawToSelect = draw
                objToAppend = obj.getID()
              }
            }

            if (drawToSelect && objToAppend !== ObjectID.INVALID_ID) {
              newMsg.appendObjectIDArgument(objToAppend)
              TheInGameUI.selectDrawable(drawToSelect)
              ++newDrawablesSelected
            }
          }

          if (newDrawablesSelected > 1) localPlayer.getAcademyStats().recordDragSelection()
        }

        TheInGameUI.clearAttackMoveToMode()

        break
      }

      // Note that the raw left messages are only used to draw feedback now when
      // appropriate. All actual selection code takes place in
      // MSG_MOUSE_LEFT_CLICK & MSG_MOUSE_LEFT_DOUBLE_CLICK
      case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_DOWN:
        // cannot actually start area selection yet - have to wait for cursor to move a bit
        this.m_leftMouseButtonIsDown = true
        this.m_selectFeedbackAnchor.set(msg.getArgument(0).pixel)
        break

      // Note that the raw left messages are only used to draw feedback now when
      // appropriate. All actual selection code takes place in
      // MSG_MOUSE_LEFT_CLICK & MSG_MOUSE_LEFT_DOUBLE_CLICK
      case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_UP: {
        this.m_leftMouseButtonIsDown = false

        if (this.m_dragSelecting) {
          // Stop drag selecting now, thanks.
          this.m_dragSelecting = false

          G.TheTacticalView!.setMouseLock(false)
          TheInGameUI.setSelecting(false)
          TheInGameUI.endAreaSelectHint(null)

          // insert area selection message into stream
          const dragMsg = TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_AREA_SELECTION)

          const selectionRegion = new IRegion2D()
          buildRegion(this.m_selectFeedbackAnchor, msg.getArgument(0).pixel, selectionRegion)
          dragMsg.appendPixelRegionArgument(selectionRegion)
        } else {
          // left click behavior (not right drag)

          //Added support to cancel the GUI command without deselecting the unit(s) involved
          //when you right click.
          if (!TheInGameUI.getGUICommand() && !G.TheKeyboard!.isShift() && !G.TheKeyboard!.isCtrl() && !G.TheKeyboard!.isAlt()) {
            //No GUI command mode, so deselect everyone if we're in alternate mouse mode.
            if (G.TheWritableGlobalData!.m_useAlternateMouse && TheInGameUI.getPendingPlaceSourceObjectID() === ObjectID.INVALID_ID) {
              if (!TheInGameUI.getPreventLeftClickDeselectionInAlternateMouseModeForOneClick()) deselectAll()
              else {
                //Prevent deselection of unit if it just issued some type of UI order such as attack move, guard,
                //initiating construction of a new structure.
                TheInGameUI.setPreventLeftClickDeselectionInAlternateMouseModeForOneClick(false)
              }
            }
          }
        }

        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN:
        // There are three ways in which we can ignore this as a deselect:
        // 1) 2-D position on screen
        // 2) Time has exceeded the time which we allow for this to be a click.
        // 3) 3-D camera position has changed
        this.m_deselectFeedbackAnchor.set(msg.getArgument(0).pixel)
        this.m_lastClick = msg.getArgument(2).integer >>> 0
        G.TheTacticalView!.getPosition(this.m_deselectDownCameraPosition)

        break

      case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP: {
        const cameraPos = new Coord3D()

        G.TheTacticalView!.getPosition(cameraPos)
        cameraPos.sub(this.m_deselectDownCameraPosition)

        const pixel = msg.getArgument(0).pixel
        const currentTime = msg.getArgument(2).integer >>> 0

        const deltaX = (this.m_deselectFeedbackAnchor.x - pixel.x) | 0
        const deltaY = (this.m_deselectFeedbackAnchor.y - pixel.y) | 0

        let isClick = true
        if (Math.abs(deltaX) > G.TheMouse!.m_dragTolerance || Math.abs(deltaY) > G.TheMouse!.m_dragTolerance) isClick = false

        if (isClick && (currentTime - this.m_lastClick) >>> 0 > G.TheMouse!.m_dragToleranceMS) isClick = false

        if (isClick && cameraPos.length() > fround(G.TheMouse!.m_dragTolerance3D)) isClick = false

        // right click behavior (not right drag)
        if (isClick) {
          //Added support to cancel the GUI command without deselecting the unit(s) involved
          //when you right click.
          if (TheInGameUI.getGUICommand()) {
            //Cancel GUI command mode... don't deselect units.
            TheInGameUI.setGUICommand(null)

            //With a GUI command cancel, we want no other behavior.
            disp = GameMessageDisposition.DESTROY_MESSAGE
            TheInGameUI.setScrolling(false)
          } else {
            //No GUI command mode, so deselect everyone if we're in regular mouse mode.
            //In alternate mouse mode, right click still cancels building placement.
            if (!G.TheWritableGlobalData!.m_useAlternateMouse || TheInGameUI.getPendingPlaceSourceObjectID() !== ObjectID.INVALID_ID) deselectAll()
          }
        }

        break
      }

      case GameMessage_Type.MSG_META_CREATE_TEAM0:
      case GameMessage_Type.MSG_META_CREATE_TEAM1:
      case GameMessage_Type.MSG_META_CREATE_TEAM2:
      case GameMessage_Type.MSG_META_CREATE_TEAM3:
      case GameMessage_Type.MSG_META_CREATE_TEAM4:
      case GameMessage_Type.MSG_META_CREATE_TEAM5:
      case GameMessage_Type.MSG_META_CREATE_TEAM6:
      case GameMessage_Type.MSG_META_CREATE_TEAM7:
      case GameMessage_Type.MSG_META_CREATE_TEAM8:
      case GameMessage_Type.MSG_META_CREATE_TEAM9: {
        const group = t - GameMessage_Type.MSG_META_CREATE_TEAM0
        // Assign selected items to a group
        const newmsg = TheMessageStream.appendMessage_GameMessage_Type((GameMessage_Type.MSG_CREATE_TEAM0 + group) as GameMessage_Type)
        let drawable = G.TheGameClient!.getDrawableList()
        while (drawable !== null) {
          if (drawable.isSelected() && drawable.getObject() && drawable.getObject()!.isLocallyControlled()) newmsg.appendObjectIDArgument(drawable.getObject()!.getID())
          drawable = drawable.getNextDrawable()
        }
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_SELECT_TEAM0:
      case GameMessage_Type.MSG_META_SELECT_TEAM1:
      case GameMessage_Type.MSG_META_SELECT_TEAM2:
      case GameMessage_Type.MSG_META_SELECT_TEAM3:
      case GameMessage_Type.MSG_META_SELECT_TEAM4:
      case GameMessage_Type.MSG_META_SELECT_TEAM5:
      case GameMessage_Type.MSG_META_SELECT_TEAM6:
      case GameMessage_Type.MSG_META_SELECT_TEAM7:
      case GameMessage_Type.MSG_META_SELECT_TEAM8:
      case GameMessage_Type.MSG_META_SELECT_TEAM9: {
        const group = t - GameMessage_Type.MSG_META_SELECT_TEAM0
        const now = G.TheGameLogic!.getFrame()
        if (this.m_lastGroupSelTime === 0) this.m_lastGroupSelTime = now

        // check for double-press to jump view
        if ((now - this.m_lastGroupSelTime) >>> 0 < 20 && group === this.m_lastGroupSelGroup) lookAtHotkeySquad(group)
        else {
          TheInGameUI.deselectAllDrawables(false) //No need to post message because we're just creating a new group!

          // no need to send two messages for selecting the same group.
          TheMessageStream.appendMessage_GameMessage_Type((GameMessage_Type.MSG_SELECT_TEAM0 + group) as GameMessage_Type)
          const player = G.ThePlayerList!.getLocalPlayer()
          if (player) {
            const selectedSquad = player.getHotkeySquad(group)
            if (selectedSquad !== null) {
              const objlist = [...selectedSquad.getLiveObjects()]
              for (const obj of objlist) if (obj.getControllingPlayer() === player) TheInGameUI.selectDrawable(obj.getDrawable())
            }
          }
        }
        this.m_lastGroupSelTime = now
        this.m_lastGroupSelGroup = group
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_ADD_TEAM0:
      case GameMessage_Type.MSG_META_ADD_TEAM1:
      case GameMessage_Type.MSG_META_ADD_TEAM2:
      case GameMessage_Type.MSG_META_ADD_TEAM3:
      case GameMessage_Type.MSG_META_ADD_TEAM4:
      case GameMessage_Type.MSG_META_ADD_TEAM5:
      case GameMessage_Type.MSG_META_ADD_TEAM6:
      case GameMessage_Type.MSG_META_ADD_TEAM7:
      case GameMessage_Type.MSG_META_ADD_TEAM8:
      case GameMessage_Type.MSG_META_ADD_TEAM9: {
        const group = t - GameMessage_Type.MSG_META_ADD_TEAM0
        const now = G.TheGameLogic!.getFrame()
        if (this.m_lastGroupSelTime === 0) this.m_lastGroupSelTime = now

        // check for double-press to jump view
        if ((now - this.m_lastGroupSelTime) >>> 0 < 20 && group === this.m_lastGroupSelGroup) lookAtHotkeySquad(group)
        else {
          const draw = TheInGameUI.getFirstSelectedDrawable()
          if (draw && draw.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
            //Kris: Jan 12, 2005
            //Can't select other units if you have a structure selected. So deselect the structure to prevent
            //group force attack exploit.
            TheInGameUI.deselectAllDrawables()
          }

          // no need to send two messages for selecting the same group.
          TheMessageStream.appendMessage_GameMessage_Type((GameMessage_Type.MSG_ADD_TEAM0 + group) as GameMessage_Type)
          const player = G.ThePlayerList!.getLocalPlayer()
          if (player) {
            const selectedSquad = player.getHotkeySquad(group)
            if (selectedSquad !== null) {
              const objlist = [...selectedSquad.getLiveObjects()]
              for (const obj of objlist) TheInGameUI.selectDrawable(obj.getDrawable())
            }
          }
        }
        this.m_lastGroupSelTime = now
        this.m_lastGroupSelGroup = group
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_VIEW_TEAM0:
      case GameMessage_Type.MSG_META_VIEW_TEAM1:
      case GameMessage_Type.MSG_META_VIEW_TEAM2:
      case GameMessage_Type.MSG_META_VIEW_TEAM3:
      case GameMessage_Type.MSG_META_VIEW_TEAM4:
      case GameMessage_Type.MSG_META_VIEW_TEAM5:
      case GameMessage_Type.MSG_META_VIEW_TEAM6:
      case GameMessage_Type.MSG_META_VIEW_TEAM7:
      case GameMessage_Type.MSG_META_VIEW_TEAM8:
      case GameMessage_Type.MSG_META_VIEW_TEAM9: {
        const group = t - GameMessage_Type.MSG_META_VIEW_TEAM0
        // The C++ counts from 1 here, so team 0 cannot be viewed.
        if (group >= 1 && group <= 10) lookAtHotkeySquad(group)
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_OPTIONS:
        // stop drawing selection feedback, as we're going to ignore the selection.
        this.m_leftMouseButtonIsDown = false
        // let this message drop through, the commandXLat will show the options screen itself.
        break
    }

    return disp
  }

  //Added By Sadullah Nader
  //Added to fix the drag selection problem in control bar
  setDragSelecting(dragSelect: boolean): void { this.m_dragSelecting = dragSelect }
  //Added to turn of Left button down when left button goes up
  setLeftMouseButton(state: boolean): void { this.m_leftMouseButtonIsDown = state }
}

/** What translateGameMessage of the C++ writes out three times: if theres someone in the group, center the camera on them. */
function lookAtHotkeySquad(group: number): void {
  const player = G.ThePlayerList!.getLocalPlayer()
  if (player) {
    const selectedSquad = player.getHotkeySquad(group)
    if (selectedSquad !== null) {
      const objlist = selectedSquad.getLiveObjects()
      const numObjs = objlist.length
      if (numObjs > 0) G.TheTacticalView!.lookAt(objlist[numObjs - 1]!.getDrawable()!.getPosition())
    }
  }
}
