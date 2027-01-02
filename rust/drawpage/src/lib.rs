//! The crate `draw` alone in a page, for whoever tries it, measures it or compares its pictures (tools/draw): the functions that src/rust/drawing.ts calls. The page puts what it hands over into a block that `room` gives, and then says what it is.

mod larger;

use std::cell::RefCell;

use draw::enhance::Enhance;
use draw::format::{Light, Plain, rows};
use draw::gl;
use draw::ground::{self, Turn};
use draw::model::{ModelParts, Words};
use draw::pose::Pose;
use draw::scene::{Part, Scene, View, Weather};
use draw::shadow::Shadows;
use draw::standing::Standing;
use draw::store::{Skin, SkinHead};
use paint::ground::{KINDS, Picture, paint};
use paint::puff::{self, puff};

struct Page {
    scene: Scene,
    block: Vec<u32>,
    standing: Standing,
}

impl Page {
    fn new() -> Page {
        Page { scene: Scene::new(), block: Vec::new(), standing: Standing::default() }
    }
}

thread_local! { static PAGE: RefCell<Page> = RefCell::new(Page::new()); }

/// Room for so many words, until the next call of `room`.
#[unsafe(no_mangle)]
pub extern "C" fn room(words: usize) -> *mut u32 {
    PAGE.with_borrow_mut(|page| {
        page.block.resize(words, 0);
        page.block.as_mut_ptr()
    })
}

/// Another game begins, and nothing of the last one is known any more. Its memory is there for this one: a memory of WebAssembly never gets smaller, and one that nobody has any more stays until the browser looks for garbage.
#[unsafe(no_mangle)]
pub extern "C" fn begin_anew() {
    PAGE.with_borrow_mut(|page| *page = Page::new());
}

/// For tools/laptop.ts: says what of this memory is taken by what.
#[unsafe(no_mangle)]
pub extern "C" fn weigh() {
    PAGE.with_borrow(|Page { scene, block, .. }| {
        let megabytes = |bytes: usize| bytes as f64 / 1e6;
        println!("the last letter: {:.1} MB", megabytes(block.capacity() * 4));
        for (name, room, size) in scene.weigh() {
            println!("{name}: {:.1} MB, needed {:.1}", megabytes(room), megabytes(size))
        }
    });
}

/// For tools: `Scene::account`, eight words for each row, in the block. How many words
#[unsafe(no_mangle)]
pub extern "C" fn account() -> usize {
    PAGE.with_borrow_mut(|page| {
        page.block = page.scene.account().into_flattened();
        page.block.len()
    })
}

fn with<T>(act: impl FnOnce(&mut Scene, &[u32]) -> T) -> T {
    PAGE.with_borrow_mut(|Page { scene, block, .. }| act(scene, block))
}

fn first<T: Plain>(block: &[u32]) -> Option<T> {
    rows::<T>(block, 1).map(|(rows, _)| rows[0])
}

/// The number of the model, or -1 if the block is none.
#[unsafe(no_mangle)]
pub extern "C" fn add_model() -> i32 {
    with(|scene, block| ModelParts::read(&mut Words(block)).map_or(-1, |parts| scene.add_model(&parts) as i32))
}

/// Its number, or -1. Behind the poses there may be one word more, above 0 if the original shows only whole frames of it.
#[unsafe(no_mangle)]
pub extern "C" fn add_animation(model: u32) -> i32 {
    with(|scene, block| {
        let (poses, more) = rows::<Pose>(block, block.len() * 4 / size_of::<Pose>())?;
        scene.add_animation(model, poses, more.first().is_some_and(|&word| word != 0))
    })
    .map_or(-1, |number| number as i32)
}

/// A model of our own in the place of the one with this number: what src/formats/ownmodel.ts makes of its file
#[unsafe(no_mangle)]
pub extern "C" fn set_own(model: u32, is_always: bool) -> bool {
    with(|scene, block| scene.set_own(model, block, is_always).is_some())
}

/// The game's own stands there again.
#[unsafe(no_mangle)]
pub extern "C" fn drop_own(model: u32) {
    with(|scene, _| scene.drop_own(model as usize));
}

/// `Scene::show_ours`
#[unsafe(no_mangle)]
pub extern "C" fn show_ours() -> bool {
    with(|scene, _| scene.show_ours())
}

