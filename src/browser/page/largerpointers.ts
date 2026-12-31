// The game's pointers have 32 by 32 points. On a screen with small points they are drawn out, and nothing is looked at as often: so a worker makes them larger too, with what page/larger.ts has.

import type { CursorImage } from '../../formats/ani.ts'
import { checksum } from '../checksum.ts'
import type { FromLarger, ToLarger } from '../larger.ts'
import { linkTo } from '../link.ts'
import type { Tools } from './larger.ts'

declare const CRATE: string | null
declare const LARGER: { worker: string; net: string } | null

/** WebGL's number: four bytes for each point, as they are */
const RGBA8 = 0x8058

/** Twice as large, or null where that cannot be. The worker is ended with `signal`. */
export function largerPointers(signal: AbortSignal): ((image: CursorImage) => Promise<ImageData | null>) | null {
  if (CRATE === null || LARGER === null) return null
  const worker = new Worker(new URL(LARGER.worker, document.baseURI), { type: 'module' }), link = linkTo(worker)
  signal.addEventListener('abort', () => worker.terminate())
  link.send('tools', { crate: new URL(CRATE, document.baseURI).href, net: new URL(LARGER.net, document.baseURI).href } satisfies Tools)
  const asked: { image: CursorImage; done: (larger: ImageData | null) => void }[] = []
  link.on<number>('missing', id => {
    const { width, height, rgba } = asked[id]!.image, points = rgba.slice().buffer
    link.send('make', { id, width, height, points } satisfies ToLarger['make'], [points])
  })
  link.on<FromLarger['there']>('there', ({ id, picture: { width, height, levels } }) => asked[id]!.done(new ImageData(new Uint8ClampedArray(levels[0]!), width, height)))
  link.on<number>('failed', id => asked[id]!.done(null))
  return image => new Promise(done => {
    link.send('ask', { id: asked.push({ image, done }) - 1, sum: checksum(image.rgba), colour: 0, scale: 2, format: RGBA8 } satisfies ToLarger['ask'])
  })
}
