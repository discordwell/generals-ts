// WebGL 2 for the crate draw: the functions that rust/draw/src/gl.rs asks for, by their names there. Objects are numbers, 0 is none.

import { hearOfProgram } from '../browser/newprograms.ts'

/** `memory` is asked anew each time, since it moves when it grows. Whoever has an object of his own for the crate puts it into `objects`, and its place there is its number. `onBound` hears of each texture that is bound. */
export function glImports(gl: WebGL2RenderingContext, memory: () => WebAssembly.Memory, objects: unknown[] = [null], onBound: (texture: WebGLTexture | null) => void = () => {}): Record<string, (...words: number[]) => number | void> {
  const add = (object: unknown): number => objects.push(object) - 1
  const get = <T>(number: number): T | null => objects[number] as T | null
  const uniforms: { program: WebGLProgram; name: string; place?: WebGLUniformLocation | null }[] = []
  // A program that has just been said is built beside the thread that draws, and only who draws with it has to wait for it. Until then nothing is asked of it, and what it is told first is kept.
  const building = new Map<WebGLProgram, { shaders: WebGLShader[]; told: (() => void)[]; begin: (() => void) | null }>()
  // Without it a browser builds them one after the other, and the next picture waits for all that were asked for before it. So they are kept, and begun when somebody draws with them or one at a time, for each question how many are to come.
  let parallel: KHR_parallel_shader_compile | null | undefined
  /** The program that is bound next, as soon as somebody needs it */
  let program: WebGLProgram | null = null
  const settle = (): void => {
    if (program === null) return
    const now = program, { shaders, told, begin } = building.get(now)!
    building.delete(now)
    program = null
    begin?.()
    if (!gl.getProgramParameter(now, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`A program does not link: ${[gl.getProgramInfoLog(now), ...shaders.map(shader => gl.getShaderInfoLog(shader))].join('\n')}`)
    for (const shader of shaders) gl.deleteShader(shader)
    const block = gl.getUniformBlockIndex(now, 'Picture')
    if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(now, block, 0)
    gl.useProgram(now)
    for (const tell of told) tell()
  }
  const placeOf = (number: number): WebGLUniformLocation | null => {
    settle()
    const uniform = uniforms[number]!
    return uniform.place === undefined ? (uniform.place = gl.getUniformLocation(uniform.program, uniform.name)) : uniform.place
  }
  const decoder = new TextDecoder()
  let layers: WebGLFramebuffer | null = null
  let masks: OES_draw_buffers_indexed | null = null
  let putBack = (): void => {}
  const bytes = (from: number, length: number): Uint8Array => new Uint8Array(memory().buffer, from, length)
  const text = (from: number, length: number): string => decoder.decode(bytes(from, length).slice())

  const build = (type: number, source: string): WebGLShader => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
  }

  return {
    /** No function of the crate's: `objects` is empty again, since all of them were given back. */
    begin_anew() {
      uniforms.length = 0
      building.clear()
      program = layers = null
      // Behind a card that was lost the extensions of the last one do nothing any more.
      masks = null
      parallel = undefined
      putBack = () => {}
    },
    clear: mask => gl.clear(mask!),
    clear_color: (r, g, b, a) => gl.clearColor(r!, g!, b!, a!),
    viewport: (x, y, width, height) => gl.viewport(x!, y!, width!, height!),
    scissor: (x, y, width, height) => gl.scissor(x!, y!, width!, height!),
    enable: what => gl.enable(what!),
    disable: what => gl.disable(what!),
    blend_func: (source, target) => gl.blendFunc(source!, target!),
    blend_equation: how => gl.blendEquation(how!),
    depth_mask: on => gl.depthMask(on !== 0),
    depth_func: compare => gl.depthFunc(compare!),
    color_mask: parts => gl.colorMask((parts! & 1) !== 0, (parts! & 2) !== 0, (parts! & 4) !== 0, (parts! & 8) !== 0),
    cull_face: side => gl.cullFace(side!),
    stencil_func: (compare, reference, mask) => gl.stencilFunc(compare!, reference!, mask! >>> 0),
    stencil_mask: mask => gl.stencilMask(mask! >>> 0),
    stencil_op_separate: (side, fail, depthFail, pass) => gl.stencilOpSeparate(side!, fail!, depthFail!, pass!),
    use_program: number => {
      const next = get<WebGLProgram>(number!)
      program = next && building.has(next) ? next : null
      if (program === null) gl.useProgram(next)
    },
    uniform1i: (place, value) => {
      const tell = (): void => gl.uniform1i(placeOf(place!), value!)
      if (program === null) tell()
      else building.get(program)!.told.push(tell)
    },
    uniform1f: (place, value) => gl.uniform1f(placeOf(place!), value!),
    uniform4f: (place, x, y, z, w) => gl.uniform4f(placeOf(place!), x!, y!, z!, w!),
    create_buffer: () => add(gl.createBuffer()),
    delete_buffer: buffer => {
      gl.deleteBuffer(get(buffer!))
      objects[buffer!] = null
    },
    bind_buffer: (target, buffer) => gl.bindBuffer(target!, get(buffer!)),
    bind_buffer_base: (target, index, buffer) => gl.bindBufferBase(target!, index!, get(buffer!)),
    buffer_size: (target, size, usage) => gl.bufferData(target!, size!, usage!),
    /** From one buffer into the one that is bound there. Both are of one kind: indices or not. */
    copy_buffer: (from, target, fromOffset, offset, size) => {
      gl.bindBuffer(gl.COPY_READ_BUFFER, get(from!))
      gl.copyBufferSubData(gl.COPY_READ_BUFFER, target!, fromOffset!, offset!, size!)
      gl.bindBuffer(gl.COPY_READ_BUFFER, null)
    },
    fill_buffer: (target, offset, from, length) => gl.bufferSubData(target!, offset!, bytes(from!, length!)),
    create_vertex_array: () => add(gl.createVertexArray()),
    bind_vertex_array: array => gl.bindVertexArray(get(array!)),
    enable_vertex_attrib_array: index => gl.enableVertexAttribArray(index!),
    vertex_attrib_pointer: (index, size, kind, normalized, stride, offset) => gl.vertexAttribPointer(index!, size!, kind!, normalized !== 0, stride!, offset!),
    vertex_attrib_i_pointer: (index, size, kind, stride, offset) => gl.vertexAttribIPointer(index!, size!, kind!, stride!, offset!),
    vertex_attrib_divisor: (index, divisor) => gl.vertexAttribDivisor(index!, divisor!),
    create_texture: () => add(gl.createTexture()),
    delete_texture: texture => {
      gl.deleteTexture(get(texture!))
      objects[texture!] = null
    },
    active_texture: unit => gl.activeTexture(unit!),
    bind_texture: (target, texture) => {
      const object = get<WebGLTexture>(texture!)
      onBound(object)
      gl.bindTexture(target!, object)
    },
    tex_parameteri: (target, name, value) => gl.texParameteri(target!, name!, value!),
    tex_storage_2d: (target, levels, format, width, height) => gl.texStorage2D(target!, levels!, format!, width!, height!),
    /** All of a table of numbers into the larger one that is bound. Nothing comes back from the card for it. */
    copy_table: (from, width, height) => {
      const before = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null, frame = gl.createFramebuffer()
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame)
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, get(from!), 0)
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width!, height!)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, before)
      gl.deleteFramebuffer(frame)
    },
    tex_storage_3d: (target, levels, format, width, height, layers) => gl.texStorage3D(target!, levels!, format!, width!, height!, layers!),
    /** Kind 0 is a compressed format. */
    fill_texture: (target, level, x, y, layer, width, height, format, kind, from, length) => {
      const is16 = kind === gl.UNSIGNED_SHORT_5_6_5 || kind === gl.UNSIGNED_SHORT_5_5_5_1 || kind === gl.UNSIGNED_SHORT_4_4_4_4
      const View = kind === gl.FLOAT ? Float32Array : kind === gl.UNSIGNED_INT ? Uint32Array : is16 ? Uint16Array : Uint8Array
      const data = new View(memory().buffer, from!, length! / View.BYTES_PER_ELEMENT)
      if (target === gl.TEXTURE_2D && kind === 0) gl.compressedTexSubImage2D(target, level!, x!, y!, width!, height!, format!, data)
      else if (target === gl.TEXTURE_2D) gl.texSubImage2D(target, level!, x!, y!, width!, height!, format!, kind!, data)
      else if (kind === 0) gl.compressedTexSubImage3D(target!, level!, x!, y!, layer!, width!, height!, 1, format!, data)
      else gl.texSubImage3D(target!, level!, x!, y!, layer!, width!, height!, 1, format!, kind!, data)
    },
    copy_tex_sub_image_2d: (target, level, toX, toY, x, y, width, height) => gl.copyTexSubImage2D(target!, level!, toX!, toY!, x!, y!, width!, height!),
    copy_tex_sub_image_3d: (target, level, toX, toY, layer, x, y, width, height) => gl.copyTexSubImage3D(target!, level!, toX!, toY!, layer!, x!, y!, width!, height!),
    // Drawing into a layer of a texture, whatever somebody else has set before, and back to all of it
    begin_target: () => {
      const states = [gl.BLEND, gl.CULL_FACE, gl.DEPTH_TEST, gl.SCISSOR_TEST, gl.STENCIL_TEST].filter(state => gl.isEnabled(state))
      const target = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null, mask = gl.getParameter(gl.COLOR_WRITEMASK) as [boolean, boolean, boolean, boolean]
      const [x, y, width, height] = gl.getParameter(gl.VIEWPORT) as Int32Array, [r, g, b, a] = gl.getParameter(gl.COLOR_CLEAR_VALUE) as Float32Array
      for (const state of states) gl.disable(state)
      gl.colorMask(true, true, true, true)
      if (!layers) objects.push((layers = gl.createFramebuffer())) // It holds on to the texture that it was given last, so it has to go with the others.
      gl.bindFramebuffer(gl.FRAMEBUFFER, layers)
      putBack = () => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target)
        for (const state of states) gl.enable(state)
        gl.colorMask(...mask)
        gl.viewport(x!, y!, width!, height!)
        gl.clearColor(r!, g!, b!, a!)
      }
    },
    target_layer: (texture, level, layer) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, get(texture!), level!, layer!),
    end_target: () => putBack(),
    limit_anisotropy: () => { const has = gl.getExtension('EXT_texture_filter_anisotropic'); return has ? (gl.getParameter(has.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) : 1 },
    /** The most samples for a point of this kind. */
    limit_samples: format => (gl.getInternalformatParameter(gl.RENDERBUFFER, format!, gl.SAMPLES) as Int32Array | null)?.[0] ?? 0,
    create_framebuffer: () => add(gl.createFramebuffer()),
    bind_framebuffer: (target, framebuffer) => gl.bindFramebuffer(target!, get(framebuffer!)),
    delete_framebuffer: framebuffer => {
      gl.deleteFramebuffer(get(framebuffer!))
      objects[framebuffer!] = null
    },
    framebuffer_texture: (target, attachment, texture) => gl.framebufferTexture2D(target!, attachment!, gl.TEXTURE_2D, get(texture!), 0),
    create_renderbuffer: (samples, format, width, height) => {
      const renderbuffer = gl.createRenderbuffer()
      gl.bindRenderbuffer(gl.RENDERBUFFER, renderbuffer)
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples!, format!, width!, height!)
      return add(renderbuffer)
    },
    framebuffer_renderbuffer: (target, attachment, renderbuffer) => gl.framebufferRenderbuffer(target!, attachment!, gl.RENDERBUFFER, get(renderbuffer!)),
    delete_renderbuffer: renderbuffer => {
      gl.deleteRenderbuffer(get(renderbuffer!))
      objects[renderbuffer!] = null
    },
    blit_framebuffer: (width, height, bits) => gl.blitFramebuffer(0, 0, width!, height!, 0, 0, width!, height!, bits!, gl.NEAREST),
    read_buffer: attachment => gl.readBuffer(attachment!),
    clear_color_buffer: index => gl.clearBufferfv(gl.COLOR, index!, [0, 0, 0, 0]),
    has_color_masks: () => Number((masks ??= gl.getExtension('OES_draw_buffers_indexed')) !== null),
    /** What is written of the second picture that is drawn into at once: `color_mask` is for both. */
    mask_second: parts => masks!.colorMaskiOES(1, (parts! & 1) !== 0, (parts! & 2) !== 0, (parts! & 4) !== 0, (parts! & 8) !== 0),
    invalidate: parts => gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT, gl.STENCIL_ATTACHMENT].filter((_, i) => parts! >> i & 1)),
    draw_buffers: count => gl.drawBuffers(Array.from({ length: count! }, (_, i) => gl.COLOR_ATTACHMENT0 + i)),
    generate_mipmap: target => gl.generateMipmap(target!),
    draw_arrays: (mode, first, count) => (settle(), gl.drawArrays(mode!, first!, count!)),
    draw_arrays_instanced: (mode, first, count, instances) => (settle(), gl.drawArraysInstanced(mode!, first!, count!, instances!)),
    draw_elements: (mode, count, kind, offset) => (settle(), gl.drawElements(mode!, count!, kind!, offset!)),
    draw_elements_instanced: (mode, count, kind, offset, instances) => (settle(), gl.drawElementsInstanced(mode!, count!, kind!, offset!, instances!)),
    make_program: (vertex, vertexLength, pixel, pixelLength) => {
      if (parallel === undefined) parallel = gl.getExtension('KHR_parallel_shader_compile')
      const made = gl.createProgram()!, sources = [text(vertex!, vertexLength!), text(pixel!, pixelLength!)] as const, shaders: WebGLShader[] = []
      hearOfProgram(...sources)
      const begin = (): void => {
        shaders.push(build(gl.VERTEX_SHADER, sources[0]), build(gl.FRAGMENT_SHADER, sources[1]))
        for (const shader of shaders) gl.attachShader(made, shader)
        gl.linkProgram(made)
      }
      building.set(made, { shaders, told: [], begin: parallel ? null : begin })
      if (parallel) begin()
      return add(made)
    },
    /** How many are still being built, as far as the browser tells. */
    programs_to_come: () => {
      if (parallel) return [...building.keys()].filter(program => !gl.getProgramParameter(program, parallel!.COMPLETION_STATUS_KHR)).length
      const kept = [...building.values()].filter(({ begin }) => begin !== null)
      kept[0]?.begin!()
      if (kept[0]) kept[0].begin = null
      return kept.length
    },
    find_uniform: (program, name, length) => uniforms.push({ program: get<WebGLProgram>(program!)!, name: text(name!, length!) }) - 1,
    fill_uniform4: (place, from, count) => gl.uniform4fv(placeOf(place!), new Float32Array(memory().buffer, from!, count!)),
  }
}
