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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/GameWindowTransitions.h. Take this line away when the file is translated.

import { DisplayString, type FieldParse, GameWindow, ICoord2D, INI, Image, NameKeyType, SubsystemInterface, blank, untranslated } from './all.ts'

export class Transition {
  m_frameLength: number = 0
  m_isFinished: boolean = false
  m_isForward: boolean = false
  m_isReversed: boolean = false
  m_win: GameWindow | null = null
  constructor() {  }
  destroy(): void { return untranslated('Transition::~Transition') }
  init(win: GameWindow | null): void { return untranslated('Transition::init = 0') }
  update(frame: number): void { return untranslated('Transition::update = 0') }
  reverse(): void { return untranslated('Transition::reverse = 0') }
  draw(): void { return untranslated('Transition::draw = 0') }
  skip(): void { return untranslated('Transition::skip = 0') }
  isFinished(): boolean { return untranslated('Transition::isFinished') }
  getFrameLength(): number { return untranslated('Transition::getFrameLength') }
}

export class TextOnFrameTransition extends Transition {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('TextOnFrameTransition::~TextOnFrameTransition') }
  override init(win: GameWindow | null): void { return untranslated('TextOnFrameTransition::init') }
  override update(frame: number): void { return untranslated('TextOnFrameTransition::update') }
  override reverse(): void { return untranslated('TextOnFrameTransition::reverse') }
  override draw(): void { return untranslated('TextOnFrameTransition::draw') }
  override skip(): void { return untranslated('TextOnFrameTransition::skip') }
}

export class ReverseSoundTransition extends Transition {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('ReverseSoundTransition::~ReverseSoundTransition') }
  override init(win: GameWindow | null): void { return untranslated('ReverseSoundTransition::init') }
  override update(frame: number): void { return untranslated('ReverseSoundTransition::update') }
  override reverse(): void { return untranslated('ReverseSoundTransition::reverse') }
  override draw(): void { return untranslated('ReverseSoundTransition::draw') }
  override skip(): void { return untranslated('ReverseSoundTransition::skip') }
}

export class FullFadeTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_percent: number = 0
  m_drawState: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('FullFadeTransition::~FullFadeTransition') }
  override init(win: GameWindow | null): void { return untranslated('FullFadeTransition::init') }
  override update(frame: number): void { return untranslated('FullFadeTransition::update') }
  override reverse(): void { return untranslated('FullFadeTransition::reverse') }
  override draw(): void { return untranslated('FullFadeTransition::draw') }
  override skip(): void { return untranslated('FullFadeTransition::skip') }
}

export class ControlBarArrowTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_incrementPos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_percent: number = 0
  m_fadePercent: number = 0
  m_drawState: number = 0
  m_arrowImage: Image | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('ControlBarArrowTransition::~ControlBarArrowTransition') }
  override init(win: GameWindow | null): void { return untranslated('ControlBarArrowTransition::init') }
  override update(frame: number): void { return untranslated('ControlBarArrowTransition::update') }
  override reverse(): void { return untranslated('ControlBarArrowTransition::reverse') }
  override draw(): void { return untranslated('ControlBarArrowTransition::draw') }
  override skip(): void { return untranslated('ControlBarArrowTransition::skip') }
}

export class ScreenFadeTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_percent: number = 0
  m_drawState: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('ScreenFadeTransition::~ScreenFadeTransition') }
  override init(win: GameWindow | null): void { return untranslated('ScreenFadeTransition::init') }
  override update(frame: number): void { return untranslated('ScreenFadeTransition::update') }
  override reverse(): void { return untranslated('ScreenFadeTransition::reverse') }
  override draw(): void { return untranslated('ScreenFadeTransition::draw') }
  override skip(): void { return untranslated('ScreenFadeTransition::skip') }
}

export class CountUpTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_drawState: number = 0
  m_fullText: string = ''
  m_partialText: string = ''
  m_intValue: number = 0
  m_currentValue: number = 0
  m_countState: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('CountUpTransition::~CountUpTransition') }
  override init(win: GameWindow | null): void { return untranslated('CountUpTransition::init') }
  override update(frame: number): void { return untranslated('CountUpTransition::update') }
  override reverse(): void { return untranslated('CountUpTransition::reverse') }
  override draw(): void { return untranslated('CountUpTransition::draw') }
  override skip(): void { return untranslated('CountUpTransition::skip') }
}

export class TextTypeTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_drawState: number = 0
  m_fullText: string = ''
  m_partialText: string = ''
  m_dStr: DisplayString | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('TextTypeTransition::~TextTypeTransition') }
  override init(win: GameWindow | null): void { return untranslated('TextTypeTransition::init') }
  override update(frame: number): void { return untranslated('TextTypeTransition::update') }
  override reverse(): void { return untranslated('TextTypeTransition::reverse') }
  override draw(): void { return untranslated('TextTypeTransition::draw') }
  override skip(): void { return untranslated('TextTypeTransition::skip') }
}

