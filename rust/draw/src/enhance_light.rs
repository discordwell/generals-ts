//! Better light, the part LIGHT of "Graphics: Upscaled". Each step has those before it, and all of them keep the brightness and the tone of the original.
//!
//! 1. `FINE`: the ground has light for each point and not for each corner, and is as uneven as its picture is bright. Units keep the soft light of the original, a little more of it from the sun's side; what is painted bright and grey, as
//!    metal and glass are, has a soft shine.
//! 2. `EDGES`: four samples for each point, and shadows soft at their rims. The world is drawn into a `Plate` and comes onto the picture when it is done.
//! 3. `TOUCH`: it is darker where things touch each other or the ground; what shines of its own has a glow and lights up what lies around it; smoke has no edge where it comes out of the ground.
//! 4. `MIRROR`: water has ripples in which the sun glints, and mirrors what stands around it.

use std::cell::{Cell, OnceCell};

use crate::enhance::{Enhance, Without};
use crate::enhance_water;
use crate::format::Light as Lamp;
use crate::gl;
use crate::pose::{Vector, cross};
use crate::scene::View;
use crate::shader;

pub const FINE: u32 = 1;
pub const EDGES: u32 = 2;
pub const TOUCH: u32 = 3;
pub const MIRROR: u32 = 4;

/// How far a shadow's rim is soft to each side, and how far around itself a point is shaded by others: in the world, where a tank is 20 long.
const SOFT: f32 = 0.45;
const AROUND: f32 = 14.0;
/// As wide as this is a tile of the picture. Where all tiles around lie in the light or all in a shadow there is no rim to make soft.
const TILE: i32 = 8;
/// So many rows have the pictures of the glow, the narrow one and the wide one, and so many of these it is wide.
const GLOW: [(i32, f32); 2] = [(225, 2.6), (56, 4.0)];

/// A picture that is only used while another one is made
pub struct Sheet {
    pub texture: u32,
    pub frame: u32,
    pub size: [i32; 2],
}

impl Sheet {
    fn deep(size: [i32; 2]) -> Sheet {
        Sheet::new(gl::DEPTH24_STENCIL8, gl::DEPTH_STENCIL_ATTACHMENT, size)
    }

    pub fn new(format: u32, attachment: u32, [width, height]: [i32; 2]) -> Sheet {
        let texture = gl::create_texture();
        gl::bind_texture(gl::TEXTURE_2D, texture);
        gl::tex_storage_2d(gl::TEXTURE_2D, 1, format, width as u32, height as u32);
        let filter = if attachment == gl::COLOR_ATTACHMENT0 { gl::LINEAR } else { gl::NEAREST };
        for (name, value) in [
            (gl::TEXTURE_MIN_FILTER, filter),
            (gl::TEXTURE_MAG_FILTER, filter),
            (gl::TEXTURE_WRAP_S, gl::CLAMP_TO_EDGE),
            (gl::TEXTURE_WRAP_T, gl::CLAMP_TO_EDGE),
        ] {
            gl::tex_parameteri(gl::TEXTURE_2D, name, value);
        }
        let frame = gl::create_framebuffer();
        gl::bind_framebuffer(gl::FRAMEBUFFER, frame);
        gl::framebuffer_texture(gl::FRAMEBUFFER, attachment, texture);
        Sheet { texture, frame, size: [width, height] }
    }

    pub fn free(self) {
        gl::delete_framebuffer(self.frame);
        gl::delete_texture(self.texture);
    }
}

/// What the world is drawn into, and what is made of it. Without several samples for each point, the dearest of all that the light does, the pictures that it is drawn into are read as they are, and nothing is copied.
struct Plate {
    size: [i32; 2],
    is_sampled: bool,
    /// The world until the shadows are laid on, and from then on: two framebuffers, since nobody may read what he draws into, or with several samples the same one. Beside the world they have what it throws back of the sun and where the
    /// shadows are, and then how it shines. Both are drawn into all the time, and `Light::shed` says what is written of the second one: with another number of pictures a card that draws in tiles stores all of them and loads them again.
    worlds: [u32; 2],
    /// Which of them it is now
    now: Cell<usize>,
    /// With several samples: what the world is drawn into
    stores: Vec<u32>,
    /// With one: the world and how it shines
    single: Option<[Sheet; 2]>,
    /// The same way a copy of its depth, for whoever draws into it and asks how deep it is: water. Many maps have none.
    under: OnceCell<Sheet>,
    /// The depth with one sample for each point
    deep: Sheet,
    /// Marks in the first number, shading in the second, the distance in the last two; then the same with shadows soft to the sides, and two at half the size
    facts: Sheet,
    soft: Sheet,
    /// What of the sun is thrown back, and in the last number the marks
    glare: Sheet,
    halves: [Sheet; 2],
    /// A point for each tile of `TILE` by `TILE`: whether there is light in it and whether there is shadow; then the same of all tiles that a rim may come from
    tiles: [Sheet; 2],
    /// For each of `GLOW` two
    glows: [[Sheet; 2]; 2],
}

impl Plate {
    fn new(size: [i32; 2], is_sampled: bool) -> Plate {
        let half = size.map(|k| (k + 1) / 2);
        let sheet = |size| Sheet::new(gl::RGBA8, gl::COLOR_ATTACHMENT0, size);
        gl::active_texture(gl::TEXTURE0);
        let deep = Sheet::deep(size);
        let glare = sheet(size);
        let attachments = [gl::COLOR_ATTACHMENT0, gl::COLOR_ATTACHMENT0 + 1, gl::DEPTH_STENCIL_ATTACHMENT];
        let mut stores = Vec::new();
        let (worlds, single) = if is_sampled {
            let samples = gl::limit_samples(gl::RGBA8).min(gl::limit_samples(gl::DEPTH24_STENCIL8)).min(4);
            stores.extend([gl::RGBA8, gl::RGBA8, gl::DEPTH24_STENCIL8].map(|format| gl::create_renderbuffer(samples, format, size[0] as u32, size[1] as u32)));
            let world = gl::create_framebuffer();
            gl::bind_framebuffer(gl::FRAMEBUFFER, world);
            for (attachment, &store) in attachments.into_iter().zip(&stores) {
                gl::framebuffer_renderbuffer(gl::FRAMEBUFFER, attachment, store);
            }
            gl::draw_buffers(2);
            ([world; 2], None)
        } else {
            let (colours, shine) = (sheet(size), sheet(size));
            let worlds = [&glare, &shine].map(|second| {
                let world = gl::create_framebuffer();
                gl::bind_framebuffer(gl::FRAMEBUFFER, world);
                for (attachment, texture) in attachments.into_iter().zip([colours.texture, second.texture, deep.texture]) {
                    gl::framebuffer_texture(gl::FRAMEBUFFER, attachment, texture);
                }
                gl::draw_buffers(2);
                world
            });
            (worlds, Some([colours, shine]))
        };
        Plate {
            size,
            is_sampled,
            worlds,
            now: Cell::new(0),
            stores,
            single,
            under: OnceCell::new(),
            deep,
            facts: sheet(size),
            soft: sheet(size),
            glare,
            halves: [half, half].map(sheet),
            tiles: [0; 2].map(|_| sheet(size.map(|k| (k + TILE - 1) / TILE))),
            glows: GLOW.map(|(rows, _)| [0; 2].map(|_| sheet([(size[0] * rows / size[1]).max(1), rows]))),
        }
    }

    fn world(&self) -> u32 {
        self.worlds[self.now.get()]
    }

    /// The world with one sample for each point, as it is so far
    fn colours(&self) -> &Sheet {
        if let Some([colours, _]) = &self.single {
            return colours;
        }
        self.take(&self.soft, gl::COLOR_BUFFER_BIT);
        &self.soft
    }

