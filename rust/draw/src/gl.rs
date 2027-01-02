//! WebGL 2, as far as it is used here. In the page src/rust/gl.ts answers; natively nothing is drawn, and `counts` says what was asked for.
//!
//! Objects of WebGL are numbers from 1 on, 0 is none.

pub const TRIANGLES: u32 = 4;
pub const BYTE: u32 = 0x1400;
pub const UNSIGNED_BYTE: u32 = 0x1401;
pub const SHORT: u32 = 0x1402;
pub const UNSIGNED_SHORT: u32 = 0x1403;
pub const UNSIGNED_INT: u32 = 0x1405;
pub const FLOAT: u32 = 0x1406;

pub const ARRAY_BUFFER: u32 = 0x8892;
pub const ELEMENT_ARRAY_BUFFER: u32 = 0x8893;
pub const UNIFORM_BUFFER: u32 = 0x8a11;
pub const STATIC_DRAW: u32 = 0x88e4;
pub const STREAM_DRAW: u32 = 0x88e0;

pub const TEXTURE0: u32 = 0x84c0;
pub const TEXTURE_2D: u32 = 0x0de1;
pub const TEXTURE_2D_ARRAY: u32 = 0x8c1a;
pub const RGBA: u32 = 0x1908;
pub const RGBA8: u32 = 0x8058;
pub const RGB8: u32 = 0x8051;
pub const RGBA32F: u32 = 0x8814;
pub const RGBA32UI: u32 = 0x8d70;
pub const RGBA_INTEGER: u32 = 0x8d99;
/// The last of the formats of S3TC that take 8 bytes for a block of 16 points. The others take 16.
pub const S3TC_DXT1: u32 = 0x83f1;
pub const TEXTURE_MAG_FILTER: u32 = 0x2800;
pub const TEXTURE_MIN_FILTER: u32 = 0x2801;
pub const TEXTURE_WRAP_S: u32 = 0x2802;
pub const TEXTURE_WRAP_T: u32 = 0x2803;
pub const NEAREST: u32 = 0x2600;
pub const LINEAR: u32 = 0x2601;
pub const LINEAR_MIPMAP_NEAREST: u32 = 0x2701;
pub const LINEAR_MIPMAP_LINEAR: u32 = 0x2703;
pub const REPEAT: u32 = 0x2901;
pub const CLAMP_TO_EDGE: u32 = 0x812f;

pub const TEXTURE_MAX_ANISOTROPY: u32 = 0x84fe;

pub const FRAMEBUFFER: u32 = 0x8d40;
pub const READ_FRAMEBUFFER: u32 = 0x8ca8;
pub const DRAW_FRAMEBUFFER: u32 = 0x8ca9;
pub const RENDERBUFFER: u32 = 0x8d41;
pub const COLOR_ATTACHMENT0: u32 = 0x8ce0;
pub const DEPTH_STENCIL_ATTACHMENT: u32 = 0x821a;
pub const DEPTH24_STENCIL8: u32 = 0x88f0;
pub const R8: u32 = 0x8229;
pub const SAMPLE_ALPHA_TO_COVERAGE: u32 = 0x809e;

