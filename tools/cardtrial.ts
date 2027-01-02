// How a browser keeps what a page says to the graphics card, without anything of the game: small pages that do one thing in each picture, and beside each what the system says that the card has in use. For a Mac above all, where the browser
// gives each write into a buffer that the card still uses a whole new one (ANGLE's BufferMtl.mm).
//
//   node tools/cardtrial.ts [--seconds 15] [--only NAME,NAME] [--limit 4]
//   node tools/cardtrial.ts --row 16   the net again and again, as when a game begins, and what the process that draws has in each second
//   node tools/cardtrial.ts --shown 2880x1800      a worker that draws pictures of this size for the page, and nothing else: what those take that are on their way to the screen, for which no page has a count
//   node tools/cardtrial.ts --net      the net that makes pictures larger, by WebGPU: with the largest picture of the game at once, and with a piece as the page gives it one
//   node tools/cardtrial.ts --table    whether the card brings a table of whole numbers over into a larger one, as `Table::grow_on` of rust/draw/src/store.rs asks it to
//   node tools/cardtrial.ts --battle 64 [--seconds 120]      the battle of tools/cardbattle.ts through the crate that draws, whose build has to be there: what is kept by the count of the page, and by the system
//   --programs 80      with --battle: after ten seconds the programs of the crate once more, so many of them, each a little different, and what the process that draws has more then

import { parseArgs } from 'node:util'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { type Browser, chromium } from 'playwright'
import { CardGuard, inside } from './cardguard.ts'
import { partsOf, treeOf } from './laptop/inside.ts'
import { built } from './rust/built.ts'

const { values: options } = parseArgs({ options: { seconds: { type: 'string', default: '15' }, only: { type: 'string', default: '' }, battle: { type: 'string' }, programs: { type: 'string', default: '0' }, net: { type: 'boolean', default: false }, row: { type: 'string' }, shown: { type: 'string' }, table: { type: 'boolean', default: false }, limit: { type: 'string', default: '6' } } })