    /// The same for what shines. With several samples it takes the place of the facts, which nobody needs any more then.
    fn shine(&self) -> &Sheet {
        if let Some([_, shine]) = &self.single {
            return if self.now.get() == 0 { &self.glare } else { shine };
        }
        self.take_shed(&self.facts);
        &self.facts
    }

    /// The second picture of the world
    fn take_shed(&self, to: &Sheet) {
        gl::bind_framebuffer(gl::READ_FRAMEBUFFER, self.world());
        gl::read_buffer(gl::COLOR_ATTACHMENT0 + 1);
        self.take(to, gl::COLOR_BUFFER_BIT);
        gl::read_buffer(gl::COLOR_ATTACHMENT0);
    }

    /// The samples of each point become one.
    fn take(&self, to: &Sheet, bits: u32) {
        gl::bind_framebuffer(gl::READ_FRAMEBUFFER, self.world());
        gl::bind_framebuffer(gl::DRAW_FRAMEBUFFER, to.frame);
        let is_deep = bits == gl::DEPTH_BUFFER_BIT;
        gl::invalidate(if is_deep { gl::DEPTH | gl::STENCIL } else { gl::FIRST });
        gl::blit_framebuffer(self.size[0], self.size[1], bits);
        if is_deep {
            gl::invalidate(gl::STENCIL);
        }
    }

    fn free(self) {
        let [first, second] = self.worlds;
        gl::delete_framebuffer(first);
        if second != first {
            gl::delete_framebuffer(second);
        }
        for store in self.stores {
            gl::delete_renderbuffer(store);
        }
        let single = self.single.into_iter().flatten();
        for sheet in [self.deep, self.facts, self.soft, self.glare]
            .into_iter()
            .chain(single)
            .chain(self.under.into_inner())
            .chain(self.halves)
            .chain(self.tiles)
            .chain(self.glows.into_iter().flatten())
        {
            sheet.free();
        }
    }
}

struct Pass {
    program: u32,
    /// Of `numbers`
    place: i32,
    /// Of `more`
    more: i32,
}

struct Passes {
    mark: Pass,
    facts: Pass,
    around: Pass,
    smooth: Pass,
    rims: Pass,
    near_rims: Pass,
    soften: Pass,
    darken: Pass,
    dull: Pass,
    show: Pass,
    gather: Pass,
    spread: Pass,
    show_glow: Pass,
    mirror: Pass,
    /// Of `said`
    mirror_said: i32,
}

#[derive(Default)]
pub struct Light {
    enhance: Enhance,
    /// How much of what `TOUCH` adds is there
    strength: f32,
    /// How far the air trembles over hot ground, in points of a picture that is 1,080 high, and seconds: enhance_desert.rs
    pub heat: [f32; 2],
    pub is_night: bool,
    /// From 0 to 1: `Blaze::blinds`
    pub blinds: f32,
    plate: Option<Plate>,
    passes: Option<Passes>,
    array: u32,
    /// The world is being drawn into the plate.
    pub is_open: bool,
    /// Something in this picture has shed its glow.
    has_glow: Cell<bool>,
    /// The same for what is thrown back of the sun
    has_glare: Cell<bool>,
}

impl Light {
    pub fn set(&mut self, enhance: &Enhance) {
        self.enhance = *enhance;
        self.strength = if enhance.light > TOUCH { 1.0 } else { enhance.strength };
    }

    pub fn has(&self, step: u32, part: Without) -> bool {
        self.enhance.has(step, part)
    }

    /// The programs of the passes
    pub fn prepare(&mut self) {
        if self.passes.is_none() {
            self.passes = Some(passes());
            self.array = gl::create_vertex_array();
        }
    }

    /// Nobody draws into the plate any more. It is made anew when somebody does.
    pub fn give_back(&mut self) {
        if let Some(plate) = self.plate.take() {
            plate.free();
        }
    }

    /// Whoever draws the world draws it into the framebuffer with this number until `close`. None if this step needs none of its own.
    pub fn open(&mut self, size: [i32; 2]) -> Option<u32> {
        self.is_open = self.enhance.light >= EDGES && gl::has_color_masks() != 0;
        if !self.is_open {
            return None;
        }
        let is_sampled = self.has(EDGES, Without::Samples);
        if self.plate.as_ref().is_none_or(|plate| (plate.size, plate.is_sampled) != (size, is_sampled)) {
            if let Some(old) = self.plate.replace(Plate::new(size, is_sampled)) {
                old.free();
            }
        }
        self.prepare();
        let plate = self.plate.as_ref()?;
        plate.now.set(0);
        gl::bind_framebuffer(gl::FRAMEBUFFER, plate.world());
        gl::color_mask(gl::COLOUR | gl::ALPHA);
        Some(plate.world())
    }

    /// Whether what is drawn now has several samples for each point
    pub fn is_sampled(&self) -> bool {
        self.is_open && self.plate.as_ref().is_some_and(|plate| plate.is_sampled)
    }

    /// The world is done and comes into `to`, 0 for the canvas.
    pub fn close(&mut self, to: u32) {
        self.is_open = false;
        let (Some(plate), Some(passes)) = (&self.plate, &self.passes) else { return };
        gl::bind_framebuffer(gl::FRAMEBUFFER, plate.world());
        gl::invalidate(gl::DEPTH | gl::STENCIL);
        let colours = plate.colours();
        self.begin();
        let has_glow = self.has_glow.take();
        if has_glow {
            let mut from = plate.shine();
            for ([one, other], (_, wide)) in plate.glows.iter().zip(GLOW) {
                gl::viewport(0, 0, one.size[0], one.size[1]);
                for (pass, to, numbers) in [
                    (
                        &passes.gather,
                        one,
                        [
                            1.0 / one.size[0] as f32,
                            1.0 / one.size[1] as f32,
                            if from.size == plate.size { 0.15 } else { -1.0 },
                            if from.size == plate.size { 0.6 } else { 0.0 },
                        ],
                    ),
                    (&passes.spread, other, [1.0, 0.0, wide, 0.0]),
                    (&passes.spread, one, [0.0, 1.0, wide, 0.0]),
                ] {
                    gl::bind_framebuffer(gl::FRAMEBUFFER, to.frame);
                    gl::invalidate(gl::FIRST);
                    see([from.texture, 0]);
                    run(pass, numbers, [0.0; 4]);
                    from = to;
                }
            }
        }
        gl::bind_framebuffer(gl::FRAMEBUFFER, to);
        if to != 0 {
            gl::invalidate(gl::FIRST | gl::DEPTH | gl::STENCIL);
        }
        gl::viewport(0, 0, plate.size[0], plate.size[1]);
        see([colours.texture, if has_glow { plate.glows[0][0].texture } else { 0 }]);
        if has_glow {
            gl::active_texture(gl::TEXTURE0 + 2);
            gl::bind_texture(gl::TEXTURE_2D, plate.glows[1][0].texture);
        }
        run(
            if has_glow { &passes.show_glow } else { &passes.show },
            [self.strength, if self.is_night { 1.0 - self.blinds } else { 0.0 }, 0.0, self.heat[0]],
            [self.heat[1], 0.0, 0.0, 0.0],
        );
        end();
    }

    /// What of the second picture of the world is written. Whoever sets `gl::color_mask` sets it for both, and has to say this again.
    pub fn shed(&self, parts: u32) {
        if self.is_open {
            gl::mask_second(parts);
        }
    }

    /// From now on what is drawn says in the second picture how it shines (`shader::GLOWS`), until somebody says `shed(0)`. False if this step has no glow.
    pub fn begin_glow(&self) -> bool {
        let Some(plate) = self.plate.as_ref().filter(|_| self.is_open && self.has(TOUCH, Without::Glow)) else { return false };
        gl::mask_second(gl::COLOUR);
        if !self.has_glow.replace(true) {
            gl::clear_color_buffer(1);
        }
        gl::active_texture(gl::TEXTURE0 + shader::FACTS);
        gl::bind_texture(gl::TEXTURE_2D, plate.facts.texture);
        true
    }

