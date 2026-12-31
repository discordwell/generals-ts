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

// Translated to TypeScript and changed: SelectionInfo.h and SelectionInfo.cpp.

import {
  CommandOption, CommandSourceType, CommandTranslator_CommandEvaluateType, type ContainModuleInterface, DamageType, type Drawable, G, GameMessage_Type, KindOfMaskType, KindOfType,
  ObjectShroudStatus, ObjectStatusTypes, PickType, Relationship,
} from './all.ts'

/**
 * This structure gives you a rough idea about the counts of the kinds of guys in the
 * current selection, and in the selection that would be made.
 */
export class SelectionInfo {
  currentCountEnemies: number = 0
  currentCountCivilians: number = 0
  currentCountMine: number = 0
  currentCountMineInfantry: number = 0
  currentCountMineBuildings: number = 0
  currentCountFriends: number = 0
  newCountEnemies: number = 0
  newCountCivilians: number = 0
  newCountMine: number = 0
  newCountMineBuildings: number = 0
  newCountFriends: number = 0
  newCountGarrisonableBuildings: number = 0
  newCountCrates: number = 0
  selectEnemies: boolean = false
  selectCivilians: boolean = false
  selectMine: boolean = false
  selectMineBuildings: boolean = false
  selectFriends: boolean = false
}

export class PickDrawableStruct {
  /** List to fill with Drawables. This should be provided by the caller. */
  drawableListToFill: Drawable[] | null = null
  declare forceAttackMode: boolean
  /** Note, this is OR'd with the things we are attempting to select. */
  kindofsToMatch: KindOfMaskType = new KindOfMaskType()
  constructor() {
    this.forceAttackMode = G.TheInGameUI!.isInForceAttackMode()
    const pickType = getPickTypesForContext(this.forceAttackMode)
    translatePickTypesToKindof(pickType, this.kindofsToMatch)
    if (!this.forceAttackMode) this.kindofsToMatch.set(KindOfType.KINDOF_ALWAYS_SELECTABLE)
  }
}

/**
 * Given a list of currently selected things and a list of things that are currently under
 * the selection (pointer or drag), generate some useful information about each.
 */
export function contextCommandForNewSelection(
  currentlySelectedDrawables: readonly Drawable[] | null, newlySelectedDrawables: readonly Drawable[] | null, outSelectionInfo: SelectionInfo | null, selectionIsPoint: boolean,
): boolean {
  if (!(currentlySelectedDrawables && newlySelectedDrawables && outSelectionInfo)) return false

  const forceFire = G.TheInGameUI!.isInForceAttackMode()
  const forceMove = G.TheInGameUI!.isInForceMoveToMode()

  if (forceFire || forceMove) return false

  const localPlayer = G.ThePlayerList!.getLocalPlayer()!
  for (const it of currentlySelectedDrawables) {
    if (!it) continue

    const obj = it.getObject()
    if (!obj) continue

    if (obj.isLocallyControlled()) {
      ++outSelectionInfo.currentCountMine
      if (obj.isKindOf(KindOfType.KINDOF_INFANTRY)) ++outSelectionInfo.currentCountMineInfantry
      else if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) ++outSelectionInfo.currentCountMineBuildings
    } else {
      const rel = localPlayer.getRelationship(obj.getTeam())
      if (rel === Relationship.ALLIES) ++outSelectionInfo.currentCountFriends
      else if (rel === Relationship.ENEMIES) ++outSelectionInfo.currentCountEnemies
      else if (rel === Relationship.NEUTRAL) ++outSelectionInfo.currentCountCivilians
    }
  }

  let newMine: Drawable | null = null
  let newFriendly: Drawable | null = null
  let newEnemy: Drawable | null = null
  let newCivilian: Drawable | null = null

  for (const it of newlySelectedDrawables) {
    if (!it) continue

    const obj = it.getObject()
    if (!obj) continue

    if (G.TheActionManager!.canPlayerGarrison(localPlayer, obj, CommandSourceType.CMD_FROM_PLAYER)) ++outSelectionInfo.newCountGarrisonableBuildings
    if (obj.isKindOf(KindOfType.KINDOF_CRATE)) ++outSelectionInfo.newCountCrates

    if (obj.isLocallyControlled()) {
      ++outSelectionInfo.newCountMine
      newMine = it
      if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) ++outSelectionInfo.newCountMineBuildings
    } else {
      const rel = localPlayer.getRelationship(obj.getTeam())
      if (rel === Relationship.ALLIES) {
        newFriendly = it
        ++outSelectionInfo.newCountFriends
      } else if (rel === Relationship.ENEMIES) {
        newEnemy = it
        ++outSelectionInfo.newCountEnemies
      } else if (rel === Relationship.NEUTRAL) {
        newCivilian = it
        ++outSelectionInfo.newCountCivilians
      }
    }
  }

  // If we have an enemy selected, there are no context sensitive commands
  if (outSelectionInfo.currentCountEnemies > 0) return false

  if (outSelectionInfo.currentCountFriends > 0) return false

  if (outSelectionInfo.currentCountCivilians > 0) return false

  // context sensitive commands never apply when selecting in alternate mouse mode
  if (G.TheWritableGlobalData!.m_useAlternateMouse) return false

  if (outSelectionInfo.currentCountMine > 0) {
    if (outSelectionInfo.newCountEnemies > 0) {
      if (outSelectionInfo.newCountEnemies === 1 && selectionIsPoint) return hasContextCommand(newEnemy!)

      return selectionIsPoint
    }

    if (outSelectionInfo.newCountMine > 0) {
      if (outSelectionInfo.newCountMine === 1 && selectionIsPoint && !G.TheInGameUI!.isInPreferSelectionMode()) return hasContextCommand(newMine!)

      return false
    }

    if (outSelectionInfo.newCountFriends > 0) {
      if (outSelectionInfo.newCountFriends === 1 && selectionIsPoint) return hasContextCommand(newFriendly!)
      return false
    }

    if (outSelectionInfo.currentCountMineInfantry > 0 && outSelectionInfo.newCountGarrisonableBuildings === 1) return true

    if (outSelectionInfo.newCountCivilians > 0) {
      if (outSelectionInfo.newCountCivilians === 1 && selectionIsPoint) return hasContextCommand(newCivilian!)
      return false
    }

    if (outSelectionInfo.newCountCrates > 0) return outSelectionInfo.newCountCrates === 1 && selectionIsPoint
  }

  if (outSelectionInfo.currentCountMine === 0) return false

  return selectionIsPoint
}

