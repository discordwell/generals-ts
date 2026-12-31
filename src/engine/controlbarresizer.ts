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

// Translated to TypeScript and changed: ControlBarResizer.h, ControlBarResizer.cpp. Nothing in the C++ makes a ControlBarResizer, and its definitions in the INI files are not read.

import { type FieldParse, G, ICoord2D, INI, INILoadType, INT_TO_REAL, NAMEKEY, REAL_TO_INT, refTo, theTypeTable } from './all.ts'

const fround = Math.fround

export class ResizerWindow {
  m_name: string = ''
  m_defaultSize: ICoord2D = new ICoord2D()
  m_defaultPos: ICoord2D = new ICoord2D()
  m_altSize: ICoord2D = new ICoord2D()
  m_altPos: ICoord2D = new ICoord2D()
}

export class ControlBarResizer {
  static m_controlBarResizerParseTable: FieldParse[] = [
    ['AltPosition', INI.parseICoord2D, null, 'm_altPos'],
    ['AltSize', INI.parseICoord2D, null, 'm_altSize'],
    [null, null, null, 0],
  ]

  m_resizerWindowsList: ResizerWindow[] = []

  destroy(): void { this.m_resizerWindowsList.length = 0 }

  init(): void {
    const ini = new INI()
    ini.load('Data\\INI\\ControlBarResizer.ini', INILoadType.INI_LOAD_OVERWRITE, null)
  }

  getFieldParse(): FieldParse[] { return ControlBarResizer.m_controlBarResizerParseTable }

  findResizerWindow(name: string): ResizerWindow | null { return this.m_resizerWindowsList.find((rWin) => rWin.m_name === name) ?? null }

  newResizerWindow(name: string): ResizerWindow | null {
    const newRwin = new ResizerWindow()
    newRwin.m_name = name
    const win = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY(name))
    if (!win) return null
    win.winGetPosition(refTo(newRwin.m_defaultPos, 'x'), refTo(newRwin.m_defaultPos, 'y'))
    win.winGetSize(refTo(newRwin.m_defaultSize, 'x'), refTo(newRwin.m_defaultSize, 'y'))
    this.m_resizerWindowsList.push(newRwin)
    return newRwin
  }

  sizeWindowsDefault(): void {
    for (const rWin of this.m_resizerWindowsList) {
      const win = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY(rWin.m_name))
      if (!win) continue
      win.winSetPosition(rWin.m_defaultPos.x, rWin.m_defaultPos.y)
      win.winSetSize(rWin.m_defaultSize.x, rWin.m_defaultSize.y)
    }
  }

  sizeWindowsAlt(): void {
    const x = fround(INT_TO_REAL(G.TheDisplay!.getWidth()) / 800)
    const y = fround(INT_TO_REAL(G.TheDisplay!.getHeight()) / 600)
    for (const { m_name, m_altPos, m_altSize } of this.m_resizerWindowsList) {
      const win = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY(m_name))
      if (!win) continue

      win.winSetPosition(REAL_TO_INT(fround(m_altPos.x * x)), REAL_TO_INT(fround(m_altPos.y * y)))
      if (m_altSize.x > 0 || m_altSize.y > 0) win.winSetSize(REAL_TO_INT(fround(m_altSize.x * x)), REAL_TO_INT(fround(m_altSize.y * y)))
    }
  }
}

/** INI::parseControlBarResizerDefinition: all of it is commented out in the C++. */
theTypeTable.ControlBarResizer = () => {}
