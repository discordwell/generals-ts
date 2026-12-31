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

// Translated to TypeScript and changed: ControlBarScheme.h and ControlBarScheme.cpp.

import {
  AnimTypeNames, compareNoCase, CONTROL_BAR_SCHEME_FOREGROUND_IMAGE_LAYERS, ControlBarSchemeAnimation_CB_ANIM_SLIDE_RIGHT, ControlBarStages, Coord2D, type FieldParse, G, GadgetButtonSetDisabledImage,
  GadgetButtonSetEnabledImage, GadgetButtonSetHiliteImage, GadgetButtonSetHiliteSelectedImage, GAME_COLOR_UNDEFINED, GameMakeColor, type GameWindow, ICoord2D, type Image, INI, INILoadType,
  INT_TO_REAL, MAX_CONTROL_BAR_SCHEME_IMAGE_LAYERS, NAMEKEY, type Player, type PlayerTemplate, REAL_TO_INT, ref, type TimeOfDay, toLower,
} from './all.ts'

const fround = Math.fround

/** Class that holds the images the control bar will draw */
export class ControlBarSchemeImage {
  m_name: string = ''
  m_position: ICoord2D = new ICoord2D()
  m_size: ICoord2D = new ICoord2D()
  m_image: Image | null = null
  /** layer means how deep the image will be drawn, it's a number between 0-5 with 0 being on top. 0-2 are the foreground, 3-5 the background. */
  m_layer: number = 0

  destroy(): void { this.m_image = null }
}

/** Class that will hold the information needed for the animations */
export class ControlBarSchemeAnimation {
  m_name: string = ''
  m_animType: number = 0
  m_animImage: ControlBarSchemeImage | null = null
  m_animDuration: number = 0
  m_finalPos: ICoord2D = new ICoord2D()
  m_startPos: ICoord2D = new ICoord2D()
  m_currentFrame: number = 0

  destroy(): void { this.m_animImage = null }
  getCurrentFrame(): number { return this.m_currentFrame }
  setCurrentFrame(currentFrame: number): void { this.m_currentFrame = currentFrame }
  /** Not a copy as in the C++: who changes it hands it back. */
  getStartPos(): ICoord2D { return this.m_startPos }
  setStartPos(startPos: ICoord2D): void { this.m_startPos.set(startPos) }
}

/** What ControlBarScheme::init does with each of the windows that it moves. COMMAND_BAR_SIZE_OFFSET is 0. */
function place(win: GameWindow, ul: ICoord2D, lr: ICoord2D, resMultiplier: Coord2D): void {
  let x: number, y: number
  const parent = win.winGetParent()
  if (parent) {
    const parX = ref(0)
    const parY = ref(0)
    parent.winGetScreenPosition(parX, parY)
    x = REAL_TO_INT(fround(fround(fround(ul.x) * resMultiplier.x) - fround(parX.value)))
    y = REAL_TO_INT(fround(fround(fround(ul.y) * resMultiplier.y) - fround(parY.value)))
  } else {
    x = REAL_TO_INT(fround(fround(ul.x) * resMultiplier.x))
    y = REAL_TO_INT(fround(fround(ul.y) * resMultiplier.y))
  }
  win.winSetPosition(x, y)
  win.winSetSize(REAL_TO_INT(fround(fround(lr.x - ul.x) * resMultiplier.x)), REAL_TO_INT(fround(fround(lr.y - ul.y) * resMultiplier.y)))
}