    /// From now on units say in the second picture what of the sun they throw back (`shader::GLARES`), until somebody says `shed(0)`: `darken` takes it away where a shadow is. False if this step has no soft shadows.
    pub fn begin_glare(&self) -> bool {
        if !self.is_open || !self.has(EDGES, Without::Glare) {
            return false;
        }
        gl::mask_second(gl::COLOUR);
        if !self.has_glare.replace(true) {
            gl::clear_color_buffer(1);
        }
        true
    }

    /// Lets somebody copy from the picture as it is so far, with one sample for each point.
    pub fn read(&self, act: impl FnOnce()) {
        let Some(plate) = self.plate.as_ref().filter(|_| self.is_open) else { return act() };
        gl::bind_framebuffer(gl::READ_FRAMEBUFFER, plate.colours().frame);
        act();
        gl::bind_framebuffer(gl::FRAMEBUFFER, plate.world());
    }

    /// Darkens what lies in a shadow, wherever `mask` leaves something of the stencil buffer, and what others stand close to. Behind what nobody sees through, and before all else. From then on the world is drawn into the framebuffer with
    /// this number.
    pub fn darken(&self, view: &View, shade: [f32; 3], mask: u32) -> Option<u32> {
        let (Some(plate), Some(passes)) = (&self.plate, &self.passes) else { return None };
        self.begin();
        // The world may take only a part of the picture.
        let [left, low, wide, high] = view.viewport;
        gl::viewport(left, low, wide, high);
        if !self.has(EDGES, Without::Soft) {
            plate.now.set(1);
            gl::bind_framebuffer(gl::FRAMEBUFFER, plate.world());
            gl::enable(gl::STENCIL_TEST);
            gl::stencil_func(gl::NOTEQUAL, 0, mask);
            gl::color_mask(gl::COLOUR);
            gl::mask_second(0);
            gl::enable(gl::BLEND);
            gl::blend_func(gl::ZERO, gl::SRC_COLOR);
            run(&passes.mark, [shade[0], shade[1], shade[2], 1.0], [0.0; 4]);
            gl::disable(gl::STENCIL_TEST);
            end();
            return Some(plate.world());
        }

        gl::color_mask(0);
        gl::mask_second(gl::ALPHA);
        gl::enable(gl::STENCIL_TEST);
        gl::stencil_mask(0);
        for (compare, value) in [(gl::ALWAYS, 0.0), (gl::NOTEQUAL, 1.0)] {
            gl::stencil_func(compare, 0, mask);
            run(&passes.mark, [value; 4], [0.0; 4]);
        }
        gl::disable(gl::STENCIL_TEST);
        gl::stencil_mask(255);
        gl::color_mask(gl::COLOUR | gl::ALPHA);
        gl::invalidate(gl::STENCIL);
        if plate.is_sampled {
            plate.take_shed(&plate.glare);
            plate.take(&plate.deep, gl::DEPTH_BUFFER_BIT);
        }

        let is_whole = view.viewport == [0, 0, plate.size[0], plate.size[1]];
        let onto = |sheet: &Sheet, from: [u32; 2]| {
            gl::bind_framebuffer(gl::FRAMEBUFFER, sheet.frame);
            if is_whole {
                gl::invalidate(gl::FIRST);
            }
            let half = if sheet.size == plate.size { 1 } else { 2 };
            gl::viewport(left / half, low / half, (wide + half - 1) / half, (high + half - 1) / half);
            see(from);
        };
        let eye = Eye::of(view);
        onto(&plate.facts, [plate.glare.texture, plate.deep.texture]);
        run(&passes.facts, eye.depth, [0.0; 4]);
        let is_around = self.has(TOUCH, Without::Around);
        if is_around {
            onto(&plate.halves[0], [plate.facts.texture, 0]);
            run(&passes.around, eye.wide, view.viewport.map(|k| k as f32));
            onto(&plate.halves[1], [plate.halves[0].texture, 0]);
            run(&passes.smooth, [0.0; 4], [0.0; 4]);
        }
        for (to, pass, from) in [(0, &passes.rims, plate.facts.texture), (1, &passes.near_rims, plate.tiles[0].texture)] {
            let Sheet { frame, size: [across, down], .. } = plate.tiles[to];
            gl::bind_framebuffer(gl::FRAMEBUFFER, frame);
            gl::invalidate(gl::FIRST);
            gl::viewport(0, 0, across, down);
            see([from, 0]);
            run(pass, [0.0; 4], [0.0; 4]);
        }
        gl::active_texture(gl::TEXTURE0 + 2);
        gl::bind_texture(gl::TEXTURE_2D, plate.tiles[1].texture);
        let reach = SOFT * eye.points;
        onto(&plate.soft, [plate.facts.texture, 0]);
        run(&passes.soften, [reach, 0.0, 0.0, 0.0], [0.0; 4]);
        let has_glare = self.has_glare.take() && mask != 0;

        plate.now.set(1);
        gl::bind_framebuffer(gl::FRAMEBUFFER, plate.world());
        gl::invalidate(gl::SECOND);
        gl::color_mask(gl::COLOUR);
        gl::mask_second(0);
        gl::viewport(left, low, wide, high);
        gl::enable(gl::BLEND);
        if has_glare {
            gl::blend_equation(gl::FUNC_REVERSE_SUBTRACT);
            gl::blend_func(gl::ONE, gl::ONE);
            see([plate.soft.texture, plate.glare.texture]);
            run(&passes.dull, [0.0; 4], [0.0; 4]);
            gl::blend_equation(gl::FUNC_ADD);
        }
        gl::blend_func(gl::ZERO, gl::SRC_COLOR);
        see([plate.soft.texture, plate.halves[1].texture]);
        run(&passes.darken, [0.0, reach * eye.lying, 0.0, 0.0], [shade[0], shade[1], shade[2], if is_around { self.strength } else { 0.0 }]);
        end();
        Some(plate.world())
    }

    /// Over water that is drawn, with its depth, and that has left something in the stencil buffer. `sky` is the way to the first sun, its colour, and where the shroud lies.
    pub fn mirror(&self, view: &View, [way, colour, veil]: [[f32; 4]; 3], shroud: u32) {
        let (Some(plate), Some(passes)) = (&self.plate, &self.passes) else { return };
        gl::active_texture(gl::TEXTURE0);
        let deep = if plate.is_sampled { &plate.deep } else { plate.under.get_or_init(|| Sheet::deep(plate.size)) };
        plate.take(&plate.soft, gl::COLOR_BUFFER_BIT);
        plate.take(deep, gl::DEPTH_BUFFER_BIT);
        self.begin();
        gl::bind_framebuffer(gl::FRAMEBUFFER, plate.world());
        gl::mask_second(0);
        let [left, low, wide, high] = view.viewport.map(|k| k as f32);
        gl::viewport(view.viewport[0], view.viewport[1], view.viewport[2], view.viewport[3]);
        gl::enable(gl::STENCIL_TEST);
        gl::stencil_func(gl::NOTEQUAL, 0, 255);
        gl::stencil_mask(0);
        gl::enable(gl::BLEND);
        gl::blend_func(gl::ONE, gl::ONE_MINUS_SRC_ALPHA);
        see([plate.soft.texture, deep.texture]);
        for (unit, texture) in [(2, plate.facts.texture), (3, shroud)] {
            gl::active_texture(gl::TEXTURE0 + unit);
            gl::bind_texture(gl::TEXTURE_2D, texture);
        }
        let eye = Eye::of(view);
        let [across, up, _, away] = view.camera;
        let four = |[x, y, z]: Vector, w: f32| [x, y, z, w];
        gl::use_program(passes.mirror.program);
        gl::uniform4fv(
            passes.mirror_said,
            &[
                across,
                up,
                away,
                four(view.eye, view.time * 0.001 % 600.0),
                four(view.right, 0.5 * eye.wide[0]),
                four(view.up, 0.5 * eye.wide[1] * view.place[3]),
                way,
                colour,
                veil,
                [left, low, wide, high],
                [0.0, 0.0, 0.0, view.place[3]],
            ],
        );
        run(&passes.mirror, eye.depth, [if self.enhance.light > MIRROR { 1.0 } else { self.strength }, 0.0, 0.0, 0.0]);
        gl::disable(gl::STENCIL_TEST);
        gl::stencil_mask(255);
        end();
    }

