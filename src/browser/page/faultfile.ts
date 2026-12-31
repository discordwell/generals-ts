// The file with which a player hands over a fault: all that is needed to play the game again up to where it stood. One JSON, compressed with gzip.
// A round is one call of GameLogic::update. While a script holds the time, rounds pass and the frame stays.

import { RandomValue } from '../../engine/randomvalue.ts'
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
export const GlobalSettings = ['m_useTrees', 'm_useShadowVolumes', 'm_useAlternateMouse'] as const

/** What the game begins with: the menus have set it, and MSG_NEW_GAME or GameState::loadGame starts from it. */
export interface Beginning {
  kind: 'new' | 'load'
  /** GAME_SINGLE_PLAYER and so on. */
  mode: number
  mapName: string
  pendingFile: string
  /** As in the head of a recording. */
  skirmish: string | null
  challenge: string | null
  /** Of the global data, by the names there. */
  settings: Record<string, boolean>
  campaign: { name: string; mission: string; difficulty: number; rankPoints: number; playerTemplate: number }
  seeds: Seeds
  /** The saved game that is loaded, or the recording that is played. */
  file?: { name: string; content: string }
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
}

/** Between two rounds the client has taken random numbers of the simulation, which it never should: the generator before this round, and who did it. */
export type Theft = [round: number, seed: number[], by: string]

export interface Log {
  begin: Beginning
  orders: Order[]
  answers: Answer[]
  sums: Sum[]
  thefts: Theft[]
  /** seedSum() behind each round. In the file the bytes of a Uint32Array. */
  seeds: string
  end: Standing
}

/** Goes up when what is in the file changes. */
export const FORM = 2

export interface FaultFile {
  form: typeof FORM
  /** The commit of the program. */
  program: string
  /** By which way it came: the key, the link, after an error, or while nothing answered. */
  reason: 'key' | 'link' | 'error' | 'silence'
  time: string
  isGenerals: boolean
  error: { message: string; details: string } | null
  /** Errors and warnings of the page and the worker. */
  said: string[]
  /** `memory` is what the computer has, in GB, and `heap` what the page's own thread takes, in bytes: no browser says it of a worker. */
  browser: { name: string; language: string; processors: number; memory: number | null; heap: number | null; ratio: number; settings: Settings }
  /** They say which version the player has. */
  archives: { name: string; size: number; time: string }[]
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

/** Errors and warnings of this thread. */
export function listen(say: (text: string) => void): void {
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
