// The workers that have larger pictures (larger.ts, and art.ts for the set on the net), for the one that draws. They start when it asks the first time.

import type { Player } from '../d3d8play.ts'
import type { FromLarger, LargerWorkers } from '../larger.ts'
import { type Link, linkTo } from '../link.ts'
import type { ToArt } from './art.ts'
import type { Tools } from './larger.ts'
import { adapterForNet } from './net.ts'

declare const CRATE: string | null
/** The script of such a worker, what its net has learned, and the script that gets the set on the net, or null when the page was built without the crate. */
declare const LARGER: { worker: string; net: string; art: string } | null

/** Whoever has told his browser to save data gets nothing from there. */
const savesData = (): boolean => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

/** `addresses` are those of the set, once the page has said them. `isWeak`: what the card is, once one knows it. */
export function largerWorkers(player: () => Player, addresses: () => string[], isWeak: () => boolean): LargerWorkers | null {
  if (CRATE === null || LARGER === null) return null
  const [crate, net, script, artScript] = [CRATE, LARGER.net, LARGER.worker, LARGER.art].map(name => new URL(name, self.location.href).href) as [string, string, string, string]
  const hands: Link[] = []
  let art: Link | null = null
  const wayToArt = (): MessagePort | null => {
    if (addresses().length === 0 || savesData()) return null
    if (!art) {
      art = linkTo(new Worker(artScript, { type: 'module' }))
      art.send('open', { addresses: addresses() } satisfies ToArt['open'])
    }
    const { port1, port2 } = new MessageChannel()
    art.send('port', port1, [port1])
    return port2
  }
  const start = (): Link => {
    const hand = linkTo(new Worker(script, { type: 'module' })), way = wayToArt()
    hand.send('tools', { crate, net, art: way } satisfies Tools, way ? [way] : [])
    hand.on<FromLarger['there']>('there', letter => player().larger?.there(letter))
    hand.on<FromLarger['simpler']>('simpler', letter => player().larger?.simpler(letter))
    hand.on<number>('missing', id => player().larger?.missing(id))
    hand.on<number>('failed', id => player().larger?.failed(id))
    return hand
  }
  let hasCard = true
  void adapterForNet().catch(() => null).then(adapter => (hasCard = adapter !== null))
  // A few processors stay for the game.
  const count = Math.max(1, Math.min(6, navigator.hardwareConcurrency - 4))
  /** So many unpack what is there already. Without the graphics card one picture that is made takes seconds of a worker, and nobody shall wait behind it for one that is ready. */
  const unpack = Math.min(2, Math.max(1, count - 1))
  let asked = 0, made = 0
  const unpacks = (): number => (isWeak() ? 0 : asked++ % unpack)
  const makes = (): number => (count === 1 ? 0 : hasCard ? unpack : unpack + made++ % (count - unpack))
  return {
    send: (kind, data, transfer) => (hands[kind !== 'make' ? unpacks() : isWeak() ? 0 : makes()] ??= start()).send(kind, data, transfer),
    expect: (sum, large) => art?.send('expect', { sum, large } satisfies ToArt['expect']),
    get isWeak() { return isWeak() },
  }
}