/** Class that each scheme will have.  Contains all information about that scheme */
export class ControlBarScheme {
  m_name: string = ''
  m_ScreenCreationRes: ICoord2D = new ICoord2D()
  m_side: string = ''
  m_buttonQueueImage: Image | null = null
  m_rightHUDImage: Image | null = null
  m_buildUpClockColor: number = GameMakeColor(0, 0, 0, 100)
  m_borderBuildColor: number = GAME_COLOR_UNDEFINED
  m_borderActionColor: number = GAME_COLOR_UNDEFINED
  m_borderUpgradeColor: number = GAME_COLOR_UNDEFINED
  m_borderSystemColor: number = GAME_COLOR_UNDEFINED
  m_commandBarBorderColor: number = 0
  m_optionsButtonEnable: Image | null = null
  m_optionsButtonHightlited: Image | null = null
  m_optionsButtonPushed: Image | null = null
  m_optionsButtonDisabled: Image | null = null
  m_idleWorkerButtonEnable: Image | null = null
  m_idleWorkerButtonHightlited: Image | null = null
  m_idleWorkerButtonPushed: Image | null = null
  m_idleWorkerButtonDisabled: Image | null = null
  m_buddyButtonEnable: Image | null = null
  m_buddyButtonHightlited: Image | null = null
  m_buddyButtonPushed: Image | null = null
  m_buddyButtonDisabled: Image | null = null
  m_beaconButtonEnable: Image | null = null
  m_beaconButtonHightlited: Image | null = null
  m_beaconButtonPushed: Image | null = null
  m_beaconButtonDisabled: Image | null = null
  m_genBarButtonIn: Image | null = null
  m_genBarButtonOn: Image | null = null
  m_toggleButtonUpIn: Image | null = null
  m_toggleButtonUpOn: Image | null = null
  m_toggleButtonUpPushed: Image | null = null
  m_toggleButtonDownIn: Image | null = null
  m_toggleButtonDownOn: Image | null = null
  m_toggleButtonDownPushed: Image | null = null
  m_generalButtonEnable: Image | null = null
  m_generalButtonHightlited: Image | null = null
  m_generalButtonPushed: Image | null = null
  m_generalButtonDisabled: Image | null = null
  m_uAttackButtonEnable: Image | null = null
  m_uAttackButtonHightlited: Image | null = null
  m_uAttackButtonPushed: Image | null = null
  m_minMaxButtonEnable: Image | null = null
  m_minMaxButtonHightlited: Image | null = null
  m_minMaxButtonPushed: Image | null = null
  m_genArrow: Image | null = null
  m_moneyUL: ICoord2D = new ICoord2D()
  m_moneyLR: ICoord2D = new ICoord2D()
  m_minMaxUL: ICoord2D = new ICoord2D()
  m_minMaxLR: ICoord2D = new ICoord2D()
  m_generalUL: ICoord2D = new ICoord2D()
  m_generalLR: ICoord2D = new ICoord2D()
  m_uAttackUL: ICoord2D = new ICoord2D()
  m_uAttackLR: ICoord2D = new ICoord2D()
  m_optionsUL: ICoord2D = new ICoord2D()
  m_optionsLR: ICoord2D = new ICoord2D()
  m_workerUL: ICoord2D = new ICoord2D()
  m_workerLR: ICoord2D = new ICoord2D()
  m_chatUL: ICoord2D = new ICoord2D()
  m_chatLR: ICoord2D = new ICoord2D()
  m_beaconUL: ICoord2D = new ICoord2D()
  m_beaconLR: ICoord2D = new ICoord2D()
  m_powerBarUL: ICoord2D = new ICoord2D()
  m_powerBarLR: ICoord2D = new ICoord2D()
  m_expBarForeground: Image | null = null
  m_commandMarkerImage: Image | null = null
  m_powerPurchaseImage: Image | null = null
  m_layer: ControlBarSchemeImage[][] = Array.from({ length: MAX_CONTROL_BAR_SCHEME_IMAGE_LAYERS }, () => [])
  m_animations: ControlBarSchemeAnimation[] = []

  destroy(): void { this.reset() }

