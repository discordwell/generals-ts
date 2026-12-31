// The workers that make the game's pictures larger (larger.ts), for the one that draws. They start when it asks the first time.

import type { Player } from '../d3d8play.ts'
import type { FromLarger, LargerWorkers } from '../larger.ts'
import { type Link, linkTo } from '../link.ts'
import type { Tools } from './larger.ts'
import { adapterForNet } from './net.ts'

declare const CRATE: string | null
/** The script of such a worker and what its net has learned, or null when the page was built without the crate. */
declare const LARGER: { worker: string; net: string } | null

export function largerWorkers(player: () => Player): LargerWorkers | null {
  if (CRATE === null || LARGER === null) return null
  const [crate, net, script] = [CRATE, LARGER.net, LARGER.worker].map(name => new URL(name, self.location.href).href) as [string, string, string]
  const hands: Link[] = []
  const start = (): Link => {
    const hand = linkTo(new Worker(script, { type: 'module' }))
    hand.send('tools', { crate, net } satisfies Tools)
    hand.on<FromLarger['there']>('there', letter => player().larger?.there(letter))
    hand.on<number>('missing', id => player().larger?.missing(id))
    hand.on<number>('failed', id => player().larger?.failed(id))
    return hand
  }
  let hasCard = true
  void adapterForNet().catch(() => null).then(adapter => (hasCard = adapter !== null))
  return {
    // The graphics card does it for one. A few processors stay for the game.
    get count() { return hasCard ? 1 : Math.max(1, Math.min(6, navigator.hardwareConcurrency - 4)) },
    send: (worker, kind, data, transfer) => (hands[worker] ??= start()).send(kind, data, transfer),
  }
}
