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

// Translated to TypeScript and changed: StatsCollector.h and StatsCollector.cpp.

import { Clock, type File, File_access, G, type GameMessage, GameMessage_Type, KindOfType, LOGICFRAMES_PER_SECOND, asciiBytes } from './all.ts'

const statsDir = 'Stats\\'

// The C++ opens its files with fopen(). Here they come from TheFileSystem.
const fopen = (name: string, mode: 'w' | 'a'): File | null =>
  G.TheFileSystem!.openFile(name, File_access.WRITE | File_access.CREATE | File_access.TEXT | (mode === 'w' ? File_access.TRUNCATE : File_access.APPEND))
const fputs = (text: string, f: File): void => { f.write(asciiBytes(text), text.length) }
/** `%d` for each value, with tabs between them. */
const row = (...values: number[]): string => values.map(value => value | 0).join('\t') + '\n'

/** Of the reference: with both kinds of slashes. */
const getFileName = (path: string): string => path.slice(Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')) + 1)

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const two = (n: number): string => String(n).padStart(2, '0')

/** asctime( localtime( &t ) ) of the C library. */
const asctime = (t: Date): string =>
  `${DAYS[t.getDay()]} ${MONTHS[t.getMonth()]}${String(t.getDate()).padStart(3)} ${two(t.getHours())}:${two(t.getMinutes())}:${two(t.getSeconds())} ${t.getFullYear()}\n`

/** Convenience class to gather player stats */
export class StatsCollector {
  m_statsFileName: string = ''

  /** Count of the build commands the local player issued. */
  m_buildCommands: number = 0
  m_moveCommands: number = 0
  m_attackCommands: number = 0
  m_scrollMapCommands: number = 0
  /** Tally of all the AI Units. */
  m_AIUnits: number = 0
  /** Tally of all the player Units. */
  m_playerUnits: number = 0

  /** Begin time in frames. */
  m_scrollBeginTime: number = 0
  /** Our totals for the scrolltime. */
  m_scrollTime: number = 0
  m_isScrolling: boolean = false

  /** The current timeframe we're on. */
  m_timeCount: number = 0
  m_lastUpdate: number = 0
  /** Frame we started on. */
  m_startFrame: number = G.TheGameLogic!.getFrame() | 0

  destroy(): void {}

  /** Reset and create the file header */
  reset(): void {
    // make sure we have a stats Dir.
    G.TheFileSystem!.createDirectory(statsDir)
    this.createFileName()
    this.writeInitialFileInfo()

    // zero out
    this.zeroOutStats()

    this.m_lastUpdate = G.TheGameLogic!.getFrame() | 0
  }

  /** Msgs pass through here so we can track whichever ones we want */
  collectMsgStats(msg: GameMessage): void {
    // We only care about our own messages.
    if (G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex() !== msg.getPlayerIndex()) return

    switch (msg.getType()) {
      case GameMessage_Type.MSG_QUEUE_UNIT_CREATE:
      case GameMessage_Type.MSG_DOZER_CONSTRUCT:
      case GameMessage_Type.MSG_DOZER_CONSTRUCT_LINE:
        ++this.m_buildCommands
        break
    }
  }

  /** Loop through all objects and count up the ones we want. (Very Slow!!!) */
  collectUnitCountStats(): void {
    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      if (
        !(obj.isKindOf(KindOfType.KINDOF_INFANTRY) || obj.isKindOf(KindOfType.KINDOF_VEHICLE)) || obj.isNeutralControlled()
        || obj.getControllingPlayer()!.getSide() === 'Civilian'
      ) continue

      if (obj.getControllingPlayer()!.isLocalPlayer()) {
        ++this.m_playerUnits
      } else {
        ++this.m_AIUnits
      }
    }
  }

  /** call every frame and only do stuff when our time is up */
  update(): void {
    const playStats = G.TheWritableGlobalData!.m_playStats
    if ((this.m_lastUpdate + playStats * LOGICFRAMES_PER_SECOND) >>> 0 > G.TheGameLogic!.getFrame()) return

    this.collectUnitCountStats()

    if (this.m_isScrolling) {
      this.m_scrollTime = (this.m_scrollTime + (G.TheGameLogic!.getFrame() - this.m_scrollBeginTime)) >>> 0
      this.m_scrollBeginTime = G.TheGameLogic!.getFrame()
    }

    this.m_timeCount = (this.m_timeCount + playStats) | 0
    this.writeStatInfo()

    this.zeroOutStats()

    this.m_lastUpdate = G.TheGameLogic!.getFrame() | 0
  }

  incrementScrollMoveCount(): void { ++this.m_scrollMapCommands }
  incrementAttackCount(): void { ++this.m_attackCommands }
  incrementBuildCount(): void { ++this.m_buildCommands }
  incrementMoveCount(): void { ++this.m_moveCommands }

  /** Write the end of the file */
  writeFileEnd(): void {
    // open the file
    const f = fopen(this.m_statsFileName, 'a')
    if (!f) return

    this.m_timeCount = (this.m_timeCount + Math.trunc(((G.TheGameLogic!.getFrame() - this.m_lastUpdate) >>> 0) / LOGICFRAMES_PER_SECOND)) | 0
    this.writeStatInfo()
    fputs('---------------------------------------------------\n', f)

    // Time
    fputs(`End Time:\t${asctime(Clock.now())}\n`, f)

    fputs('=KEY===============================================\n', f)
    fputs('Time* = The Time Interval\n', f)
    fputs('BC = Build Commands\n', f)
    fputs('MC = Move Commands\n', f)
    fputs('AC = Attack Commands\n', f)
    fputs('SMC = Scroll Map Commands\n', f)
    fputs('ST* = Scroll Time in Seconds\n', f)
    fputs('OC = Other Commands (N/A)\n', f)
    fputs("$$$ = Local Player's Cash Amount\n", f)
    fputs("#PU = # of Player's Units\n", f)
    fputs("#AIU = # of AI's Units\n", f)
    fputs('===================================================\n', f)
    fputs(`* Times are in Game Seconds which are based off of frames. Current fps is set to ${LOGICFRAMES_PER_SECOND}\n`, f)

    f.close()
  }

  /** Start our logging on the amount of time we're scrolling */
  startScrollTime(): void {
    this.m_isScrolling = true
    this.m_scrollBeginTime = G.TheGameLogic!.getFrame()
    ++this.m_scrollMapCommands
  }

  /** end our logging on the amount of time we're scrolling */
  endScrollTime(): void {
    if (!this.m_isScrolling) return

    this.m_isScrolling = false

    this.m_scrollTime = (this.m_scrollTime + (G.TheGameLogic!.getFrame() - this.m_scrollBeginTime)) >>> 0
  }

  zeroOutStats(): void {
    this.m_buildCommands = 0
    this.m_moveCommands = 0
    this.m_attackCommands = 0
    this.m_scrollMapCommands = 0
    this.m_AIUnits = 0
    this.m_playerUnits = 0
    this.m_scrollTime = 0
  }

  /** create the filename based off of map time and date */
  createFileName(): void {
    // Date and Time
    const t = Clock.now()
    const hour = t.getHours()
    const datestr = `_${MONTHS[t.getMonth()]}${two(t.getDate())}_${two(hour % 12 || 12)}${two(t.getMinutes())}${hour < 12 ? 'AM' : 'PM'}`
    const name = getFileName(G.TheWritableGlobalData!.m_mapName).slice(0, -4) // .map
    this.m_statsFileName = `${statsDir}${name}${datestr}.txt`
  }

  /** create the header of the file */
  writeInitialFileInfo(): void {
    // open the file
    const f = fopen(this.m_statsFileName, 'w')
    if (!f) return

    fputs('---------------------------------------------------\n', f)
    // Time
    fputs(`Date:\t${asctime(Clock.now())}`, f)

    // Map
    fputs(`Map:\t${G.TheWritableGlobalData!.m_mapName}\n`, f)

    // Side
    fputs(`Side:\t${G.ThePlayerList!.getLocalPlayer()!.getSide()}\n`, f)
    fputs('---------------------------------------------------\n\n', f)

    fputs('Time*\tBC\tMC\tAC\tSMC\tST*\tOC\t$$$\t#PU\t#AIU\n', f)
    this.collectUnitCountStats()
    const m = G.ThePlayerList!.getLocalPlayer()!.getMoney()!
    fputs(row(
      0, this.m_buildCommands, this.m_moveCommands, this.m_attackCommands,
      this.m_scrollMapCommands, 0, /*other commands*/ 0, m.countMoney(),
      this.m_playerUnits, this.m_AIUnits,
    ), f)
    // initial stats
    // we don't want a file pointer open for seconds on end... we'll open it each time.
    f.close()
  }

  /** Write out the stats */
  writeStatInfo(): void {
    // open the file
    const f = fopen(this.m_statsFileName, 'a')
    if (!f) return
    const m = G.ThePlayerList!.getLocalPlayer()!.getMoney()!

    fputs(row(
      this.m_timeCount, this.m_buildCommands, this.m_moveCommands, this.m_attackCommands,
      this.m_scrollMapCommands, Math.trunc(this.m_scrollTime / LOGICFRAMES_PER_SECOND), /*other commands*/ 0, m.countMoney(),
      this.m_playerUnits, this.m_AIUnits,
    ), f)

    f.close()
  }
}
