/** The files of recordings, in the format of RecorderClass::startRecording: read, and written for skirmishes that nobody has played, with a map, computer players, and no orders. */
import { GameMessageArgumentDataType as A, GameMessage_Type } from '../src/engine/enums.ts'

export interface Skirmish {
  /** The folder of the map, in lower case: the reference takes another map when it does not know the name. */
  map: string
  seed: number
  /** The frame in which the recording ends. */
  end: number
  /** As in GameInfoToAsciiString: "CH,colour,template,start position,team" for a computer player (E, M or H), "HName,0,0,TT,colour,template,start position,team,1" for a person. */
  slots: string[]
  /** The slot of the person who recorded it, -1 for nobody. */
  local: number
  cash?: number
  /** Only one super weapon for each player. */
  oneSuperweapon?: boolean
  /** The first game, whose settings know neither a limit of superweapons nor the cash. */
  isGenerals?: boolean
}

export const WATCHER = 'HWatcher,0,0,TT,-1,-2,-1,-1,1'

const zeroEnded = (text: string, encoding: 'latin1' | 'utf16le'): Buffer => Buffer.from(`${text}\0`, encoding)
const int32 = (...values: number[]): Buffer => Buffer.from(Int32Array.from(values).buffer)
const order = (frame: number, type: number, player: number, ...rest: number[]): Buffer => Buffer.concat([int32(frame, type, player), Buffer.from(rest)])

export function recordingOf(s: Skirmish): Buffer {
  const slots = [...s.slots, ...new Array<string>(8 - s.slots.length).fill('X')]
  const cash = s.isGenerals ? '' : `SR=${s.oneSuperweapon ? 1 : 0};SC=${s.cash ?? 10000};O=N;`
  const options = `${s.isGenerals ? '' : 'US=1;'}M=07maps/${s.map};MC=0;MS=0;SD=${s.seed};C=100;${cash}S=${slots.join(':')}:;`
  return Buffer.concat([
    Buffer.from('GENREP', 'latin1'), int32(0, 0, s.end), Buffer.alloc(2 + 8), // times, frames, lost its step, left early, who lost the connection
    zeroEnded('Recording', 'utf16le'), Buffer.alloc(16), // the date
    zeroEnded('Version 1.04', 'utf16le'), zeroEnded('', 'utf16le'), int32(0x10004, 0, 0), // the program and the sums of its rules
    zeroEnded(options, 'latin1'), zeroEnded(String(s.local), 'latin1'), int32(1, 2, 0, 60), // difficulty, GAME_SKIRMISH, rank points, frames a second
    order(s.end, GameMessage_Type.MSG_CLEAR_GAME_DATA, 2, 0),
  ])
}

export interface Order {
  frame: number
  type: number
  player: number
  /** A location or a point is an array. */
  args: { kind: number; value: number | number[] }[]
}

export interface Recording {
  /** How many frames the program counted, and what it noted at the end: a mismatch, and who lost the connection. */
  frames: number
  lostStep: boolean
  version: string
  built: string
  versionNumber: number
  /** Checksums of the program with its scripts, and of the rules. */
  program: number
  rules: number
  /** GameInfoToAsciiString's. */
  options: string
  mode: number
  orders: Order[]
}

export function readRecording(bytes: Uint8Array): Recording {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  let at = 6
  const text = (size: 1 | 2): string => {
    let text = ''
    for (let c; (c = size === 1 ? view.getUint8(at) : view.getUint16(at, true)) !== 0; at += size) text += String.fromCharCode(c)
    at += size
    return text
  }
  const int = (): number => view.getInt32((at += 4) - 4, true)
  const real = (): number => view.getFloat32((at += 4) - 4, true)
  at += 8 // when it began and ended
  const frames = int(), lostStep = bytes[at] !== 0
  at += 10
  text(2) // its name
  at += 16 // the date
  const version = text(2), built = text(2), versionNumber = int(), program = int() >>> 0, rules = int() >>> 0, options = text(1)
  text(1) // who has recorded it
  at += 4
  const mode = int()
  at += 8
  const orders: Order[] = []
  while (at + 13 <= bytes.length) {
    const order: Order = { frame: int(), type: int(), player: int(), args: [] }
    const rows = Array.from({ length: bytes[at++]! }, () => [bytes[at++]!, bytes[at++]!] as const)
    for (const [kind, count] of rows) for (let i = 0; i < count; ++i) {
      order.args.push({ kind, value: kind === A.ARGUMENTDATATYPE_REAL ? real() : kind === A.ARGUMENTDATATYPE_BOOLEAN ? bytes[at++]! : kind === A.ARGUMENTDATATYPE_LOCATION ? [real(), real(), real()]
        : kind === A.ARGUMENTDATATYPE_PIXEL ? [int(), int()] : kind === A.ARGUMENTDATATYPE_PIXELREGION ? [int(), int(), int(), int()] : kind === A.ARGUMENTDATATYPE_WIDECHAR ? view.getUint16((at += 2) - 2, true) : int() })
    }
    orders.push(order)
  }
  return { frames, lostStep, version, built, versionNumber, program, rules, options, mode, orders }
}

/** Of a game between people: for each frame with a checksum the one that the players' programs made. Where they had lost their step and made different ones it ends. */
export function checksumsOf(recording: Recording): Map<number, number> {
  const every = Number(/;C=(\d+);/.exec(recording.options)?.[1] ?? 100), sums = new Map<number, Set<number>>(), counts = new Map<number, number>(), before = new Map<number, { sum: number; frame: number }>()
  for (const { type, player, args, frame: said } of recording.orders) {
    if (type !== GameMessage_Type.MSG_LOGIC_CRC) continue
    const sum = args[0]!.value as number, last = before.get(player)
    before.set(player, { sum, frame: said })
    // At the end of a game a program may say its last one again, hundreds of frames later. One in its time is another one: as long as nothing moves they are all the same.
    if (last?.sum === sum && said - last.frame > 1.5 * every) continue
    // Each comes some frames later, when the network has brought it to everybody. The first is that of frame 100: nothing goes over the network before the game has begun.
    const count = (counts.get(player) ?? 0) + 1, frame = count * every
    counts.set(player, count)
    if (!sums.has(frame)) sums.set(frame, new Set())
    sums.get(frame)!.add(sum >>> 0)
  }
  const parted = Math.min(...[...sums].filter(([, those]) => those.size > 1).map(([frame]) => frame))
  return new Map([...sums].filter(([frame]) => frame < parted).map(([frame, [sum]]) => [frame, sum!]))
}