    /// The states of a pass
    fn begin(&self) {
        gl::bind_vertex_array(self.array);
        for what in [gl::DEPTH_TEST, gl::BLEND, gl::CULL_FACE, gl::SAMPLE_ALPHA_TO_COVERAGE] {
            gl::disable(what);
        }
        gl::depth_mask(0);
        gl::color_mask(gl::COLOUR | gl::ALPHA);
    }
}

fn end() {
    see([0, 0]);
    gl::disable(gl::BLEND);
    gl::enable(gl::DEPTH_TEST);
    gl::depth_mask(1);
    gl::bind_vertex_array(0);
}

/// Binds the textures of a pass.
fn see(from: [u32; 2]) {
    for (unit, texture) in from.into_iter().enumerate() {
        gl::active_texture(gl::TEXTURE0 + unit as u32);
        gl::bind_texture(gl::TEXTURE_2D, texture);
    }
}

/// Over the whole picture
fn run(pass: &Pass, numbers: [f32; 4], more: [f32; 4]) {
    gl::use_program(pass.program);
    for (place, [x, y, z, w]) in [(pass.place, numbers), (pass.more, more)] {
        gl::uniform4f(place, x, y, z, w);
    }
    gl::draw_arrays(gl::TRIANGLES, 0, 3);
}

/// What the passes need of the camera
struct Eye {
    /// The distance is x / (y - depth).
    depth: [f32; 4],
    /// From a point of the picture, 0 to 1, at the distance 1 to where it is beside the middle, and the same for its place at half the size
    wide: [f32; 4],
    /// So many points of the picture is a thing of size 1 wide at the distance 1
    points: f32,
    /// How much of its length something that lies on the ground has in the picture from top to bottom
    lying: f32,
}

impl Eye {
    fn of(view: &View) -> Eye {
        let [_, _, width, height] = view.viewport;
        let long = |[x, y, z, _]: [f32; 4]| (x * x + y * y + z * z).sqrt();
        let [across, up, deep, away] = view.camera;
        // The depth is a + b / distance, from 0 to 1
        let forward: Vector = [away[0], away[1], away[2]];
        let along = |row: [f32; 4]| row[0] * forward[0] + row[1] * forward[1] + row[2] * forward[2];
        let a = along(deep) / along(away);
        let b = deep[3] - a * away[3];
        let [x, y] = [long(across), long(up)];
        let ahead = cross(view.up, view.right);
        Eye {
            depth: [-b, a, 0.0, 0.0],
            wide: [2.0 / x, 2.0 / y, AROUND, 0.25 * height as f32 * y],
            points: 0.5 * (width as f32 * x).max(height as f32 * y),
            lying: ahead[2].abs().max(0.3),
        }
    }
}

const WHOLE: &str = "void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }";

/// For whoever draws into the world and asks how far away what is there already lies
pub const FAR_AT: &str = "
uniform sampler2D facts;
float farAt(vec2 at) { return dot(texelFetch(facts, ivec2(at), 0).zwy, vec3(255. / 256., 255. / 65536., 255. / 16777216.)) * 4096.; }
";

const HEAD: &str = "#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D first, second, third, fourth;
uniform vec4 numbers, more;
layout(location=0) out vec4 pixel;
const float FAR = 4096.; // What lies beyond it is neither in a soft shadow nor close to anything.
/// The distance in the last two numbers of a texel
float far(vec4 fact) { return dot(fact.zw, vec2(255. / 256., 255. / 65536.)) * FAR; }
/// The same of `FACTS`, whose second number goes on where these two end: else a puff near the eye has stripes where it goes into the ground.
float finely(vec4 fact) { return dot(fact.zwy, vec3(255. / 256., 255. / 65536., 255. / 16777216.)) * FAR; }
vec2 apart(float distance) { float k = clamp(distance / FAR, 0., .99998) * 256.; return vec2(floor(k), floor(fract(k) * 256.)) / 255.; }
";

const MARK: &str = "layout(location=1) out vec4 shed; void main() { pixel = shed = numbers; }";

/// The picture of the world; over hot ground the air trembles where it is far away, by `numbers.w` points at most
const SHOWN: &str = "vec3 shown() {
  if (numbers.w == 0.) return texelFetch(first, ivec2(gl_FragCoord.xy), 0).rgb;
  vec2 size = vec2(textureSize(first, 0)), at = gl_FragCoord.xy / size.y;
  float time = more.x, wave = at.y * 70. - 5. * time + 2. * sin(at.x * 11. + 1.3 * time) + 1.5 * sin(at.x * 29. - 2.1 * time);
  return texture(first, (gl_FragCoord.xy + numbers.w * smoothstep(.45, 1., at.y) * vec2(sin(wave), .6 * sin(1.7 * wave + 1.))) / size).rgb;
}
";
const SHOW: &str = "void main() { pixel = vec4(shown(), 1.); }";

/// A larger picture in fewer points. What shines only faintly has no glow.
const GATHER: &str = "void main() {
  vec3 sum = vec3(0.);
  for (int i = 0; i < 16; i++) {
    vec3 c = texture(first, (gl_FragCoord.xy + (vec2(i & 3, i >> 2) - 1.5) * .25) * numbers.xy).rgb;
    sum += c * smoothstep(numbers.z, numbers.w, max(c.r, max(c.g, c.b)));
  }
  pixel = vec4(sum / 16., 1.);
}";

const SPREAD: &str = "void main() {
  vec2 one = numbers.xy / vec2(textureSize(first, 0)), at = gl_FragCoord.xy / vec2(textureSize(first, 0));
  vec3 sum = vec3(0.);
  float weights = 0.;
  for (int i = -8; i <= 8; i++) {
    float weight = exp(-.5 * float(i * i) / (numbers.z * numbers.z));
    sum += texture(first, at + float(i) * one).rgb * weight;
    weights += weight;
  }
  pixel = vec4(sum / weights, 1.);
}";

/// The glow around what shines, and its light on what is near: that lights up what there is and lays no veil over it.
const SHOW_GLOW: &str = "
TOGETHER
void main() {
  vec3 c = shown();
  vec2 at = gl_FragCoord.xy / vec2(textureSize(first, 0));
  vec3 near = texture(second, at).rgb, wide = texture(third, at).rgb;
  float light = dot(c, vec3(.3, .59, .11));
  // Where much shines at once it adds less, so that nobody is hidden in it.
  vec3 day = c + c * numbers.x * wide / (1. + 2.5 * wide) / (.3 + light);
  day += numbers.x * .4 * near / (1. + near) * max(1. - day, 0.);
  // By night the veil over what is dark before a fire is thinner, and nothing gets white that was not. But an atom bomb blinds.
  vec3 night = c + c * numbers.x * wide * less(wide, .4) / (.3 + light);
  night += numbers.x * .4 * near * less(near, .5) * max(1. - night, 0.);
  night /= max(1., max(night.r, max(night.g, night.b)));
  pixel = vec4(mix(day, night, numbers.y), 1.);
}";

