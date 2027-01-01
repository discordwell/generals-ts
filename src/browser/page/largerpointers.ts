// The game's pointers have 32 by 32 points. On a screen with small points they are drawn out, and nothing is looked at as often: so a worker makes them larger too, with what page/larger.ts has.

import type { CursorImage } from '../../formats/ani.ts'
import { Large } from '../artform.ts'
import { checksum } from '../checksum.ts'
import { type FromLarger, Kind, type ToLarger } from '../larger.ts'
import { linkTo } from '../link.ts'
import { Hand } from './hand.ts'
import type { Tools } from './larger.ts'

declare const CRATE: string | null
declare const LARGER: { worker: string; net: string } | null

/** WebGL's number: four bytes for each point, as they are */
const RGBA8 = 0x8058

/** Twice as large, or null where that cannot be. The worker is ended with `signal`. */
export function largerPointers(signal: AbortSignal): ((image: CursorImage) => Promise<ImageData | null>) | null {
  if (CRATE === null || LARGER === null) return null
  const addressOf = (name: string): string => new URL(name, document.baseURI).href, { worker, net } = LARGER
  const asked: { order: ToLarger['ask']; image: CursorImage; done: (larger: ImageData | null) => void }[] = []
  let crate: WebAssembly.Module | null = null
  const program = fetch(addressOf(CRATE)).then(answer => answer.arrayBuffer()).then(bytes => WebAssembly.compile(bytes)).then(module => void (crate = module)).catch(console.warn)
  const hand = new Hand(() => {
    const made = new Worker(addressOf(worker), { type: 'module' })
    linkTo(made).send('tools', { crate, net: addressOf(net), art: null } satisfies Tools)
    return made
  }, {
    missing: (id: number) => {
      const { order, image: { width, height, rgba } } = asked[id]!, points = rgba.slice().buffer
      hand.ask('make', { order, width, height, points } satisfies ToLarger['make'], [points])
    },
    there: ({ id, picture: { width, height, levels } }: FromLarger['there']) => asked[id]!.done(new ImageData(new Uint8ClampedArray(levels[0]!), width, height)),
    failed: (id: number) => asked[id]!.done(null),
  })
  signal.addEventListener('abort', () => hand.end())
  return async image => {
    await program
    return new Promise(done => {
      const order = { id: asked.length, sum: checksum(image.rgba), colour: 0, large: Large.HALF, scale: 2, format: RGBA8, kind: Kind.POINTER }
      asked.push({ order, image, done })
      hand.ask('ask', order satisfies ToLarger['ask'])
    })
  }
}
