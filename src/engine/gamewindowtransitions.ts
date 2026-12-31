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

// Translated to TypeScript and changed: GameWindowTransitions.cpp and the handler of GameWindowTransitions.h. The transitions themselves stand in gamewindowtransitionsstyles.ts.
//
// A group goes on by one frame with each update, as in Electronic Arts' code: whoever runs the client calls it 30 times a second. The reference measures the time and has a setting for the speed.

import {
  BUTTON_TRANSITION_FLASH, ButtonFlashTransition, compareNoCase, CONTROL_BAR_ARROW_TRANSITION, ControlBarArrowTransition, COUNT_UP_TRANSITION, CountUpTransition, FadeTransition, type FieldParse,
  FlashTransition, FULL_FADE_TRANSITION, FullFadeTransition, G, type GameWindow, INI, INILoadType, MAINMENU_MEDIUM_SCALE_UP_TRANSITION, MAINMENU_SCALE_UP_TRANSITION,
  MAINMENU_SMALL_SCALE_DOWN_TRANSITION, MainMenuMediumScaleUpTransition, MainMenuScaleUpTransition, MainMenuSmallScaleDownTransition, NameKeyType, REVERSE_SOUND_TRANSITION,
  ReverseSoundTransition, ScaleUpTransition, SCORE_SCALE_UP_TRANSITION, ScoreScaleUpTransition, SCREEN_FADE_TRANSITION, ScreenFadeTransition, SubsystemInterface, TEXT_ON_FRAME_TRANSITION,
  TEXT_TYPE_TRANSITION, TextOnFrameTransition, TextTypeTransition, theTypeTable, type Transition, TRANSITION_FLASH, TransitionStyleNames, WIN_FADE_TRANSITION, WIN_SCALE_UP_TRANSITION,
} from './all.ts'

/** INI::parseWindowTransitions */
export function parseWindowTransitions(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  // find existing item if present
  if (!G.TheTransitionHandler) return

  // a group that is there already gives null, and that is an error in initFromINI
  const g = G.TheTransitionHandler.getNewGroup(name)

  // parse the ini definition
  ini.initFromINI(g, G.TheTransitionHandler.getFieldParse())
}
theTypeTable.WindowTransition = parseWindowTransitions

function getTransitionForStyle(style: number): Transition | null {
  switch (style) {
    case TRANSITION_FLASH:
      return new FlashTransition()
    case BUTTON_TRANSITION_FLASH:
      return new ButtonFlashTransition()
    case WIN_FADE_TRANSITION:
      return new FadeTransition()
    case WIN_SCALE_UP_TRANSITION:
      return new ScaleUpTransition()
    case MAINMENU_SCALE_UP_TRANSITION:
      return new MainMenuScaleUpTransition()
    case TEXT_TYPE_TRANSITION:
      return new TextTypeTransition()
    case SCREEN_FADE_TRANSITION:
      return new ScreenFadeTransition()
    case COUNT_UP_TRANSITION:
      return new CountUpTransition()
    case FULL_FADE_TRANSITION:
      return new FullFadeTransition()
    case TEXT_ON_FRAME_TRANSITION:
      return new TextOnFrameTransition()
    case REVERSE_SOUND_TRANSITION:
      return new ReverseSoundTransition()

    case MAINMENU_MEDIUM_SCALE_UP_TRANSITION:
      return new MainMenuMediumScaleUpTransition()
    case MAINMENU_SMALL_SCALE_DOWN_TRANSITION:
      return new MainMenuSmallScaleDownTransition()
    case CONTROL_BAR_ARROW_TRANSITION:
      return new ControlBarArrowTransition()
    case SCORE_SCALE_UP_TRANSITION:
      return new ScoreScaleUpTransition()

    default:
      return null
  }
}

export class TransitionWindow {
  // INI parsed vars
  m_winName: string = ''
  /** what frame number we start on */
  m_frameDelay: number = 0
  /** the style we'll be using */
  m_style: number = 0

  // standard vars
  m_winID: NameKeyType = NameKeyType.NAMEKEY_INVALID
  m_win: GameWindow | null = null
  /** each window is allowed one transition */
  m_transition: Transition | null = null
  /** this will change based on if we're going forward or backwards */
  m_currentFrameDelay: number = 0

  destroy(): void {
    if (this.m_win) this.m_win.unlinkTransitionWindow(this)

    this.m_win = null
    if (this.m_transition) this.m_transition.destroy()

    this.m_transition = null
  }

  init(): boolean {
    this.m_winID = G.TheNameKeyGenerator!.nameToKey(this.m_winName)
    this.m_win = G.TheWindowManager!.winGetWindowFromId(null, this.m_winID)
    this.m_currentFrameDelay = this.m_frameDelay

    if (this.m_transition) this.m_transition.destroy()

    this.m_transition = getTransitionForStyle(this.m_style)
    this.m_transition!.init(this.m_win)

    // The reference's repair: the window tells when it is destroyed.
    if (this.m_win) this.m_win.linkTransitionWindow(this)

    return true
  }

