// The orders that people have given in games whose recordings lie in a folder, as they would go over the line: to try and to count with, without the game.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Coord3D, G, GameMessage, GameMessageArgumentDataType as A, type GameMessage_Type } from '../src/engine/all.ts'
import { orderToBytes } from '../src/engine/networkorders.ts'
import { readRecording } from './recording.ts'

export interface Given {
  frame: number
  bytes: Uint8Array
}

/** What the game gives a name goes over the line by its name. Without the game each gets one that is invented, and as long as they are. */
function invented(kind: string, id: number): string {
  let name = kind, seed = Math.imul(id + 1, 0x9E3779B1) ^ kind.charCodeAt(0)
  for (let left = 12 + (seed >>> 28); left > 0; --left) {
    seed = Math.imul(seed ^ seed >>> 15, 0x2C1B3C6D) + left | 0
    name += String.fromCharCode(97 + (seed >>> 8) % 26)
  }
  return name
}
function invent(): void {
  const named = (kind: string) => (id: number): { getName(): string; getUpgradeName(): string } => ({ getName: () => invented(kind, id), getUpgradeName: () => invented(kind, id) })
  Object.assign(G, {
    ThePlayerList: { getLocalPlayer: () => ({ getPlayerIndex: () => 0 }) },
    TheScienceStore: { getInternalNameForScience: (id: number) => invented('S', id) },
    TheUpgradeCenter: { findUpgradeByKey: named('U') },
    TheThingFactory: { findByTemplateID: named('T') },
    TheSpecialPowerStore: { findSpecialPowerTemplateByID: named('P') },
  })
}

/** Of each player his orders, in the order of time. */
function read(file: string): Given[][] {
  const players = new Map<number, Given[]>()
  for (const { frame, type, player, args } of readRecording(readFileSync(file)).orders) {
    const msg = new GameMessage(type as GameMessage_Type)
    for (const { kind, value } of args) {
      if (Array.isArray(value)) {
        if (kind === A.ARGUMENTDATATYPE_LOCATION) msg.appendLocationArgument(new Coord3D(...value as [number, number, number]))
      } else switch (kind) {
        case A.ARGUMENTDATATYPE_INTEGER: msg.appendIntegerArgument(value); break
        case A.ARGUMENTDATATYPE_REAL: msg.appendRealArgument(value); break
        case A.ARGUMENTDATATYPE_BOOLEAN: msg.appendBooleanArgument(value !== 0); break
        case A.ARGUMENTDATATYPE_OBJECTID: msg.appendObjectIDArgument(value); break
        case A.ARGUMENTDATATYPE_WIDECHAR: msg.appendWideCharArgument(value); break
      }
    }
    const order = orderToBytes(msg)
    if (!order) continue
    if (!players.has(player)) players.set(player, [])
    players.get(player)!.push({ frame, bytes: order })
  }
  return [...players.values()]
}

/** Everybody who has played for so many minutes at least. */
export function peopleOf(folder: string, minutes: number): Given[][] {
  invent()
  return readdirSync(folder).filter(name => /\.rep$/i.test(name)).sort().flatMap(name => read(join(folder, name))).filter(orders => orders.at(-1)!.frame > minutes * 1800)
}
