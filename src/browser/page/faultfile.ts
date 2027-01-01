// The file with which a player hands over a fault: all that is needed to play the game again up to where it stood. One JSON, compressed with gzip.
// A round is one call of GameLogic::update. While a script holds the time, rounds pass and the frame stays.

import { GAME_SHELL } from '../../engine/enums.ts'
import type { Difference } from '../../engine/network.ts'
import { RandomValue } from '../../engine/randomvalue.ts'
import { joined, type News, type Played } from '../../rust/history.ts'
import type { Settings } from './settings.ts'

/** So the names of these files end. .gitignore has it, since they hold a picture and texts of the game. */
export const ENDING = '.fault'

/** The three generators of random numbers, and the seed of the logic's. Loading begins with those that are there when the game before has been cleared away. */
export interface Seeds {
  client: number[]
  audio: number[]
  logic: number[]
  base: number
}

/** Settings of the player that the simulation looks at. */
export const GlobalSettings = ['m_useTrees', 'm_useShadowVolumes', 'm_useAlternateMouse', 'm_useDrawModuleLOD'] as const

/** A file that the browser keeps for the player, in base 64. */
export interface KeptFile {
  name: string
  content: string
}

/** What the game begins with: the menus have set it, and MSG_NEW_GAME or GameState::loadGame starts from it. */
export interface Beginning {
  kind: 'new' | 'load'
  /** GAME_SINGLE_PLAYER and so on. */
  mode: number
  mapName: string
  pendingFile: string
  /** The logic counts in the menus too, until the map is loaded. Older files do not have it. */
  frame?: number
  /** As in the head of a recording. */
  skirmish: string | null
  challenge: string | null
  /** Of a game against others, and the slot of this player or -1. Older files do not have it. */
  network?: { settings: string; slot: number } | null
  /** Of the global data, by the names there. */
  settings: Record<string, boolean>
  campaign: { name: string; mission: string; difficulty: number; rankPoints: number; playerTemplate: number }
  seeds: Seeds
  /** The saved game that is loaded, or the recording that is played. */
  file?: KeptFile
  /** What lies in the folder of the map, with whole paths, when it is one of the player's own. Older files do not have it. */
  map?: KeptFile[]
}

/** A message of the command list: round, GameMessage_Type, player, and for each argument its type and the 32 bits of its numbers. */
export type Order = [round: number, type: number, player: number, ...args: number[][]]

/**
 * What the simulation asks the client: whether the camera has arrived, how long a speech is, how much detail this computer can show, for less is destroyed slowly on a slow one. It is written down when it changes: round, how often this had been asked in that round before, the
 * question, the answer.
 */
export type Answer = [round: number, before: number, question: string, answer: boolean | number | number[]]

/** hasMusicTrackCompleted is asked in each round for each piece of music, so its question is the name that is there already. */
export const musicQuestion = (track: string, times: number): string => (times === 1 ? track : `${track} ${times}`)

/** The checksum of the original, which the logic takes each 100 frames, and the bytes of faulttrail.ts. */
export type Sum = [round: number, frame: number, crc: number, trail: string]

export interface Place {
  x: number
  y: number
  z: number
  angle: number
  pitch: number
  zoom: number
}

/** How things stood between two rounds. */
export interface Standing {
  rounds: number
  frame: number
  camera: Place | null
}

/** What the worker says when it is asked, or when it has stopped. */
export interface Details {
  /** The checksum behind the last round, if a game runs and no round broke off. */
  crc: number | null
  selected: { id: number; name: string }[]
  /** Milliseconds of the last frames. */
  times: number[]
  graphics: string
  options: string
  width: number
  height: number
  /** Of a game over a network in which the players have parted. */
  difference?: Difference | null
}

/** Between two rounds the client has taken random numbers of the simulation, which it never should: the generator before this round, and who did it. */
export type Theft = [round: number, seed: number[], by: string]

export interface Log {
  begin: Beginning
  orders: Order[]
  answers: Answer[]
  sums: Sum[]
  thefts: Theft[]
  /** Rounds before which the game was saved. Object::xfer works out the angle and the place of each object anew, also when it writes, so the game goes on a little otherwise. Older files do not have it. */
  saves?: number[]
  /** seedSum() behind each round. In the file the bytes of a Uint32Array. */
  seeds: string
  end: Standing
  /** When the engine in Rust has the frames: then there are no rounds, and this is what plays the game again. */
  rust?: Played | undefined
}

/** Goes up when what is in the file changes. */
export const FORM = 2

/** What the page gets every few seconds. */
export interface Piece {
  orders: Order[]
  answers: Answer[]
  sums: Sum[]
  thefts: Theft[]
  saves?: number[]
  seeds: Uint32Array
  end: Standing
  rust?: News | undefined
}

/** What does not change while the game runs. */
export interface About {
  /** The commit of the program. */
  program: string
  isGenerals: boolean
  /** `memory` is what the computer has, in GB, and `heap` what the page's own thread takes, in bytes: no browser says it of a worker. */
  browser: { name: string; language: string; processors: number; memory: number | null; heap: number | null; ratio: number; settings: Settings }
  /** They say which version the player has. */
  archives: { name: string; size: number; time: string }[]
}