const FACTS: &str = "void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  float distance = numbers.x / (numbers.y - texelFetch(second, at, 0).r), k = clamp(distance / FAR, 0., .99998) * 65536.;
  pixel = vec4(texelFetch(first, at, 0).a, floor(fract(k) * 256.) / 255., apart(distance));
}";

/// How much of the sky over a point others take away: from points around it, whose number and turn is another one in each of 4 by 4 points, which SMOOTH takes together
const AROUND_IT: &str = "
vec3 spot(ivec2 at, float distance) { return vec3(((vec2(at) + .5 - more.xy) / more.zw - .5) * numbers.xy, 1.) * distance; }
void main() {
  ivec2 middle = ivec2(gl_FragCoord.xy), most = textureSize(first, 0) - 1, at = min(2 * middle, most);
  vec4 fact = texelFetch(first, at, 0);
  float distance = finely(fact);
  pixel = vec4(1., 1., fact.zw);
  if (distance > .9 * FAR) return;
  vec3 here = spot(at, distance);
  // The side of the neighbour that lies closer, so that no edge gets the slope of what is behind it
  vec3 left = here - spot(at - ivec2(2, 0), finely(texelFetch(first, max(at - ivec2(2, 0), 0), 0))), right = spot(at + ivec2(2, 0), finely(texelFetch(first, min(at + ivec2(2, 0), most), 0))) - here;
  vec3 below = here - spot(at - ivec2(0, 2), finely(texelFetch(first, max(at - ivec2(0, 2), 0), 0))), above = spot(at + ivec2(0, 2), finely(texelFetch(first, min(at + ivec2(0, 2), most), 0))) - here;
  vec3 normal = normalize(cross(abs(left.z) < abs(right.z) ? left : right, abs(below.z) < abs(above.z) ? below : above));
  if (dot(normal, here) > 0.) normal = -normal;
  float reach = min(2. * numbers.z * numbers.w / distance, 120.), sum = 0., close = 0.;
  if (reach < 2.) return;
  ivec2 tile = middle & 3;
  float turn = float((tile.x * 4 + tile.y * 7 + (tile.x ^ tile.y) * 5) & 15) / 16.;
  for (int i = 0; i < 12; i++) {
    float part = (float(i) + fract(turn * 7.)) / 12., angle = 6.2831853 * (turn + float(i) * .618034);
    ivec2 there = at + ivec2(vec2(cos(angle), sin(angle)) * reach * (.03 + .97 * part * part));
    if (any(lessThan(there, ivec2(0))) || any(greaterThan(there, most))) continue;
    vec3 way = spot(there, finely(texelFetch(first, there, 0))) - here;
    float square = dot(way, way), part2 = max(0., dot(way, normal) - .002 * distance) / sqrt(square + .3);
    sum += part2 * max(0., 1. - square / (numbers.z * numbers.z));
    close += part2 * max(0., 1. - square / 25.);
  }
  // A dark unit on bright ground is found by its outline, so the ground beside it gets only a little darker (tools/draw/outline.ts).
  pixel.g = max(.4, (1. - min(sum / 12. * .85, 1.)) * (1. - min(close / 12. * 1.4, .28)));
}";

const SMOOTH: &str = "void main() {
  ivec2 middle = ivec2(gl_FragCoord.xy), most = textureSize(first, 0) - 1;
  vec4 fact = texelFetch(first, middle, 0);
  float distance = far(fact), sum = 0., weights = 0.;
  for (int i = 0; i < 16; i++) {
    vec4 other = texelFetch(first, clamp(middle + ivec2(i & 3, i >> 2) - 2, ivec2(0), most), 0);
    float weight = max(0., 1. - abs(far(other) - distance) * .7) + .001;
    sum += other.g * weight;
    weights += weight;
  }
  pixel = vec4(1., sum / weights, fact.zw);
}";

/// As dark as ever where it is not wider than its own rims: the shadow of a mast
const WHOLE_SHADOW: &str = "
float whole(float shadow) { return min(shadow * 1.35, 1.); }
";

/// In a shadow nothing throws back the sun.
const DULL: &str = "void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  pixel = vec4(texelFetch(second, at, 0).rgb * whole(texelFetch(first, at, 0).r), 0.);
}";

/// Whether there is light in a tile of the picture, and whether there is shadow: sixteen looks at four points each
const RIMS: &str = "void main() {
  ivec2 size = textureSize(first, 0);
  float shadow = 0.;
  for (int i = 0; i < 16; i++) shadow += texture(first, (min(floor(gl_FragCoord.xy) * TILE + vec2(i & 3, i >> 2) * 2., vec2(size - 2)) + 1.) / vec2(size)).r;
  pixel = vec4(step(shadow, 15.99), step(.01, shadow), 0., 1.);
}";
/// A rim reaches 14 points far at most, so it comes from the next tile but one.
const NEAR_RIMS: &str = "void main() {
  ivec2 at = ivec2(gl_FragCoord.xy), most = textureSize(first, 0) - 1;
  vec2 has = vec2(0.);
  for (int i = 0; i < 25; i++) has = max(has, texelFetch(first, clamp(at + ivec2(i % 5, i / 5) - 2, ivec2(0), most), 0).rg);
  pixel = vec4(has, 0., 1.);
}";

/// Shadows soft along `numbers`, in points at the distance 1; only over what lies about as far away
const SOFTENED: &str = "
vec4 softened() {
  ivec2 at = ivec2(gl_FragCoord.xy), most = textureSize(first, 0) - 1;
  vec4 fact = texelFetch(first, at, 0);
  vec2 has = texelFetch(third, at / TILE, 0).rg;
  if (has.r * has.g == 0.) return fact;
  float distance = far(fact);
  bool isAcross = numbers.x > 0.;
  float reach = clamp((numbers.x + numbers.y) / distance, .7, 14.) / 4.;
  ivec2 one = isAcross ? ivec2(1, 0) : ivec2(0, 1);
  float before = distance - far(texelFetch(first, max(at - one, 0), 0)), behind = far(texelFetch(first, min(at + one, most), 0)) - distance;
  float slope = abs(before) < abs(behind) ? before : behind;
  float sum = fact.r, weights = 1.;
  for (int i = -4; i <= 4; i++) {
    if (i == 0) continue;
    // Between two points, so that a rim that hardly spreads is no staircase
    float way = float(i) * reach, whole = floor(way);
    for (int k = 0; k < 2; k++) {
      float step = whole + float(k);
      vec4 other = texelFetch(first, clamp(at + int(step) * one, ivec2(0), most), 0);
      float weight = (k == 0 ? 1. - way + whole : way - whole) * exp(-.13 * float(i * i)) * max(0., 1. - abs(far(other) - distance - slope * step) * 2.);
      sum += other.r * weight;
      weights += weight;
    }
  }
  return vec4(sum / weights, fact.yzw);
}

";

const SOFTEN: &str = "void main() { pixel = softened(); }";

/// `more` is the colour of a shadow, and how much others take light away.
const DARKEN: &str = "
void main() {
  vec4 fact = softened();
  float around = 1.;
  if (more.w > 0.) {
    // Of the four points of the half picture those that are as far away
    vec2 half2 = gl_FragCoord.xy * .5 - .5;
    ivec2 at = ivec2(floor(half2)), most = textureSize(second, 0) - 1;
    vec2 part = half2 - vec2(at);
    float distance = far(fact), sum = 0., weights = 0.;
    for (int i = 0; i < 4; i++) {
      ivec2 corner = ivec2(i & 1, i >> 1);
      vec4 other = texelFetch(second, clamp(at + corner, ivec2(0), most), 0);
      vec2 share = mix(1. - part, part, vec2(corner));
      float weight = (share.x * share.y + .01) / (.1 + abs(far(other) - distance));
      sum += other.g * weight;
      weights += weight;
    }
    around = sum / weights;
  }
  pixel = vec4(mix(vec3(1.), more.rgb, whole(fact.r)) * mix(1., around, more.w), 1.);
}";

