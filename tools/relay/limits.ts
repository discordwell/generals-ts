// How often and with how many lines one address may come. What it may do in rooms is in src/net/relay.ts. An address is compared and never written down.

import { isIPv6 } from 'node:net'

/** So many connections at once, and one more after so many milliseconds. To load the page takes five, and a school has one address. */
const VISITS = 300
const EACH = 300
const LINES = 400
/** Addresses that are remembered. */
const ADDRESSES = 50_000

/**
 * Whoever came to the proxy, by its X-Forwarded-For. What stands in front anybody can have written, so the last entry counts. Behind it a helper on this machine may have added itself, and everybody would
 * come from there.
 */
export const visitor = (forwarded: string): string =>
  forwarded.split(',').map(entry => entry.trim().slice(0, 50)).findLast(entry => entry !== '' && !/^(::ffff:)?127\.|^::1$/.test(entry)) ?? ''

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
  comes(address: string, now: number): boolean {
    let visitor = this.known.get(address)
    if (!visitor) {
      if (this.known.size >= ADDRESSES) for (const [address, { lines }] of this.known) if (lines === 0) this.known.delete(address)
      this.known.set(address, visitor = { lines: 0, until: now })
    }
    const until = Math.max(visitor.until, now) + EACH
    if (visitor.lines >= LINES || until > now + VISITS * EACH) return false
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