  update(frame: number): void {
    if (frame < this.m_currentFrameDelay || frame > this.m_currentFrameDelay + this.m_transition!.getFrameLength()) return

    if (this.m_transition) this.m_transition.update(frame - this.m_currentFrameDelay)
  }

  isFinished(): boolean {
    if (this.m_transition) return this.m_transition.isFinished()
    return true
  }

  reverse(totalFrames: number): void {
    if (this.m_transition) this.m_transition.reverse()
  }

  skip(): void {
    if (this.m_transition) this.m_transition.skip()
  }

  draw(): void {
    if (this.m_transition) this.m_transition.draw()
  }

  /** Of the reference: the window is being destroyed. */
  unlinkGameWindow(win: GameWindow): void {
    if (this.m_win !== win) return

    this.m_transition!.unlinkGameWindow(win)
    this.m_win = null
  }

  getTotalFrames(): number {
    if (this.m_transition) return this.m_frameDelay + this.m_transition.getFrameLength()

    return this.m_frameDelay
  }
}

export class TransitionGroup {
  m_fireOnce: boolean = false
  m_transitionWindowList: TransitionWindow[] = []
  /** No constructor sets it. */
  m_directionMultiplier: number = 0
  /** maintain how long we've spent on this transition; */
  m_currentFrame: number = 0
  m_name: string = ''

  destroy(): void {
    while (this.m_transitionWindowList.length) {
      this.m_transitionWindowList[0]!.destroy()
      this.m_transitionWindowList.shift()
    }
  }

  init(): void {
    this.m_currentFrame = 0
    this.m_directionMultiplier = 1
    for (const tWin of this.m_transitionWindowList) tWin.init()
  }

  update(): void {
    this.m_currentFrame += this.m_directionMultiplier // we go forward or backwards depending.
    for (const tWin of this.m_transitionWindowList) tWin.update(this.m_currentFrame)
  }

  isFinished(): boolean {
    for (const tWin of this.m_transitionWindowList) {
      if (!tWin.isFinished()) return false
    }
    return true
  }

  reverse(): void {
    let totalFrames = 0
    this.m_directionMultiplier = -1

    for (const tWin of this.m_transitionWindowList) {
      const winFrames = tWin.getTotalFrames()
      if (winFrames > totalFrames) totalFrames = winFrames
    }
    for (const tWin of this.m_transitionWindowList) tWin.reverse(totalFrames)
    this.m_currentFrame = totalFrames
  }

  isReversed(): boolean {
    if (this.m_directionMultiplier < 0) return true
    return false
  }

  skip(): void {
    for (const tWin of this.m_transitionWindowList) tWin.skip()
  }

  draw(): void {
    for (const tWin of this.m_transitionWindowList) tWin.draw()
  }

  addWindow(transWin: TransitionWindow | null): void {
    if (!transWin) return
    this.m_transitionWindowList.push(transWin)
  }

  getName(): string { return this.m_name }
  setName(name: string): void { this.m_name = name }
  isFireOnce(): boolean { return this.m_fireOnce }
}

const myFieldParse: readonly FieldParse<TransitionWindow>[] = [
  ['WinName', INI.parseAsciiString, null, 'm_winName'],
  ['Style', INI.parseLookupList, TransitionStyleNames, 'm_style'],
  ['FrameDelay', INI.parseInt, null, 'm_frameDelay'],
  [null, null, null, 0],
]

export class GameWindowTransitionsHandler extends SubsystemInterface {
  static m_gameWindowTransitionsFieldParseTable: readonly FieldParse<TransitionGroup>[] = [
    ['Window', GameWindowTransitionsHandler.parseWindow, null, 0],
    ['FireOnce', INI.parseBool, null, 'm_fireOnce'],
    [null, null, null, 0],
  ]

  m_transitionGroupList: TransitionGroup[] = []
  m_currentGroup: TransitionGroup | null = null
  m_pendingGroup: TransitionGroup | null = null
  m_drawGroup: TransitionGroup | null = null
  /** needed to draw the last frame of the previous draw group once more. */
  m_secondaryDrawGroup: TransitionGroup | null = null

  override destroy(): void {
    this.m_currentGroup = null
    this.m_pendingGroup = null
    this.m_drawGroup = null
    this.m_secondaryDrawGroup = null

    while (this.m_transitionGroupList.length) {
      this.m_transitionGroupList[0]!.destroy()
      this.m_transitionGroupList.shift()
    }
    super.destroy()
  }

  override init(): void {
    this.m_currentGroup = null
    this.m_pendingGroup = null
    this.m_drawGroup = null
    this.m_secondaryDrawGroup = null
  }