/// Water: the picture, its depth with the water, how far away all was without it, and the shroud
const MIRRORED: &str = "
uniform vec4 said[11];
vec2 onPicture(vec3 place, out float distance) {
  vec4 o = vec4(place, 1.);
  distance = dot(o, said[2]);
  return (.5 + .5 * vec2(dot(o, said[0]), dot(o, said[1]) * said[10].w) / distance) * said[9].zw + said[9].xy;
}
WAVES
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  float distance = numbers.x / (numbers.y - texelFetch(second, at, 0).r), below = far(texelFetch(third, at, 0));
  vec2 middle = (gl_FragCoord.xy - said[9].xy) / said[9].zw * 2. - 1.;
  vec3 forward = said[2].xyz / length(said[2].xyz), sight = forward + said[4].xyz * middle.x * said[4].w + said[5].xyz * middle.y * said[5].w;
  vec3 place = said[3].xyz + sight * distance;
  // How far a 400th of the picture reaches on the water, to the side and ahead
  vec3 side = said[4].xyz - sight * (said[4].z / sight.z), ahead = said[5].xyz - sight * (said[5].z / sight.z);
  float wide = distance * said[4].w / 200.;
  wide *= wide * (dot(side, side) + dot(ahead, ahead));
  sight = normalize(sight);
  // Along the shore, where it is shallow, there is less of all this.
  float depth = (below - distance) * -sight.z, deep = clamp(depth * .4, 0., 1.);
  vec3 sun = normalize(said[6].xyz + vec3(0., 0., 1e-4)), half_way = sun - sight;
  mat2 to_sun = mat2(sun.xy, -sun.y, sun.x) * inversesqrt(dot(sun.xy, sun.xy) + 1e-9);
  vec2 lean = leanAt(place.xy * to_sun, said[3].w, wide);
  vec3 n = normalize(vec3(-.013 * (to_sun * lean) * clamp(1.3 - distance * .0015, .3, 1.), 1.)), way = reflect(sight, n);
  way.z = max(way.z, .02);
  float part = 0., step = 2.5, gone = 0.;
  vec3 seen = vec3(0.);
  for (int i = 0; i < 26; i++) {
    gone += step;
    float there;
    vec2 spot = onPicture(place + way * gone, there);
    if (any(lessThan(spot, said[9].xy)) || any(greaterThan(spot, said[9].xy + said[9].zw))) break;
    float behind = there - far(texelFetch(third, ivec2(spot), 0));
    if (behind > .2 && behind < 5. + 1.5 * step) {
      // Between the last two steps
      float near = gone - step, most = gone;
      for (int k = 0; k < 4; k++) {
        float half1 = .5 * (near + most);
        spot = onPicture(place + way * half1, there);
        if (there > far(texelFetch(third, ivec2(spot), 0))) most = half1; else near = half1;
      }
      vec2 rim = min(spot - said[9].xy, said[9].xy + said[9].zw - spot) / said[9].w;
      seen = texelFetch(first, ivec2(spot), 0).rgb;
      // The ripples throw what is high above the water to all sides: of an aircraft only specks would be left.
      part = clamp(min(rim.x, rim.y) * 12., 0., 1.) * clamp(1.5 - gone * .0125, 0., 1.);
      break;
    }
    step *= 1.13;
  }
  float steep = 1. - max(dot(-sight, n), 0.);
  part *= mix(.3, .8, steep * steep) * deep * more.x;
  // A long way towards the sun and a short one to the sides, and a narrow one by night
  vec2 off = half_way.xy / half_way.z * to_sun * vec2(8.3, 18.) * (1.6 - .6 * min(1., dot(said[7].rgb, vec3(.4))));
  // And little where one sees the stones of the bed: they are no waves.
  vec3 glint = said[7].rgb * glintOf(at, ivec2(said[9].xy), ivec2(said[9].xy + said[9].zw) - 1, off, lean.x) * smoothstep(.5, 5., depth) * more.x;
  glint *= texture(fourth, (place.xy - said[8].xy) * said[8].zw).rgb;
  pixel = vec4(seen * part + glint, part);
}";

fn passes() -> Passes {
    let pass = |parts: &[&str]| {
        let program = gl::program(
            &format!("#version 300 es\n{WHOLE}"),
            &format!("{HEAD}{}", parts.concat().replace("* TILE", &format!("* {TILE}.")).replace("TILE", &TILE.to_string())),
        );
        gl::use_program(program);
        for (unit, name) in ["first", "second", "third", "fourth"].into_iter().enumerate() {
            let place = gl::uniform(program, name);
            if place >= 0 {
                gl::uniform1i(place, unit as i32);
            }
        }
        Pass { program, place: gl::uniform(program, "numbers"), more: gl::uniform(program, "more") }
    };
    let mirror = pass(&[&MIRRORED.replace("WAVES", &enhance_water::waves())]);
    Passes {
        mirror_said: gl::uniform(mirror.program, "said"),
        mirror,
        mark: pass(&[MARK]),
        facts: pass(&[FACTS]),
        around: pass(&[AROUND_IT]),
        smooth: pass(&[SMOOTH]),
        rims: pass(&[RIMS]),
        near_rims: pass(&[NEAR_RIMS]),
        soften: pass(&[SOFTENED, SOFTEN]),
        darken: pass(&[SOFTENED, WHOLE_SHADOW, DARKEN]),
        dull: pass(&[WHOLE_SHADOW, DULL]),
        show: pass(&[SHOWN, SHOW]),
        gather: pass(&[GATHER]),
        spread: pass(&[SPREAD]),
        show_glow: pass(&[SHOWN, &SHOW_GLOW.replace("TOGETHER", TOGETHER)]),
    }
}

/// By night light that comes to light grows ever more slowly, and keeps its colour: ten fires together are as orange as one, and no white spot. `most` is what it comes near to.
pub const TOGETHER: &str = "
float less(vec3 light, float most) { float k = max(light.r, max(light.g, light.b)) / most; return 1. / sqrt(1. + k * k); }
";

/// The lights of explosions. By night a fire is orange: by day nobody sees that the rules have most of them nearly white.
pub fn fires(lights: &[Lamp], is_night: bool) -> Vec<Lamp> {
    let warm = |[r, g, b]: Vector| if is_night && r >= b { [1.15 * r, 0.9 * g, 0.55 * b] } else { [r, g, b] };
    lights.iter().map(|light| Lamp { diffuse: warm(light.diffuse), ambient: warm(light.ambient), ..*light }).collect()
}

/// So many cells across and down lie over the units of a picture, and each knows which lights reach into it: in a battle there are sixty lights, and a point has some few of them. `TOGETHER` in the shader
pub const CELLS: usize = 16;
/// A bit for each light, and how a place becomes a cell: where the first one begins, and one over how wide and how long they are
#[derive(Clone, Copy, Debug)]
pub struct Reached {
    pub cells: [[u32; 2]; CELLS * CELLS],
    pub way: [f32; 4],
}
impl Reached {
    /// Over this part of the map: its least and its greatest X and Y. What lies outside asks all lights.
    pub fn of(lights: &[Lamp], [least, most]: [[f32; 2]; 2]) -> Reached {
        let size = [0, 1].map(|k| ((most[k] - least[k]) / CELLS as f32).max(1.0));
        let mut all = Reached { cells: [[0; 2]; CELLS * CELLS], way: [least[0], least[1], 1.0 / size[0], 1.0 / size[1]] };
        for (at, light) in lights.iter().take(64).enumerate() {
            // A hair more, since the shader has worked out its place by itself.
            let reach = light.outer + 0.1;
            let [columns, rows] = [0, 1].map(|k| {
                let cell = |place: f32| ((place - least[k]) / size[k]).floor().clamp(-1.0, CELLS as f32) as i32;
                cell(light.place[k] - reach).max(0) as usize..(cell(light.place[k] + reach) + 1).clamp(0, CELLS as i32) as usize
            });
            for (row, column) in rows.flat_map(|row| columns.clone().map(move |column| (row, column))) {
                // To the nearest place in the cell
                let [x, y] = [(0, column), (1, row)].map(|(k, cell)| {
                    let from = least[k] + cell as f32 * size[k] - light.place[k];
                    from.max(-from - size[k]).max(0.0)
                });
                if x * x + y * y <= reach * reach {
                    all.cells[row * CELLS + column][at / 32] |= 1 << (at % 32);
                }
            }
        }
        all
    }
}

