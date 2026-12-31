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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Shell.h. Take this line away when the file is translated.

import { AnimTypes, AnimateWindowManager, GameWindow, ShellMenuSchemeManager, SubsystemInterface, WindowLayout, untranslated } from './all.ts'

export class Shell extends SubsystemInterface {
  m_screenStack: (WindowLayout | null)[] = Array.from({ length: 16 }, () => null)
  m_screenCount: number = 0
  m_background: WindowLayout | null = null
  m_clearBackground: boolean = false
  m_pendingPush: boolean = false
  m_pendingPop: boolean = false
  m_pendingPushName: string = ''
  m_isShellActive: boolean = false
  m_shellMapOn: boolean = false
  m_animateWindowManager: AnimateWindowManager | null = null
  m_schemeManager: ShellMenuSchemeManager | null = null
  m_saveLoadMenuLayout: WindowLayout | null = null
  m_popupReplayLayout: WindowLayout | null = null
  m_optionsLayout: WindowLayout | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('Shell::~Shell') }
  override init(): void { return untranslated('Shell::init') }
  override reset(): void { return untranslated('Shell::reset') }
  override update(): void { return untranslated('Shell::update') }
  showShellMap(useShellMap: boolean): void { return untranslated('Shell::showShellMap') }
  hide(hide: boolean): void { return untranslated('Shell::hide') }
  push(filename: string, shutdownImmediate?: boolean): void { return untranslated('Shell::push') }
  pop(): void { return untranslated('Shell::pop') }
  popImmediate(): void { return untranslated('Shell::popImmediate') }
  showShell(runInit?: boolean): void { return untranslated('Shell::showShell') }
  hideShell(): void { return untranslated('Shell::hideShell') }
  top(): WindowLayout | null { return untranslated('Shell::top') }
  shutdownComplete(layout: WindowLayout | null, impendingPush?: boolean): void { return untranslated('Shell::shutdownComplete') }
  findScreenByFilename(filename: string): WindowLayout | null { return untranslated('Shell::findScreenByFilename') }
  isShellActive(): boolean { return untranslated('Shell::isShellActive') }
  getScreenCount(): number { return untranslated('Shell::getScreenCount') }
  registerWithAnimateManager(win: GameWindow | null, animType: AnimTypes, needsToFinish: boolean, delayMS?: number): void { return untranslated('Shell::registerWithAnimateManager') }
  isAnimFinished(): boolean { return untranslated('Shell::isAnimFinished') }
  reverseAnimatewindow(): void { return untranslated('Shell::reverseAnimatewindow') }
  isAnimReversed(): boolean { return untranslated('Shell::isAnimReversed') }
  loadScheme(name: string): void { return untranslated('Shell::loadScheme') }
  getShellMenuSchemeManager(): ShellMenuSchemeManager | null { return untranslated('Shell::getShellMenuSchemeManager') }
  getSaveLoadMenuLayout(): WindowLayout | null { return untranslated('Shell::getSaveLoadMenuLayout') }
  getPopupReplayLayout(): WindowLayout | null { return untranslated('Shell::getPopupReplayLayout') }
  getOptionsLayout(create: boolean): WindowLayout | null { return untranslated('Shell::getOptionsLayout') }
  destroyOptionsLayout(): void { return untranslated('Shell::destroyOptionsLayout') }
  linkScreen(screen: WindowLayout | null): void { return untranslated('Shell::linkScreen') }
  unlinkScreen(screen: WindowLayout | null): void { return untranslated('Shell::unlinkScreen') }
  doPush(layoutFile: string): void { return untranslated('Shell::doPush') }
  doPop(impendingPush: boolean): void { return untranslated('Shell::doPop') }
}