  load(): void {
    const ini = new INI()
    // Read from INI all the ControlBarSchemes
    ini.load('Data\\INI\\WindowTransitions.ini', INILoadType.INI_LOAD_OVERWRITE, null)
  }

  override reset(): void {
    this.m_currentGroup = null
    this.m_pendingGroup = null
    this.m_drawGroup = null
    this.m_secondaryDrawGroup = null
  }

  override update(): void {
    if (this.m_drawGroup !== this.m_currentGroup) this.m_secondaryDrawGroup = this.m_drawGroup
    else this.m_secondaryDrawGroup = null

    this.m_drawGroup = this.m_currentGroup
    if (this.m_currentGroup && !this.m_currentGroup.isFinished()) this.m_currentGroup.update()

    if (this.m_currentGroup && this.m_currentGroup.isFinished() && this.m_currentGroup.isFireOnce()) this.m_currentGroup = null

    if (this.m_currentGroup && this.m_pendingGroup && this.m_currentGroup.isFinished()) {
      this.m_currentGroup = this.m_pendingGroup
      this.m_pendingGroup = null
    }

    if (!this.m_currentGroup && this.m_pendingGroup) {
      this.m_currentGroup = this.m_pendingGroup
      this.m_pendingGroup = null
    }

    if (this.m_currentGroup && this.m_currentGroup.isFinished() && this.m_currentGroup.isReversed()) this.m_currentGroup = null
  }

  override draw(): void {
    if (this.m_drawGroup) this.m_drawGroup.draw()
    if (this.m_secondaryDrawGroup) this.m_secondaryDrawGroup.draw()
  }

  /** THis will be the next group to fire off. */
  setGroup(groupName: string, immidiate = false): void {
    if (groupName === '' && immidiate) this.m_currentGroup = null
    if (immidiate && this.m_currentGroup) {
      this.m_currentGroup.skip()
      this.m_currentGroup = this.findGroup(groupName)
      if (this.m_currentGroup) this.m_currentGroup.init()
      return
    }

    if (this.m_currentGroup) {
      if (!this.m_currentGroup.isFireOnce() && !this.m_currentGroup.isReversed()) this.m_currentGroup.reverse()
      this.m_pendingGroup = this.findGroup(groupName)
      if (this.m_pendingGroup) this.m_pendingGroup.init()
      return
    }

    this.m_currentGroup = this.findGroup(groupName)
    if (this.m_currentGroup) this.m_currentGroup.init()
  }

  /** reverse the animations for the current group. */
  reverse(groupName: string): void {
    const g = this.findGroup(groupName)
    if (!g) return // The original follows the null pointer.
    if (this.m_currentGroup === g) {
      this.m_currentGroup.reverse()
      return
    }
    if (this.m_pendingGroup === g) {
      this.m_pendingGroup = null
      return
    }
    if (this.m_currentGroup) this.m_currentGroup.skip()
    if (this.m_pendingGroup) this.m_pendingGroup.skip()

    this.m_currentGroup = g
    this.m_currentGroup.init()
    this.m_currentGroup.skip()
    this.m_currentGroup.reverse()
    this.m_pendingGroup = null
  }

  /** remove the animation from the current or pending groups. */
  remove(groupName: string, skipPending = false): void {
    const g = this.findGroup(groupName)
    if (!g) return // The original follows the null pointer.
    if (this.m_pendingGroup === g) {
      if (skipPending) this.m_pendingGroup.skip()

      this.m_pendingGroup = null
    }
    if (this.m_currentGroup === g) {
      this.m_currentGroup.skip()
      this.m_currentGroup = null
      if (this.m_pendingGroup) this.m_currentGroup = this.m_pendingGroup
    }
  }

  getNewGroup(name: string): TransitionGroup | null {
    if (name === '') return null

    // test to see if we're trying to add an already exisitng group.
    if (this.findGroup(name)) return null
    const g = new TransitionGroup()
    g.setName(name)
    this.m_transitionGroupList.push(g)
    return g
  }

  isFinished(): boolean {
    if (this.m_currentGroup) return this.m_currentGroup.isFinished()
    return true
  }

  findGroup(groupName: string): TransitionGroup | null {
    if (groupName === '') return null

    for (const g of this.m_transitionGroupList) {
      if (compareNoCase(groupName, g.getName()) === 0) return g
    }
    return null
  }

  getFieldParse(): readonly FieldParse<TransitionGroup>[] { return GameWindowTransitionsHandler.m_gameWindowTransitionsFieldParseTable }

  static parseWindow(ini: INI, instance: TransitionGroup): void {
    const transWin = new TransitionWindow()
    ini.initFromINI(transWin, myFieldParse)
    instance.addWindow(transWin)
  }
}
