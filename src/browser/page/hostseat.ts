// This page offers the relay to work the match of its room out for all, in a worker of its own (hostworker.ts). The relay chooses who does: docs/hosted.md, "The computer of a player".

import { mayShare } from '../../rust/helper.ts'
import type { FromHost, HostStart, ToHost } from './hostworker.ts'
import type { GameFile } from './folders.ts'
import { isWebKit } from './which.ts'

/** Where the page has the worker, its program and what runs a thread. Null: it was built without them. */
declare const HOST: { worker: string; program: string; helper: string } | null

/** With fewer processors, or fewer gigabytes where the browser says it, his own picture would stand still beside it: the program of a match takes 0.2 to 0.8 of them. */
const LEAST = 4
/** WebKit has ended the page itself with the engine in Rust in it (which.ts): then the match of all others would stand still with it. `deviceMemory`: some browsers do not say it. */
export const bearsMatch = ({ userAgent, hardwareConcurrency, deviceMemory = LEAST }: { userAgent: string; hardwareConcurrency: number; deviceMemory?: number }): boolean => !isWebKit(userAgent) && hardwareConcurrency >= LEAST && deviceMemory >= LEAST
/** The rules get what the picture, the sound and the letters leave, and more than four win little. */
const threads = (): number => Math.min(Math.max(navigator.hardwareConcurrency - 4, 1), 4)

export class HostSeat {
  /** The folders of the player, as soon as they are open. */
  share: GameFile[][] | null = null
  /** Where the relay is that has the room of this code, and by what it knows this player. Null: no page plays here. */
  offer: ((code: string) => { address: string; token: Uint8Array; loads: number }) | null = null
  /** It plays this match, or '' */
  match = ''
  private worker: Worker | null = null
  private code = ''

  /** In each round: the room in which this page is, or ''. */
  look(code: string): void {
    // While it plays the match a room may get another address. It is known by the old one too.
    if (code === this.code || (this.match !== '' && code !== '')) return
    this.end()
    this.code = code
    const { offer, share } = this
    if (code === '' || !offer || !share || !HOST || !mayShare() || !bearsMatch(navigator)) return
    const worker = this.worker = new Worker(new URL(HOST.worker, self.location.href), { type: 'module' }), { address, token, loads } = offer(code)
    worker.onmessage = ({ data }: MessageEvent<FromHost>) => {
      if (data.kind === 'match') this.match = data.match
      else console.log(`[host] ${data.what}`)
    }
    worker.onerror = ({ message }) => console.warn(`This page cannot play for others: ${message}`)
    const start: HostStart = { address, program: HOST.program, helper: HOST.helper, share, who: { code, token, threads: threads(), loads } }
    worker.postMessage(start satisfies ToHost)
  }
  /** His tab is hidden, or to be seen again. */
  hide(isHidden: boolean): void { this.worker?.postMessage((isHidden ? 'hidden' : 'seen') satisfies ToHost) }
  /** He goes, and somebody else goes on with the match. */
  end(): void {
    this.worker?.postMessage('goes' satisfies ToHost)
    this.worker = null
    this.match = ''
  }
}