export class MainMenuScaleUpTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_drawState: number = 0
  m_growPos: ICoord2D = blank(() => new ICoord2D())
  m_growSize: ICoord2D = blank(() => new ICoord2D())
  m_incrementPos: ICoord2D = blank(() => new ICoord2D())
  m_incrementSize: ICoord2D = blank(() => new ICoord2D())
  m_growWin: GameWindow | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('MainMenuScaleUpTransition::~MainMenuScaleUpTransition') }
  override init(win: GameWindow | null): void { return untranslated('MainMenuScaleUpTransition::init') }
  override update(frame: number): void { return untranslated('MainMenuScaleUpTransition::update') }
  override reverse(): void { return untranslated('MainMenuScaleUpTransition::reverse') }
  override draw(): void { return untranslated('MainMenuScaleUpTransition::draw') }
  override skip(): void { return untranslated('MainMenuScaleUpTransition::skip') }
}

export class MainMenuMediumScaleUpTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_drawState: number = 0
  m_growPos: ICoord2D = blank(() => new ICoord2D())
  m_growSize: ICoord2D = blank(() => new ICoord2D())
  m_incrementSize: ICoord2D = blank(() => new ICoord2D())
  m_growWin: GameWindow | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('MainMenuMediumScaleUpTransition::~MainMenuMediumScaleUpTransition') }
  override init(win: GameWindow | null): void { return untranslated('MainMenuMediumScaleUpTransition::init') }
  override update(frame: number): void { return untranslated('MainMenuMediumScaleUpTransition::update') }
  override reverse(): void { return untranslated('MainMenuMediumScaleUpTransition::reverse') }
  override draw(): void { return untranslated('MainMenuMediumScaleUpTransition::draw') }
  override skip(): void { return untranslated('MainMenuMediumScaleUpTransition::skip') }
}

export class MainMenuSmallScaleDownTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_drawState: number = 0
  m_growPos: ICoord2D = blank(() => new ICoord2D())
  m_growSize: ICoord2D = blank(() => new ICoord2D())
  m_incrementSize: ICoord2D = blank(() => new ICoord2D())
  m_growWin: GameWindow | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('MainMenuSmallScaleDownTransition::~MainMenuSmallScaleDownTransition') }
  override init(win: GameWindow | null): void { return untranslated('MainMenuSmallScaleDownTransition::init') }
  override update(frame: number): void { return untranslated('MainMenuSmallScaleDownTransition::update') }
  override reverse(): void { return untranslated('MainMenuSmallScaleDownTransition::reverse') }
  override draw(): void { return untranslated('MainMenuSmallScaleDownTransition::draw') }
  override skip(): void { return untranslated('MainMenuSmallScaleDownTransition::skip') }
}

export class ScaleUpTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_drawState: number = 0
  m_centerPos: ICoord2D = blank(() => new ICoord2D())
  m_incrementSize: ICoord2D = blank(() => new ICoord2D())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('ScaleUpTransition::~ScaleUpTransition') }
  override init(win: GameWindow | null): void { return untranslated('ScaleUpTransition::init') }
  override update(frame: number): void { return untranslated('ScaleUpTransition::update') }
  override reverse(): void { return untranslated('ScaleUpTransition::reverse') }
  override draw(): void { return untranslated('ScaleUpTransition::draw') }
  override skip(): void { return untranslated('ScaleUpTransition::skip') }
}

export class ScoreScaleUpTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_drawState: number = 0
  m_centerPos: ICoord2D = blank(() => new ICoord2D())
  m_incrementSize: ICoord2D = blank(() => new ICoord2D())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('ScoreScaleUpTransition::~ScoreScaleUpTransition') }
  override init(win: GameWindow | null): void { return untranslated('ScoreScaleUpTransition::init') }
  override update(frame: number): void { return untranslated('ScoreScaleUpTransition::update') }
  override reverse(): void { return untranslated('ScoreScaleUpTransition::reverse') }
  override draw(): void { return untranslated('ScoreScaleUpTransition::draw') }
  override skip(): void { return untranslated('ScoreScaleUpTransition::skip') }
}

export class FadeTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_drawState: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('FadeTransition::~FadeTransition') }
  override init(win: GameWindow | null): void { return untranslated('FadeTransition::init') }
  override update(frame: number): void { return untranslated('FadeTransition::update') }
  override reverse(): void { return untranslated('FadeTransition::reverse') }
  override draw(): void { return untranslated('FadeTransition::draw') }
  override skip(): void { return untranslated('FadeTransition::skip') }
}

export class FlashTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_drawState: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('FlashTransition::~FlashTransition') }
  override init(win: GameWindow | null): void { return untranslated('FlashTransition::init') }
  override update(frame: number): void { return untranslated('FlashTransition::update') }
  override reverse(): void { return untranslated('FlashTransition::reverse') }
  override draw(): void { return untranslated('FlashTransition::draw') }
  override skip(): void { return untranslated('FlashTransition::skip') }
}

