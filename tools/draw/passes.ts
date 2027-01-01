// What a picture is for a card that draws in tiles (Apple's, and those of phones): such a card holds a tile of all that is drawn into in a small memory of its own. At the beginning of a pass it loads what was there, at its end it stores it, and
// each change of what is drawn into begins another pass. So two passes over the same picture cost twice what one does, however little is drawn in them. light.ts --count prints it.
//
// By the source of ANGLE, src/libANGLE/renderer/metal, by which Chrome and Safari draw on a Mac:
//   - whatever is drawn into another framebuffer, or with another number of draw buffers, a blit and a copy each end the pass (FramebufferMtl::prepareRenderPass leaves out the buffers that are off, so the number of them is a part of it)
//   - what is attached is loaded, unless all of it was cleared first with all colours on (clearWithLoadOp; else the clear is a draw), or invalidated since it was last drawn into
//   - it is stored, unless it was invalidated before the next pass began (invalidateImpl)
//   - a blit is a draw that reads its source as a texture, also from several samples (blitWithDraw)

import type { Player } from '../../src/browser/d3d8play.ts'

interface Plane { name: string; bytes: number; isLoaded: boolean; isStored: boolean }
interface Pass { into: string; points: number; draws: number; planes: Plane[] }
export interface Recorded { passes: Pass[]; calls: number; draws: number; programs: number; read: number; held: string[] }