  init(): void {
    if (G.TheControlBar) {
      G.TheControlBar.switchControlBarStage(ControlBarStages.CONTROL_BAR_STAGE_DEFAULT)
      G.TheControlBar.updateBuildQueueDisabledImages(this.m_buttonQueueImage)
      G.TheControlBar.updateRightHUDImage(this.m_rightHUDImage)
      G.TheControlBar.updateBuildUpClockColor(this.m_buildUpClockColor)
      G.TheControlBar.updateCommanBarBorderColors(this.m_borderBuildColor, this.m_borderActionColor, this.m_borderUpgradeColor, this.m_borderSystemColor)
      G.TheControlBar.updateBorderColor(this.m_commandBarBorderColor)
      G.TheControlBar.updateSlotExitImage(this.m_commandMarkerImage)
      G.TheControlBar.updateUpDownImages(
        this.m_toggleButtonUpIn, this.m_toggleButtonUpOn, this.m_toggleButtonUpPushed, this.m_toggleButtonDownIn, this.m_toggleButtonDownOn, this.m_toggleButtonDownPushed,
        this.m_generalButtonEnable, this.m_generalButtonHightlited,
      )
      G.TheControlBar.setArrowImage(this.m_genArrow)
    }
    const manager = G.TheWindowManager!
    const resMultiplier = new Coord2D()
    resMultiplier.x = fround(fround(G.TheDisplay!.getWidth()) / INT_TO_REAL(this.m_ScreenCreationRes.x))
    resMultiplier.y = fround(fround(G.TheDisplay!.getHeight()) / INT_TO_REAL(this.m_ScreenCreationRes.y))

    let win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:PopupCommunicator'))
    if (win) {
      GadgetButtonSetEnabledImage(win, this.m_buddyButtonEnable)
      GadgetButtonSetHiliteImage(win, this.m_buddyButtonHightlited)
      GadgetButtonSetHiliteSelectedImage(win, this.m_buddyButtonPushed)
      GadgetButtonSetDisabledImage(win, this.m_buddyButtonDisabled)
      place(win, this.m_chatUL, this.m_chatLR, resMultiplier)
    }
    win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ButtonIdleWorker'))
    if (win) {
      GadgetButtonSetEnabledImage(win, this.m_idleWorkerButtonEnable)
      GadgetButtonSetHiliteImage(win, this.m_idleWorkerButtonHightlited)
      GadgetButtonSetHiliteSelectedImage(win, this.m_idleWorkerButtonPushed)
      GadgetButtonSetDisabledImage(win, this.m_idleWorkerButtonDisabled)
      place(win, this.m_workerUL, this.m_workerLR, resMultiplier)
    }
    win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ExpBarForeground'))
    if (win) win.winSetEnabledImage(0, this.m_expBarForeground)
    win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ButtonOptions'))
    if (win) {
      GadgetButtonSetEnabledImage(win, this.m_optionsButtonEnable)
      GadgetButtonSetHiliteImage(win, this.m_optionsButtonHightlited)
      GadgetButtonSetHiliteSelectedImage(win, this.m_optionsButtonPushed)
      GadgetButtonSetDisabledImage(win, this.m_optionsButtonDisabled)
      place(win, this.m_optionsUL, this.m_optionsLR, resMultiplier)
    }
    win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ButtonPlaceBeacon'))
    if (win) {
      GadgetButtonSetEnabledImage(win, this.m_beaconButtonEnable)
      GadgetButtonSetHiliteImage(win, this.m_beaconButtonHightlited)
      GadgetButtonSetHiliteSelectedImage(win, this.m_beaconButtonPushed)
      GadgetButtonSetDisabledImage(win, this.m_beaconButtonDisabled)
      place(win, this.m_beaconUL, this.m_beaconLR, resMultiplier)
    }

    win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:MoneyDisplay'))
    if (win) place(win, this.m_moneyUL, this.m_moneyLR, resMultiplier)

    win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:PowerWindow'))
    if (win) place(win, this.m_powerBarUL, this.m_powerBarLR, resMultiplier)

    win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ButtonGeneral'))
    if (win) {
      GadgetButtonSetEnabledImage(win, this.m_generalButtonEnable)
      GadgetButtonSetHiliteImage(win, this.m_generalButtonHightlited)
      GadgetButtonSetHiliteSelectedImage(win, this.m_generalButtonPushed)
      GadgetButtonSetDisabledImage(win, this.m_generalButtonDisabled)
      place(win, this.m_generalUL, this.m_generalLR, resMultiplier)
    }

    win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ButtonLarge'))
    // The images are set above
    if (win) place(win, this.m_minMaxUL, this.m_minMaxLR, resMultiplier)

    win = manager.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:WinUAttack'))
    if (win) {
      win.winSetEnabledImage(0, this.m_uAttackButtonEnable)
      win.winSetDisabledImage(0, this.m_uAttackButtonHightlited)
      place(win, this.m_uAttackUL, this.m_uAttackLR, resMultiplier)
    }

    win = manager.winGetWindowFromId(null, NAMEKEY('GeneralsExpPoints.wnd:GenExpParent'))
    if (win) {
      win.winSetEnabledImage(0, this.m_powerPurchaseImage)
      if (this.m_powerPurchaseImage) {
        win.winSetSize(
          REAL_TO_INT(fround(fround(this.m_powerPurchaseImage.getImageWidth()) * resMultiplier.x)),
          REAL_TO_INT(fround(fround(this.m_powerPurchaseImage.getImageHeight()) * resMultiplier.y)),
        )
      }
    }
  }

