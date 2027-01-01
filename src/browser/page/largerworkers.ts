// The workers that have larger pictures (larger.ts, and art.ts for the set on the net), for the one that draws. They start when it asks, and go when they have nothing more to do.

import type { Player } from '../d3d8play.ts'
import { type FromLarger, Kind, type LargerWorkers, type ToLarger } from '../larger.ts'
import { type Link, linkTo } from '../link.ts'
import type { ToArt } from './art.ts'
import { Hand } from './hand.ts'
import type { Tools } from './larger.ts'
import { adapterForNet } from './net.ts'

/** The script of such a worker, what its net has learned, and the script that gets the set on the net, or null when the page was built without the crate. */
declare const LARGER: { worker: string; net: string; art: string } | null

/** Whoever has told his browser to save data gets nothing from there. */
const savesData = (): boolean => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

/** `crate` is the program of the one that draws, `addresses` are those of the set, once the page has said them. `isWeak`: what the card is, once one knows it. */
export function largerWorkers(player: () => Player, crate: Promise<WebAssembly.Module | null> | null, addresses: () => string[], isWeak: () => boolean): LargerWorkers | null {
  if (crate === null || LARGER === null) return null
  const [net, script, artScript] = [LARGER.net, LARGER.worker, LARGER.art].map(name => new URL(name, self.location.href).href) as [string, string, string], hands: Hand[] = []
  // It is there before anybody asks: the engine begins behind it.
  let program: WebAssembly.Module | null = null
  void crate.then(module => (program = module))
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
  const begin = (): Worker => {
    const worker = new Worker(script, { type: 'module' }), way = wayToArt()
    linkTo(worker).send('tools', { crate: program, net, art: way } satisfies Tools, way ? [way] : [])
    return worker
  }
  const answers = {
    there: (letter: FromLarger['there']) => player().larger?.there(letter),
    simpler: (letter: FromLarger['simpler']) => player().larger?.simpler(letter),
    missing: (id: number) => player().larger?.missing(id),
    failed: (id: number) => player().larger?.failed(id),
  } satisfies { [Kind in keyof FromLarger]: (data: FromLarger[Kind]) => void }
  let hasCard = true
  void adapterForNet().catch(() => null).then(adapter => (hasCard = adapter !== null))
  // A few processors stay for the game, and without the graphics card each that makes pictures has up to 300 MB while it is at it.
  const count = Math.max(1, Math.min(4, navigator.hardwareConcurrency - 4))
  /** So many unpack what is there already. Without the graphics card one picture that is made takes seconds of a worker, and nobody shall wait behind it for one that is ready. */
  const unpack = Math.min(2, Math.max(1, count - 1))
  let asked = 0, made = 0
  const unpacks = (): number => (isWeak() ? 0 : asked++ % unpack)
  const makes = (): number => (count === 1 ? 0 : hasCard ? unpack : unpack + made++ % (count - unpack))
  return {
    send(kind, data, transfer) {
      // What is only packed does not wait behind the net.
      const needsNet = kind === 'make' && (data as ToLarger['make']).order.scale > 1 && (data as ToLarger['make']).order.kind !== Kind.BAR
      ;(hands[!needsNet ? unpacks() : isWeak() ? 0 : makes()] ??= new Hand(begin, answers)).ask(kind, data, transfer)
    },
    expect: (sum, large) => art?.send('expect', { sum, large } satisfies ToArt['expect']),
    get isWeak() { return isWeak() },
  }
}
