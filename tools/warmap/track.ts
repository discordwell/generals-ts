/** Reads what `rust/melee ... track=FILE` has written: the ground, and for each second where everybody is, who has died, who has hit whom and where superweapons strike. */

export interface Army { player: number; number: number; side: string; x: number; y: number }
/** Six bytes for each: player, kind (0 building, 1 on foot, 2 vehicle, 3 in the air), x and y of 16 bits */
export type Dots = Uint8Array
export interface Second { frame: number; things: Dots; gone: Dots; /** Two bytes: who, whom */ hits: Uint8Array; strikes: Dots }
export interface Track { steps: number; /** Points on a side, two bytes each: height, and how deep water stands there */ ground: number; heights: Uint8Array; width: number; height: number; players: Army[]; seconds: Second[] }

const MARK = 'WARMAP 1\n'
export function readTrack(file: Buffer): Track {
  if (file.toString('latin1', 0, MARK.length) !== MARK) throw new Error('this is no record of a war')
  let at = MARK.length
  const number = (): number => file.readUInt32LE((at += 4) - 4), bytes = (many: number): Uint8Array => file.subarray(at, at += many)
  const head = JSON.parse(Buffer.from(bytes(number())).toString()) as Omit<Track, 'heights' | 'seconds'>
  const heights = bytes(head.ground * head.ground * 2), seconds: Second[] = []
  /** Each part is its length and so many pieces of this size. A war that was broken off ends in the middle of a second: undefined then. */
  const part = (size: number): Uint8Array | undefined => {
    if (at + 4 > file.length) return undefined
    const long = number() * size
    return at + long > file.length ? undefined : bytes(long)
  }
  while (at + 4 <= file.length) {
    const frame = number(), things = part(6), gone = part(6), hits = part(2), strikes = part(6)
    if (!things || !gone || !hits || !strikes) break
    seconds.push({ frame, things, gone, hits, strikes })
  }
  return { ...head, heights, seconds }
}