/// Somebody in the newest frame has this model.
#[unsafe(no_mangle)]
pub extern "C" fn is_there(model: u32) -> bool {
    with(|scene, _| scene.is_there(model as usize))
}

/// One of ours stands in the place of this model, as far as the better graphics go now.
#[unsafe(no_mangle)]
pub extern "C" fn shows(model: u32) -> bool {
    with(|scene, _| scene.shows(model as usize))
}

/// The skeleton and the movements of our own men: what src/formats/movements.ts makes of their file
#[unsafe(no_mangle)]
pub extern "C" fn set_men() -> bool {
    with(|scene, block| scene.set_men(block).is_some())
}

#[unsafe(no_mangle)]
pub extern "C" fn add_skin(number: u32) {
    with(|scene, block| {
        let (head, bytes) = block.split_at(11);
        let [width, height, levels, layers, internal, format, kind, min_filter, mag_filter, u, v] = *head else { unreachable!() };
        let head = SkinHead { width, height, levels, layers, internal, format, kind, min_filter, mag_filter, wrap: [u, v] };
        // SAFETY: any words are bytes.
        let bytes = unsafe { std::slice::from_raw_parts(bytes.as_ptr().cast::<u8>(), size_of_val(bytes)) };
        scene.add_skin(number, &head, bytes);
    });
}

/// What stands out of the picture with this number: enhance_relief.rs
#[unsafe(no_mangle)]
pub extern "C" fn set_relief(number: u32) -> bool {
    with(|scene, block| scene.set_relief(number, block).is_some())
}

/// A texture that the page has made on the card, with so many layers. One with none is flat and stays the page's.
#[unsafe(no_mangle)]
pub extern "C" fn add_texture(number: u32, texture: u32, layers: u32) {
    with(|scene, _| scene.add_texture(number, Skin::of(texture, layers)));
}

#[unsafe(no_mangle)]
pub extern "C" fn set_weather() -> bool {
    with(|scene, block| first::<Weather>(block).map(|weather| scene.weather = weather).is_some())
}

/// What `Ground::tell` takes
#[unsafe(no_mangle)]
pub extern "C" fn set_ground() -> bool {
    with(|scene, block| scene.set_ground(block).is_some())
}

/// 0 none, 1 volumes in the stencil buffer, as in the original
#[unsafe(no_mangle)]
pub extern "C" fn set_shadows(way: u32) {
    with(|scene, _| scene.shadows = if way == 0 { Shadows::None } else { Shadows::Volumes });
}

/// What of the better graphics is on: enhance.rs
#[unsafe(no_mangle)]
pub extern "C" fn set_enhance(number: u32, strength: f32) {
    with(|scene, _| scene.enhance = Enhance::of(number, strength));
}

/// What only the better graphics need goes from the card. Nothing of it is on now.
#[unsafe(no_mangle)]
pub extern "C" fn give_back() {
    with(|scene, _| scene.give_back());
}

/// The page has put the pictures of our own models onto the card again.
#[unsafe(no_mangle)]
pub extern "C" fn own_back() {
    with(|scene, _| scene.own_back());
}

/// Has the programs built that this needs, and says how many are still to come.
#[unsafe(no_mangle)]
pub extern "C" fn prepare(number: u32) -> u32 {
    with(|scene, _| scene.prepare(&Enhance::of(number, 1.0)))
}

/// `Scene::prepare_more`
#[unsafe(no_mangle)]
pub extern "C" fn prepare_more() {
    with(|scene, _| scene.prepare_more());
}

/// Into which framebuffer the world goes until `close_world`, or 0: enhance_light.rs
#[unsafe(no_mangle)]
pub extern "C" fn open_world(width: i32, height: i32) -> u32 {
    with(|scene, _| {
        scene.light.set(&scene.enhance);
        scene.light.open([width, height]).unwrap_or(0)
    })
}

/// The block is a `View`. Shadows have the colour `color`, blue in its lowest byte, and lie in these bits of the stencil buffer. From then on the world goes into the framebuffer with this number.
#[unsafe(no_mangle)]
pub extern "C" fn darken_world(color: u32, mask: u32) -> u32 {
    with(|scene, block| {
        let [b, g, r, _] = color.to_le_bytes().map(|k| k as f32 / 255.0);
        scene.light.darken(&first::<View>(block)?, scene.shade([r, g, b]), mask)
    })
    .unwrap_or(0)
}