/** What contextCommandForNewSelection of the C++ writes out four times. */
function hasContextCommand(draw: Drawable): boolean {
  return G.TheGameClient!.evaluateContextCommand(draw, draw.getPosition(), CommandTranslator_CommandEvaluateType.EVALUATE_ONLY) !== GameMessage_Type.MSG_INVALID
}

/** Returns ORed picktypes. */
export function getPickTypesForContext(forceAttackMode: boolean): number {
  let types: number = PickType.PICK_TYPE_SELECTABLE

  if (forceAttackMode) types |= PickType.PICK_TYPE_FORCEATTACKABLE

  //
  // if we have a gui context command that allows for a shrubbery target then we want to
  // pick that type too (generally shrubbery aren't pickable cause it would get in
  // the way with movement and general selection)
  //
  const command = G.TheInGameUI!.getGUICommand()

  if (command !== null) {
    if (command.getOptions() & CommandOption.ALLOW_MINE_TARGET) types |= PickType.PICK_TYPE_MINES

    if (command.getOptions() & CommandOption.ALLOW_SHRUBBERY_TARGET) types |= PickType.PICK_TYPE_SHRUBBERY
  } else types |= getPickTypesForCurrentSelection(forceAttackMode)

  return types
}

/** Returns ORed picktypes based on the current selection. */
export function getPickTypesForCurrentSelection(forceAttackMode: boolean): number {
  let retVal = 0
  if (!G.TheInGameUI!.areSelectedObjectsControllable()) return retVal

  const allSelectedDrawables = G.TheInGameUI!.getAllSelectedDrawables()

  for (const draw of allSelectedDrawables) {
    if (!draw) continue

    const obj = draw.getObject()
    if (!obj) continue

    if (obj.hasWeaponToDealDamageType(DamageType.DAMAGE_FLAME) && forceAttackMode) retVal |= PickType.PICK_TYPE_SHRUBBERY

    // For efficiency.
    if (retVal & (PickType.PICK_TYPE_MINES | PickType.PICK_TYPE_SHRUBBERY)) break
  }

  return retVal
}

/** expects ORed picktypes. */
export function translatePickTypesToKindof(pickTypes: number, outMask: KindOfMaskType): void {
  if (pickTypes & PickType.PICK_TYPE_SELECTABLE) outMask.set(KindOfType.KINDOF_SELECTABLE)

  if (pickTypes & PickType.PICK_TYPE_SHRUBBERY) outMask.set(KindOfType.KINDOF_SHRUBBERY)

  if (pickTypes & PickType.PICK_TYPE_MINES) outMask.set(KindOfType.KINDOF_MINE)

  if (pickTypes & PickType.PICK_TYPE_FORCEATTACKABLE) outMask.set(KindOfType.KINDOF_FORCEATTACKABLE)
}

/**
 * Given a drawable, add it to an stl list specified by userData.
 * Useful for iterateDrawablesInRegion.
 */
export function addDrawableToList(draw: Drawable, userData: PickDrawableStruct): boolean {
  const pds = userData

  if (!pds.drawableListToFill) return false

  if (!draw.getTemplate()!.isAnyKindOf(pds.kindofsToMatch)) return false

  if (!draw.isSelectable()) {
    const obj = draw.getObject()
    if (obj && obj.getContainedBy()) {
      //hmm, interesting... he is not selectable but he is contained
      // What we are after here is to propagate the selection the selection ti the container
      // if the cobtainer is non-enclosing... see also selectionxlat, in the left_click case

      const contain: ContainModuleInterface | null = obj.getContainedBy()!.getContain()
      const containDraw = obj.getContainedBy()!.getDrawable()
      if (contain && !contain.isEnclosingContainerFor(obj) && containDraw) return addDrawableToList(containDraw, userData)
    } else return false
  }

  //Kris: Aug 9, 2003!!! Wow, this bug has been around a LONG time!!
  //Basically, it was possible to drag select a single enemy/neutral unit even if you couldn't see it
  //including stealthed units.
  const obj = draw.getObject()
  if (obj) {
    const player = G.ThePlayerList!.getLocalPlayer()!
    const rel = player.getRelationship(obj.getTeam())
    if (rel === Relationship.NEUTRAL || rel === Relationship.ENEMIES) {
      if (obj.getShroudedStatus(player.getPlayerIndex()) >= ObjectShroudStatus.OBJECTSHROUD_FOGGED) return false

      //If stealthed, no way!
      if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED)) return false
    }
  }

  pds.drawableListToFill.push(draw)
  return true
}