export class ButtonFlashTransition extends Transition {
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_size: ICoord2D = blank(() => new ICoord2D())
  m_drawState: number = 0
  m_gradient: Image | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Transition>));  }
  override destroy(): void { return untranslated('ButtonFlashTransition::~ButtonFlashTransition') }
  override init(win: GameWindow | null): void { return untranslated('ButtonFlashTransition::init') }
  override update(frame: number): void { return untranslated('ButtonFlashTransition::update') }
  override reverse(): void { return untranslated('ButtonFlashTransition::reverse') }
  override draw(): void { return untranslated('ButtonFlashTransition::draw') }
  override skip(): void { return untranslated('ButtonFlashTransition::skip') }
}

export class TransitionWindow {
  m_winName: string = ''
  m_frameDelay: number = 0
  m_style: number = 0
  m_winID: NameKeyType = 0 as NameKeyType
  m_win: GameWindow | null = null
  m_transition: Transition | null = null
  m_currentFrameDelay: number = 0
  constructor() {  }
  destroy(): void { return untranslated('TransitionWindow::~TransitionWindow') }
  init(): boolean { return untranslated('TransitionWindow::init') }
  update(frame: number): void { return untranslated('TransitionWindow::update') }
  isFinished(): boolean { return untranslated('TransitionWindow::isFinished') }
  reverse(totalFrames: number): void { return untranslated('TransitionWindow::reverse') }
  getTotalFrames(): number { return untranslated('TransitionWindow::getTotalFrames') }
  skip(): void { return untranslated('TransitionWindow::skip') }
  draw(): void { return untranslated('TransitionWindow::draw') }
}

export class TransitionGroup {
  m_fireOnce: boolean = false
  m_transitionWindowList: (TransitionWindow | null)[] = []
  m_directionMultiplier: number = 0
  m_currentFrame: number = 0
  m_name: string = ''
  constructor() {  }
  destroy(): void { return untranslated('TransitionGroup::~TransitionGroup') }
  init(): void { return untranslated('TransitionGroup::init') }
  update(): void { return untranslated('TransitionGroup::update') }
  isFinished(): boolean { return untranslated('TransitionGroup::isFinished') }
  reverse(): void { return untranslated('TransitionGroup::reverse') }
  draw(): void { return untranslated('TransitionGroup::draw') }
  skip(): void { return untranslated('TransitionGroup::skip') }
  getName(): string { return untranslated('TransitionGroup::getName') }
  setName(name: string): void { return untranslated('TransitionGroup::setName') }
  addWindow(transWin: TransitionWindow | null): void { return untranslated('TransitionGroup::addWindow') }
  isReversed(): boolean { return untranslated('TransitionGroup::isReversed') }
  isFireOnce(): boolean { return untranslated('TransitionGroup::isFireOnce') }
}

export class GameWindowTransitionsHandler extends SubsystemInterface {
  static m_gameWindowTransitionsFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_transitionGroupList: (TransitionGroup | null)[] = []
  m_currentGroup: TransitionGroup | null = null
  m_pendingGroup: TransitionGroup | null = null
  m_drawGroup: TransitionGroup | null = null
  m_secondaryDrawGroup: TransitionGroup | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('GameWindowTransitionsHandler::~GameWindowTransitionsHandler') }
  override init(): void { return untranslated('GameWindowTransitionsHandler::init') }
  load(): void { return untranslated('GameWindowTransitionsHandler::load') }
  override reset(): void { return untranslated('GameWindowTransitionsHandler::reset') }
  override update(): void { return untranslated('GameWindowTransitionsHandler::update') }
  override draw(): void { return untranslated('GameWindowTransitionsHandler::draw') }
  isFinished(): boolean { return untranslated('GameWindowTransitionsHandler::isFinished') }
  getFieldParse(): FieldParse | null { return untranslated('GameWindowTransitionsHandler::getFieldParse') }
  static parseWindow(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('GameWindowTransitionsHandler::parseWindow') }
  setGroup(groupName: string, immidiate?: boolean): void { return untranslated('GameWindowTransitionsHandler::setGroup') }
  reverse(groupName: string): void { return untranslated('GameWindowTransitionsHandler::reverse') }
  remove(groupName: string, skipPending?: boolean): void { return untranslated('GameWindowTransitionsHandler::remove') }
  getNewGroup(name: string): TransitionGroup | null { return untranslated('GameWindowTransitionsHandler::getNewGroup') }
  findGroup(groupName: string): TransitionGroup | null { return untranslated('GameWindowTransitionsHandler::findGroup') }
}

export function PushButtonImageDrawThree(window: GameWindow | null, alpha: number): void { return untranslated('PushButtonImageDrawThree') }