/// `Scene::air`, then `Scene::pale_sign`: red, green or blue, or 0 where the map's own is right
#[unsafe(no_mangle)]
pub extern "C" fn clear_air(part: usize) -> f32 {
    with(|scene, _| if part < 3 { scene.air()[part] } else { scene.pale_sign()[(part - 3).min(2)] })
}

/// What is drawn until `end_water` is the surface of water, and marks itself in the stencil buffer, which is empty now.
#[unsafe(no_mangle)]
pub extern "C" fn begin_water() {
    gl::stencil_mask(255);
    gl::clear(gl::STENCIL_BUFFER_BIT);
}

/// The block is a `View`. The water mirrors what stands around it.
#[unsafe(no_mangle)]
pub extern "C" fn end_water() {
    with(|scene, block| {
        if let Some(view) = first::<View>(block) {
            scene.mirror(&view);
        }
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn close_world(to: u32) {
    with(|scene, _| scene.light.close(to));
}

/// The block is a frame of the logic (format.rs).
#[unsafe(no_mangle)]
pub extern "C" fn take_frame() -> bool {
    PAGE.with_borrow_mut(|Page { scene, block, standing }| scene.take_frame(standing.among(block)).is_some())
}

/// The block is what burns, smokes and shines in a frame of the logic (effects.rs).
#[unsafe(no_mangle)]
pub extern "C" fn take_effects() -> bool {
    with(|scene, block| scene.take_effects(block).is_some())
}

/// The block is a `View`. How many units are in the picture.
#[unsafe(no_mangle)]
pub extern "C" fn draw() -> u32 {
    with(|scene, block| {
        first::<View>(block).map_or(0, |view| {
            scene.draw(&view);
            scene.visible as u32
        })
    })
}

/// The block is a `View`. Nothing is drawn yet. How many units are in the picture.
#[unsafe(no_mangle)]
pub extern "C" fn begin() -> u32 {
    with(|scene, block| {
        first::<View>(block).map_or(0, |view| {
            scene.begin(&view);
            scene.visible as u32
        })
    })
}

/// A part of the picture that has begun: `Part`, by its number, and which bits of the stencil buffer are not for shadows
#[unsafe(no_mangle)]
pub extern "C" fn draw_part(part: usize, kept: u32) {
    with(|scene, _| {
        if let Some(&part) = [Part::Ground, Part::Solid, Part::Shadows, Part::Glass, Part::Effects, Part::Laid].get(part) {
            scene.draw_part(part, kept);
        }
    });
}

/// What `Trees::tell` takes
#[unsafe(no_mangle)]
pub extern "C" fn set_trees() -> bool {
    with(|scene, block| scene.trees.get_or_insert_default().tell(block).is_some())
}

/// A tree of our own in the place of this kind: what `Trees::take_own` takes
#[unsafe(no_mangle)]
pub extern "C" fn set_own_tree(kind: usize) -> bool {
    with(|scene, block| scene.trees.as_mut().is_some_and(|trees| trees.take_own(kind, block).is_some()))
}

/// What `Standing::tell` takes
#[unsafe(no_mangle)]
pub extern "C" fn set_props() -> bool {
    PAGE.with_borrow_mut(|Page { block, standing, .. }| standing.tell(block).is_some())
}

/// The texture with the pictures of all trees, which somebody else keeps
#[unsafe(no_mangle)]
pub extern "C" fn set_tree_skin(texture: u32) {
    with(|scene, _| {
        if let Some(trees) = &mut scene.trees {
            (trees.skin, trees.changes) = (texture, trees.changes + 1);
        }
    });
}

/// A part of the ground alone, or what stands on it, with the states and textures that are set. The block is a `Turn` and its numbers.
#[unsafe(no_mangle)]
pub extern "C" fn draw_ground(part: usize) {
    with(|scene, block| {
        let Some((turn, rest)) = rows::<Turn>(block, 1) else { return };
        let turn = &turn[0];
        match (part, &mut scene.ground) {
            (0..=2, Some(ground)) => {
                let Some((lights, _)) = rows::<Light>(rest, turn.numbers as usize / 12) else { return };
                // Only the cells are lit by them.
                let lights = if part == 0 { scene.frames.on_their_way(lights, turn.phase) } else { lights.to_vec() };
                ground.draw([ground::Part::Cells, ground::Part::Thirds, ground::Part::Bare][part], turn, &lights, scene.enhance);
            }
            (3, _) => {
                let Some((sways, _)) = rows::<f32>(rest, turn.numbers as usize) else { return };
                scene.draw_trees(turn, sways);
            }
            (4, _) => scene.shade_trees(turn),
            _ => {}
        }
    });
}

/// What vehicles press into the ground: so many stretches, a number and a `Row` of enhance_tracks.rs for each
#[unsafe(no_mangle)]
pub extern "C" fn add_tracks(count: usize) -> bool {
    with(|scene, block| scene.tracks.tell(&mut Words(block), count).is_some())
}

/// The block is the `View` of the picture that comes next. No framebuffer stays bound.
#[unsafe(no_mangle)]
pub extern "C" fn press_tracks() {
    with(|scene, block| {
        if let Some(view) = first::<View>(block) {
            scene.press_tracks(&view);
        }
    });
}

/// The block is a `View`. Roads are drawn, and marks of blasts not yet.
#[unsafe(no_mangle)]
pub extern "C" fn lay_on_roads() {
    with(|scene, block| {
        if let Some(view) = first::<View>(block) {
            scene.lay_on_roads(&view);
        }
    });
}

/// The block is a `View`. False: the original's tracks are to be seen.
#[unsafe(no_mangle)]
pub extern "C" fn draw_tracks() -> bool {
    with(|scene, block| first::<View>(block).is_some_and(|view| scene.draw_tracks(&view)))
}

/// A bit for each of the kinds of ground that this map has and that we have drawn ourselves: `Kind` of the crate paint
#[unsafe(no_mangle)]
pub extern "C" fn own_grounds() -> u32 {
    with(|scene, _| scene.ground.as_ref().map_or(0, |ground| ground.own.wanted()))
}

/// They are on the card now, in two arrays. The block says for each kind in which layer it lies, or -1.
#[unsafe(no_mangle)]
pub extern "C" fn set_own_grounds(pictures: u32) {
    with(|scene, block| {
        if let Some(ground) = &mut scene.ground {
            ground.own.set_pictures(pictures, block);
        }
    });
}

/// The player's own picture for a kind of effect, `Theirs` of enhance_effects.rs. `number` is that in `effects::Picture`.
#[unsafe(no_mangle)]
pub extern "C" fn tell_puff(number: u32) -> bool {
    with(|scene, block| scene.effects.own.tell(number, block).is_some())
}

/// Our own puffs are on the card, in one array by kind and variant. The block has for each kind what parts of its points have each of 256 brightnesses, and how far they lie from the middle.
#[unsafe(no_mangle)]
pub extern "C" fn set_own_puffs(texture: u32) {
    with(|scene, block| scene.effects.own.set_pictures(texture, block));
}

// Whoever only paints has no graphics card, and so no `PAGE`.
thread_local! { static PAINTED: RefCell<Vec<u32>> = const { RefCell::new(Vec::new()) }; }

/// Where that lies which was painted last
#[unsafe(no_mangle)]
pub extern "C" fn painted() -> *const u32 {
    PAINTED.with_borrow(Vec::as_ptr)
}

/// Draws a kind of ground, as `larger::packed_ground` packs it. How many words that are
#[unsafe(no_mangle)]
pub extern "C" fn paint_ground(kind: usize, size: usize, in_blocks: bool) -> usize {
    let Picture { look, slope, .. } = paint(KINDS[kind], size);
    hand_over(larger::packed_ground(size, look, &slope, in_blocks))
}
/// Draws a puff, by the numbers of its kind and its variant, or behind the last kind the relief of large clouds: four bytes for each point
#[unsafe(no_mangle)]
pub extern "C" fn paint_puff(kind: usize, variant: usize, size: usize) -> usize {
    hand_over(puff(puff::KINDS.get(kind).copied().unwrap_or(puff::Kind::Billows), variant, size).into_iter().map(u32::from_le_bytes).collect())
}
/// Packs the puff that was painted last: `larger::packed_puff`
#[unsafe(no_mangle)]
pub extern "C" fn pack_puff(size: usize, form: u32) -> usize {
    let points = PAINTED.take().into_iter().map(u32::to_le_bytes).collect();
    hand_over(larger::packed_puff(size, points, form))
}
fn hand_over(words: Vec<u32>) -> usize {
    let count = words.len();
    PAINTED.set(words);
    count
}