pub const CULL_FACE: u32 = 0x0b44;
pub const DEPTH_TEST: u32 = 0x0b71;
pub const STENCIL_TEST: u32 = 0x0b90;
pub const SCISSOR_TEST: u32 = 0x0c11;
pub const BLEND: u32 = 0x0be2;
pub const RASTERIZER_DISCARD: u32 = 0x8c89;
pub const FRONT: u32 = 0x0404;
pub const BACK: u32 = 0x0405;
pub const FRONT_AND_BACK: u32 = 0x0408;
pub const ZERO: u32 = 0;
pub const ONE: u32 = 1;
pub const SRC_COLOR: u32 = 0x0300;
pub const ONE_MINUS_SRC_COLOR: u32 = 0x0301;
pub const SRC_ALPHA: u32 = 0x0302;
pub const ONE_MINUS_SRC_ALPHA: u32 = 0x0303;
pub const DST_COLOR: u32 = 0x0306;
pub const ONE_MINUS_DST_COLOR: u32 = 0x0307;
pub const NEVER: u32 = 0x0200;
pub const EQUAL: u32 = 0x0202;
pub const FUNC_ADD: u32 = 0x8006;
pub const FUNC_REVERSE_SUBTRACT: u32 = 0x800b;
pub const LEQUAL: u32 = 0x0203;
pub const GREATER: u32 = 0x0204;
pub const NOTEQUAL: u32 = 0x0205;
pub const GEQUAL: u32 = 0x0206;
pub const ALWAYS: u32 = 0x0207;
pub const KEEP: u32 = 0x1e00;
pub const REPLACE: u32 = 0x1e01;
pub const INVERT: u32 = 0x150a;
pub const INCR_WRAP: u32 = 0x8507;
pub const DECR_WRAP: u32 = 0x8508;
/// For `color_mask`. The fourth part of the picture's own colours belongs to whoever draws the water: there stands how clear it is.
pub const COLOUR: u32 = 7;
pub const ALPHA: u32 = 8;
/// For `invalidate`: what nobody needs any more of what is attached to the framebuffer that is bound. Before something is drawn that covers all of it, or as soon as it has been read: a card that draws in tiles loads and stores the rest.
pub const FIRST: u32 = 1;
pub const SECOND: u32 = 2;
pub const DEPTH: u32 = 4;
pub const STENCIL: u32 = 8;
pub const COLOR_BUFFER_BIT: u32 = 0x4000;
pub const DEPTH_BUFFER_BIT: u32 = 0x100;
pub const STENCIL_BUFFER_BIT: u32 = 0x400;