/// `shownBy`
pub const OF_ARMY: &str = ".4";

/// That, for the light of all explosions on a place of the ground, and on a unit: it is found by its outline, dark before bright ground.
const NEAR: [&str; 2] = ["1.2", ".7"];

/// How deep the darkest place of a picture of the ground lies below the brightest one, in the world
pub const DEEP_GROUND: &str = "2.2";
/// How strong the shine of a unit is.
const SHINE: &str = ".18";

const REACH: &str = "
TOGETHER
bool isNight() { return suns[6].w > 0.; }
float mostOf(vec3 c) { return max(c.r, max(c.g, c.b)); }
/// So much of its own light has by night what is painted as `c` in the colour of an army and is `lit` so far: else one does not see whose a vehicle is. All colours alike, but what shines already, as blue does in the light of the
/// moon, gets no paler by it. It lights nothing around it.
vec3 shownBy(float his, vec3 colour, vec3 c, vec3 lit) { return isNight() ? OF_ARMY * his * mostOf(c) * max(1. - mostOf(lit), 0.) / max(mostOf(colour), .01) * colour : vec3(0.); }
/// Which lights reach this cell of the map: `Reached`
uvec2 reachedAt(vec2 at) {
  ivec2 cell = ivec2(floor((at - reachWay.xy) * reachWay.zw));
  if (any(lessThan(cell, ivec2(0))) || any(greaterThanEqual(cell, ivec2(16)))) return uvec2(0xffffffffu);
  uvec4 both = reaching[(cell.y * 16 + cell.x) >> 1];
  return (cell.x & 1) == 0 ? both.xy : both.zw;
}
/// The light number `which`, the way to it and how strong it still is here: DX8Wrapper::Set_Light_Environment. 0 if it does not reach so far.
float reach(int which, out vec3 way) {
  vec4 source = lights[which];
  way = source.xyz - world;
  float distance = length(way);
  way /= distance;
  return distance > source.w ? 0. : 1. / (1. + distance * (lights[which + 1].w + distance * 8. / (source.w * source.w)));
}
";

/// On a point of a unit of the game. Its corners have the light of the suns, as in the original, and it runs out over the sides between them: with a light of its own for each point the few flat sides of a soldier's arm had a hard line
/// between light and shade. Nothing uneven is read out of its picture as on the ground: what the painters meant as soft shade, dust or rust would become bumps, and plates look like hammered tin.
const LAMPS: &str = "
/// The light of explosions, which are near, and in `mirrored` what is thrown towards the eye of them and of the first sun
vec3 lampsAt(vec3 n, out vec3 mirrored) {
  vec3 sight = normalize(eye.xyz - world), near = vec3(0.);
  int set = int(lamps.x & 65535u), many = int(up.w);
  mirrored = suns[set + 3].rgb * pow(max(dot(n, normalize(sight + suns[set].xyz)), 0.), 16.);
  if (many == 0 || lamps.x <= 65535u) return near;
  uvec2 reached = reachedAt(world.xy);
  for (int first = 0; first < many; first += 8) {
    uint some = (reached[first >> 5] >> (first & 31)) & 255u; // most of the time none of the eight
    for (int i = first; some != 0u; i++, some >>= 1) {
      vec3 way;
      float strength = (some & 1u) == 0u ? 0. : reach(3 * i, way);
      if (strength == 0.) continue;
      vec3 hue = lights[3 * i + 1].rgb * strength;
      near += hue * max(dot(n, way), 0.) + lights[3 * i + 2].rgb * strength;
      mirrored += hue * pow(max(dot(n, normalize(sight + way)), 0.), 16.);
    }
  }
  // Many at once do not add up to a white spot: one still sees who stands there.
  return isNight() ? near * less(near, NEAR) : near / (1. + .5 * near);
}
/// What is painted bright and grey is metal or glass, what has a colour or is dark is cloth, paint or dirt.
float glossOf(vec3 c) {
  float most = max(c.r, max(c.g, c.b)), least = min(c.r, min(c.g, c.b));
  return SHINE * smoothstep(.2, .8, most) * (1. - .8 * (most - least) / max(most, .01)) * step(.01, dot(paint, vec3(1.)));
}
";

/// All the light on a point, for a model of our own, whose pictures say where it looks (enhance_own.rs), and for what shows of what matter it is (enhance_matter.rs). `turned` is where its surface looks, `lamps` its set of suns and the numbers of the lights near it.
const LIT: &str = "
/// How small the spot is in which a sun is seen in something
float sharp = 16.;
/// 1: only where the light falls. What shines softly, as cloth does, would else have a veil over the side that is turned away.
float facing = 0.;
/// The light on a surface that is `uneven` and looks towards `n` as a whole, and in `mirrored` what of it is thrown towards the eye
vec3 litAt(vec3 n, vec3 uneven, out vec3 mirrored) {
  vec3 light = vec3(0.), there = vec3(0.), sight = normalize(eye.xyz - world), bright = normalize(uneven);
  mirrored = vec3(0.);
#ifdef OURS
  vec3 sum = under * (.85 + .15 * n.z); // `own` is another thing there: `MADE`
#else
  vec3 sum = under * (.85 + .15 * n.z) + own;
#endif
  int set = int(lamps.x & 65535u), many = int(up.w);
  for (int i = 0; i < 4; i++) {
    int which = int((lamps.y >> (8 * i)) & 255u) - 1;
    // With all lights below the suns are always there, and do not give way to an explosion.
    if (many > 0) which = i < 3 && suns[set + 3 + i].w != 0. ? i : -1;
    if (which < 0) continue;
    vec3 way = suns[set + min(which, 2)].xyz, hue;
    if (which < 3) {
      hue = suns[set + 3 + which].rgb + tinted.rgb;
      if (all(lessThan(hue, vec3(.05)))) continue;
    } else {
      which = 3 * (which - 3);
      float strength = reach(which, way);
      hue = lights[which + 1].rgb * strength;
      sum += colour.rgb * lights[which + 2].rgb * strength;
    }
    hue *= tinted.w;
    light += hue * max(dot(n, way), 0.);
    there += hue * max(dot(uneven, way), 0.);
#ifndef LESS
    mirrored += hue * pow(max(dot(bright, normalize(sight + way)), 0.), sharp) * max(1. - facing, clamp(4. * dot(bright, way), 0., 1.));
#endif
  }
  if (many > 0 && lamps.x > 65535u) {
    vec3 near = vec3(0.), nearThere = vec3(0.);
    uvec2 reached = reachedAt(world.xy);
    for (int first = 0; first < many; first += 8) {
      uint some = (reached[first >> 5] >> (first & 31)) & 255u; // most of the time none of the eight
      for (int i = first; some != 0u; i++, some >>= 1) {
        vec3 way;
        float strength = (some & 1u) == 0u ? 0. : reach(3 * i, way);
        if (strength == 0.) continue;
        vec3 hue = lights[3 * i + 1].rgb * strength * tinted.w, everywhere = lights[3 * i + 2].rgb * strength;
        near += hue * max(dot(n, way), 0.) + everywhere;
        nearThere += hue * max(dot(uneven, way), 0.) + everywhere;
#ifndef LESS
        mirrored += hue * pow(max(dot(bright, normalize(sight + way)), 0.), sharp) * max(1. - facing, clamp(4. * dot(bright, way), 0., 1.));
#endif
      }
    }
    // Many at once do not add up to a white spot: one still sees who stands there.
    vec3 part = isNight() ? vec3(less(near, NEAR)) : 1. / (1. + .5 * near);
    light += near * part;
    there += nearThere * part;
  }
  // What is turned to the sun is a little brighter than it was, what is turned away a little darker.
  there *= .8 + .45 * max(dot(n, suns[set].xyz), 0.);
  // enhance_below.rs
  light += below * max(-n.z, 0.);
  there += below * min(max(-uneven.z, 0.), max(-3. * n.z, 0.));
  // As bright as the original on average, also where that is as bright as it can get
  light = colour.rgb * light + sum;
  return clamp(light, 0., 1.) * (colour.rgb * there + sum) / max(light, .004);
}
";

