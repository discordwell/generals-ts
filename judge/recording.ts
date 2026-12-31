/** Recordings of skirmishes that nobody has played: a map, computer players, and no orders. The format is RecorderClass::startRecording's. */
import { GameMessage_Type } from '../src/engine/enums.ts'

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
