//! What stays on the graphics card from one picture to the next: tables of numbers in textures, and the pictures on the models.

use crate::gl;

/// A table that a shader reads by row numbers: a texture of a fixed width that grows downwards.
pub struct Table {
    pub texture: u32,
    width: u32,
    height: u32,
    format: u32,
}

impl Table {
    /// `width` texels of four numbers each: `gl::RGBA32UI` or `gl::RGBA32F`.
    pub fn new(width: u32, format: u32) -> Table {
        Table { texture: 0, width, height: 0, format }
    }

    /// Room for so many rows. What was in it is gone if it had to grow, which the result says.
    pub fn grow(&mut self, rows: u32) -> bool {
        if rows <= self.height {
            return false;
        }
        gl::delete_texture(self.texture);
        self.height = rows.next_power_of_two();
        self.texture = gl::create_texture();
        gl::bind_texture(gl::TEXTURE_2D, self.texture);
        gl::tex_storage_2d(gl::TEXTURE_2D, 1, self.format, self.width, self.height);
        gl::tex_parameteri(gl::TEXTURE_2D, gl::TEXTURE_MIN_FILTER, gl::NEAREST);
        gl::tex_parameteri(gl::TEXTURE_2D, gl::TEXTURE_MAG_FILTER, gl::NEAREST);
        true
    }

    /// Writes whole rows. The numbers fill them to the end.
    pub fn put<T: Copy>(&self, row: u32, from: &[T]) {
        let texels = size_of_val(from) as u32 / 16;
        if texels == 0 {
            return;
        }
        debug_assert_eq!(texels % self.width, 0);
        gl::bind_texture(gl::TEXTURE_2D, self.texture);
        let (format, kind) = if self.format == gl::RGBA32F { (gl::RGBA, gl::FLOAT) } else { (gl::RGBA_INTEGER, gl::UNSIGNED_INT) };
        gl::fill_texture(gl::TEXTURE_2D, 0, 0, row, 0, self.width, texels / self.width, format, kind, from.as_ptr().cast(), size_of_val(from));
    }
}

/// A buffer of what stays and becomes more. Only what is new goes to the card, and all of it once more when there is no room left behind it.
pub struct Growing {
    pub buffer: u32,
    target: u32,
    /// In bytes
    room: usize,
    sent: usize,
}

impl Growing {
    pub fn new(target: u32) -> Growing {
        Growing { buffer: gl::create_buffer(), target, room: 0, sent: 0 }
    }

    /// `all` begins with what was there the last time. The buffer is bound afterwards.
    pub fn put<T: Copy>(&mut self, all: &[T]) {
        gl::bind_buffer(self.target, self.buffer);
        let size = size_of_val(all);
        if size > self.room {
            self.room = size.next_power_of_two();
            self.sent = 0;
            gl::buffer_size(self.target, self.room as u32, gl::STATIC_DRAW);
        }
        if size > self.sent {
            gl::buffer_sub_data(self.target, self.sent as u32, &all[self.sent / size_of::<T>()..]);
            self.sent = size;
        }
    }
}

/// Fills a list up to whole rows of a table.
pub fn round_up<T: Copy + Default>(list: &mut Vec<T>, a_row: usize) {
    list.resize(list.len().next_multiple_of(a_row), T::default());
}

/// So many layers has a picture that takes the colour of a player, and the card puts any colour in. First it is as the file has it. Where the colour goes, W3DAssetManager.Remap_Palette turns the hue and keeps the brightest
/// of a point's three parts: the part of which the colour has most stays that bright, and the one of which it has nothing becomes as dark as the darkest was. So the second layer has the brightest there, and the third one the
/// darkest, each in all three parts, and every colour lies between them, also where the card has mixed several points.
///
/// How much of a point takes the colour stands in the last part of the second layer. In that of the third stands whether the colour's own brightness counts, as in the other kind of these pictures (ZHCD), whose first row is a ramp.
pub const PAINTED: u32 = 3;

/// A picture of the game
pub struct Skin {
    pub texture: u32,
    pub takes_colour: bool,
    /// Not an array of layers, and not ours: whoever has made it changes it, and lets it go. The shroud is one.
    pub is_flat: bool,
}

/// As the page hands it over: all layers of the first level, then of the next.
pub struct SkinHead {
    pub width: u32,
    pub height: u32,
    pub levels: u32,
    pub layers: u32,
    pub internal: u32,
    /// 0 for one of S3TC
    pub format: u32,
    pub kind: u32,
    pub min_filter: u32,
    pub mag_filter: u32,
    pub wrap: [u32; 2],
}

impl Skin {
    pub fn target(&self) -> u32 {
        if self.is_flat { gl::TEXTURE_2D } else { gl::TEXTURE_2D_ARRAY }
    }

    /// One with no layers is flat.
    pub fn of(texture: u32, layers: u32) -> Skin {
        Skin { texture, is_flat: layers == 0, takes_colour: layers == PAINTED }
    }

    pub fn new(head: &SkinHead, bytes: &[u8], is_flat: bool) -> Skin {
        let skin = Skin::of(gl::create_texture(), if is_flat { 0 } else { head.layers });
        let target = skin.target();
        gl::bind_texture(target, skin.texture);
        if is_flat {
            gl::tex_storage_2d(target, head.levels, head.internal, head.width, head.height);
        } else {
            gl::tex_storage_3d(target, head.levels, head.internal, head.width, head.height, head.layers);
        }
        for (name, value) in [
            (gl::TEXTURE_MIN_FILTER, head.min_filter),
            (gl::TEXTURE_MAG_FILTER, head.mag_filter),
            (gl::TEXTURE_WRAP_S, head.wrap[0]),
            (gl::TEXTURE_WRAP_T, head.wrap[1]),
        ] {
            gl::tex_parameteri(target, name, value);
        }
        let mut rest = bytes;
        for level in 0..head.levels {
            let (width, height) = ((head.width >> level).max(1), (head.height >> level).max(1));
            let size = match head.kind {
                0 => width.div_ceil(4) * height.div_ceil(4) * if head.internal <= gl::S3TC_DXT1 { 8 } else { 16 },
                gl::UNSIGNED_BYTE => width * height * 4,
                _ => width * height * 2,
            };
            for layer in 0..head.layers {
                let (from, next) = rest.split_at(size as usize);
                rest = next;
                let format = if head.kind == 0 { head.internal } else { head.format };
                gl::fill_texture(target, level, 0, 0, layer, width, height, format, head.kind, from.as_ptr(), from.len());
            }
        }
        skin
    }
}
