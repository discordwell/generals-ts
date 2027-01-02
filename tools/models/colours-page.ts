// The page of colours.ts.

import { hasAlpha, toCard, unpack, type Unpacked } from '../../src/browser/truecolours.ts'
import { likeSafari } from './safari.ts'

/** `parts`: red, green, blue and alpha of all points, added up. `sum` changes with any of them. */
export interface Row { parts: number[]; sum: string; ms: number }
/** For each picture: whole and at rest as the game unpacks it, and both as the browser does it alone */
export interface Seen { rows: Row[][]; /** Whether whole ones go the second way, and those at rest */ isSecondWay: [boolean, boolean] }

const gl = document.createElement('canvas').getContext('webgl2')!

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
if (gl) Object.assign(globalThis, { see })
