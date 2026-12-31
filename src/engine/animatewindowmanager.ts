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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/AnimateWindowManager.h. Take this line away when the file is translated.

import { AnimTypes, Coord2D, GameWindow, ICoord2D, ProcessAnimateWindow, ProcessAnimateWindowSlideFromBottom, ProcessAnimateWindowSlideFromBottomTimed, ProcessAnimateWindowSlideFromLeft, ProcessAnimateWindowSlideFromRight, ProcessAnimateWindowSlideFromRightFast, ProcessAnimateWindowSlideFromTop, ProcessAnimateWindowSlideFromTopFast, ProcessAnimateWindowSpiral, SubsystemInterface, blank, untranslated } from './all.ts'

export class AnimateWindow {
  m_delay: number = 0
  m_startPos: ICoord2D = blank(() => new ICoord2D())
  m_endPos: ICoord2D = blank(() => new ICoord2D())
  m_curPos: ICoord2D = blank(() => new ICoord2D())
  m_restPos: ICoord2D = blank(() => new ICoord2D())
  m_win: GameWindow | null = null
  m_vel: Coord2D = blank(() => new Coord2D())
  m_startTime: number = 0
  m_endTime: number = 0
  m_animType: AnimTypes = 0 as AnimTypes
  m_needsToFinish: boolean = false
  m_isFinished: boolean = false
  constructor() {  }
  destroy(): void { return untranslated('AnimateWindow::~AnimateWindow') }
  setAnimData(startPos: ICoord2D, endPos: ICoord2D, curPos: ICoord2D, restPos: ICoord2D, vel: Coord2D, startTime: number, endTime: number): void { return untranslated('AnimateWindow::setAnimData') }
  getStartPos(): ICoord2D { return untranslated('AnimateWindow::getStartPos') }
  getCurPos(): ICoord2D { return untranslated('AnimateWindow::getCurPos') }
  getEndPos(): ICoord2D { return untranslated('AnimateWindow::getEndPos') }
  getRestPos(): ICoord2D { return untranslated('AnimateWindow::getRestPos') }
  getGameWindow(): GameWindow | null { return untranslated('AnimateWindow::getGameWindow') }
  getAnimType(): AnimTypes { return untranslated('AnimateWindow::getAnimType') }
  getDelay(): number { return untranslated('AnimateWindow::getDelay') }
  getVel(): Coord2D { return untranslated('AnimateWindow::getVel') }
  getStartTime(): number { return untranslated('AnimateWindow::getStartTime') }
  getEndTime(): number { return untranslated('AnimateWindow::getEndTime') }
  setStartPos(starPos: ICoord2D): void { return untranslated('AnimateWindow::setStartPos') }
  setCurPos(curPos: ICoord2D): void { return untranslated('AnimateWindow::setCurPos') }
  setEndPos(endPos: ICoord2D): void { return untranslated('AnimateWindow::setEndPos') }
  setRestPos(restPos: ICoord2D): void { return untranslated('AnimateWindow::setRestPos') }
  setGameWindow(win: GameWindow | null): void { return untranslated('AnimateWindow::setGameWindow') }
  setAnimType(animType: AnimTypes): void { return untranslated('AnimateWindow::setAnimType') }
  setDelay(delay: number): void { return untranslated('AnimateWindow::setDelay') }
  setVel(vel: Coord2D): void { return untranslated('AnimateWindow::setVel') }
  setStartTime(t: number): void { return untranslated('AnimateWindow::setStartTime') }
  setEndTime(t: number): void { return untranslated('AnimateWindow::setEndTime') }
  setFinished(finished: boolean): void { return untranslated('AnimateWindow::setFinished') }
  isFinished(): boolean { return untranslated('AnimateWindow::isFinished') }
  setNeedsToFinish(needsToFinish: boolean): void { return untranslated('AnimateWindow::setNeedsToFinish') }
  needsToFinish(): boolean { return untranslated('AnimateWindow::needsToFinish') }
}

export class AnimateWindowManager extends SubsystemInterface {
  m_winList: (AnimateWindow | null)[] = []
  m_winMustFinishList: (AnimateWindow | null)[] = []
  m_needsUpdate: boolean = false
  m_reverse: boolean = false
  m_slideFromRight: ProcessAnimateWindowSlideFromRight | null = null
  m_slideFromRightFast: ProcessAnimateWindowSlideFromRightFast | null = null
  m_slideFromTop: ProcessAnimateWindowSlideFromTop | null = null
  m_slideFromLeft: ProcessAnimateWindowSlideFromLeft | null = null
  m_slideFromBottom: ProcessAnimateWindowSlideFromBottom | null = null
  m_spiral: ProcessAnimateWindowSpiral | null = null
  m_slideFromBottomTimed: ProcessAnimateWindowSlideFromBottomTimed | null = null
  m_slideFromTopFast: ProcessAnimateWindowSlideFromTopFast | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('AnimateWindowManager::~AnimateWindowManager') }
  override init(): void { return untranslated('AnimateWindowManager::init') }
  override reset(): void { return untranslated('AnimateWindowManager::reset') }
  override update(): void { return untranslated('AnimateWindowManager::update') }
  registerGameWindow(win: GameWindow | null, animType: AnimTypes, needsToFinish: boolean, ms?: number, delayMs?: number): void { return untranslated('AnimateWindowManager::registerGameWindow') }
  isFinished(): boolean { return untranslated('AnimateWindowManager::isFinished') }
  reverseAnimateWindow(): void { return untranslated('AnimateWindowManager::reverseAnimateWindow') }
  resetToRestPosition(): void { return untranslated('AnimateWindowManager::resetToRestPosition') }
  isReversed(): boolean { return untranslated('AnimateWindowManager::isReversed') }
  isEmpty(): boolean { return untranslated('AnimateWindowManager::isEmpty') }
  getProcessAnimate(animType: AnimTypes): ProcessAnimateWindow | null { return untranslated('AnimateWindowManager::getProcessAnimate') }
}
