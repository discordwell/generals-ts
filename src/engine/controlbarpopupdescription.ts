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

// Translated to TypeScript and changed: ControlBarPopupDescription.cpp. The description of a button that comes up beside the control bar.

import {
  AnimateWindowManager, AnimTypes, CanMakeType, Clock, type CommandButton, ControlBar, type Energy, format, G, GadgetButtonGetData, GadgetStaticTextSetText, type GameWindow, GUICommandType,
  GWS_PUSH_BUTTON, GWS_STATIC_TEXT, GWS_USER_WINDOW, ICoord2D, KindOfType, MAX_BUILD_QUEUE_BUTTONS, mixin, NAMEKEY, type Object, type Player, ref, refTo, ScienceType, StaticNameKey,
  type ThingTemplate, type WindowLayout,
} from './all.ts'

export const ControlBarPopupDescriptionFile = {
  theAnimateWindowManager: null as AnimateWindowManager | null,
  prevWindow: null as GameWindow | null,
  useAnimation: false,
  isInitialized: false,
  beginWaitTime: 0,
  lastOffset: new ICoord2D(),
}
const file = ControlBarPopupDescriptionFile

const winNamekey = new StaticNameKey('ControlBar.wnd:BackgroundMarker')

export function ControlBarPopupDescriptionUpdateFunc(layout: WindowLayout | null, param: unknown): void {
  const bar = G.TheControlBar!
  if (G.TheScriptEngine!.isGameEnding()) bar.hideBuildTooltipLayout()

  if (file.theAnimateWindowManager && !bar.getShowBuildTooltipLayout() && !file.theAnimateWindowManager.isReversed()) file.theAnimateWindowManager.reverseAnimateWindow()
  else if (!bar.getShowBuildTooltipLayout() && (!G.TheWritableGlobalData!.m_animateWindows || !file.useAnimation)) bar.deleteBuildTooltipLayout()

  if (file.useAnimation && file.theAnimateWindowManager && G.TheWritableGlobalData!.m_animateWindows) {
    const wasFinished = file.theAnimateWindowManager.isFinished()
    file.theAnimateWindowManager.update()
    if (file.theAnimateWindowManager && file.theAnimateWindowManager.isFinished() && !wasFinished && file.theAnimateWindowManager.isReversed()) {
      file.theAnimateWindowManager.destroy()
      file.theAnimateWindowManager = null
      bar.deleteBuildTooltipLayout()
    }
  }
}

const fetch = (label: string): string => G.TheGameText!.fetch(label)

/** The prerequisites of a thing that the player lacks, as a line for the description, or nothing. */
function describeRequirements(thingTemplate: ThingTemplate, player: Player): string {
  let requires = ''
  let firstRequirement = true

  // ask each prerequisite to give us a list of the non satisfied prerequisites
  for (let i = 0; i < thingTemplate.getPrereqCount(); i++) {
    const requiresList = thingTemplate.getNthPrereq(i).getRequiresList(player)
    if (requiresList !== '') {
      // make sure to put in 'returns' to space things correctly
      if (firstRequirement) firstRequirement = false
      else requires += ', '
    }
    requires += requiresList
  }
  return requires === '' ? '' : format(fetch('CONTROLBAR:Requirements'), requires)
}