  update(): void {
    for (const anim of this.m_animations) this.updateAnim(anim)
  }

  private drawLayers(first: number, last: number, multi: Coord2D, offset: ICoord2D): void {
    for (let i = first; i >= last; i--) {
      for (const { m_image, m_position, m_size } of this.m_layer[i]!) {
        // if we don't have an image, don't try to draw it
        if (!m_image) continue

        // draw it
        G.TheDisplay!.drawImage(
          m_image,
          REAL_TO_INT(fround(fround(m_position.x * multi.x) + offset.x)),
          REAL_TO_INT(fround(fround(m_position.y * multi.y) + offset.y)),
          REAL_TO_INT(fround(fround(((m_position.x + m_size.x) | 0) * multi.x) + offset.x)),
          REAL_TO_INT(fround(fround(((m_position.y + m_size.y) | 0) * multi.y) + offset.y)),
        )
      }
    }
  }

  drawForeground(multi: Coord2D, offset: ICoord2D): void { this.drawLayers(CONTROL_BAR_SCHEME_FOREGROUND_IMAGE_LAYERS - 1, 0, multi, offset) }
  drawBackground(multi: Coord2D, offset: ICoord2D): void { this.drawLayers(MAX_CONTROL_BAR_SCHEME_IMAGE_LAYERS - 1, CONTROL_BAR_SCHEME_FOREGROUND_IMAGE_LAYERS, multi, offset) }

  /** The images and places of the buttons for the general, the attack and the size, and all colours, stay as they are. */
  reset(): void {
    for (const layer of this.m_layer) {
      for (const im of layer) im.destroy()
      layer.length = 0
    }

    for (const anim of this.m_animations) anim.destroy()
    this.m_animations.length = 0

    this.m_name = ''
    this.m_ScreenCreationRes.x = this.m_ScreenCreationRes.y = 0
    this.m_side = ''
    this.m_buttonQueueImage = null
    this.m_rightHUDImage = null
    this.m_optionsButtonEnable = null
    this.m_optionsButtonHightlited = null
    this.m_optionsButtonPushed = null
    this.m_optionsButtonDisabled = null
    this.m_idleWorkerButtonEnable = null
    this.m_idleWorkerButtonHightlited = null
    this.m_idleWorkerButtonPushed = null
    this.m_idleWorkerButtonDisabled = null
    this.m_buddyButtonEnable = null
    this.m_buddyButtonHightlited = null
    this.m_buddyButtonPushed = null
    this.m_buddyButtonDisabled = null
    this.m_beaconButtonEnable = null
    this.m_beaconButtonHightlited = null
    this.m_beaconButtonPushed = null
    this.m_beaconButtonDisabled = null
    this.m_genBarButtonIn = null
    this.m_genBarButtonOn = null
    this.m_toggleButtonUpIn = null
    this.m_toggleButtonUpOn = null
    this.m_toggleButtonUpPushed = null
    this.m_toggleButtonDownIn = null
    this.m_toggleButtonDownOn = null
    this.m_toggleButtonDownPushed = null
    this.m_commandMarkerImage = null
    this.m_expBarForeground = null
    this.m_powerPurchaseImage = null
  }

  /** Add an animation to the animation list */
  addAnimation(schemeAnim: ControlBarSchemeAnimation | null): void {
    if (!schemeAnim) return
    this.m_animations.push(schemeAnim)
  }

  /** Add an image to the proper layer list */
  addImage(schemeImage: ControlBarSchemeImage | null): void {
    if (!schemeImage) return

    if (schemeImage.m_layer < 0 || schemeImage.m_layer >= MAX_CONTROL_BAR_SCHEME_IMAGE_LAYERS) {
      // bring the foobar to the front so we make it obvious that something's wrong
      schemeImage.m_layer = 0
    }

    this.m_layer[schemeImage.m_layer]!.push(schemeImage)
  }