export interface FaultFile extends About {
  form: typeof FORM
  /** By which way it came: the key, the link, after an error, while nothing answered, or at the next visit after the whole page had gone. */
  reason: 'key' | 'link' | 'error' | 'silence' | 'lost'
  time: string
  error: { message: string; details: string } | null
  /** Errors and warnings of the page and the worker. */
  said: string[]
  details: Details | null
  /** All games since the page began, also the battle behind the menu. The last is the one that ran. */
  games: Log[]
  picture: string
}

/** Tells two states of the generator apart, without garbage. */
export function seedSum(): number {
  let sum = 2166136261 | 0
  const seed = RandomValue.theGameLogicSeed
  for (let i = 0; i < 6; i++) sum = Math.imul(sum ^ seed[i]!, 16777619)
  return sum >>> 0
}

export function toBase64(bytes: Uint8Array): string {
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}
export const fromBase64 = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), c => c.charCodeAt(0))

/** All that the worker tells while the game runs, by the kinds of its messages. */
export class Told {
  readonly said: string[] = []
  readonly games: (Omit<Log, 'seeds'> & { saves: number[]; seeds: Uint8Array<ArrayBuffer>[] })[] = []
  details: Details | null = null
  about: About | null = null
  /** By which the page knows this game again. */
  visit = ''

  readonly take = {
    'fault about': (about: About) => void (this.about = about),
    'fault visit': (visit: string) => void (this.visit = visit),
    /** The last hundred. */
    'fault said': (text: string) => {
      const last = this.said.at(-1)
      if (last?.slice(last.indexOf(' ')) !== text.slice(text.indexOf(' ')) && this.said.push(text) > 100) this.said.shift()
    },
    'fault begin': (begin: Beginning) => void this.games.push({ begin, orders: [], answers: [], sums: [], thefts: [], saves: [], seeds: [], end: { rounds: 0, frame: 0, camera: null } }),
    'fault seeds': (seeds: Seeds) => void (this.games.at(-1)!.begin.seeds = seeds),
    'fault piece': ({ orders, answers, sums, thefts, saves = [], seeds, end, rust }: Piece) => {
      const game = this.games.at(-1)
      if (game === undefined) return
      game.orders.push(...orders)
      game.answers.push(...answers)
      game.sums.push(...sums)
      game.thefts.push(...thefts)
      game.saves.push(...saves)
      if (seeds.length > 0) game.seeds.push(new Uint8Array(seeds.buffer as ArrayBuffer))
      game.end = end
      if (rust) game.rust = joined(game.rust, rust)
    },
    'fault details': (details: Details) => void (this.details = details),
  }

  async file(reason: FaultFile['reason'], time: Date, error: FaultFile['error'], picture: Blob | null): Promise<Blob> {
    const file: FaultFile = {
      form: FORM, ...this.about!, reason, time: time.toISOString(), error, said: this.said, details: this.details,
      games: await Promise.all(this.games.map(async game => ({ ...game, seeds: toBase64(new Uint8Array(await new Blob(game.seeds).arrayBuffer())) }))),
      picture: picture === null ? '' : toBase64(new Uint8Array(await picture.arrayBuffer())),
    }
    return new Response(new Blob([JSON.stringify(file)]).stream().pipeThrough(new CompressionStream('gzip'))).blob()
  }
}

/** A line of the journal: a message to the page. */
export const toLine = (kind: string, data: unknown): string =>
  `${JSON.stringify([kind, data], (_, value: unknown) => (value instanceof Uint32Array ? { base64: toBase64(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)) } : value))}\n`

/** Null when no game was running. The last line may be cut off, and when the power has failed there may be a hole: what lies behind it is of no use. */
export function readJournal(text: string): Told | null {
  const told = new Told()
  try {
    for (const line of text.split('\n').slice(0, -1)) {
      const [kind, data] = JSON.parse(line, (_, value: { base64?: string } | null) => (value?.base64 === undefined ? value : new Uint32Array(fromBase64(value.base64).buffer))) as [keyof Told['take'], never]
      told.take[kind]?.(data)
    }
  } catch (error) {
    console.warn('The journal of the last game is damaged.', error)
  }
  const last = told.games.at(-1)
  return told.about === null || last === undefined || last.begin.mode === GAME_SHELL ? null : told
}

/** Errors and warnings of this thread, each behind its time. */
export function listen(tell: (text: string) => void): void {
  const say = (text: string): void => tell(`${new Date().toISOString().slice(11, 19)} ${text}`)
  const textOf = (value: unknown): string => (value instanceof Error ? (value.stack ?? String(value)) : typeof value === 'object' ? JSON.stringify(value) : String(value))
  for (const kind of ['error', 'warn'] as const) {
    const usual = console[kind]
    console[kind] = (...values: unknown[]) => {
      usual(...values)
      say(`${kind}: ${values.map(textOf).join(' ')}`.slice(0, 1000))
    }
  }
  addEventListener('error', event => say(`error: ${(event as ErrorEvent).message ?? 'something was not loaded'}`))
  addEventListener('unhandledrejection', event => say(`error: ${textOf((event as PromiseRejectionEvent).reason)}`))
}
