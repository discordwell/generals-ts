// A war seen from above, as `rust/warmap` tells it: first the ground and who takes part, then for each second where everybody is, who has died, who has hit whom, where superweapons strike, and what each has. In files it is one behind the other, and over the
// line of a stream each part comes by itself.

import { type Row, ROW, rowOf } from './person.ts'

export interface Army { player: number; number: number; /** Of a person, or '' */ name: string; /** As the rules call it: "ChinaTankGeneral" */ side: string; /** 0xrrggbb */ colour: number; x: number; y: number }
export interface Spot { what: 'bridge' | 'tech'; x: number; y: number }
/** Six bytes for each: player, kind (0 building, 1 on foot, 2 vehicle, 3 in the air), x and y of 16 bits. In `hits` the second one is whose thing was hit, and where it stood. */
export type Dots = Uint8Array
export interface Second { frame: number; things: Dots; gone: Dots; /** One for each that was hurt: who, whom, x and y */ hits: Dots; strikes: Dots; /** By the number of the player in the engine */ rows: ReadonlyMap<number, Row> }
export interface Head { steps: number; /** Points on a side, two bytes each: height, and how deep water stands there */ ground: number; heights: Uint8Array; width: number; height: number; players: Army[]; places: Spot[] }

const MARK = 'WARMAP 2\n', DOT = 6
/** Reads on from where it was. Undefined: it ends in the middle. */
class Reader {
  at = 0
  private readonly bytes: Uint8Array
  private readonly view: DataView
  constructor(bytes: Uint8Array) {
    this.bytes = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) // A Buffer of Node gives no copy when it is asked for a slice.
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  }
  get isAtEnd(): boolean { return this.at >= this.bytes.length }
  number(): number | undefined { return this.at + 4 > this.bytes.length ? undefined : this.view.getUint32((this.at += 4) - 4, true) }
  take(many: number): Uint8Array | undefined { return this.at + many > this.bytes.length ? undefined : this.bytes.subarray(this.at, this.at += many) }
  /** Its length, and so many pieces of this size */
  part(size: number): Uint8Array | undefined {
    const long = this.number()
    return long === undefined ? undefined : this.take(long * size)
  }
}
function headFrom(from: Reader): Head {
  if (new TextDecoder('latin1').decode(from.take(MARK.length)) !== MARK) throw new Error('this is no record of a war')
  const text = from.part(1), head = text && JSON.parse(new TextDecoder().decode(text)) as Omit<Head, 'heights'>, heights = head && from.take(head.ground * head.ground * 2)
  if (!heights) throw new Error('this record of a war has no ground')
  return { ...head, heights }
}
function secondFrom(from: Reader): Second | null {
  const frame = from.number(), things = from.part(DOT), gone = from.part(DOT), hits = from.part(DOT), strikes = from.part(DOT), rows = from.part(4 * (1 + ROW))
  if (frame === undefined || !things || !gone || !hits || !strikes || !rows) return null
  const words = new Uint32Array(rows.slice().buffer)
  return { frame, things, gone, hits, strikes, rows: new Map(Array.from({ length: words.length / (1 + ROW) }, (_, i) => [words[i * (1 + ROW)]!, rowOf(words.subarray(i * (1 + ROW) + 1, (i + 1) * (1 + ROW)))])) }
}
export const readHead = (bytes: Uint8Array): Head => headFrom(new Reader(bytes))
export function readSecond(bytes: Uint8Array): Second {
  const second = secondFrom(new Reader(bytes))
  if (!second) throw new Error('this second of a war is not whole')
  return second
}
/** The same bytes piece by piece, as a machine says them over a line: the head, and each second */
export function piecesOf(file: Uint8Array): { head: Uint8Array; seconds: Uint8Array[] } {
  const from = new Reader(file), seconds: Uint8Array[] = []
  headFrom(from)
  const head = file.subarray(0, from.at)
  for (let at = from.at; !from.isAtEnd && secondFrom(from); at = from.at) seconds.push(file.subarray(at, from.at))
  return { head, seconds }
}
/** A whole file. A war that was broken off ends in the middle of a second. */
export function readTrack(file: Uint8Array): Head & { seconds: Second[] } {
  const from = new Reader(file), head = headFrom(from), seconds: Second[] = []
  while (!from.isAtEnd) {
    const second = secondFrom(from)
    if (!second) break
    seconds.push(second)
  }
  return { ...head, seconds }
}

export function* over(dots: Dots): Generator<{ player: number; kind: number; x: number; y: number }> {
  for (let i = 0; i < dots.length; i += DOT) yield { player: dots[i]!, kind: dots[i + 1]!, x: dots[i + 2]! | dots[i + 3]! << 8, y: dots[i + 4]! | dots[i + 5]! << 8 }
}
/** The army's name as the rules have it, in words: "ChinaTankGeneral" is "China Tank General" */
export const wordsOf = (side: string): string => side.replace(/(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/g, ' ')