  /** Update the position of the image that's animating */
  updateAnim(anim: ControlBarSchemeAnimation): void {
    switch (anim.m_animType) {
      case ControlBarSchemeAnimation_CB_ANIM_SLIDE_RIGHT:
        animSlideRight(anim)
        break
    }
  }
}

export class ControlBarSchemeManager {
  static m_controlBarSchemeFieldParseTable: readonly FieldParse<ControlBarScheme>[] = [
    ['ImagePart', ControlBarSchemeManager.parseImagePart, null, 0],
    ['AnimatingPart', ControlBarSchemeManager.parseAnimatingPart, null, 0],
    ['ScreenCreationRes', INI.parseICoord2D, null, 'm_ScreenCreationRes'],
    ['Side', INI.parseAsciiString, null, 'm_side'],
    ['QueueButtonImage', INI.parseMappedImage, null, 'm_buttonQueueImage'],
    ['RightHUDImage', INI.parseMappedImage, null, 'm_rightHUDImage'],
    ['BuildUpClockColor', INI.parseColorInt, null, 'm_buildUpClockColor'],
    ['ButtonBorderBuildColor', INI.parseColorInt, null, 'm_borderBuildColor'],
    ['CommandBarBorderColor', INI.parseColorInt, null, 'm_commandBarBorderColor'],
    ['ButtonBorderActionColor', INI.parseColorInt, null, 'm_borderActionColor'],
    ['ButtonBorderUpgradeColor', INI.parseColorInt, null, 'm_borderUpgradeColor'],
    ['ButtonBorderSystemColor', INI.parseColorInt, null, 'm_borderSystemColor'],
    ['OptionsButtonEnable', INI.parseMappedImage, null, 'm_optionsButtonEnable'],
    ['OptionsButtonHightlited', INI.parseMappedImage, null, 'm_optionsButtonHightlited'],
    ['OptionsButtonPushed', INI.parseMappedImage, null, 'm_optionsButtonPushed'],
    ['OptionsButtonDisabled', INI.parseMappedImage, null, 'm_optionsButtonDisabled'],
    ['IdleWorkerButtonEnable', INI.parseMappedImage, null, 'm_idleWorkerButtonEnable'],
    ['IdleWorkerButtonHightlited', INI.parseMappedImage, null, 'm_idleWorkerButtonHightlited'],
    ['IdleWorkerButtonPushed', INI.parseMappedImage, null, 'm_idleWorkerButtonPushed'],
    ['IdleWorkerButtonDisabled', INI.parseMappedImage, null, 'm_idleWorkerButtonDisabled'],
    ['BuddyButtonEnable', INI.parseMappedImage, null, 'm_buddyButtonEnable'],
    ['BuddyButtonHightlited', INI.parseMappedImage, null, 'm_buddyButtonHightlited'],
    ['BuddyButtonPushed', INI.parseMappedImage, null, 'm_buddyButtonPushed'],
    ['BuddyButtonDisabled', INI.parseMappedImage, null, 'm_buddyButtonDisabled'],
    ['BeaconButtonEnable', INI.parseMappedImage, null, 'm_beaconButtonEnable'],
    ['BeaconButtonHightlited', INI.parseMappedImage, null, 'm_beaconButtonHightlited'],
    ['BeaconButtonPushed', INI.parseMappedImage, null, 'm_beaconButtonPushed'],
    ['BeaconButtonDisabled', INI.parseMappedImage, null, 'm_beaconButtonDisabled'],
    ['GenBarButtonIn', INI.parseMappedImage, null, 'm_genBarButtonIn'],
    ['GenBarButtonOn', INI.parseMappedImage, null, 'm_genBarButtonOn'],
    ['ToggleButtonUpIn', INI.parseMappedImage, null, 'm_toggleButtonUpIn'],
    ['ToggleButtonUpOn', INI.parseMappedImage, null, 'm_toggleButtonUpOn'],
    ['ToggleButtonUpPushed', INI.parseMappedImage, null, 'm_toggleButtonUpPushed'],
    ['ToggleButtonDownIn', INI.parseMappedImage, null, 'm_toggleButtonDownIn'],
    ['ToggleButtonDownOn', INI.parseMappedImage, null, 'm_toggleButtonDownOn'],
    ['ToggleButtonDownPushed', INI.parseMappedImage, null, 'm_toggleButtonDownPushed'],
    ['GeneralButtonEnable', INI.parseMappedImage, null, 'm_generalButtonEnable'],
    ['GeneralButtonHightlited', INI.parseMappedImage, null, 'm_generalButtonHightlited'],
    ['GeneralButtonPushed', INI.parseMappedImage, null, 'm_generalButtonPushed'],
    ['GeneralButtonDisabled', INI.parseMappedImage, null, 'm_generalButtonDisabled'],
    ['UAttackButtonEnable', INI.parseMappedImage, null, 'm_uAttackButtonEnable'],
    ['UAttackButtonHightlited', INI.parseMappedImage, null, 'm_uAttackButtonHightlited'],
    ['UAttackButtonPushed', INI.parseMappedImage, null, 'm_uAttackButtonPushed'],
    ['GenArrow', INI.parseMappedImage, null, 'm_genArrow'],
    ['MinMaxButtonEnable', INI.parseMappedImage, null, 'm_minMaxButtonEnable'],
    ['MinMaxButtonHightlited', INI.parseMappedImage, null, 'm_minMaxButtonHightlited'],
    ['MinMaxButtonPushed', INI.parseMappedImage, null, 'm_minMaxButtonPushed'],
    ['MinMaxUL', INI.parseICoord2D, null, 'm_minMaxUL'],
    ['MinMaxLR', INI.parseICoord2D, null, 'm_minMaxLR'],
    ['GeneralUL', INI.parseICoord2D, null, 'm_generalUL'],
    ['GeneralLR', INI.parseICoord2D, null, 'm_generalLR'],
    ['UAttackUL', INI.parseICoord2D, null, 'm_uAttackUL'],
    ['UAttackLR', INI.parseICoord2D, null, 'm_uAttackLR'],
    ['OptionsUL', INI.parseICoord2D, null, 'm_optionsUL'],
    ['OptionsLR', INI.parseICoord2D, null, 'm_optionsLR'],
    ['WorkerUL', INI.parseICoord2D, null, 'm_workerUL'],
    ['WorkerLR', INI.parseICoord2D, null, 'm_workerLR'],
    ['ChatUL', INI.parseICoord2D, null, 'm_chatUL'],
    ['ChatLR', INI.parseICoord2D, null, 'm_chatLR'],
    ['BeaconUL', INI.parseICoord2D, null, 'm_beaconUL'],
    ['BeaconLR', INI.parseICoord2D, null, 'm_beaconLR'],
    ['PowerBarUL', INI.parseICoord2D, null, 'm_powerBarUL'],
    ['PowerBarLR', INI.parseICoord2D, null, 'm_powerBarLR'],
    ['MoneyUL', INI.parseICoord2D, null, 'm_moneyUL'],
    ['MoneyLR', INI.parseICoord2D, null, 'm_moneyLR'],
    ['CommandMarkerImage', INI.parseMappedImage, null, 'm_commandMarkerImage'],
    ['ExpBarForegroundImage', INI.parseMappedImage, null, 'm_expBarForeground'],
    ['PowerPurchaseImage', INI.parseMappedImage, null, 'm_powerPurchaseImage'],
    [null, null, null, 0],
  ]

