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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/ProcessAnimateWindow.h. Take this line away when the file is translated.

import { AnimateWindow, Coord2D, blank, untranslated } from './all.ts'

export class ProcessAnimateWindow {
  constructor() {  }
  destroy(): void { return untranslated('ProcessAnimateWindow::~ProcessAnimateWindow') }
  initAnimateWindow(animWin: AnimateWindow | null): void { return untranslated('ProcessAnimateWindow::initAnimateWindow = 0') }
  initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay?: number): void { return untranslated('ProcessAnimateWindow::initReverseAnimateWindow = 0') }
  updateAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindow::updateAnimateWindow = 0') }
  reverseAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindow::reverseAnimateWindow = 0') }
  setMaxDuration(maxDuration: number): void { return untranslated('ProcessAnimateWindow::setMaxDuration') }
}

export class ProcessAnimateWindowSlideFromRight extends ProcessAnimateWindow {
  m_maxVel: Coord2D = blank(() => new Coord2D())
  m_slowDownThreshold: number = 0
  m_slowDownRatio: number = 0
  m_speedUpRatio: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ProcessAnimateWindow>));  }
  override destroy(): void { return untranslated('ProcessAnimateWindowSlideFromRight::~ProcessAnimateWindowSlideFromRight') }
  override initAnimateWindow(animWin: AnimateWindow | null): void { return untranslated('ProcessAnimateWindowSlideFromRight::initAnimateWindow') }
  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay?: number): void { return untranslated('ProcessAnimateWindowSlideFromRight::initReverseAnimateWindow') }
  override updateAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromRight::updateAnimateWindow') }
  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromRight::reverseAnimateWindow') }
}

export class ProcessAnimateWindowSlideFromLeft extends ProcessAnimateWindow {
  m_maxVel: Coord2D = blank(() => new Coord2D())
  m_slowDownThreshold: number = 0
  m_slowDownRatio: number = 0
  m_speedUpRatio: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ProcessAnimateWindow>));  }
  override destroy(): void { return untranslated('ProcessAnimateWindowSlideFromLeft::~ProcessAnimateWindowSlideFromLeft') }
  override initAnimateWindow(animWin: AnimateWindow | null): void { return untranslated('ProcessAnimateWindowSlideFromLeft::initAnimateWindow') }
  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay?: number): void { return untranslated('ProcessAnimateWindowSlideFromLeft::initReverseAnimateWindow') }
  override updateAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromLeft::updateAnimateWindow') }
  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromLeft::reverseAnimateWindow') }
}

export class ProcessAnimateWindowSlideFromTop extends ProcessAnimateWindow {
  m_maxVel: Coord2D = blank(() => new Coord2D())
  m_slowDownThreshold: number = 0
  m_slowDownRatio: number = 0
  m_speedUpRatio: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ProcessAnimateWindow>));  }
  override destroy(): void { return untranslated('ProcessAnimateWindowSlideFromTop::~ProcessAnimateWindowSlideFromTop') }
  override initAnimateWindow(animWin: AnimateWindow | null): void { return untranslated('ProcessAnimateWindowSlideFromTop::initAnimateWindow') }
  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay?: number): void { return untranslated('ProcessAnimateWindowSlideFromTop::initReverseAnimateWindow') }
  override updateAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromTop::updateAnimateWindow') }
  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromTop::reverseAnimateWindow') }
}

export class ProcessAnimateWindowSlideFromTopFast extends ProcessAnimateWindow {
  m_maxVel: Coord2D = blank(() => new Coord2D())
  m_slowDownThreshold: number = 0
  m_slowDownRatio: number = 0
  m_speedUpRatio: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ProcessAnimateWindow>));  }
  override destroy(): void { return untranslated('ProcessAnimateWindowSlideFromTopFast::~ProcessAnimateWindowSlideFromTopFast') }
  override initAnimateWindow(animWin: AnimateWindow | null): void { return untranslated('ProcessAnimateWindowSlideFromTopFast::initAnimateWindow') }
  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay?: number): void { return untranslated('ProcessAnimateWindowSlideFromTopFast::initReverseAnimateWindow') }
  override updateAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromTopFast::updateAnimateWindow') }
  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromTopFast::reverseAnimateWindow') }
}

export class ProcessAnimateWindowSlideFromBottom extends ProcessAnimateWindow {
  m_maxVel: Coord2D = blank(() => new Coord2D())
  m_slowDownThreshold: number = 0
  m_slowDownRatio: number = 0
  m_speedUpRatio: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ProcessAnimateWindow>));  }
  override destroy(): void { return untranslated('ProcessAnimateWindowSlideFromBottom::~ProcessAnimateWindowSlideFromBottom') }
  override initAnimateWindow(animWin: AnimateWindow | null): void { return untranslated('ProcessAnimateWindowSlideFromBottom::initAnimateWindow') }
  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay?: number): void { return untranslated('ProcessAnimateWindowSlideFromBottom::initReverseAnimateWindow') }
  override updateAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromBottom::updateAnimateWindow') }
  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromBottom::reverseAnimateWindow') }
}

export class ProcessAnimateWindowSpiral extends ProcessAnimateWindow {
  m_deltaTheta: number = 0
  m_maxR: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ProcessAnimateWindow>));  }
  override destroy(): void { return untranslated('ProcessAnimateWindowSpiral::~ProcessAnimateWindowSpiral') }
  override initAnimateWindow(animWin: AnimateWindow | null): void { return untranslated('ProcessAnimateWindowSpiral::initAnimateWindow') }
  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay?: number): void { return untranslated('ProcessAnimateWindowSpiral::initReverseAnimateWindow') }
  override updateAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSpiral::updateAnimateWindow') }
  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSpiral::reverseAnimateWindow') }
}

export class ProcessAnimateWindowSlideFromBottomTimed extends ProcessAnimateWindow {
  m_maxDuration: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ProcessAnimateWindow>));  }
  override destroy(): void { return untranslated('ProcessAnimateWindowSlideFromBottomTimed::~ProcessAnimateWindowSlideFromBottomTimed') }
  override initAnimateWindow(animWin: AnimateWindow | null): void { return untranslated('ProcessAnimateWindowSlideFromBottomTimed::initAnimateWindow') }
  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay?: number): void { return untranslated('ProcessAnimateWindowSlideFromBottomTimed::initReverseAnimateWindow') }
  override updateAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromBottomTimed::updateAnimateWindow') }
  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromBottomTimed::reverseAnimateWindow') }
  override setMaxDuration(maxDuration: number): void { return untranslated('ProcessAnimateWindowSlideFromBottomTimed::setMaxDuration') }
}

export class ProcessAnimateWindowSlideFromRightFast extends ProcessAnimateWindow {
  m_maxVel: Coord2D = blank(() => new Coord2D())
  m_slowDownThreshold: number = 0
  m_slowDownRatio: number = 0
  m_speedUpRatio: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ProcessAnimateWindow>));  }
  override destroy(): void { return untranslated('ProcessAnimateWindowSlideFromRightFast::~ProcessAnimateWindowSlideFromRightFast') }
  override initAnimateWindow(animWin: AnimateWindow | null): void { return untranslated('ProcessAnimateWindowSlideFromRightFast::initAnimateWindow') }
  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay?: number): void { return untranslated('ProcessAnimateWindowSlideFromRightFast::initReverseAnimateWindow') }
  override updateAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromRightFast::updateAnimateWindow') }
  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean { return untranslated('ProcessAnimateWindowSlideFromRightFast::reverseAnimateWindow') }
}