/** What the state of the selected object adds to the description of a button. */
function describeState(commandButton: CommandButton, selectedObject: Object, player: Player): string {
  const thingTemplate = commandButton.getThingTemplate()
  const upgradeTemplate = commandButton.getUpgradeTemplate()
  let descrip = ''

  //Special case: Append status of overcharge on China power plant.
  if (commandButton.getCommandType() === GUICommandType.GUI_COMMAND_TOGGLE_OVERCHARGE) {
    for (const bmi of selectedObject.getBehaviorModules()) {
      const obi = bmi.getOverchargeBehaviorInterface()
      if (obi) descrip += '\n' + fetch(obi.isOverchargeActive() ? 'TOOLTIP:TooltipNukeReactorOverChargeIsOn' : 'TOOLTIP:TooltipNukeReactorOverChargeIsOff')
    }
  }
  //Special case: When building units & buildings, the CanMakeType determines reasons for not being able to buy stuff.
  else if (thingTemplate) {
    switch (G.TheBuildAssistant!.canMakeUnit(selectedObject, thingTemplate)) {
      case CanMakeType.CANMAKE_NO_MONEY:
        return '\n\n' + fetch('TOOLTIP:TooltipNotEnoughMoneyToBuild')
      case CanMakeType.CANMAKE_QUEUE_FULL:
        return '\n\n' + fetch('TOOLTIP:TooltipCannotPurchaseBecauseQueueFull')
      case CanMakeType.CANMAKE_PARKING_PLACES_FULL:
        return '\n\n' + fetch('TOOLTIP:TooltipCannotBuildUnitBecauseParkingFull')
      case CanMakeType.CANMAKE_MAXED_OUT_FOR_PLAYER: {
        // As in the reference: Generals has no text of its own for buildings.
        const exists = ref(false)
        const text = thingTemplate.isKindOf(KindOfType.KINDOF_STRUCTURE) ? G.TheGameText!.fetch('TOOLTIP:TooltipCannotBuildBuildingBecauseMaximumNumber', exists) : ''
        return '\n\n' + (exists.value ? text : fetch('TOOLTIP:TooltipCannotBuildUnitBecauseMaximumNumber'))
      }
    }
  }
  //Special case: When building upgrades
  else if (upgradeTemplate && !player.hasUpgradeInProduction(upgradeTemplate)) {
    if (commandButton.getCommandType() === GUICommandType.GUI_COMMAND_PLAYER_UPGRADE || commandButton.getCommandType() === GUICommandType.GUI_COMMAND_OBJECT_UPGRADE) {
      const pui = selectedObject.getProductionUpdateInterface()
      if (pui && pui.getProductionCount() === MAX_BUILD_QUEUE_BUTTONS) return '\n\n' + fetch('TOOLTIP:TooltipCannotPurchaseBecauseQueueFull')
      if (!G.TheUpgradeCenter!.canAffordUpgrade(player, upgradeTemplate, false)) return '\n\n' + fetch('TOOLTIP:TooltipNotEnoughMoneyToBuild')
    }
  }
  return descrip
}

/** The functions of ControlBar that stand in ControlBarPopupDescription.cpp. */
export class ControlBar_PopupDescription {
  showBuildTooltipLayout(this: ControlBar, cmdButton: GameWindow | null): void {
    if (G.TheInGameUI!.areTooltipsDisabled() || G.TheScriptEngine!.isGameEnding()) return

    const animate = file.useAnimation && G.TheWritableGlobalData!.m_animateWindows
    let passedWaitTime = false
    if (file.prevWindow === cmdButton) {
      this.m_showBuildToolTipLayout = true
      if (!file.isInitialized && (file.beginWaitTime + cmdButton!.getTooltipDelay()) >>> 0 < Clock.timeGetTime()) passedWaitTime = true

      if (!passedWaitTime) return
    } else if (!this.m_buildToolTipLayout!.isHidden()) {
      if (animate) {
        if (!file.theAnimateWindowManager!.isReversed()) file.theAnimateWindowManager!.reverseAnimateWindow()
        return
      }
      this.m_buildToolTipLayout!.hide(true)
      file.prevWindow = null
      return
    }

    // will only get here the firsttime through the function through this window
    if (!passedWaitTime) {
      file.prevWindow = cmdButton
      file.beginWaitTime = Clock.timeGetTime()
      file.isInitialized = false
      return
    }
    file.isInitialized = true

    if (!cmdButton) return
    if (cmdButton.winGetStyle() & GWS_PUSH_BUTTON) {
      const commandButton = GadgetButtonGetData(cmdButton) as CommandButton | null

      if (!commandButton) return

      if (G.TheGameLogic!.isInReplayGame()) return

      if (G.TheInGameUI!.isQuitMenuVisible()) return

      if (G.TheDisconnectMenu && G.TheDisconnectMenu.isScreenVisible()) return

      this.m_showBuildToolTipLayout = true

      this.populateBuildTooltipLayout(commandButton)
    } else {
      // we're a generic window
      if (!(cmdButton.winGetStyle() & GWS_USER_WINDOW) && !(cmdButton.winGetStyle() & GWS_STATIC_TEXT)) return
      this.populateBuildTooltipLayout(null, cmdButton)
    }
    this.m_buildToolTipLayout!.hide(false)

    if (animate) {
      file.theAnimateWindowManager = new AnimateWindowManager()
      file.theAnimateWindowManager.reset()
      file.theAnimateWindowManager.registerGameWindow(this.m_buildToolTipLayout!.getFirstWindow(), AnimTypes.WIN_ANIMATION_SLIDE_RIGHT_FAST, true, 200)
    }
  }

