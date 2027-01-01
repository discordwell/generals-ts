// How a browser keeps what a page says to the graphics card, without anything of the game: small pages that do one thing in each picture, and beside each what the system says that the card has in use. For a Mac above all, where the browser
// gives each write into a buffer that the card still uses a whole new one (ANGLE's BufferMtl.mm).
//
//   node tools/cardtrial.ts [--seconds 15] [--only NAME,NAME] [--limit 4]
//   node tools/cardtrial.ts --net      the net that makes pictures larger, by WebGPU, at once and in pieces
//   node tools/cardtrial.ts --battle 64 [--seconds 120]      the battle of tools/cardbattle.ts through the crate that draws, whose build has to be there: what is kept by the count of the page, and by the system

import { parseArgs } from 'node:util'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { CardGuard } from './cardguard.ts'
import { built } from './rust/built.ts'

const { values: options } = parseArgs({ options: { seconds: { type: 'string', default: '15' }, only: { type: 'string', default: '' }, battle: { type: 'string' }, net: { type: 'boolean', default: false }, limit: { type: 'string', default: '6' } } })

/** Runs in the page. Each gives back what is to be done in a picture. */
const TRIALS = `
const MB = 1 << 20
const program = gl => {
  const made = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, '#version 300 es\\nlayout(location=0) in vec4 at; void main() { gl_Position = vec4(at.xy * 0.001, 0.0, 1.0); gl_PointSize = 1.0; }'], [gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float; uniform sampler2D all; out vec4 colour; void main() { colour = texture(all, gl_FragCoord.xy / 500.0) + 0.1; }']]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(made, shader)
  }
  gl.linkProgram(made)
  gl.useProgram(made)
}
const large = (gl, size) => {
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, size, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0)
  return buffer
}
const drawn = gl => gl.drawArrays(gl.POINTS, 0, 20000)
const random = size => crypto.getRandomValues(new Uint8Array(size))
window.trials = {
  'nothing but a picture': gl => { large(gl, MB); return () => drawn(gl) },
  '64 KB behind the others in a buffer of 200 MB, by bufferSubData': gl => {
    large(gl, 200 * MB)
    const some = random(1 << 16)
    let at = 0
    return () => { drawn(gl); gl.bufferSubData(gl.ARRAY_BUFFER, at, some); at = (at + some.length) % (200 * MB); drawn(gl) }
  },
  'the same, by a small buffer and copyBufferSubData': gl => {
    const all = large(gl, 200 * MB), stage = gl.createBuffer(), some = random(1 << 16)
    let at = 0
    return () => {
      drawn(gl)
      gl.bindBuffer(gl.ARRAY_BUFFER, stage)
      gl.bufferData(gl.ARRAY_BUFFER, some, gl.STREAM_DRAW)
      gl.bindBuffer(gl.COPY_READ_BUFFER, stage)
      gl.bindBuffer(gl.ARRAY_BUFFER, all)
      gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.ARRAY_BUFFER, 0, at, some.length)
      at = (at + some.length) % (200 * MB)
      drawn(gl)
    }
  },
  'a list of another size in each picture, 2 to 6 MB, by bufferData': gl => {
    large(gl, MB)
    let n = 0
    return () => { gl.bufferData(gl.ARRAY_BUFFER, 2 * MB + 16 * ((n = (n + 7919) % 250000)), gl.STREAM_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(2 * MB)); drawn(gl) }
  },
  'a row of a texture of 2048 by 2048 numbers in each picture': gl => {
    large(gl, MB)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 2048, 2048)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    const row = new Float32Array(2048 * 4).fill(0.5)
    let at = 0
    return () => { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, at = (at + 1) % 2048, 2048, 1, gl.RGBA, gl.FLOAT, row); drawn(gl) }
  },
  'the ground as it was: in each tenth picture 3,400 writes of 1.5 MB into one table': gl => {
    large(gl, MB)
    const texture = gl.createTexture(), all = new Float32Array(1024 * 4 * 96)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 1024, 256)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    let n = 0
    return () => { if (n++ % 10 === 0) for (let i = 0; i < 3400; i++) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i % 100, 1024, 96, gl.RGBA, gl.FLOAT, all); drawn(gl) }
  },
  'the ground as it is now: in each tenth picture one write of 3 MB into it': gl => {
    large(gl, MB)
    const texture = gl.createTexture(), all = new Float32Array(1024 * 4 * 192)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 1024, 256)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    let n = 0
    return () => { if (n++ % 10 === 0) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 192, gl.RGBA, gl.FLOAT, all); drawn(gl) }
  },
  '200 parts of 32 by 32 of a texture of 2048 by 2048 in each picture': gl => {
    large(gl, MB)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 2048, 2048)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    const part = random(4096)
    return () => { for (let i = 0; i < 200; i++) gl.texSubImage2D(gl.TEXTURE_2D, 0, 32 * (i % 64), 32 * (i >> 6), 32, 32, gl.RGBA, gl.UNSIGNED_BYTE, part); drawn(gl) }
  },
  'five times as many pictures as the screen shows': (gl, show) => { large(gl, MB); return () => { for (let i = 0; i < 4; i++) { drawn(gl); show() } drawn(gl) } },
}
window.begin = async (name, seconds) => {
  const canvas = new OffscreenCanvas(1440, 900), gl = canvas.getContext('webgl2', { alpha: false, antialias: false }), screen = document.querySelector('canvas').getContext('bitmaprenderer')
  program(gl)
  const show = () => screen.transferFromImageBitmap(canvas.transferToImageBitmap()), step = trials[name](gl, show), end = performance.now() + seconds * 1000
  let pictures = 0
  while (performance.now() < end) {
    step()
    show()
    pictures++
    await new Promise(requestAnimationFrame)
  }
  const error = gl.getError()
  gl.getExtension('WEBGL_lose_context').loseContext()
  return { pictures, error }
}
`
const CARD = { darwin: ['--use-angle=metal'], linux: ['--enable-unsafe-swiftshader'] } as Partial<Record<NodeJS.Platform, string[]>>
const seconds = Number(options.seconds)
/** A script for the page out of our own sources. */
const scriptOf = async (contents: string): Promise<string> => (await build({ stdin: { contents, resolveDir: import.meta.dirname, loader: 'ts' }, bundle: true, format: 'iife', target: 'es2023', write: false, logLevel: 'error' })).outputFiles[0]!.text
const open = async () => {
  const browser = await chromium.launch({ channel: 'chromium', args: CARD[process.platform] ?? [] }), page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', error => console.log(String(error)))
  await page.setContent('<canvas width=1440 height=900></canvas>')
  await page.addScriptTag({ content: TRIALS })
  return { browser, page }
}
if (options.net) {
  // The net that makes pictures larger, by WebGPU: a picture at once, and then in pieces. A page has WebGPU only from an address that counts as safe.
  const net = readFileSync(new URL('../rust/enlarge/textures.net', import.meta.url)).toString('base64'), script = await scriptOf(`import { GpuNet } from '../src/browser/page/net.ts'; Object.assign(window, { GpuNet })`)
  const sums: string[] = []
  for (const piece of [4096, 384]) {
    const guard = new CardGuard(Number(options.limit) * 1e9, why => {
      console.log(why)
      process.exit(3)
    })
    const { browser, page } = await open()
    await page.route('http://localhost/', route => route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }))
    await page.goto('http://localhost/')
    await page.addScriptTag({ content: script })
    const { sum, took } = await page.evaluate(async ({ net, piece }) => {
      const { GpuNet } = window as unknown as { GpuNet: typeof import('../src/browser/page/net.ts').GpuNet }, size = 1024
      const card = await GpuNet.open(Uint8Array.from(atob(net), letter => letter.charCodeAt(0)).buffer)
      if (!card) throw new Error('no WebGPU here')
      Object.assign(card, { piece, rest: 0 })
      const points = Uint8Array.from({ length: 4 * size * size }, (_, i) => 128 + 90 * Math.sin((i >> 2) % size / 9) * Math.cos((i >> 2) / size / 13) + (i * 7919 >> 7) % 30), begun = performance.now(), large = await card.run(points, size, size, 3)
      const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', large as Uint8Array<ArrayBuffer>))
      return { sum: [...sum.slice(0, 8)].map(byte => byte.toString(16).padStart(2, '0')).join(''), took: performance.now() - begun }
    }, { net, piece })
    sums.push(sum)
    console.log(`a picture of 1024 by 1024 in pieces of ${piece}: ${(took / 1000).toFixed(1)} s, its sum ${sum}; ${guard.text}`)
    guard.end()
    await browser.close()
  }
  console.log(sums[0] === sums[1] ? 'the same to the last point' : 'NOT THE SAME')
} else if (options.battle) {
  const guard = new CardGuard(Number(options.limit) * 1e9, why => {
    console.log(why)
    process.exit(3)
  })
  const script = await scriptOf(`import { Battle } from './cardbattle.ts'; import { CardCount, describeLook } from './cardcount.ts'; Object.assign(window, { Battle, CardCount, describeLook })`)
  const program = built('drawpage')
  if (!program) throw new Error('the crate that draws is not built: rust/x wasm drawpage')
  const { browser, page } = await open(), armies = Number(options.battle), begun = performance.now()
  await page.addScriptTag({ content: script })
  await page.evaluate(async ({ bytes, armies }) => {
    const { Battle, CardCount } = window as unknown as { Battle: typeof import('./cardbattle.ts').Battle; CardCount: typeof import('./cardcount.ts').CardCount }
    const canvas = Object.assign(document.createElement('canvas'), { width: 1440, height: 900 })
    document.body.replaceChildren(canvas)
    const count = new CardCount(canvas.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: true })!), module = await WebAssembly.compile(Uint8Array.from(atob(bytes), letter => letter.charCodeAt(0)))
    const battle = new Battle(count.gl, module, { armies, cells: armies > 16 ? 1900 : 700, things: 40, width: 1440, height: 900, enhance: 0x324 })
    const step = (): void => {
      battle.step()
      count.present()
      requestAnimationFrame(step)
    }
    step()
    Object.assign(window, { count })
  }, { bytes: Buffer.from(program[0]!).toString('base64'), armies })
  for (let at = 0; at < seconds; at += 10) {
    await new Promise(done => setTimeout(done, 10_000))
    const text = await page.evaluate(() => { const { count, describeLook } = window as unknown as { count: import('./cardcount.ts').CardCount; describeLook: typeof import('./cardcount.ts').describeLook }; return describeLook(count.look(), false) })
    console.log(`${armies} armies, ${((performance.now() - begun) / 1000).toFixed()} s: ${guard.text}; ${text.replaceAll('\n', ' ')}`)
  }
  guard.end()
  await browser.close()
} else {
  const { browser, page } = await open()
  console.log(await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2')!; return String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')!.UNMASKED_RENDERER_WEBGL)) }), browser.version())
  const names = await page.evaluate(() => Object.keys((window as unknown as { trials: object }).trials))
  await browser.close()
  // Each in a browser of its own, so that none leaves anything to the next.
  for (const name of names.filter(name => options.only.split(',').some(part => name.includes(part)))) {
    let told = (): void => {}
    const isTold = new Promise<void>(resolve => (told = resolve)), guard = new CardGuard(Number(options.limit) * 1e9, why => {
      console.log(`${name}: ${why}`)
      told()
    })
    const { browser, page } = await open(), seen: string[] = []
    const watch = setInterval(() => seen.push(((guard.now.system ?? guard.now.graphics) / 1e6).toFixed(0)), 1000)
    try {
      const { pictures, error } = await page.evaluate(([name, seconds]) => (window as unknown as { begin(name: string, seconds: number): Promise<{ pictures: number; error: number }> }).begin(name as string, seconds as number), [name, seconds] as const)
      console.log(`${name}: ${guard.text}; each second, MB, ${seen.join(' ')}; ${(pictures / seconds).toFixed(1)} pictures a second${error ? `, error ${error}` : ''}`)
    } catch (error) {
      console.log(`${name}: ${guard.text}; each second, MB, ${seen.join(' ')}; ${guard.isOver ? 'ended by the guard' : String(error).slice(0, 300)}`)
      if (guard.isOver) await isTold
    }
    clearInterval(watch)
    guard.end()
    await browser.close().catch(() => {})
  }
}
