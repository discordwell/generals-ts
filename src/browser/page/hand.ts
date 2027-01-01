// A worker that is there only as long as it has something to do.

import { type Link, linkTo } from '../link.ts'

/**
 * Milliseconds after which one goes that has nothing to do. A memory of WebAssembly never gets smaller, a net keeps what it needs of the graphics card, and through most of a game nobody asks for anything. The next one is there in a
 * moment.
 */
const STAYS = 5_000

/** Answers by their kind: each of them is the one to one question. */
type Answers = { [kind: string]: (data: never) => void }

export class Hand {
  private readonly begin: () => Worker
  private readonly answers: Answers
  private worker: Worker | null = null
  private link: Link | null = null
  /** Questions without an answer yet */
  private due = 0
  private goes: ReturnType<typeof setTimeout> | undefined

  /** `begin` starts the worker and tells it what it needs to know. */
  constructor(begin: () => Worker, answers: Answers) {
    this.begin = begin
    this.answers = answers
  }

  ask(kind: string, data: unknown, transfer: Transferable[] = []): void {
    clearTimeout(this.goes)
    this.due++
    if (!this.link) {
      this.worker = this.begin()
      this.link = linkTo(this.worker)
      for (const [kind, hear] of Object.entries(this.answers)) this.link.on(kind, (data: never) => {
        if (--this.due === 0) this.goes = setTimeout(() => this.end(), STAYS)
        hear(data)
      })
    }
    this.link.send(kind, data, transfer)
  }

  end(): void {
    clearTimeout(this.goes)
    this.worker?.terminate()
    this.worker = this.link = null
    this.due = 0
  }
}