  repopulateBuildTooltipLayout(this: ControlBar): void {
    // isHidden is asked in the reference only: the C++ shows the description of a button before its time.
    if (!file.prevWindow || !this.m_buildToolTipLayout || this.m_buildToolTipLayout.isHidden()) return
    if (!(file.prevWindow.winGetStyle() & GWS_PUSH_BUTTON)) return
    this.populateBuildTooltipLayout(GadgetButtonGetData(file.prevWindow) as CommandButton | null)
  }

  populateBuildTooltipLayout(this: ControlBar, commandButton: CommandButton | null, tooltipWin: GameWindow | null = null): void {
    if (!this.m_buildToolTipLayout) return

    const player = G.ThePlayerList!.getLocalPlayer()!
    const manager = G.TheWindowManager!
    const firstWindow = this.m_buildToolTipLayout.getFirstWindow()
    const name = ref('')
    const descrip = ref('')
    let cost = ''
    let fireScienceButton = false
    let costToBuild = 0
    if (commandButton) {
      const commandType = commandButton.getCommandType()
      const thingTemplate = commandButton.getThingTemplate()
      const upgradeTemplate = commandButton.getUpgradeTemplate()
      const playerUpgradeButton = commandType === GUICommandType.GUI_COMMAND_PLAYER_UPGRADE
      const objectUpgradeButton = commandType === GUICommandType.GUI_COMMAND_OBJECT_UPGRADE

      let st: ScienceType = ScienceType.SCIENCE_INVALID
      if (!playerUpgradeButton && !objectUpgradeButton) {
        const sciences = commandButton.getScienceVec()
        if (sciences.length > 1) {
          for (let j = 0; j < sciences.length; ++j) {
            st = sciences[j]!

            if (commandType !== GUICommandType.GUI_COMMAND_PURCHASE_SCIENCE) {
              //If we're not looking at a command button that purchases a science, then
              //it means we are looking at a command button that can USE the science. This
              //means we want to get the description for the previous science -- the one
              //we can use, not purchase!
              if (!player.hasScience(st) && j > 0) st = sciences[j - 1]!

              //Now that we got the science for the button that executes the science, we need
              //to generate a simpler help text!
              fireScienceButton = true

              break
            } else if (!player.hasScience(st)) {
              //Purchase science case. The first science we run into that we don't have, that's the
              //one we'll want to show!
              break
            }
          }
        } else if (sciences.length === 1) {
          st = sciences[0]!
          //Now that we got the science for the button that executes the science, we need
          //to generate a simpler help text!
          if (commandType !== GUICommandType.GUI_COMMAND_PURCHASE_SCIENCE) fireScienceButton = true
        }
      }

      if (commandButton.getDescriptionLabel() !== '') {
        descrip.value = fetch(commandButton.getDescriptionLabel())

        const draw = G.TheInGameUI!.getFirstSelectedDrawable()
        const selectedObject = draw ? draw.getObject() : null
        if (selectedObject) descrip.value += describeState(commandButton, selectedObject, player)
      }

      name.value = fetch(commandButton.getTextLabel())

      if (thingTemplate && commandType !== GUICommandType.GUI_COMMAND_PURCHASE_SCIENCE) {
        //We are either looking at building a unit or a structure that may or may not have any
        //prerequisites.

        //Format the cost only when we have to pay for it.
        costToBuild = thingTemplate.calcCostToBuild(player) >>> 0
        if (costToBuild > 0) cost = format(fetch('TOOLTIP:Cost'), costToBuild)

        const requires = describeRequirements(thingTemplate, player)
        if (requires !== '') {
          if (descrip.value !== '') descrip.value += '\n'
          descrip.value += requires
        }
      } else if (upgradeTemplate) {
        //We are looking at an upgrade purchase icon. Maybe we already purchased it?
        let hasUpgradeAlready = player.hasUpgradeComplete(upgradeTemplate)
        let hasConflictingUpgrade = false

        if (!hasUpgradeAlready) {
          //Check if the first selected object has the specified upgrade.
          const draw = G.TheInGameUI!.getFirstSelectedDrawable()
          const object = draw ? draw.getObject() : null
          if (object) {
            hasUpgradeAlready = object.hasUpgrade(upgradeTemplate)
            if (objectUpgradeButton) hasConflictingUpgrade = !object.affectedByUpgrade(upgradeTemplate)
          }
        }
        if (hasConflictingUpgrade && !hasUpgradeAlready) {
          descrip.value = fetch(commandButton.getConflictingLabel() !== '' ? commandButton.getConflictingLabel() : 'TOOLTIP:HasConflictingUpgradeDefault')
        } else if (hasUpgradeAlready && (playerUpgradeButton || objectUpgradeButton)) {
          //See if we can fetch the "already upgraded" text for this upgrade. If not.... use the default "fill me in".
          descrip.value = fetch(commandButton.getPurchasedLabel() !== '' ? commandButton.getPurchasedLabel() : 'TOOLTIP:AlreadyUpgradedDefault')
        } else if (!hasUpgradeAlready) {
          //Determine the cost of the upgrade.
          costToBuild = upgradeTemplate.calcCostToBuild(player) >>> 0
          if (costToBuild > 0) cost = format(fetch('TOOLTIP:Cost'), costToBuild)

          //Do we have a prerequisite science?
          if (commandButton.getScienceVec().some((science) => !player.hasScience(science))) {
            if (descrip.value !== '') descrip.value += '\n'
            descrip.value += format(fetch('CONTROLBAR:Requirements'), fetch('CONTROLBAR:GeneralsPromotion'))
          }
        }
      } else if (st !== ScienceType.SCIENCE_INVALID && !fireScienceButton) {
        G.TheScienceStore!.getNameAndDescription(st, name, descrip)

        costToBuild = G.TheScienceStore!.getSciencePurchaseCost(st) >>> 0
        if (costToBuild > 0) cost = format(fetch('TOOLTIP:ScienceCost'), costToBuild)

        if (thingTemplate) {
          const requires = describeRequirements(thingTemplate, player)
          if (requires !== '') {
            if (descrip.value !== '') descrip.value += '\n'
            descrip.value += requires
          }
        }
      }
    } else if (tooltipWin) {
      if (tooltipWin === manager.winGetWindowFromId(firstWindow, NAMEKEY('ControlBar.wnd:MoneyDisplay'))) {
        name.value = fetch('CONTROLBAR:Money')
        descrip.value = fetch('CONTROLBAR:MoneyDescription')
      } else if (tooltipWin === manager.winGetWindowFromId(firstWindow, NAMEKEY('ControlBar.wnd:PowerWindow'))) {
        name.value = fetch('CONTROLBAR:Power')
        const playerToDisplay = this.isObserverControlBarOn() ? this.getObserverLookAtPlayer() : player
        const energy: Energy | null = playerToDisplay && playerToDisplay.getEnergy()
        descrip.value = format(fetch('CONTROLBAR:PowerDescription'), energy ? energy.getProduction() : 0, energy ? energy.getConsumption() : 0)
      } else if (tooltipWin === manager.winGetWindowFromId(firstWindow, NAMEKEY('ControlBar.wnd:GeneralsExp'))) {
        name.value = fetch('CONTROLBAR:GeneralsExp')
        descrip.value = fetch('CONTROLBAR:GeneralsExpDescription')
      } else return
    }

    let win = manager.winGetWindowFromId(firstWindow, NAMEKEY('ControlBarPopupDescription.wnd:StaticTextName'))
    if (win) GadgetStaticTextSetText(win, name.value)
    win = manager.winGetWindowFromId(firstWindow, NAMEKEY('ControlBarPopupDescription.wnd:StaticTextCost'))
    if (win) {
      win.winHide(costToBuild <= 0)
      if (costToBuild > 0) GadgetStaticTextSetText(win, cost)
    }

    win = manager.winGetWindowFromId(firstWindow, NAMEKEY('ControlBarPopupDescription.wnd:StaticTextDescription'))
    if (win) {
      const { lastOffset } = file
      const size = new ICoord2D()
      const newSize = new ICoord2D()
      const pos = new ICoord2D()

      const tempDString = G.TheDisplayStringManager!.newDisplayString()!
      win.winGetSize(refTo(size, 'x'), refTo(size, 'y'))
      tempDString.setFont(win.winGetFont())
      tempDString.setWordWrap(size.x - 10)
      tempDString.setText(descrip.value)
      tempDString.getSize(refTo(newSize, 'x'), refTo(newSize, 'y'))
      G.TheDisplayStringManager!.freeDisplayString(tempDString)
      let diffSize = newSize.y - size.y
      const parent = firstWindow
      if (!parent) return

      parent.winGetSize(refTo(size, 'x'), refTo(size, 'y'))
      if (size.y + diffSize < 102) diffSize = 102 - size.y

      parent.winSetSize(size.x, size.y + diffSize)
      parent.winGetPosition(refTo(pos, 'x'), refTo(pos, 'y'))

      const marker = manager.winGetWindowFromId(null, winNamekey.key())
      if (!marker) return
      const basePos = new ICoord2D()
      this.getBackgroundMarkerPos(refTo(basePos, 'x'), refTo(basePos, 'y'))
      const curPos = new ICoord2D()
      marker.winGetScreenPosition(refTo(curPos, 'x'), refTo(curPos, 'y'))

      const offsetX = curPos.x - basePos.x
      const offsetY = curPos.y - basePos.y

      parent.winSetPosition(pos.x, pos.y - diffSize + (offsetY - lastOffset.y))

      lastOffset.x = offsetX
      lastOffset.y = offsetY

      win.winGetSize(refTo(size, 'x'), refTo(size, 'y'))
      win.winSetSize(size.x, size.y + diffSize)

      GadgetStaticTextSetText(win, descrip.value)
    }
    this.m_buildToolTipLayout.hide(false)
  }

  hideBuildTooltipLayout(this: ControlBar): void {
    if (file.theAnimateWindowManager && file.theAnimateWindowManager.isReversed()) return
    if (file.useAnimation && file.theAnimateWindowManager && G.TheWritableGlobalData!.m_animateWindows) file.theAnimateWindowManager.reverseAnimateWindow()
    else this.deleteBuildTooltipLayout()
  }

  deleteBuildTooltipLayout(this: ControlBar): void {
    this.m_showBuildToolTipLayout = false
    file.prevWindow = null
    this.m_buildToolTipLayout!.hide(true)
    file.theAnimateWindowManager?.destroy()
    file.theAnimateWindowManager = null
  }
}
mixin(ControlBar, ControlBar_PopupDescription)