/** In the worker that draws: the next picture with this number, call by call. */
export async function recordPicture(number: number): Promise<Recorded> {
  const { player } = self as unknown as { player: Player }
  const { gl } = player.d3d as unknown as { gl: WebGL2RenderingContext }, own = WebGL2RenderingContext.prototype as unknown as Record<string, (...words: unknown[]) => unknown>
  const say = gl as unknown as Record<string, unknown>
  const draw = (): void => {
    player.enhance = number
    player.strength = 1
    player.draw(1)
  }
  draw()
  const passes: Pass[] = [], names = new Map<unknown, string>(), programs = new Set<unknown>(), dropped = new Set<string>()
  /**
   * What holds the worker up until Chrome's process for the card answers, and what a picture has no reason to make anew. Every question waits but for these, whose answer lies in the worker itself (GLES2Implementation::GetHelper and IsEnabled in
   * gpu/command_buffer/client; a name of getParameter that is not there would wait, and the game asks for none of these).
   */
  const held = new Map<string, number>(), HELD = /^(readPixels|finish|clientWaitSync|checkFramebufferStatus|linkProgram|create(?!Query)|texStorage|renderbufferStorage|(get|is)(?!Parameter$|Enabled$|Extension$|Query|SyncParameter$|ContextLost$|ContextAttributes$|SupportedExtensions$))/
  let isOurs = false
  let calls = 0, draws = 0, read = 0, now: Pass | null = null, key = '', mask = [true, true, true, true], stencil = -1, program: unknown = null, isCut = false
  const bound = new Map<number, WebGLFramebuffer | null>([[gl.DRAW_FRAMEBUFFER, gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null], [gl.READ_FRAMEBUFFER, gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null]])
  const buffers = new Map<unknown, number>()
  const nameOf = (object: unknown, kind: string): string => names.get(object) ?? (names.set(object, `${kind}${names.size + 1}`), names.get(object)!)
  /** What is attached: for each point of the picture so many bytes */
  const planesOf = (frame: WebGLFramebuffer | null): { planes: { name: string; bytes: number }[]; size: [number, number] } => {
    const size: [number, number] = [gl.drawingBufferWidth, gl.drawingBufferHeight]
    if (!frame) return { planes: [{ name: 'canvas', bytes: 4 }], size }
    const planes: { name: string; bytes: number }[] = [], was = own.getParameter!.call(gl, gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null, renderbuffer = own.getParameter!.call(gl, gl.RENDERBUFFER_BINDING) as WebGLRenderbuffer | null
    own.bindFramebuffer!.call(gl, gl.DRAW_FRAMEBUFFER, frame)
    const ask = (attachment: number, name: number): unknown => gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, attachment, name)
    for (const attachment of [...Array.from({ length: buffers.get(frame) ?? (gl.getParameter(gl.DRAW_BUFFER0 + 1) === gl.NONE ? 1 : 2) }, (_, i) => gl.COLOR_ATTACHMENT0 + i), gl.DEPTH_ATTACHMENT, gl.STENCIL_ATTACHMENT]) {
      const type = ask(attachment, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) as number
      if (type === gl.NONE) continue
      const object = ask(attachment, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)
      let samples = 1
      if (type === gl.RENDERBUFFER) {
        own.bindRenderbuffer!.call(gl, gl.RENDERBUFFER, object)
        samples = Math.max(1, gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_SAMPLES) as number)
        size[0] = gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_WIDTH) as number
        size[1] = gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_HEIGHT) as number
      }
      // A depth of 24 bits has 32 there, and its stencil lies apart.
      const isDepth = attachment === gl.DEPTH_ATTACHMENT, isStencil = attachment === gl.STENCIL_ATTACHMENT
      const bits = isDepth ? 32 : isStencil ? 8 : [gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE, gl.FRAMEBUFFER_ATTACHMENT_GREEN_SIZE, gl.FRAMEBUFFER_ATTACHMENT_BLUE_SIZE, gl.FRAMEBUFFER_ATTACHMENT_ALPHA_SIZE].reduce((sum, name) => sum + (ask(attachment, name) as number), 0)
      planes.push({ name: `${isDepth ? 'depth' : isStencil ? 'stencil' : ''}${nameOf(object, samples > 1 ? `x${samples} ` : '')}`, bytes: (samples * bits) / 8 })
    }
    own.bindFramebuffer!.call(gl, gl.DRAW_FRAMEBUFFER, was)
    own.bindRenderbuffer!.call(gl, gl.RENDERBUFFER, renderbuffer)
    return { planes, size }
  }
  const end = (): void => void (now = null)
  const begin = (cleared: (plane: string, isFirst: boolean) => boolean = () => false): Pass => {
    const frame = bound.get(gl.DRAW_FRAMEBUFFER) ?? null, wanted = `${names.get(frame) ?? (names.set(frame, `f${names.size}`), names.get(frame))} ${buffers.get(frame) ?? ''}`
    if (now && key === wanted) return now
    key = wanted
    const { planes, size } = planesOf(frame), [, , wide, high] = gl.getParameter(gl.VIEWPORT) as Int32Array
    const points = planes.some(({ name }) => name.includes('x') || name === 'canvas') ? size[0] * size[1] : wide! * high!
    now = { into: key, points, draws: 0, planes: planes.map(({ name, bytes }, i) => ({ name, bytes, isLoaded: !cleared(name, i === 0) && !dropped.delete(`${key.split(' ')[0]} ${name}`), isStored: true })) }
    passes.push(now)
    return now
  }
  const drawn = (): void => {
    const pass = begin(), [, , wide, high] = gl.getParameter(gl.VIEWPORT) as Int32Array
    pass.points = Math.max(pass.points, wide! * high!) // Who clears has not yet said how large it is.
    pass.draws++
    draws++
    programs.add(program)
  }
  const clear = (bits: number): void => {
    const isWhole = !isCut && mask.every(Boolean) && (!(bits & gl.STENCIL_BUFFER_BIT) || (stencil & 255) === 255)
    if (now || !isWhole) begin().draws++
    else begin(name => name.startsWith('depth') ? (bits & gl.DEPTH_BUFFER_BIT) !== 0 : name.startsWith('stencil') ? (bits & gl.STENCIL_BUFFER_BIT) !== 0 : (bits & gl.COLOR_BUFFER_BIT) !== 0)
  }
  const heard: Record<string, (...words: any[]) => void> = {
    bindFramebuffer: (target: number, frame: WebGLFramebuffer | null) => {
      if (target !== gl.READ_FRAMEBUFFER) bound.set(gl.DRAW_FRAMEBUFFER, frame)
      if (target !== gl.DRAW_FRAMEBUFFER) bound.set(gl.READ_FRAMEBUFFER, frame)
    },
    drawBuffers: (list: number[]) => void buffers.set(bound.get(gl.DRAW_FRAMEBUFFER) ?? null, list.length),
    useProgram: (next: unknown) => void (program = next),
    colorMask: (...on: boolean[]) => void (mask = on), stencilMask: (bits: number) => void (stencil = bits),
    enable: (what: number) => void (what === gl.SCISSOR_TEST && (isCut = true)), disable: (what: number) => void (what === gl.SCISSOR_TEST && (isCut = false)),
    drawArrays: drawn, drawElements: drawn, drawArraysInstanced: drawn, drawElementsInstanced: drawn,
    clear, clearBufferfv: () => void begin().draws++,
    blitFramebuffer: (...words: number[]) => {
      end()
      const from = planesOf(bound.get(gl.READ_FRAMEBUFFER) ?? null), bits = words[8]!
      read += from.size[0] * from.size[1] * from.planes.filter(({ name }, i) => (bits & gl.COLOR_BUFFER_BIT && i === 0) || (bits & gl.DEPTH_BUFFER_BIT && name.startsWith('depth'))).reduce((sum, { bytes }) => sum + bytes, 0)
      begin().draws++
      now!.into += ' (blit)'
    },
    copyTexSubImage2D: (...words: number[]) => {
      end()
      passes.push({ into: 'copy', points: words[6]! * words[7]!, draws: 1, planes: [{ name: 'texture', bytes: 4, isLoaded: true, isStored: true }] })
    },
    invalidateFramebuffer: (target: number, attachments: number[]) => {
      const frame = bound.get(target === gl.READ_FRAMEBUFFER ? gl.READ_FRAMEBUFFER : gl.DRAW_FRAMEBUFFER) ?? null, { planes } = planesOf(frame), name = names.get(frame) ?? (names.set(frame, `f${names.size}`), names.get(frame))
      for (const attachment of attachments) for (const [i, plane] of planes.entries()) {
        const isIt = attachment === gl.DEPTH_STENCIL_ATTACHMENT ? /^(depth|stencil)/.test(plane.name) : attachment === gl.DEPTH_ATTACHMENT ? plane.name.startsWith('depth') : attachment === gl.STENCIL_ATTACHMENT ? plane.name.startsWith('stencil') : attachment - gl.COLOR_ATTACHMENT0 === i
        if (!isIt) continue
        dropped.add(`${name} ${plane.name}`)
        if (now && now.into.split(' ')[0] === name) now.planes.find(one => one.name === plane.name)!.isStored = false
      }
      end()
    },
  }
  for (const name of Object.getOwnPropertyNames(WebGL2RenderingContext.prototype)) {
    const property = Object.getOwnPropertyDescriptor(WebGL2RenderingContext.prototype, name)!
    if (typeof property.value !== 'function' || name === 'constructor' || (/^(get|is)/.test(name) && !HELD.test(name))) continue
    say[name] = (...words: unknown[]) => {
      if (isOurs) return own[name]!.apply(gl, words)
      isOurs = true
      calls++
      if (HELD.test(name)) held.set(name, (held.get(name) ?? 0) + 1)
      heard[name]?.(...words)
      isOurs = false
      return own[name]!.apply(gl, words)
    }
  }
  // For as long as larger pictures are still to come they go to the card between two pictures, and those that have just come become sharp step by step.
  const { larger } = player
  if (larger) Object.assign(larger, { work: () => {}, blurOf: () => 0 })
  draw()
  for (const name of ['work', 'blurOf'] as const) if (larger) delete (larger as Partial<typeof larger>)[name]
  for (const name of Object.keys(say)) if (typeof say[name] === 'function') delete say[name]
  return { passes, calls, draws, programs: programs.size, read, held: [...held].map(([name, times]) => `${times} ${name}`) }
}