  /** the current scheme that everythings using */
  m_currentScheme: ControlBarScheme | null = null
  m_multiplyer: Coord2D = new Coord2D(1, 1)
  m_schemeList: ControlBarScheme[] = []

  destroy(): void {
    for (const CBScheme of this.m_schemeList) CBScheme.destroy()
    this.m_schemeList.length = 0
    this.m_currentScheme = null
  }

  init(): void {
    const ini = new INI()
    // Read from INI all the ControlBarSchemes
    ini.load('Data\\INI\\Default\\ControlBarScheme.ini', INILoadType.INI_LOAD_OVERWRITE, null)
    ini.load('Data\\INI\\ControlBarScheme.ini', INILoadType.INI_LOAD_OVERWRITE, null)
  }

  /** Update calls all the animation update calls for the */
  update(): void {
    if (this.m_currentScheme) this.m_currentScheme.update()
  }

  drawForeground(offset: ICoord2D): void { this.m_currentScheme?.drawForeground(this.m_multiplyer, offset) }
  drawBackground(offset: ICoord2D): void { this.m_currentScheme?.drawBackground(this.m_multiplyer, offset) }

  setControlBarSchemeByPlayer(p: Player | null): void {
    const communicatorButton = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:PopupCommunicator'))
    if (communicatorButton && G.TheControlBar) {
      if (G.TheRecorder!.isMultiplayer()) G.TheControlBar.setControlCommand(communicatorButton, G.TheControlBar.findCommandButton('NonCommand_Communicator'))
      else G.TheControlBar.setControlCommand(communicatorButton, G.TheControlBar.findCommandButton('NonCommand_BriefingHistory'))
    }

    if (!p) return
    this.setControlBarSchemeBySide(p.getSide())
  }

