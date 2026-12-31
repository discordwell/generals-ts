// The page of the field: thousands of units of ten kinds that march, drawn by rust/draw. tools/draw/run.ts field serves it, or opens it and measures.

import { findGames } from '../../src/browser/page/folders.ts'
import { enhanceFrom } from '../../src/rust/enhance.ts'
import type { Live, Measured, Order, Scene, ToDraw } from './field-draw.ts'

const words = new URLSearchParams(location.search)
const [width, height] = (words.get('size') ?? '1440x900').split('x').map(Number) as [number, number]
const canvas = Object.assign(document.createElement('canvas'), { width, height })
const line = document.createElement('p')
line.textContent = 'The TypeScript engine reads the game’s files …'
document.body.append(canvas, line)
const scene: Scene = { units: Number(words.get('units') ?? 4000), shadows: (words.get('shadows') as Scene['shadows'] | null) ?? 'volumes', view: (words.get('view') as Scene['view'] | null) ?? 'all', pictures: 0 }

const drawing = new Worker('field-draw.js', { type: 'module' })
const models = new Worker('field-models.js', { type: 'module' })
const { port1, port2 } = new MessageChannel()
type Heard = Live | Measured | { renderer: string } | { error: string }
let heard: ((measured: Measured) => void) | null = null
const failed = (error: string): void => {
  line.textContent = error
  Object.assign(window, { failure: error })
}
models.onmessage = ({ data }: MessageEvent<{ error: string }>) => failed(data.error)
const order = (kind: Order['kind'], scene: Scene): void => drawing.postMessage({ kind, scene } satisfies Order)
drawing.onmessage = ({ data }: MessageEvent<Heard>) => {
  if ('error' in data) failed(data.error)
  else if ('renderer' in data) {
    Object.assign(window, { renderer: data.renderer })
    if (!words.has('measure')) order('show', scene)
  } else if ('drawn' in data) heard?.(data)
  else line.textContent = `${data.units} units, ${data.pictures.toFixed(0)} pictures a second, ${data.say.toFixed(1)} ms of the processor for each. In the address: ?units=8000&shadows=none or volumes&view=all or near&enhance=213`
}
Object.assign(window, { measure: (scene: Scene) => new Promise<Measured>(resolve => {
  heard = resolve
  order('measure', scene)
}) })

const list = (await (await fetch('games/index.json')).json()) as { path: string; size: number; time: number }[]
const { zeroHour, generals } = findGames(list.map(file => ({ ...file, source: new URL(`games/${file.path.split('/').map(encodeURIComponent).join('/')}`, document.baseURI).href })))
if (!zeroHour || !generals) throw new Error('Both games have to lie in the folder.')
const surface = canvas.transferControlToOffscreen()
const wasm = await (await fetch('draw.wasm')).arrayBuffer()
drawing.postMessage({ canvas: surface, wasm, port: port1, isCardIdle: words.has('idle'), enhance: enhanceFrom(words.get('enhance') ?? '') } satisfies ToDraw, [surface, wasm, port1])
models.postMessage({ place: { zeroHour, generals, map: words.get('map') ?? undefined, width, height }, port: port2 }, [port2])