/** Runs in the page. Each gives back what is to be done in a picture. */
const TRIALS = `
const MB = 1 << 20
const program = (gl, hasLayers = false) => {
  const made = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, '#version 300 es\\nlayout(location=0) in vec4 at; void main() { gl_Position = vec4(at.xy * 0.001, 0.0, 1.0); gl_PointSize = 1.0; }'], [gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float; uniform sampler2D all; out vec4 colour; void main() { colour = texture(all, gl_FragCoord.xy / 500.0) + 0.1; }'.replace('sampler2D', hasLayers ? 'highp sampler2DArray' : 'sampler2D').replace('gl_FragCoord.xy / 500.0', hasLayers ? 'vec3(gl_FragCoord.xy / 500.0, 0.0)' : 'gl_FragCoord.xy / 500.0')]]) {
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
  'kept: 24 pictures of 1024 by 1024, four bytes a point, 101 MB by count': gl => {
    large(gl, MB)
    const points = random(1 << 16)
    for (let i = 0; i < 24; i++) {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1024, 1024)
      for (let row = 0; row < 1024; row += 16) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 1024, 16, gl.RGBA, gl.UNSIGNED_BYTE, points)
      drawn(gl) // The card has it only then.
    }
    return () => drawn(gl)
  },
  'kept: 96 packed pictures of 1024 by 1024, BC7 or ASTC, 101 MB by count': gl => {
    large(gl, MB)
    const format = gl.getExtension('EXT_texture_compression_bptc')?.COMPRESSED_RGBA_BPTC_UNORM_EXT ?? gl.getExtension('WEBGL_compressed_texture_astc').COMPRESSED_RGBA_ASTC_4x4_KHR, points = random(1 << 16)
    for (let i = 0; i < 96; i++) {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, 1024, 1024)
      for (let row = 0; row < 1024; row += 64) gl.compressedTexSubImage2D(gl.TEXTURE_2D, 0, 0, row, 1024, 64, format, points)
      drawn(gl)
    }
    return () => drawn(gl)
  },
  'kept: a buffer of corners of 101 MB, filled in pieces': gl => {
    large(gl, 101e6 & ~15)
    const points = random(1 << 16)
    for (let at = 0; at + points.length <= (101e6 & ~15); at += points.length) gl.bufferSubData(gl.ARRAY_BUFFER, at, points)
    return () => drawn(gl)
  },
  'kept: the same, filled by copies out of a small one': gl => {
    const all = large(gl, 101e6 & ~15), stage = gl.createBuffer(), points = random(1 << 16)
    for (let at = 0; at + points.length <= (101e6 & ~15); at += points.length) {
      gl.bindBuffer(gl.COPY_READ_BUFFER, stage)
      gl.bufferData(gl.COPY_READ_BUFFER, points, gl.STREAM_DRAW)
      gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.ARRAY_BUFFER, 0, at, points.length)
    }
    return () => drawn(gl)
  },
  'kept: the same, a piece of 1 MB for each picture': gl => {
    const all = large(gl, 101e6 & ~15), stage = gl.createBuffer(), points = new Uint8Array(1 << 20)
    let at = 0
    return () => {
      if (at + points.length <= (101e6 & ~15)) {
        gl.bindBuffer(gl.COPY_READ_BUFFER, stage)
        gl.bufferData(gl.COPY_READ_BUFFER, points, gl.STREAM_DRAW)
        gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.ARRAY_BUFFER, 0, at, points.length)
        at += points.length
      }
      drawn(gl)
    }
  },
  'kept: six buffers of 16 MB': gl => {
    for (let i = 0; i < 6; i++) {
      large(gl, 16 * MB)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(16 * MB))
      drawn(gl)
    }
    return () => drawn(gl)
  },
  'kept: a buffer of indices of 101 MB': gl => {
    large(gl, MB)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(101e6 >> 2), gl.STATIC_DRAW)
    return () => gl.drawElements(gl.POINTS, 20000, gl.UNSIGNED_INT, 0)
  },
  'kept: a table of 2048 by 3072 times four numbers, 101 MB': gl => {
    large(gl, MB)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 2048, 3072)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    const rows = new Float32Array(2048 * 4 * 64)
    for (let row = 0; row < 3072; row += 64) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 2048, 64, gl.RGBA, gl.FLOAT, rows)
    return () => drawn(gl)
  },
  'kept: 200 packed pictures of 512 by 512 with their levels, DXT5, 70 MB by count': gl => {
    large(gl, MB)
    const format = gl.getExtension('WEBGL_compressed_texture_s3tc').COMPRESSED_RGBA_S3TC_DXT5_EXT, points = random(1 << 16)
    for (let i = 0; i < 200; i++) {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texStorage2D(gl.TEXTURE_2D, 10, format, 512, 512)
      for (let level = 0, size = 512; size > 0; level++, size >>= 1) for (let row = 0; row < size; row += 128) {
        const high = Math.min(128, size)
        gl.compressedTexSubImage2D(gl.TEXTURE_2D, level, 0, row, size, high, format, points.subarray(0, 16 * Math.ceil(size / 4) * Math.ceil(high / 4)))
      }
      drawn(gl)
    }
    return () => drawn(gl)
  },
  'kept: 1,000 pictures of 64 by 64, three layers and seven levels, 66 MB by count': gl => {
    program(gl, true)
    large(gl, MB)
    const points = random(3 * 4 * 64 * 64)
    for (let i = 0; i < 1000; i++) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 7, gl.RGBA8, 64, 64, 3)
      for (let level = 0; level < 7; level++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, 0, 64 >> level, 64 >> level, 3, gl.RGBA, gl.UNSIGNED_BYTE, points)
      drawn(gl)
    }
    return () => drawn(gl)
  },
  'kept: 1,000 packed pictures of 256 by 256, one layer and nine levels, DXT1, 44 MB by count': gl => {
    program(gl, true)
    large(gl, MB)
    const format = gl.getExtension('WEBGL_compressed_texture_s3tc').COMPRESSED_RGBA_S3TC_DXT1_EXT, points = random(1 << 15)
    for (let i = 0; i < 1000; i++) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, format, 256, 256, 1)
      for (let level = 0, size = 256; size > 0; level++, size >>= 1) gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, 0, size, size, 1, format, points.subarray(0, 8 * Math.ceil(size / 4) ** 2))
      drawn(gl)
    }
    return () => drawn(gl)
  },
  'sheets: 8 pictures in one array of 1024 by 1024, whose levels the card makes, 45 MB by count': gl => {
    program(gl, true)
    large(gl, MB)
    const points = random(1 << 16)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, 1024, 1024, 8)
    for (let layer = 0; layer < 8; layer++) for (let row = 0; row < 1024; row += 16) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, row, layer, 1024, 16, 1, gl.RGBA, gl.UNSIGNED_BYTE, points)
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
    return () => drawn(gl)
  },
  'sheets: the same by a whole layer at once, packed, with its levels, 11 MB by count': gl => {
    program(gl, true)
    large(gl, MB)
    const format = gl.getExtension('EXT_texture_compression_bptc')?.COMPRESSED_RGBA_BPTC_UNORM_EXT ?? gl.getExtension('WEBGL_compressed_texture_astc').COMPRESSED_RGBA_ASTC_4x4_KHR, points = new Uint8Array(1 << 20)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, format, 1024, 1024, 8)
    for (let layer = 0; layer < 8; layer++) for (let level = 0, size = 1024; size > 0; level++, size >>= 1) gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, layer, size, size, 1, format, points.subarray(0, 16 * Math.ceil(size / 4) ** 2))
    return () => drawn(gl)
  },
  'sheets: 8 of 2880 by 1800 that are drawn into and read in each picture, 166 MB by count': gl => {
    large(gl, MB)
    const all = Array.from({ length: 8 }, () => {
      const texture = gl.createTexture(), frame = gl.createFramebuffer()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 2880, 1800)
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
      return { texture, frame }
    })
    return () => {
      all.forEach(({ frame }, i) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
        gl.bindTexture(gl.TEXTURE_2D, all[(i + 7) % 8].texture)
        drawn(gl)
      })
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      drawn(gl)
    }
  },
  'sheets: two depths of 2880 by 1800, 41 MB by count': gl => {
    large(gl, MB)
    const all = Array.from({ length: 2 }, () => {
      const frame = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH24_STENCIL8, 2880, 1800)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, texture, 0)
      return frame
    })
    return () => {
      for (const frame of all) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
        gl.enable(gl.DEPTH_TEST)
        gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
        drawn(gl)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      drawn(gl)
    }
  },
  'sheets: two colours and a depth of 1440 by 900 with four samples, 62 MB by count': gl => {
    large(gl, MB)
    const frame = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    for (const [format, place] of [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.RGBA8, gl.COLOR_ATTACHMENT0 + 1], [gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL_ATTACHMENT]]) {
      const store = gl.createRenderbuffer()
      gl.bindRenderbuffer(gl.RENDERBUFFER, store)
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, 1440, 900)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, store)
    }
    return () => {
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      drawn(gl)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
      gl.blitFramebuffer(0, 0, 1440, 900, 0, 0, 1440, 900, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    }
  },
  'sheets: a table of 2048 by 1536 times four numbers that grew by 8 MB six times, 50 MB by count': gl => {
    large(gl, MB)
    gl.getExtension('EXT_color_buffer_float')
    const rows = new Uint32Array(2048 * 4 * 64), frame = gl.createFramebuffer()
    let old = null
    for (let high = 256; high <= 1536; high += 256) {
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, 2048, high)
      if (old) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame)
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, old, 0)
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, 2048, high - 256)
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0)
        gl.deleteTexture(old)
      }
      for (let row = high - 256; row < high; row += 64) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, 2048, 64, gl.RGBA_INTEGER, gl.UNSIGNED_INT, rows)
      old = texture
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.bindTexture(gl.TEXTURE_2D, null)
    return () => drawn(gl)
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
/** Chromium's own count of the process that draws, in megabytes */
const counted = async (browser: Browser): Promise<string> =>
  treeOf([...await partsOf(browser, false)].find(([, { kind }]) => /gpu/i.test(kind))?.[1].parts ?? new Map(), 4, 2e6).filter(([way]) => !/^(shared_memory|malloc)\/|^gpu\/\w+\/|^cc\/\w+\//.test(way)).map(([way, bytes]) => `${way} ${(bytes / 1e6).toFixed()}`).join(', ')
/** A script for the page out of our own sources. */
const scriptOf = async (contents: string): Promise<string> => (await build({ stdin: { contents, resolveDir: import.meta.dirname, loader: 'ts' }, bundle: true, format: 'iife', target: 'es2023', write: false, logLevel: 'error' })).outputFiles[0]!.text
const open = async () => {
  const browser = await chromium.launch({ channel: 'chromium', args: CARD[process.platform] ?? [] }), page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', error => console.log(String(error)))
  await page.setContent('<canvas width=1440 height=900></canvas>')
  await page.addScriptTag({ content: TRIALS })
  return { browser, page }
}
if (options.table) {
  const { browser, page } = await open()
  await page.addScriptTag({ content: await scriptOf(`import { glImports } from '../src/rust/gl.ts'; Object.assign(window, { glImports })`) })
  const wrong = await page.evaluate(() => {
    const { glImports } = window as unknown as { glImports: typeof import('../src/rust/gl.ts').glImports }
    const gl = document.createElement('canvas').getContext('webgl2')!, memory = new WebAssembly.Memory({ initial: 128 }), call = glImports(gl, () => memory) as Record<string, (...words: number[]) => number>
    const [WIDE, HIGH] = [2048, 256], numbers = new Uint32Array(memory.buffer, 0, 4 * WIDE * HIGH).map((_, i) => Math.imul(i, 2654435761))
    new Uint32Array(memory.buffer).set(numbers)
    const table = (height: number): number => {
      const texture = call['create_texture']!()
      call['bind_texture']!(gl.TEXTURE_2D, texture)
      call['tex_storage_2d']!(gl.TEXTURE_2D, 1, gl.RGBA32UI, WIDE, height)
      return texture
    }
    const old = table(HIGH)
    call['fill_texture']!(gl.TEXTURE_2D, 0, 0, 0, 0, WIDE, HIGH, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0, numbers.byteLength)
    const larger = table(2 * HIGH)
    call['copy_table']!(old, WIDE, HIGH)
    call['delete_texture']!(old)
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
    gl.bindTexture(gl.TEXTURE_2D, null)
    const objects = gl.getError(), made = (call['bind_texture']!(gl.TEXTURE_2D, larger), gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0)
    const back = new Uint32Array(numbers.length)
    gl.readPixels(0, 0, WIDE, HIGH, gl.RGBA_INTEGER, gl.UNSIGNED_INT, back)
    return { errors: [objects, gl.getError()], wrong: back.reduce((sum, number, i) => sum + Number(number !== numbers[i]), 0) }
  })
  console.log(`a table of ${2048 * 256} texels in a larger one: ${wrong.wrong === 0 && wrong.errors.every(error => error === 0) ? 'the same to the last bit' : `NOT THE SAME: ${JSON.stringify(wrong)}`}`)
  await browser.close()
} else if (options.net) {
  // A page has WebGPU only from an address that counts as safe.
  const net = readFileSync(new URL('../rust/enlarge/textures.net', import.meta.url)).toString('base64'), script = await scriptOf(`import { GpuNet } from '../src/browser/page/net.ts'; Object.assign(window, { GpuNet })`)
  for (const size of [1024, 464]) {
    const guard = new CardGuard(Number(options.limit) * 1e9, why => {
      console.log(why)
      process.exit(3)
    })
    const { browser, page } = await open()
    await page.route('http://localhost/', route => route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }))
    await page.goto('http://localhost/')
    await page.addScriptTag({ content: script })
    const took = await page.evaluate(async ({ net, size }) => {
      const { GpuNet } = window as unknown as { GpuNet: typeof import('../src/browser/page/net.ts').GpuNet }, card = await GpuNet.open(Uint8Array.from(atob(net), letter => letter.charCodeAt(0)).buffer)
      if (!card) throw new Error('no WebGPU here')
      Object.assign(window, { card })
      card.rest = 0
      const points = Uint8Array.from({ length: 4 * size * size }, (_, i) => 128 + 90 * Math.sin((i >> 2) % size / 9) * Math.cos((i >> 2) / size / 13) + (i * 7919 >> 7) % 30), begun = performance.now()
      await card.run(points, size, size, 3)
      return performance.now() - begun
    }, { net, size })
    console.log(`a picture of ${size} by ${size}: ${(took / 1000).toFixed(1)} s; ${guard.text}`)
    await new Promise(done => setTimeout(done, 4000))
    console.log(`four seconds later: ${guard.text}\n  ${await inside()}`)
    // As when the worker that had it goes (page/hand.ts)
    await page.evaluate(() => (window as unknown as { card: { device: { destroy(): void } } }).card.device.destroy())
    await new Promise(done => setTimeout(done, 4000))
    console.log(`without its device: ${guard.text}\n  ${await inside()}`)
    guard.end()
    await browser.close()
  }
} else if (options.row) {
  const net = readFileSync(new URL('../rust/enlarge/textures.net', import.meta.url)).toString('base64'), script = await scriptOf(`import { GpuNet } from '../src/browser/page/net.ts'; Object.assign(window, { GpuNet })`)
  const guard = new CardGuard(Number(options.limit) * 1e9, why => {
    console.log(why)
    process.exit(3)
  })
  const { browser, page } = await open(), seen: string[] = []
  await page.route('http://localhost/', route => route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }))
  await page.goto('http://localhost/')
  await page.addScriptTag({ content: script })
  const watch = setInterval(() => seen.push((guard.now.graphics / 1e6).toFixed(0)), 1000)
  const took = await page.evaluate(async ({ net, all }) => {
    const { GpuNet } = window as unknown as { GpuNet: typeof import('../src/browser/page/net.ts').GpuNet }, card = await GpuNet.open(Uint8Array.from(atob(net), letter => letter.charCodeAt(0)).buffer)
    if (!card) throw new Error('no WebGPU here')
    card.rest = 0
    const begun = performance.now(), sums = new Map<number, number>()
    let isSame = true
    for (let i = 0; i < all; i++) {
      const [wide, high] = [[384, 384], [288, 384], [144, 144], [384, 208]][i % 4] as [number, number]
      const sum = (await card.run(Uint8Array.from({ length: 4 * wide * high }, (_, i) => 128 + 90 * Math.sin((i >> 2) % wide / 9) * Math.cos((i >> 2) / wide / 13)), wide, high, 0)).reduce((sum, part) => (31 * sum + part) | 0, 0)
      isSame &&= (sums.get(i % 4) ?? sum) === sum
      sums.set(i % 4, sum)
    }
    return { took: performance.now() - begun, isSame, sums: [...sums.values()] }
  }, { net, all: Number(options.row) })
  clearInterval(watch)
  console.log(`${options.row} pictures through the net in ${(took.took / 1000).toFixed(1)} s, ${took.isSame ? 'the same one comes out the same each time' : 'AND THE SAME ONE DOES NOT COME OUT THE SAME EACH TIME'} (${took.sums.join(' ')}): ${guard.text}; each second, MB, ${seen.join(' ')}\n  ${await inside()}`)
  guard.end()
  await browser.close()
} else if (options.shown) {
  const [width, height] = options.shown.split('x').map(Number) as [number, number]
  const WORKER = `
    onmessage = ({ data: { way, width, height, canvas } }) => {
      const own = canvas ?? new OffscreenCanvas(width, height), gl = own.getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false })
      let n = 0
      const step = () => {
        gl.clearColor(n++ % 60 / 60, 0.4, 0.2, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        if (way === 'bitmap') { const picture = own.transferToImageBitmap(); postMessage(picture, [picture]) }
        requestAnimationFrame(step)
      }
      step()
    }`
  for (const way of ['nothing', 'bitmap', 'direct']) {
    const guard = new CardGuard(Number(options.limit) * 1e9, why => {
      console.log(why)
      process.exit(3)
    })
    const browser = await chromium.launch({ channel: 'chromium', args: CARD[process.platform] ?? [] }), page = await browser.newPage({ viewport: { width: width / 2, height: height / 2 }, deviceScaleFactor: 2 })
    await page.setContent(`<style>body { margin: 0 } canvas { width: ${width / 2}px; height: ${height / 2}px; display: block }</style><canvas width=${width} height=${height}></canvas>`)
    await page.evaluate(({ way, width, height, source }) => {
      if (way === 'nothing') return
      const canvas = document.querySelector('canvas')!, worker = new Worker(URL.createObjectURL(new Blob([source])))
      if (way === 'direct') {
        const own = canvas.transferControlToOffscreen()
        return worker.postMessage({ way, canvas: own }, [own])
      }
      const screen = canvas.getContext('bitmaprenderer')!
      worker.onmessage = ({ data }) => screen.transferFromImageBitmap(data as ImageBitmap)
      worker.postMessage({ way, width, height })
    }, { way, width, height, source: WORKER })
    await new Promise(done => setTimeout(done, 1000 * seconds))
    console.log(`${way}, ${options.shown}, a picture has ${(4 * width * height / 1e6).toFixed(1)} MB: ${guard.text}; Chromium's own count ${await counted(browser)}\n  ${await inside()}`)
    guard.end()
    await browser.close()
  }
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
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: true })!, { shaderSource, attachShader } = gl, sources = new Map<WebGLShader, string>(), pairs = new Map<WebGLProgram, string[]>()
    gl.shaderSource = (shader, source) => {
      sources.set(shader, source)
      shaderSource.call(gl, shader, source)
    }
    gl.attachShader = (program, shader) => {
      pairs.set(program, [...pairs.get(program) ?? [], sources.get(shader)!])
      attachShader.call(gl, program, shader)
    }
    const count = new CardCount(gl), module = await WebAssembly.compile(Uint8Array.from(atob(bytes), letter => letter.charCodeAt(0)))
    const battle = new Battle(count.gl, module, { armies, cells: armies > 16 ? 1900 : 700, things: 40, width: 1440, height: 900, enhance: 0x324 })
    const step = (): void => {
      battle.step()
      count.present()
      requestAnimationFrame(step)
    }
    step()
    /** Each of the crate's again and again, with a line of its own, or the browser would know it. Every one draws something, since the card's own form of it is made only then. */
    const more = (all: number): string => {
      const own = [...pairs.values()]
      for (let i = 0; i < all; i++) {
        const program = gl.createProgram()
        own[i % own.length]!.forEach((source, k) => {
          const shader = gl.createShader(k === 0 ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER)!
          shaderSource.call(gl, shader, k === 0 ? source : source.replace(/void main\(\)\s*\{/, `void main() { if (gl_FragCoord.x < -${i + 1}.0) discard;`))
          gl.compileShader(shader)
          attachShader.call(gl, program, shader)
        })
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return `program ${i} does not link: ${gl.getProgramInfoLog(program)}`
        gl.useProgram(program)
        for (let k = 0, unit = 0; k < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); k++) {
          const { name, type } = gl.getActiveUniform(program, k)!, place = gl.getUniformLocation(program, name)
          if (place && (type >= gl.SAMPLER_2D && type <= gl.SAMPLER_CUBE || type >= gl.SAMPLER_3D && type <= gl.SAMPLER_2D_SHADOW || type >= gl.SAMPLER_2D_ARRAY && type <= gl.UNSIGNED_INT_SAMPLER_2D_ARRAY)) gl.uniform1i(place, unit++)
        }
        gl.bindVertexArray(null)
        for (let k = 0; k < gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES); k++) {
          const { name, type } = gl.getActiveAttrib(program, k)!, place = gl.getAttribLocation(program, name)
          if (place < 0) continue // One of WebGL's own, such as the number of the corner
          if (type === gl.UNSIGNED_INT || type >= gl.UNSIGNED_INT_VEC2 && type <= gl.UNSIGNED_INT_VEC4) gl.vertexAttribI4ui(place, 0, 0, 0, 0)
          else if (type === gl.INT || type >= gl.INT_VEC2 && type <= gl.INT_VEC4) gl.vertexAttribI4i(place, 0, 0, 0, 0)
          else gl.vertexAttrib4f(place, 0, 0, 0, 1)
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      return `${own.length} programs of the crate, ${all} more, error ${gl.getError()}`
    }
    Object.assign(window, { count, more })
  }, { bytes: Buffer.from(program[0]!).toString('base64'), armies })
  for (let at = 0; at < seconds; at += 10) {
    await new Promise(done => setTimeout(done, 10_000))
    if (at === 10 && options.programs !== '0') {
      console.log(`before: ${guard.text}; Chromium's own count of the one that draws, MB: ${await counted(browser)}`)
      console.log(await page.evaluate(all => (window as unknown as { more(all: number): string }).more(all), Number(options.programs)))
      await new Promise(done => setTimeout(done, 5000))
      console.log(`behind: ${guard.text}; ${await counted(browser)}`)
    }
    const text = await page.evaluate(() => { const { count, describeLook } = window as unknown as { count: import('./cardcount.ts').CardCount; describeLook: typeof import('./cardcount.ts').describeLook }; return describeLook(count.look(), false) })
    console.log(`${armies} armies, ${((performance.now() - begun) / 1000).toFixed()} s: ${guard.text}; ${text.replaceAll('\n', ' ')}`)
  }
  console.log(await inside())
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
    const watch = setInterval(() => seen.push((guard.now.graphics / 1e6).toFixed(0)), 1000)
    let parts = ''
    // While it still draws, since behind that the page has given all back.
    const asks = setTimeout(() => void counted(browser).then(told => void (parts = told), () => {}), 600 * seconds)
    try {
      const { pictures, error } = await page.evaluate(([name, seconds]) => (window as unknown as { begin(name: string, seconds: number): Promise<{ pictures: number; error: number }> }).begin(name as string, seconds as number), [name, seconds] as const)
      console.log(`${name}: ${guard.text}; each second, MB, ${seen.join(' ')}; ${(pictures / seconds).toFixed(1)} pictures a second${error ? `, error ${error}` : ''}; ${parts}`)
    } catch (error) {
      console.log(`${name}: ${guard.text}; each second, MB, ${seen.join(' ')}; ${guard.isOver ? 'ended by the guard' : String(error).slice(0, 300)}`)
      if (guard.isOver) await isTold
    }
    clearInterval(watch)
    clearTimeout(asks)
    guard.end()
    await browser.close().catch(() => {})
  }
}
