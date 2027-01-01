// The ways to a room that two relays keep (tools/relay/twin.ts): the second one lets its people in when the first one is gone.

import type { Connect } from './client.ts'

/** Milliseconds without a word, after which somebody knocks at one after the other. A client whose line has broken off tries again after 200, 600, 1400 and 3000. */
const DEAD = 2800
/** Who is let in hears more than one packet of a connection. */
const LET_IN = 3

/**
 * The addresses of a line, in the order in which they are tried: that of the relay, at `second` where another one stands by, and at `detour`, by way of the server from which the page has come. That one is for whoever does not get to the
 * relay itself, so the relay's own comes once more before it: a page that was busy while it loaded has missed the first answer too. `second` and `detour` are https://name or ''.
 */
export function addressesOf(line: string, second: string, detour: string): string[] {
  const at = (origin: string): string => origin.replace(/^http/, 'ws') + new URL(line).pathname
  return [line, ...(second ? [at(second)] : []), ...(detour ? [line, at(detour)] : [])]
}
/** The same for a program without a browser, which has loaded the page `html` at `address`. */
export function addressesIn(html: string, address: string): string[] {
  const told = (name: string): string => new RegExp(`<meta name="${name}" content="([^"]+)"`).exec(html)?.[1] ?? ''
  const own = told('own'), line = new URL('line', new URL(/<base href="([^"]+)"/.exec(html)?.[1] ?? '/', address))
  return addressesOf(new URL(line.pathname, own || line).href.replace(/^http/, 'ws'), told('second'), own && own !== line.origin ? line.origin : '')
}

export class Ways {
  /** Over which of them something came last. */
  at = 0
  private tried = 0
  private heardAt: number
  private readonly ways: readonly Connect[]
  private readonly now: () => number

  constructor(ways: readonly Connect[], now = (): number => performance.now()) {
    this.ways = ways
    this.now = now
    this.heardAt = now()
  }
  readonly connect: Connect = ({ opened, packet, closed }) => {
    const which = this.tried = this.now() - this.heardAt > DEAD ? (this.tried + 1) % this.ways.length : this.at
    let count = 0
    return this.ways[which]!({
      opened, closed,
      packet: (bytes, cameAt) => {
        if (++count >= LET_IN) {
          this.at = which
          this.heardAt = this.now()
        }
        packet(bytes, cameAt)
      },
    })
  }
}
