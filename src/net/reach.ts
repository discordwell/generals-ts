// Before one of two relays (tools/relay/twin.ts) there may be a proxy that holds a WebSocket for as long as the relay behind it is dead, and says neither yes nor no. Meanwhile browsers open no other one to the same address of the network, and
// with whoever rents out machines both relays may stand behind one. So a dead first relay would keep its people from the second one. A plain question gets its no at once: it is asked before a line is opened.
//
// It is asked too where there is only one relay, as soon as a try has come to nothing. Browsers hold back whoever opens WebSockets again and again that do not come about: where none has come about for some minutes, as in the middle of a match,
// Chromium lets each new one wait for one to five seconds after some sixteen of them, and we give a line up after less. So whoever had been gone for a minute stood for up to fourteen seconds more when his network was whole again.

import { LINES } from './abreast.ts'
import type { Connect, Transport } from './client.ts'
import { LARGEST_MESSAGE } from './websocket.ts'

/** Milliseconds: some times there and back to the other side of the world. */
const PATIENCE = 2500
/** And until the next question, so that the browser has given up the connection of the last one. */
const BETWEEN = 50
/** What the start page asks for a room (ENTRY in tools/relay/server.ts), of a room that there is not: any answer will do. tools/relay/keeper.js knows this path too, since nobody else may answer in the place of a dead relay. */
const THERE = '/room/there'

type Hears = (isThere: boolean) => void
/**
 * One for all lines that wait for the same relay, and a new one as soon as it has waited for long enough. As long as anybody asks a browser goes on with the connection that it has begun, and what that has lost on a dead network it sends again
 * after one second, two, four, and so on: after a minute somebody whose network is whole again would wait for another quarter of one.
 */
class Question {
  private static readonly all = new Map<string, Question>()
  private readonly waiting = new Set<Hears>()
  private readonly address: string
  private readonly isOnly: boolean
  private over = new AbortController()
  private timer: ReturnType<typeof setTimeout> | undefined

  private constructor(address: string, isOnly: boolean) {
    this.address = address
    this.isOnly = isOnly
  }
  /** Whoever does not want to hear it any more calls what this gives. `isOnly`: there is no other relay. */
  static ask(address: string, isOnly: boolean, hears: Hears): () => void {
    const key = `${isOnly} ${address}`, known = this.all.get(key), question = known ?? new Question(address, isOnly)
    question.waiting.add(hears)
    if (!known) {
      this.all.set(key, question)
      question.begin()
    }
    return () => {
      if (!question.waiting.delete(hears) || question.waiting.size > 0) return
      this.all.delete(key)
      question.end()
    }
  }
  private begin(): void {
    const over = this.over = new AbortController()
    this.timer = setTimeout(() => {
      over.abort()
      this.timer = setTimeout(() => this.begin(), BETWEEN)
    }, PATIENCE)
    // A program that plays (rust/host) may be there itself, which knows no such path and says so. The no of a proxy before a dead one is above 500.
    fetch(this.address, { signal: over.signal, cache: 'no-store', credentials: 'omit' }).then(({ ok, status }) => ok || (this.isOnly && status < 500), () => false).then(isThere => {
      if (!over.signal.aborted) for (const hears of [...this.waiting]) hears(isThere)
    })
  }
  private end(): void {
    clearTimeout(this.timer)
    this.over.abort()
  }
}

/** For `addresses.map(...)`: before `connect` opens a line to one of several it is asked, and a single one when the last line to it has not come about. Not at the very beginning: from there the page has just come. */
export const reached = (connect: (address: string) => Connect) => (address: string, at: number, all: readonly string[]): Connect => {
  const opens = connect(address), isOnly = all.length < 2, question = address.replace(/^ws/, 'http').replace(/\/(line|play\/[^/]*)$/, THERE)
  let asks = !isOnly && at > 0
  return events => {
    const open = (): Transport => {
      asks = true
      return opens({ ...events, opened() {
        asks = !isOnly
        events.opened()
      } })
    }
    if (!asks) return open()
    let line: Transport | null = null
    const hears = (isThere: boolean): void => {
      end()
      if (isThere) line = open()
      else events.closed()
    }
    const forget = Question.ask(question, isOnly, hears), timer = setTimeout(() => hears(false), PATIENCE), end = (): void => {
      clearTimeout(timer)
      forget()
    }
    return {
      most: LARGEST_MESSAGE, repeats: LINES - 1,
      send(bytes) { line?.send(bytes) },
      close() {
        end()
        line?.close()
      },
    }
  }
}