/** One line for all, one for each pass. */
export function describePasses(name: string, { passes, calls, draws, programs, read, held }: Recorded): string {
  const megabytes = (bytes: number): string => (bytes / 1e6).toFixed(0)
  const sum = (pass: Pass, way: 'isLoaded' | 'isStored'): number => pass.planes.reduce((sum, plane) => sum + (plane[way] ? plane.bytes * pass.points : 0), 0)
  const all = (way: 'isLoaded' | 'isStored'): number => passes.reduce((total, pass) => total + sum(pass, way), 0)
  return [
    `${name}: ${passes.length} passes, ${megabytes(all('isLoaded'))} MB loaded, ${megabytes(all('isStored'))} stored, ${megabytes(read)} read by blits; ${calls} calls, ${draws} draws, ${programs} programs${held.length > 0 ? `; HOLDS UP OR MAKES ANEW: ${held.join(', ')}` : ''}`,
    ...passes.map(pass => `    ${pass.into.padEnd(14)} ${(pass.points / 1e6).toFixed(2).padStart(5)} million points, ${String(pass.draws).padStart(3)} draws, loads ${megabytes(sum(pass, 'isLoaded')).padStart(4)}, stores ${megabytes(sum(pass, 'isStored')).padStart(4)}   ${pass.planes.map(({ name, bytes }) => `${name} ${bytes}`).join(', ')}`),
  ].join('\n')
}
