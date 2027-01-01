// Who sits at this machine. The rooms that stand here are his, and what his page sends counts more than what others send.
//
// What comes from this machine and asks for localhost is from him, as long as nobody else is led here. A tunnel or web server of his own may do that and not say who comes (x-forwarded-for). Then strangers come from this machine
// too, and can ask for any name. As soon as one of them has been seen only those pages count that this program has opened: their browser has got a word for it.

import { timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { isFromHere, isLoopback } from '../relay/server.ts'

/** All codes and all addresses of files begin with it. */
export const SIGN = 'go'
const OPENED = new RegExp(`^/${SIGN}/here/([0-9a-f]{64})/(\\w*(?:\\?.*)?)$`)
const COOKIE = /(?:^|; )here=([0-9a-f]{64})(?:;|$)/

/** What this program opens in the browser, in place of `page`/`path`. */
export const addressHere = (page: string, word: string, path: string): string => `${page}/${SIGN}/here/${word}/${path}`

export class Here {
  private readonly word: Buffer
  private isLedHere = false

  /** `word`: 64 letters that nobody can guess. */
  constructor(word: string) {
    this.word = Buffer.from(word)
  }
  private knows(word = ''): boolean {
    return word.length === this.word.length && timingSafeEqual(Buffer.from(word), this.word)
  }
  /** Has to hear of every request. */
  readonly is = (request: IncomingMessage): boolean => {
    const { headers, socket } = request
    if (!isFromHere(request)) {
      this.isLedHere ||= isLoopback(socket.remoteAddress ?? '') && headers['x-forwarded-for'] === undefined
      return false
    }
    return !this.isLedHere || this.knows(COOKIE.exec(headers.cookie ?? '')?.[1])
  }
  /** Whether it was the address that this program has opened. The browser gets the word, and goes on to the page. */
  opens(request: IncomingMessage, response: ServerResponse): boolean {
    const [, word, path] = OPENED.exec(request.url!) ?? []
    if (!this.knows(word) || !isFromHere(request)) return false
    response.writeHead(302, { location: `/${path}`, 'set-cookie': `here=${word}; Path=/; HttpOnly; SameSite=Strict`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', connection: 'close' }).end()
    return true
  }
}