  setControlBarSchemeByPlayerTemplate(pt: PlayerTemplate | null, useSmall = false): void {
    if (!pt) return
    let side = pt.getSide()
    if (useSmall) side += 'Small'
    this.setControlBarSchemeBySide(side)
  }

  /** The end of both functions above, which the C++ has twice. */
  private setControlBarSchemeBySide(side: string): void {
    if (this.m_currentScheme && this.m_currentScheme.m_side === side) {
      this.m_currentScheme.init()
      return
    }

    // if we don't have a side, set it to Observer shell
    if (side === '') side = 'Observer'
    let tempScheme: ControlBarScheme | null = null

    // iterate through the list and return the scheme that we're looking for
    for (const CBScheme of this.m_schemeList) {
      // find the scheme that best matches our resolution
      if (compareNoCase(CBScheme.m_side, side) === 0) {
        if (!tempScheme || tempScheme.m_ScreenCreationRes.x < CBScheme.m_ScreenCreationRes.x) tempScheme = CBScheme
      }
    }

    if (tempScheme) {
      // setup the multiplyer value
      this.m_multiplyer.x = fround(fround(G.TheDisplay!.getWidth()) / fround(tempScheme.m_ScreenCreationRes.x))
      this.m_multiplyer.y = fround(fround(G.TheDisplay!.getHeight()) / fround(tempScheme.m_ScreenCreationRes.y))
      this.m_currentScheme = tempScheme
    } else {
      // well, we couldn't find
      this.m_currentScheme = this.findControlBarScheme('Default')
    }
    if (this.m_currentScheme) this.m_currentScheme.init()
  }

  /**
   * only recommended to use if you know what you're doing, cause you could actually load in
   * a control bar built for 16x12 into an 8x6 screen which would use a lot more memory then it should
   */
  setControlBarScheme(schemeName: string): void {
    const tempScheme = this.findControlBarScheme(schemeName)
    if (tempScheme) {
      // setup the multiplyer value. A fault of the C++: it divides whole numbers here, and cuts off.
      this.m_multiplyer.x = fround(Math.trunc(G.TheDisplay!.getWidth() / tempScheme.m_ScreenCreationRes.x))
      this.m_multiplyer.y = fround(Math.trunc(G.TheDisplay!.getHeight() / tempScheme.m_ScreenCreationRes.y))
      this.m_currentScheme = tempScheme
    } else this.m_currentScheme = null
    if (this.m_currentScheme) this.m_currentScheme.init()
  }

  getFieldParse(): readonly FieldParse<ControlBarScheme>[] { return ControlBarSchemeManager.m_controlBarSchemeFieldParseTable }

  /** Parse the Image Part of the command bar */
  static parseImagePart(ini: INI, instance: ControlBarScheme, store: unknown, userData: unknown): void {
    const schemeImage = new ControlBarSchemeImage()
    ini.initFromINI(schemeImage, imagePartFieldParse)
    instance.addImage(schemeImage)
  }

  /** each animation part contains and image, parse it */
  static parseAnimatingPartImage(ini: INI, instance: ControlBarSchemeAnimation, store: unknown, userData: unknown): void {
    const schemeImage = new ControlBarSchemeImage()
    ini.initFromINI(schemeImage, imagePartFieldParse)
    instance.m_animImage = schemeImage
  }