/// Where an uneven surface looks, from its picture: `n` is where it looks as a whole, and the picture gets so much brighter within a point to the side and a point up. What comes out is not of length 1: so it gets as much light on
/// average as an even one.
const BENT: &str = "
float brightOf(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
/// The level of a picture that is half as fine as what one sees, for coordinates in its points: without it each point of a packed picture would be a hill.
float softLevel(vec2 across, vec2 up) { return .5 * log2(max(max(dot(across, across), dot(up, up)), 1.)) + 1.; }
/// `across` and `up`: how far it is to the next point of the picture
vec3 bent(vec3 n, vec3 across, vec3 up, float beside, float above, float deep) {
  vec3 one = cross(up, n), other = cross(n, across);
  float size = dot(across, one);
  vec3 tilt = deep / size * (beside * one + above * other);
  // Small steps are paint and dirt and stay flat, large ones are seams and edges and get no steeper than that.
  float steep = length(tilt);
  return n - tilt * steep / (steep + .35) / (1. + .7 * steep);
}
";

/// The light on a point of the ground, out of the one that its corners have and that was made for `usual`. Those of explosions come to it here.
const ON_GROUND: &str = "
TOGETHER
uniform vec4 suns[7];
uniform vec4 lights[3 * LIGHTS];
// `n`: where the ground looks as a whole, `uneven`: where it does at this point
vec3 lightAt(vec3 light, vec3 n, vec3 uneven) {
  vec3 all = suns[0].rgb, there = all;
  for (int i = 0; i < 3; i++) {
    all += suns[2 * i + 2].rgb * clamp(dot(suns[2 * i + 1].xyz, n), 0., 1.);
    there += suns[2 * i + 2].rgb * clamp(dot(suns[2 * i + 1].xyz, uneven), 0., 1.5);
  }
  // Hills have a side that looks to the sun and one that does not, a little more than in the original.
  vec3 level = suns[0].rgb;
  for (int i = 0; i < 3; i++) level += suns[2 * i + 2].rgb * clamp(suns[2 * i + 1].z, 0., 1.);
  light *= all / max(shone, .02) * pow(max(all, .02) / max(level, .02), vec3(.2));
  vec3 sum = vec3(0.), sumThere = vec3(0.);
  for (int i = 0; i < near; i++) {
    vec4 source = lights[3 * i], hue = lights[3 * i + 1];
    vec3 way = source.xyz - world;
    float distance = length(way);
    if (distance >= source.w) continue;
    float strength = clamp(1. - (distance - hue.w) / (source.w - hue.w), 0., 1.);
    way /= max(distance, .0001);
    sum += strength * (hue.rgb * clamp(dot(way, n), 0., 1.) + lights[3 * i + 2].rgb);
    sumThere += strength * (hue.rgb * clamp(dot(way, uneven), 0., 1.5) + lights[3 * i + 2].rgb);
  }
  // By night the eye gets used to a fire, and the blue of the moon fades beside it: on snow both together were white.
  float part = 1., moon = 1.;
  if (suns[0].w > 0.) {
    part = less(sum, NEAR);
    moon = 1. - .6 * min(part * max(sum.r, max(sum.g, sum.b)), 1.);
  }
  light = light * moon + sum * part;
  all = all * moon + sum * part;
  there = there * moon + sumThere * part;
  return min(light, 1.) * there / max(all, .004);
}
vec3 onGround(vec3 light, float beside, float above) {
  vec3 n = normalize(upward);
  return lightAt(light, n, bent(n, dFdx(world), dFdy(world), beside, above, DEEP));
}
";

/// What `UNIT` in shader.rs needs of this file, with all light for each point or with that of the corners
pub fn lit(is_each: bool) -> String {
    format!("{}{}", REACH.replace("TOGETHER", TOGETHER), if is_each { LIT.to_string() } else { LAMPS.replace("SHINE", SHINE) })
        .replace("NEAR", NEAR[1])
        .replace("OF_ARMY", OF_ARMY)
}

/// The same for ground.rs, which has room for so many lights
pub fn on_ground(lights: usize) -> String {
    format!("{BENT}{}", ON_GROUND.replace("LIGHTS", &lights.to_string()).replace("DEEP", DEEP_GROUND).replace("TOGETHER", TOGETHER).replace("NEAR", NEAR[0]))
}

#[cfg(test)]
mod tests {
    use super::{CELLS, Lamp, Reached, fires};

    /// On the best card a point of ours cost twice what one of the game's own does: in a battle each worked out sixty lights, of which a few reach it.
    #[test]
    fn a_cell_knows_every_light_that_reaches_into_it_and_few_others() {
        let mut number = 5u32;
        let mut part = || {
            number = number.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (number >> 12) as f32 / (1 << 20) as f32
        };
        let lights: Vec<Lamp> =
            (0..64).map(|_| Lamp { place: [600.0 * part() - 100.0, 600.0 * part() - 100.0, 10.0], outer: 20.0 + 60.0 * part(), ..Lamp::default() }).collect();
        let ends = [[0.0, 20.0], [400.0, 420.0]];
        let Reached { cells, way } = Reached::of(&lights, ends);
        let (mut asked, mut reached) = (0, 0);
        for _ in 0..4000 {
            let place = [ends[0][0] + 400.0 * part(), ends[0][1] + 400.0 * part()];
            let [x, y] = [0, 1].map(|k| ((place[k] - way[k]) * way[2 + k]) as usize);
            let bits = cells[y * CELLS + x];
            for (at, light) in lights.iter().enumerate() {
                let is_reached = (light.place[0] - place[0]).hypot(light.place[1] - place[1]) <= light.outer;
                let knows = bits[at / 32] >> (at % 32) & 1 != 0;
                assert!(knows || !is_reached, "{at} at {place:?}");
                asked += knows as u32;
                reached += is_reached as u32;
            }
        }
        assert!(asked < 2 * reached && asked < 4000 * 64 / 4, "{asked} asked, {reached} reach it");
    }

    #[test]
    fn a_fire_is_orange_by_night_and_a_blue_flash_stays_blue() {
        let lamp = |diffuse| Lamp { diffuse, ambient: diffuse, outer: 90.0, ..Lamp::default() };
        let (fire, flash) = (lamp([1.0, 1.0, 0.9]), lamp([0.3, 0.4, 1.0]));
        let [[r, g, b], blue] = [0, 1].map(|k| fires(&[fire, flash], true)[k].diffuse);
        assert!(g < 0.85 * r && b < 0.5 * r && blue == flash.diffuse);
        assert_eq!(fires(&[fire], false)[0].diffuse, fire.diffuse);
    }
}
