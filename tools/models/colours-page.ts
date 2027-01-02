// The page of colours.ts.

import { hasAlpha, toCard, unpack, type Unpacked } from '../../src/browser/truecolours.ts'
import { likeSafari } from './safari.ts'

/** `parts`: red, green, blue and alpha of all points, added up. `sum` changes with any of them. */
export interface Row { parts: number[]; sum: string; ms: number }
/** For each picture: whole and at rest as the game unpacks it, and both as the browser does it alone */
export interface Seen { rows: Row[][]; /** Whether whole ones go the second way, and those at rest */ isSecondWay: [boolean, boolean] }

const gl = globalThis.document?.createElement('canvas').getContext('webgl2')!

function look(picture: Unpacked, since: number): Row {
  const { width, height } = picture, points = new Uint8Array(4 * width * height), parts = [0, 0, 0, 0]
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height)
  toCard(gl, picture)
  const ms = performance.now() - since, texture = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, points)
  gl.deleteFramebuffer(gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer)
  gl.deleteTexture(texture)
  let sum = 0x811c9dc5
  for (let i = 0; i < points.length; i++) {
    parts[i & 3]! += points[i]!
    sum = Math.imul(sum ^ points[i]!, 0x01000193)
  }
  picture.close()
  return { parts, sum: (sum >>> 0).toString(16), ms }
}

async function see(count: number, isPlanted: boolean): Promise<Seen> {
  if (isPlanted) likeSafari()
  const rows: Row[][] = [], isSecondWay: Seen['isSecondWay'] = [false, false]
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(await (await fetch(`/${i}`)).arrayBuffer()), file = new Blob([bytes], { type: bytes[0] === 0x89 ? 'image/png' : 'image/webp' }), row: Row[] = []
    const { width, height } = await createImageBitmap(file), side = 256 / Math.max(width, height), smaller = { resizeWidth: Math.round(width * side), resizeHeight: Math.round(height * side), resizeQuality: 'high' } as const
    for (const [i, size] of [{}, smaller].entries()) {
      const since = performance.now(), picture = await unpack(gl, file, hasAlpha(bytes), size)
      isSecondWay[i] = 'points' in picture
      row.push(look(picture, since))
    }
    for (const size of [{}, smaller]) {
      const since = performance.now()
      row.push(look(await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...size }), since))
    }
    if (gl.isContextLost()) throw new Error('This browser has lost WebGL, so nothing can be said of the colours')
    rows.push(row)
  }
  return { rows, isSecondWay }
}
/** What comes back from the card, step by step, when nothing else makes sense: one point of 201, 100, 50 */
async function steps(gl: WebGL2RenderingContext | null): Promise<string[]> {
  if (!gl) return ['no WebGL 2']
  const bytes = new Uint8Array(await (await fetch('/0')).arrayBuffer()), file = new Blob([bytes], { type: 'image/webp' }), none = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const, said: string[] = []
  const paper = new OffscreenCanvas(8, 8), pen = paper.getContext('2d')!
  pen.fillStyle = 'rgb(201 100 50)'
  pen.fillRect(0, 0, 8, 8)
  const read = (): string => {
    const point = new Uint8Array(4).fill(7)
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture, 0)
    const state = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, point)
    return `${point}${state === gl.FRAMEBUFFER_COMPLETE ? '' : ` frame ${state}`}${[gl.getError()].filter(error => error).map(error => ` error ${error}`).join('')}`
  }
  const fill = (act: () => void): string => {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    act()
    return read()
  }
  const way = async (name: string, act: () => Promise<string>): Promise<void> => void said.push(`${name}: ${await act().catch(String)}`)
  const onCard = (picture: ImageBitmap | OffscreenCanvas): string => fill(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture))
  const onPaper = (picture: ImageBitmap): string => {
    const pen = new OffscreenCanvas(8, 8).getContext('2d')!
    pen.drawImage(picture, 0, 0)
    return String(pen.getImageData(0, 0, 1, 1).data)
  }
  const solid = new ImageData(new Uint8ClampedArray(256).map((_, i) => [201, 100, 50, 255][i & 3]!), 8, 8), thin = new ImageData(new Uint8ClampedArray(256).map((_, i) => [201, 100, 50, 1][i & 3]!), 8, 8)
  await way('bytes', async () => fill(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 8, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(solid.data))))
  await way('canvas', async () => onCard(paper))
  await way('solid points as a picture', async () => onCard(await createImageBitmap(solid, none)))
  await way('thin points as a picture', async () => onCard(await createImageBitmap(thin, none)))
  await way('a file as a picture', async () => onCard(await createImageBitmap(file, none)))
  await way('a file as a picture, as browsers usually do', async () => onCard(await createImageBitmap(file)))
  await way('a file on paper', async () => onPaper(await createImageBitmap(file, none)))
  await way('a file, as the game does it', async () => {
    const picture = await unpack(gl, file, hasAlpha(bytes))
    return `${'points' in picture ? 'second way' : 'usual way'}, ${fill(() => { gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, picture.width, picture.height); toCard(gl, picture) })}`
  })
  const named = gl.getExtension('WEBGL_debug_renderer_info')
  return [...said, `${gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}`]
}
const inWorker = globalThis.document === undefined
if (inWorker) void steps(new OffscreenCanvas(1, 1).getContext('webgl2')).then(said => postMessage(said), error => postMessage([String(error)]))
else if (gl) Object.assign(globalThis, { see, steps: () => steps(gl), there: () => new Promise(resolve => { new Worker('/colours.js').onmessage = ({ data }) => resolve(data) }) })
