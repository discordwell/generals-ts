// WebGL 2 for the crate draw: the functions that rust/draw/src/gl.rs asks for, by their names there. Objects are numbers, 0 is none.

/** `memory` is asked anew each time, since it moves when it grows. Whoever has an object of his own for the crate puts it into `objects`, and its place there is its number. `onBound` hears of each texture that is bound. */
export function glImports(gl: WebGL2RenderingContext, memory: () => WebAssembly.Memory, objects: unknown[] = [null], onBound: (texture: WebGLTexture | null) => void = () => {}): Record<string, (...words: number[]) => number | void> {
  const add = (object: unknown): number => objects.push(object) - 1
  const get = <T>(number: number): T | null => objects[number] as T | null
  const uniforms: WebGLUniformLocation[] = []
  const decoder = new TextDecoder()
  let layers: WebGLFramebuffer | null = null
  const masks = gl?.getExtension('OES_draw_buffers_indexed') ?? null
  const attachments = gl ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT, gl.STENCIL_ATTACHMENT] : []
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
    clear: mask => gl.clear(mask!),
    clear_color: (r, g, b, a) => gl.clearColor(r!, g!, b!, a!),
    viewport: (x, y, width, height) => gl.viewport(x!, y!, width!, height!),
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
    use_program: program => gl.useProgram(get(program!)),
    uniform1i: (place, value) => gl.uniform1i(uniforms[place!]!, value!),
    uniform1f: (place, value) => gl.uniform1f(uniforms[place!]!, value!),
    uniform4f: (place, x, y, z, w) => { if (place! >= 0) gl.uniform4f(uniforms[place!]!, x!, y!, z!, w!) },
    create_buffer: () => add(gl.createBuffer()),
    bind_buffer: (target, buffer) => gl.bindBuffer(target!, get(buffer!)),
    bind_buffer_base: (target, index, buffer) => gl.bindBufferBase(target!, index!, get(buffer!)),
    buffer_size: (target, size, usage) => gl.bufferData(target!, size!, usage!),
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
      gl.bindFramebuffer(gl.FRAMEBUFFER, (layers ??= gl.createFramebuffer()))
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
    has_color_masks: () => Number(masks !== null),
    /** What is written of the second picture that is drawn into at once: `color_mask` is for both. */
    mask_second: parts => masks!.colorMaskiOES(1, (parts! & 1) !== 0, (parts! & 2) !== 0, (parts! & 4) !== 0, (parts! & 8) !== 0),
    invalidate: parts => gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, attachments.filter((_, i) => parts! >> i & 1)),
    draw_buffers: count => gl.drawBuffers(Array.from({ length: count! }, (_, i) => gl.COLOR_ATTACHMENT0 + i)),
    generate_mipmap: target => gl.generateMipmap(target!),
    draw_arrays: (mode, first, count) => gl.drawArrays(mode!, first!, count!),
    draw_arrays_instanced: (mode, first, count, instances) => gl.drawArraysInstanced(mode!, first!, count!, instances!),
    draw_elements: (mode, count, kind, offset) => gl.drawElements(mode!, count!, kind!, offset!),
    draw_elements_instanced: (mode, count, kind, offset, instances) => gl.drawElementsInstanced(mode!, count!, kind!, offset!, instances!),
    make_program: (vertex, vertexLength, pixel, pixelLength) => {
      const program = gl.createProgram()!
      const shaders = [build(gl.VERTEX_SHADER, text(vertex!, vertexLength!)), build(gl.FRAGMENT_SHADER, text(pixel!, pixelLength!))]
      for (const shader of shaders) gl.attachShader(program, shader)
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`A program does not link: ${[gl.getProgramInfoLog(program), ...shaders.map(shader => gl.getShaderInfoLog(shader))].join('\n')}`)
      const block = gl.getUniformBlockIndex(program, 'Picture')
      if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(program, block, 0)
      return add(program)
    },
    find_uniform: (program, name, length) => {
      const place = gl.getUniformLocation(get<WebGLProgram>(program!)!, text(name!, length!))
      return place ? uniforms.push(place) - 1 : -1
    },
    fill_uniform4: (place, from, count) => gl.uniform4fv(uniforms[place!]!, new Float32Array(memory().buffer, from!, count!)),
  }
}
