// How often and with how many lines one address may come. What it may do in rooms is in src/net/relay.ts. An address is compared and never written down.

import { lookup } from 'node:dns/promises'
import { isIPv6, type Socket } from 'node:net'

/**
 * So many connections at once, and one more after so many milliseconds. To load the page takes five, and a school has one address. When the first of two relays dies in a match that a machine plays, all its people come to the second one within
 * seconds, each with four connections for the room, as many for the match, and some of them again and again: a hall with sixty-four of them has to get in.
 */
const VISITS = 1200
const EACH = 100
/** Six for each of them, and those that are dead and have not ended yet. */
const LINES = 800
/** Addresses that are remembered. */
const ADDRESSES = 50_000
/** So many lines may be about to say what they want, and so many from one address. */
const UNREAD = 1000
const UNREAD_OF_ADDRESS = 200

/**
 * Whoever came to the proxy, by its X-Forwarded-For. What stands in front anybody can have written, so the last entry counts. Behind it a helper on this machine may have added itself, and everybody would
 * come from there. `leads`: whether this is the server of the name by which people come (NameServer). Then it has said before itself who came to it.
 */
export function visitor(forwarded: string, leads: (address: string) => boolean = () => false): string {
  const entries = forwarded.split(',').map(entry => entry.trim().slice(0, 50)).filter(entry => entry !== '' && !/^(::ffff:)?127\.|^::1$/.test(entry)), last = entries.pop() ?? ''
  return leads(last) ? entries.pop() ?? last : last
}

/** Milliseconds between two looks at where a name leads: on the evening it may be led elsewhere. */
const LOOKS = 60_000
/** The server of a name that only leads to this relay (--name). All who load the page by that name come from its address, and would share what one may have. Nobody else can come from there, so what it says of its guests is believed. */
export class NameServer {
  private addresses: ReadonlySet<string> = new Set()
  private readonly hostname: string

  /** `name`: https://NAME, or '' */
  constructor(name: string) {
    this.hostname = name && new URL(name).hostname
    if (!this.hostname) return
    void this.look()
    setInterval(() => void this.look(), LOOKS).unref()
  }
  async look(): Promise<void> {
    // When nobody knows the name for a moment it is where it was.
    const found = await lookup(this.hostname, { all: true }).catch(() => [])
    if (found.length > 0) this.addresses = new Set(found.map(({ address }) => household(address)))
  }
  readonly has = (address: string): boolean => this.addresses.has(household(address))
}

/** Of IPv6 the half that a household has as a whole. */
export function household(address: string): string {
  const [, old] = /^::ffff:([\d.]+)$/i.exec(address) ?? []
  if (old !== undefined || !isIPv6(address)) return old ?? address
  const [front = '', back] = address.split('::')
  const groups = front.split(':').filter(Boolean)
  const behind = back?.split(':').filter(Boolean) ?? []
  while (back !== undefined && groups.length < 8 - behind.length) groups.push('0')
  return groups.concat(behind).slice(0, 4).map(group => parseInt(group, 16).toString(16)).join(':')
}

export class Visitors {
  /** `until`: when all visits are forgotten. */
  private readonly known = new Map<string, { lines: number; until: number }>()

  /** A connection more, unless there are too many. Then `gone` has to be called when it ends. */
  comes(address: string, now: number, lines = LINES): boolean {
    let visitor = this.known.get(address)
    if (!visitor) {
      if (this.known.size >= ADDRESSES) for (const [address, { lines }] of this.known) if (lines === 0) this.known.delete(address)
      this.known.set(address, visitor = { lines: 0, until: now })
    }
    const until = Math.max(visitor.until, now) + EACH
    if (visitor.lines >= lines || until > now + VISITS * EACH) return false
    visitor.lines += 1
    visitor.until = until
    return true
  }
  gone(address: string): void {
    this.known.get(address)!.lines -= 1
  }
  forget(now: number): void {
    for (const [address, { lines, until }] of this.known) if (lines === 0 && until <= now) this.known.delete(address)
  }
}

/** Lines that have not said yet what they want. One too many, and the oldest has to go: whoever means it says it at once. */
export class Unread {
  private readonly lines = new Map<Socket, string>()

  /** `address`: null for those of a proxy, which brings everybody. */
  comes(line: Socket, address: string | null): void {
    const ofAddress = address === null ? [] : [...this.lines].filter(([, other]) => other === address)
    const [oldest] = ofAddress.length >= UNREAD_OF_ADDRESS ? ofAddress : this.lines.size >= UNREAD ? this.lines : []
    if (oldest) {
      this.said(oldest[0])
      oldest[0].destroy()
    }
    this.lines.set(line, address ?? '')
    line.once('close', () => this.said(line))
  }
  said(line: Socket): void {
    this.lines.delete(line)
  }
}

/** What is wrong when all guests come from one address, whose limits they then share. */
const SHARED = {
  untold: 'Everybody comes from one address. Start it with --proxy.',
  silent: 'Everybody comes from one address: the proxy before this does not say who comes, in x-forwarded-for.',
  elsewhere: 'Everybody comes from one address. Let the proxy run on this machine, and start this with --proxy.',
}
/** So many names of visitors from one address are no accident, nor are so many visitors without a name when there was none with one. */
const NAMES = 3
/** Looks whether something stands before this server of which it has not been told. */
export class Before {
  /** '' as long as it does not look so. */
  shared = ''
  private readonly names = new Map<string, Set<string>>()
  private hasDirect = false
  /** Visitors whom the proxy on this machine has named: then it does so, and somebody without a name looks after the relay from here. And those without, before the first of these. */
  private isNaming = false
  private nameless = 0

  /** `forwarded`: whom a proxy has named, or anybody who wants to mislead. `isOwn`: the request is from this machine and asks for it by the name that only it uses. `isTold`: a proxy on this machine is expected. */
  comes(address: string, isLoopback: boolean, forwarded: string, isOwn: boolean, isTold: boolean): void {
    if (this.shared !== '' || isOwn) return
    if (isLoopback) {
      if (!isTold) this.shared = SHARED.untold
      else if (forwarded !== '') this.isNaming = true
      else if (!this.isNaming && ++this.nameless >= NAMES) this.shared = SHARED.silent
    } else if (forwarded === '') this.hasDirect = true
    else if (!this.hasDirect) {
      const names = this.names.get(address) ?? new Set()
      this.names.set(address, names.add(forwarded))
      if (this.names.size === 1 && names.size >= NAMES) this.shared = SHARED.elsewhere
      this.hasDirect = this.names.size > 1
    }
  }
}
