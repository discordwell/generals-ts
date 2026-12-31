//! What the page calls. It puts what it hands over into a block that `room` gives, and then says what it is.

use std::cell::RefCell;

use crate::format::{Plain, rows};
use crate::pose::Pose;
use crate::scene::{Scene, View, Weather};
use crate::shadow::Shadows;
use crate::store::SkinHead;

struct Page {
    scene: Scene,
    block: Vec<u32>,
}

thread_local! { static PAGE: RefCell<Page> = RefCell::new(Page { scene: Scene::new(), block: Vec::new() }); }

#[cfg(target_arch = "wasm32")]
unsafe extern "C" {
    fn __wasm_call_ctors();
}

/// The page calls it once, before all else. Without it the linker would put it into each of the functions below.
#[cfg(target_arch = "wasm32")]
#[unsafe(no_mangle)]
pub extern "C" fn _initialize() {
    // SAFETY: the linker makes this function, and nobody else calls it.
    unsafe { __wasm_call_ctors() }
}

/// Room for so many words, until the next call of `room`.
#[unsafe(no_mangle)]
pub extern "C" fn room(words: usize) -> *mut u32 {
    PAGE.with_borrow_mut(|page| {
        page.block.resize(words, 0);
        page.block.as_mut_ptr()
    })
}

fn with<T>(act: impl FnOnce(&mut Scene, &[u32]) -> T) -> T {
    PAGE.with_borrow_mut(|Page { scene, block }| act(scene, block))
}

fn first<T: Plain>(block: &[u32]) -> Option<T> {
    rows::<T>(block, 1).map(|(rows, _)| rows[0])
}

/// The number of the model, or -1 if the block is none.
#[unsafe(no_mangle)]
pub extern "C" fn add_model() -> i32 {
    with(|scene, block| scene.add_model(block).map_or(-1, |number| number as i32))
}

/// Its number, or -1
#[unsafe(no_mangle)]
pub extern "C" fn add_animation(model: u32) -> i32 {
    with(|scene, block| {
        let poses = rows::<Pose>(block, block.len() * 4 / size_of::<Pose>())?.0;
        scene.add_animation(model, poses)
    })
    .map_or(-1, |number| number as i32)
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

#[unsafe(no_mangle)]
pub extern "C" fn set_weather() -> bool {
    with(|scene, block| first::<Weather>(block).map(|weather| scene.weather = weather).is_some())
}

/// The block is a `GroundHead`, a height for each corner of a cell, the cells, and those with a third picture.
#[unsafe(no_mangle)]
pub extern "C" fn set_ground() -> bool {
    with(|scene, block| scene.set_ground(block).is_some())
}

/// 0 none, 1 by a shadow map, 2 by volumes in the stencil buffer, as in the original
#[unsafe(no_mangle)]
pub extern "C" fn set_shadows(way: u32) {
    with(|scene, _| scene.shadows = [Shadows::None, Shadows::Map, Shadows::Volumes][way as usize]);
}

/// The block is a frame of the logic (format.rs).
#[unsafe(no_mangle)]
pub extern "C" fn take_frame() -> bool {
    with(|scene, block| scene.take_frame(block).is_some())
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
