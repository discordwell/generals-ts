// The page's side of alikeworker.ts

import type { Games } from '../folders.ts'
import type { FromAlike, ToAlike } from './alikeworker.ts'
import type { Behind } from './theirprints.ts'

/** The name of the script of alikeworker.ts */
declare const ALIKE: string

export class Theirs {
  private declare readonly worker: Worker
  private readonly asked = new Map<number, { resolve(behind: Behind[]): void; reject(error: Error): void }>()
  private last = 0
  /** Why the worker never answers again */
  private dead: Error | null = null

  /** It begins at once, and has looked at all maps some seconds later. */
  constructor(games: Games) {
    this.worker = new Worker(new URL(ALIKE, document.baseURI), { type: 'module' })
    this.worker.onerror = ({ message }) => {
      this.dead = new Error(message || 'the script that compares maps did not come')
      for (const { reject } of this.asked.values()) reject(this.dead)
      this.asked.clear()
    }
    this.worker.onmessage = ({ data }: MessageEvent<FromAlike>) => {
      const asked = this.asked.get(data.id)
      this.asked.delete(data.id)
      if ('why' in data) asked?.reject(new Error(data.why))
      else asked?.resolve(data.behind)
    }
    this.tell({ games })
  }
  private tell(words: ToAlike): void { this.worker.postMessage(words) }
  /** Those out of which this one was made, the nearest first. What is on `besides` too does not count. */
  behind(map: Uint8Array, besides: Uint8Array | null = null): Promise<Behind[]> {
    if (this.dead) return Promise.reject(this.dead)
    return new Promise((resolve, reject) => {
      this.asked.set(++this.last, { resolve, reject })
      this.tell({ id: this.last, map, besides })
    })
  }
  end(): void { this.worker.terminate() }
}