/// The functions of WebGL by their names. Those that take a piece of memory are below, and take it as a slice.
macro_rules! functions {
    ($($name:ident($($arg:ident: $type:ty),*) $(-> $result:ty)?;)*) => {
        #[cfg(target_arch = "wasm32")]
        mod page {
            #[link(wasm_import_module = "gl")]
            unsafe extern "C" { $(pub safe fn $name($($arg: $type),*) $(-> $result)?;)* }
        }
        #[cfg(not(target_arch = "wasm32"))]
        mod page {
            $(pub fn $name($($arg: $type),*) $(-> $result)? {
                let _answer = super::native::ask(stringify!($name), &[$($arg as i64),*]);
                $(_answer as $result)?
            })*
        }
        $(#[inline] pub fn $name($($arg: $type),*) $(-> $result)? { page::$name($($arg),*) })*
    };
}

functions! {
    clear(mask: u32);
    clear_color(red: f32, green: f32, blue: f32, alpha: f32);
    viewport(x: i32, y: i32, width: i32, height: i32);
    scissor(x: i32, y: i32, width: i32, height: i32);
    enable(what: u32);
    disable(what: u32);
    blend_func(source: u32, target: u32);
    blend_equation(how: u32);
    depth_mask(on: u32);
    depth_func(compare: u32);
    color_mask(parts: u32);
    cull_face(side: u32);
    stencil_func(compare: u32, reference: i32, mask: u32);
    stencil_mask(mask: u32);
    stencil_op_separate(side: u32, fail: u32, depth_fail: u32, pass: u32);
    use_program(program: u32);
    uniform1i(place: i32, value: i32);
    uniform1f(place: i32, value: f32);
    uniform4f(place: i32, x: f32, y: f32, z: f32, w: f32);
    create_buffer() -> u32;
    delete_buffer(buffer: u32);
    bind_buffer(target: u32, buffer: u32);
    buffer_size(target: u32, size: u32, usage: u32);
    copy_buffer(from: u32, target: u32, from_offset: u32, offset: u32, size: u32);
    create_vertex_array() -> u32;
    bind_vertex_array(array: u32);
    enable_vertex_attrib_array(index: u32);
    vertex_attrib_pointer(index: u32, size: u32, kind: u32, normalized: u32, stride: u32, offset: u32);
    vertex_attrib_i_pointer(index: u32, size: u32, kind: u32, stride: u32, offset: u32);
    vertex_attrib_divisor(index: u32, divisor: u32);
    create_texture() -> u32;
    delete_texture(texture: u32);
    active_texture(unit: u32);
    bind_texture(target: u32, texture: u32);
    tex_parameteri(target: u32, name: u32, value: u32);
    tex_storage_2d(target: u32, levels: u32, format: u32, width: u32, height: u32);
    copy_table(from: u32, width: u32, height: u32);
    tex_storage_3d(target: u32, levels: u32, format: u32, width: u32, height: u32, layers: u32);
    copy_tex_sub_image_2d(target: u32, level: u32, to_x: i32, to_y: i32, x: i32, y: i32, width: i32, height: i32);
    copy_tex_sub_image_3d(target: u32, level: u32, to_x: u32, to_y: u32, layer: u32, x: u32, y: u32, width: u32, height: u32);
    begin_target();
    target_layer(texture: u32, level: u32, layer: u32);
    end_target();
    limit_anisotropy() -> i32;
    limit_samples(format: u32) -> i32;
    create_framebuffer() -> u32;
    bind_framebuffer(target: u32, framebuffer: u32);
    delete_framebuffer(framebuffer: u32);
    framebuffer_texture(target: u32, attachment: u32, texture: u32);
    create_renderbuffer(samples: i32, format: u32, width: u32, height: u32) -> u32;
    framebuffer_renderbuffer(target: u32, attachment: u32, renderbuffer: u32);
    delete_renderbuffer(renderbuffer: u32);
    blit_framebuffer(width: i32, height: i32, bits: u32);
    has_color_masks() -> u32;
    draw_buffers(count: u32);
    mask_second(parts: u32);
    invalidate(parts: u32);
    read_buffer(attachment: u32);
    clear_color_buffer(index: i32);
    generate_mipmap(target: u32);
    draw_arrays(mode: u32, first: u32, count: u32);
    draw_arrays_instanced(mode: u32, first: u32, count: u32, instances: u32);
    draw_elements(mode: u32, count: u32, kind: u32, offset: u32);
    draw_elements_instanced(mode: u32, count: u32, kind: u32, offset: u32, instances: u32);
    programs_to_come() -> u32;
    make_program(vertex: *const u8, vertex_length: usize, pixel: *const u8, pixel_length: usize) -> u32;
    find_uniform(program: u32, name: *const u8, length: usize) -> i32;
    fill_uniform4(place: i32, from: *const f32, count: usize);
    bind_buffer_base(target: u32, index: u32, buffer: u32);
    fill_buffer(target: u32, offset: u32, from: *const u8, length: usize);
    fill_texture(target: u32, level: u32, x: u32, y: u32, layer: u32, width: u32, height: u32, format: u32, kind: u32, from: *const u8, length: usize);
}

/// It is built beside the thread that draws. Only the first draw with it waits until it is there, or nobody if `programs_to_come` was 0 before.
pub fn program(vertex: &str, pixel: &str) -> u32 {
    make_program(vertex.as_ptr(), vertex.len(), pixel.as_ptr(), pixel.len())
}

/// What is set there is lost if the program has none of that name, as in WebGL.
pub fn uniform(program: u32, name: &str) -> i32 {
    find_uniform(program, name.as_ptr(), name.len())
}

pub fn uniform4fv(place: i32, values: &[[f32; 4]]) {
    fill_uniform4(place, values.as_ptr().cast(), values.len() * 4);
}

pub fn buffer_sub_data<T: Copy>(target: u32, offset: u32, from: &[T]) {
    fill_buffer(target, offset, from.as_ptr().cast(), size_of_val(from));
}

/// A new buffer with this in it.
pub fn buffer<T: Copy>(target: u32, from: &[T]) -> u32 {
    let buffer = create_buffer();
    bind_buffer(target, buffer);
    buffer_size(target, size_of_val(from) as u32, STATIC_DRAW);
    buffer_sub_data(target, 0, from);
    buffer
}

/// What nobody sees through is not mixed with what is behind it at all, so that a card that draws in tiles may leave out what something covers. The picture is the same to the last point.
pub fn mix(source: u32, target: u32) {
    if (source, target) == (ONE, ZERO) {
        disable(BLEND);
        return;
    }
    enable(BLEND);
    blend_func(source, target);
}

/// What a card without a card was asked for.
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Counts {
    pub calls: u32,
    pub draws: u32,
    pub instances: u32,
    pub triangles: u64,
    pub bytes: u64,
    /// So many corners the last one of them had that was drawn by a list.
    pub last: u32,
}

#[cfg(not(target_arch = "wasm32"))]
mod native {
    use super::Counts;
    use std::cell::RefCell;

    thread_local! { static STATE: RefCell<(Counts, i64)> = RefCell::default(); }

    pub fn ask(name: &str, words: &[i64]) -> i64 {
        STATE.with_borrow_mut(|(counts, last)| {
            counts.calls += 1;
            match name {
                "programs_to_come" => return 0,
                "draw_elements_instanced" => {
                    counts.draws += 1;
                    counts.last = words[1] as u32;
                    counts.instances += words[4] as u32;
                    counts.triangles += (words[1] / 3 * words[4]) as u64;
                }
                "draw_elements" => {
                    counts.draws += 1;
                    counts.triangles += (words[1] / 3) as u64;
                }
                "draw_arrays_instanced" => {
                    counts.draws += 1;
                    counts.instances += words[3] as u32;
                    counts.triangles += (words[2] / 3 * words[3]) as u64;
                }
                "draw_arrays" => {
                    counts.draws += 1;
                    counts.triangles += (words[2] / 3) as u64;
                }
                "fill_buffer" => counts.bytes += words[3] as u64,
                "fill_texture" => counts.bytes += words[10] as u64,
                _ => {}
            }
            *last += 1;
            *last
        })
    }

    /// Since the last time that somebody asked.
    pub fn counts() -> Counts {
        STATE.with_borrow_mut(|(counts, _)| std::mem::take(counts))
    }
}
#[cfg(not(target_arch = "wasm32"))]
pub use native::counts;

/// A small picture that is soft between its points and ends at its edges
pub fn soft([width, height]: [u32; 2], points: &[[u8; 4]]) -> u32 {
    let texture = create_texture();
    bind_texture(TEXTURE_2D, texture);
    tex_storage_2d(TEXTURE_2D, 1, RGBA8, width, height);
    fill_texture(TEXTURE_2D, 0, 0, 0, 0, width, height, RGBA, UNSIGNED_BYTE, points.as_ptr().cast(), size_of_val(points));
    for (name, value) in [(TEXTURE_MIN_FILTER, LINEAR), (TEXTURE_MAG_FILTER, LINEAR), (TEXTURE_WRAP_S, CLAMP_TO_EDGE), (TEXTURE_WRAP_T, CLAMP_TO_EDGE)] {
        tex_parameteri(TEXTURE_2D, name, value);
    }
    texture
}
/// Four fields of numbers that go on with their other side, `size` by `size`, with all smaller levels
pub fn fields(size: usize, points: &[[u8; 4]]) -> u32 {
    let texture = create_texture();
    bind_texture(TEXTURE_2D, texture);
    tex_storage_2d(TEXTURE_2D, size.ilog2() + 1, RGBA8, size as u32, size as u32);
    fill_texture(TEXTURE_2D, 0, 0, 0, 0, size as u32, size as u32, RGBA, UNSIGNED_BYTE, points.as_ptr().cast(), size_of_val(points));
    generate_mipmap(TEXTURE_2D);
    for (name, value) in [(TEXTURE_MIN_FILTER, LINEAR_MIPMAP_LINEAR), (TEXTURE_MAG_FILTER, LINEAR), (TEXTURE_WRAP_S, REPEAT), (TEXTURE_WRAP_T, REPEAT)] {
        tex_parameteri(TEXTURE_2D, name, value);
    }
    texture
}
