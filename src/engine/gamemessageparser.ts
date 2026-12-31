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

// Translated to TypeScript and changed: GameMessageParser.cpp, GameMessageParser.h.

import { GameMessageArgumentDataType, type GameMessage } from './all.ts'

/** So many arguments of one type, one behind the other. */
export class GameMessageParserArgumentType {
  m_next: GameMessageParserArgumentType | null = null
  declare m_type: GameMessageArgumentDataType
  declare m_argCount: number

  constructor(type: GameMessageArgumentDataType, argCount: number) {
    this.m_type = type
    this.m_argCount = argCount
  }

  destroy(): void {}

  getNext(): GameMessageParserArgumentType | null {
    return this.m_next
  }

  setNext(next: GameMessageParserArgumentType | null): void {
    this.m_next = next
  }

  getArgCount(): number {
    return this.m_argCount
  }

  getType(): GameMessageArgumentDataType {
    return this.m_type
  }
}

export class GameMessageParser {
  m_first: GameMessageParserArgumentType | null = null
  m_last: GameMessageParserArgumentType | null = null
  m_argTypeCount: number = 0

  constructor(msg: GameMessage | null = null) {
    if (msg === null) return

    const argCount = msg.getArgumentCount()
    let lasttype: GameMessageArgumentDataType = GameMessageArgumentDataType.ARGUMENTDATATYPE_UNKNOWN
    let thisTypeCount = 0

    for (let i = 0; i < argCount; ++i) {
      const type = msg.getArgumentDataType(i)
      // A file has a byte for how many of a type follow each other. Only a large battle has more, and they are written as several types.
      if (type !== lasttype || thisTypeCount === 0xff) {
        if (thisTypeCount > 0) {
          this.addArgType(lasttype, thisTypeCount)
          ++this.m_argTypeCount
        }
        lasttype = type
        thisTypeCount = 0
      }
      ++thisTypeCount
    }
    if (thisTypeCount > 0) {
      this.addArgType(lasttype, thisTypeCount)
      ++this.m_argTypeCount
    }
  }

  destroy(): void {
    let temp: GameMessageParserArgumentType | null = null
    while (this.m_first !== null) {
      temp = this.m_first.getNext()
      this.m_first.destroy()
      this.m_first = temp
    }
  }

  getFirstArgumentType(): GameMessageParserArgumentType | null {
    return this.m_first
  }

  /** Does not count: whoever adds from outside gets 0 from getNumTypes(), as in the C++. */
  addArgType(type: GameMessageArgumentDataType, argCount: number): void {
    if (this.m_first === null) {
      this.m_first = new GameMessageParserArgumentType(type, argCount)
      this.m_last = this.m_first
      return
    }

    this.m_last!.setNext(new GameMessageParserArgumentType(type, argCount))
    this.m_last = this.m_last!.getNext()
  }

  getNumTypes(): number {
    return this.m_argTypeCount
  }
}
