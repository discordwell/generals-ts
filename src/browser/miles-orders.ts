// What the worker tells the page about sound: src/browser/miles.ts sends it, src/browser/miles-page.ts plays it.

import type { Place } from './speakers.ts'

export type Order =
  /** The samples of a sound effect, those of its channels in turn. They come before the first order to play them. */
  | { do: 'sound'; sound: number; channels: number; rate: number; samples: Int16Array<ArrayBuffer> }
  /** The sound is needed no longer. What still plays goes on to its end. */
  | { do: 'forget'; sound: number }
  /**
   * Plays a sound from sample `from` on. What the handle played before goes on to its end, and with `after` this one waits for it.
   * `muffle` is the highest frequency that comes through, or 0 for all.
   */
  | { do: 'play'; handle: number; sound: number; rate: number; from: number; after: boolean; muffle: number; place: Place }
  /** Plays a file from its beginning: a WAV, or an MP3, which the browser knows how to read. */
  | { do: 'stream'; handle: number; file: Blob; loop: boolean; place: Place }
  | { do: 'pause'; handle: number; pause: boolean }
  | { do: 'stop'; handle: number }
  /** The handle is gone. What it still plays goes on to its end. */
  | { do: 'leave'; handle: number }

export interface Orders {
  orders: Order[]
  /** Of what plays and has changed: handle, volume, x, ahead, up (as in Place) and rate. The rate of a stream is 0. */
  changes: number[]
}

export const CHANGE_SIZE = 6