  /** parse the animating part of the control bar scheme */
  static parseAnimatingPart(ini: INI, instance: ControlBarScheme, store: unknown, userData: unknown): void {
    const schemeAnim = new ControlBarSchemeAnimation()
    ini.initFromINI(schemeAnim, animatingPartFieldParse)
    instance.addAnimation(schemeAnim)
    instance.addImage(schemeAnim.m_animImage)
  }

  /** Find a scheme based on name */
  findControlBarScheme(name: string): ControlBarScheme | null {
    name = toLower(name)

    // iterate through the list and return the scheme that we're looking for
    for (const CBScheme of this.m_schemeList) if (compareNoCase(CBScheme.m_name, name) === 0) return CBScheme
    return null
  }

  /** Create a new control bar and return it.  Link it into our control bar list */
  newControlBarScheme(name: string): ControlBarScheme | null {
    let cbScheme = this.findControlBarScheme(name)
    if (cbScheme) {
      cbScheme.reset()
      cbScheme.m_name = toLower(name)
      return cbScheme
    }

    cbScheme = new ControlBarScheme()

    if (name === '') return null

    cbScheme.m_name = toLower(name)

    this.m_schemeList.push(cbScheme)

    return cbScheme
  }

  preloadAssets(timeOfDay: TimeOfDay): void {
    for (const CBScheme of this.m_schemeList) {
      if (CBScheme.m_buttonQueueImage) G.TheDisplay!.preloadTextureAssets(CBScheme.m_buttonQueueImage.getFilename())

      // Electronic Arts loads m_buttonQueueImage a second time, also where there is none.
      if (CBScheme.m_rightHUDImage) G.TheDisplay!.preloadTextureAssets(CBScheme.m_rightHUDImage.getFilename())

      for (const layer of CBScheme.m_layer) {
        for (const cbImage of layer) {
          const image = G.TheMappedImageCollection!.findImageByName(cbImage.m_name)
          if (image) G.TheDisplay!.preloadTextureAssets(image.getFilename())
        }
      }
    }
  }
}

const imagePartFieldParse: readonly FieldParse<ControlBarSchemeImage>[] = [
  ['Position', INI.parseICoord2D, null, 'm_position'],
  ['Size', INI.parseICoord2D, null, 'm_size'],
  ['ImageName', INI.parseMappedImage, null, 'm_image'],
  ['Layer', INI.parseInt, null, 'm_layer'],
  [null, null, null, 0],
]

const animatingPartFieldParse: readonly FieldParse<ControlBarSchemeAnimation>[] = [
  ['Name', INI.parseAsciiString, null, 'm_name'],
  ['Animation', INI.parseLookupList, AnimTypeNames, 'm_animType'],
  ['Duration', INI.parseDurationUnsignedInt, null, 'm_animDuration'],
  ['FinalPos', INI.parseICoord2D, null, 'm_finalPos'],
  ['ImagePart', ControlBarSchemeManager.parseAnimatingPartImage, null, 0],
  [null, null, null, 0],
]

const startPos = new ICoord2D()
function animSlideRight(anim: ControlBarSchemeAnimation): void {
  if (!anim.m_animImage || anim.m_animDuration === 0) return

  let currentFrame = anim.getCurrentFrame()
  startPos.set(anim.getStartPos())
  // if we're at the end, bring us to the beginning
  if (currentFrame === anim.m_animDuration) {
    anim.m_animImage.m_position.x = startPos.x
    anim.m_animImage.m_position.y = startPos.y
    anim.setCurrentFrame(0)
    return
  } else if (currentFrame === 0) {
    // if we're at the beginning, save off the start position
    startPos.x = anim.m_animImage.m_position.x
    startPos.y = anim.m_animImage.m_position.y
    anim.setStartPos(startPos)
  }

  // now lets animate this bad boy!

  // now increment the frame
  currentFrame++
  anim.setCurrentFrame(currentFrame)

  // now lets find what position we should be at. Without a sign, since the frames have none.
  anim.m_animImage.m_position.x = (startPos.x + Math.trunc((Math.imul(anim.m_finalPos.x - startPos.x, currentFrame) >>> 0) / anim.m_animDuration)) | 0
}
