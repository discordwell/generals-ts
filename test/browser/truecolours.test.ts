// In Safari nearly all our models had lost their colours: their pictures have an alpha of 1 of 255 nearly everywhere, and there createImageBitmap multiplies by it whatever one asks for. Of Playwright's browsers only WebKit on Linux does so, so it is planted.
// And in Firefox what rests was all in the army's colour for a moment when somebody came near it: there the alpha of a picture that is made smaller is another one.

import { deepEqual, notDeepEqual, ok } from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { hasAlpha } from '../../src/browser/truecolours.ts'
import { type Gltf, GlbWriter } from '../../src/formats/glb.ts'
import { readOwnModel } from '../../src/formats/ownmodel.ts'
import { pictureSize } from '../../src/formats/picturesize.ts'
import { png } from '../../tools/models/packpicture.ts'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const playwright = await import('playwright')
const source = (name: string): string => JSON.stringify(fileURLToPath(new URL(`../../${name}`, import.meta.url)))

/** One of ours, as it lies in the repository */
function ours(): Uint8Array {
  const folder = new URL('../../models/', import.meta.url)
  for (const name of readdirSync(folder)) {
    const picture = name.endsWith('.glb') && readOwnModel(readFileSync(new URL(name, folder)), name).pictures.find(one => 'bytes' in one && hasAlpha(one.bytes))
    if (picture && 'bytes' in picture) return picture.bytes
  }
  throw new Error('none of our models has a picture with an alpha')
}
/** One face with this picture on it */
function face(picture: Uint8Array): Uint8Array {
  const json: Gltf = { asset: { version: '2.0' }, nodes: [{ name: 'root' }, { name: 'body', mesh: 0, skin: 0 }], skins: [{ joints: [0] }], meshes: [], materials: [{ name: 'cloth_army', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], textures: [{ source: 0 }] }, glb = new GlbWriter(json)
  json.images = [{ mimeType: pictureSize(picture)!.type, bufferView: glb.bytes(picture) }]
  const attributes = {
    POSITION: glb.numbers(new Float32Array([0, 0, 0, 1, 0, 0, 0, 3, 0]), 'VEC3'), NORMAL: glb.numbers(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 'VEC3'), TEXCOORD_0: glb.numbers(new Float32Array(6), 'VEC2'),
    JOINTS_0: glb.numbers(new Uint8Array(12), 'VEC4'), WEIGHTS_0: glb.numbers(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 'VEC4'),
  }
  json.meshes!.push({ primitives: [{ attributes, indices: glb.numbers(new Uint32Array([0, 1, 2]), 'SCALAR'), material: 0 }] })
  return glb.end()
}
/** Of a model's picture as it lies on the card, and of what the browser makes of it alone: a sum for each part that changes with every point. And the mean of each part, whole and with a quarter of the points on a side. */
const script = `
  import { OwnModels } from ${source('src/browser/ownmodels.ts')}
  import { toCard, unpack } from ${source('src/browser/truecolours.ts')}
  import { likeSafari } from ${source('tools/models/safari.ts')}
  const gl = document.createElement('canvas').getContext('webgl2'), frame = gl.createFramebuffer()
  const sum = (texture, width, height, each = i => 1 + i % 251) => {
    const points = new Uint8Array(4 * width * height), parts = [0, 0, 0, 0]
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, points)
    points.forEach((part, i) => (parts[i & 3] += part * each(i)))
    return parts
  }
  globalThis.see = async (files, isPlanted) => {
    if (isPlanted) likeSafari()
    const models = new OwnModels(gl, [0]), theirs = { scale: 1, bones: [{ name: 'ROOT', place: [0, 0, 0], turn: [0, 0, 0, 1] }], parts: [] }, out = {}
    for (const [number, { name, width, height, type }] of files.entries()) {
      let texture = null
      models.want(number, { address: '/' + name + '.glb', men: null, ...theirs })
      for (const end = performance.now() + 30000; !texture && performance.now() < end; await new Promise(resolve => setTimeout(resolve, 2))) models.look({ setOwn: () => true, addTexture: (_, given) => (texture = given) })
      const file = new Blob([await (await fetch('/' + name)).arrayBuffer()], { type }), alone = gl.createTexture(), picture = await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
      gl.bindTexture(gl.TEXTURE_2D, alone)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture)
      const resting = gl.createTexture(), smaller = { resizeWidth: width / 4, resizeHeight: height / 4, resizeQuality: 'high' }
      gl.bindTexture(gl.TEXTURE_2D, resting)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width / 4, height / 4)
      toCard(gl, await unpack(gl, file, true, smaller))
      const mean = (texture, width, height) => sum(texture, width, height, () => 1 / (width * height))
      out[name] = { onCard: sum(texture, width, height), alone: sum(alone, width, height), whole: mean(texture, width, height), resting: mean(resting, width / 4, height / 4) }
    }
    return out
  }`

type Seen = Record<string, Record<'onCard' | 'alone' | 'whole' | 'resting', number[]>>

for (const name of ['chromium', 'firefox', 'webkit'] as const) {
  test(`where ${name} loses the colours that lie under an alpha, as Safari does, our models have them all the same`, { timeout: 180_000 }, async context => {
    const pictures = { ours: ours(), png: png() }, files = new Map(Object.entries(pictures).flatMap(([name, bytes]) => [[`/${name}`, bytes], [`/${name}.glb`, face(bytes)]]))
    const { outputFiles } = await build({ stdin: { contents: script, resolveDir: '/' }, bundle: true, format: 'iife', target: 'es2023', write: false })
    const server = createServer(({ url = '' }, response) => {
      const file = files.get(url)
      response.writeHead(200, { 'content-type': file ? 'application/octet-stream' : url === '/' ? 'text/html' : 'text/javascript' }).end(file ?? (url === '/' ? '<!doctype html><title>Colours</title><script src="see.js"></script>' : outputFiles[0]!.contents))
    })
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const browser = await startOrSkip(context, name, () => playwright[name].launch(name === 'firefox' ? { firefoxUserPrefs: { 'webgl.force-enabled': true }, env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1' } as Record<string, string> } : {}))
    try {
      if (!browser) return
      if (!(await (await browser.newPage()).evaluate(() => document.createElement('canvas').getContext('webgl2') !== null))) return context.skip('this browser has no WebGL 2 here')
      const see = async (isPlanted: boolean): Promise<Seen> => {
        const page = await browser.newPage()
        await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`)
        const order = Object.entries(pictures).map(([name, bytes]) => ({ name, ...pictureSize(bytes)! }))
        return page.evaluate(([order, isPlanted]) => (globalThis as unknown as { see(order: unknown, isPlanted: boolean): Promise<Seen> }).see(order, isPlanted), [order, isPlanted] as const)
      }
      const right = await see(false), planted = await see(true)
      for (const kind of Object.keys(pictures)) {
        notDeepEqual(planted[kind]!.alone, planted[kind]!.onCard, `${kind}: nothing is lost here, so this shows nothing`)
        deepEqual(planted[kind]!.onCard, right[kind]!.onCard, kind)
        for (const { whole, resting } of [right[kind]!, planted[kind]!]) ok(whole.every((part, i) => Math.abs(part - resting[i]!) < 4), `${kind} at rest has ${resting}, and whole ${whole}`)
      }
    } finally {
      await browser?.close()
      server.close()
    }
  })
}
