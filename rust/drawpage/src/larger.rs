//! Pictures made larger, for a worker that does nothing else (src/browser/page/larger.ts). It has the same program as the one that draws.

use std::cell::RefCell;

use enlarge::make::Picture;
use enlarge::net::Net;

use crate::{PAGE, Page};

thread_local! { static NET: RefCell<Option<Net>> = const { RefCell::new(None) }; }

/// The block is a file of `Net::read`, filled up to whole words.
#[unsafe(no_mangle)]
pub extern "C" fn set_net() -> bool {
    PAGE.with_borrow(|Page { block, .. }| NET.set(Net::read(bytes(block))));
    NET.with_borrow(Option::is_some)
}

/// A picture that goes on with its other side is the rule, and does no harm to others: they end in one colour.
const GOES: [bool; 2] = [true, true];

fn picture(words: &[u32], width: usize, height: usize) -> Picture {
    Picture { width, height, points: words.iter().map(|word| word.to_le_bytes()).collect() }
}

/// The block has the picture, four bytes for each point. Behind it there is what the net has to make larger, one or two pictures of this size: how many
#[unsafe(no_mangle)]
pub extern "C" fn net_sees(width: usize, height: usize) -> usize {
    PAGE.with_borrow_mut(|Page { block, .. }| {
        let sheets = picture(block, width, height).sheets(GOES);
        *block = sheets.iter().flat_map(|sheet| Picture::of(sheet).points).map(u32::from_le_bytes).collect();
        sheets.len()
    })
}

/// The block has the picture, and what the net has made of each that it was given by `net_sees`, `by` times as large. Behind it there is the larger one, 2 or 4 times as large as `scale` says, and all smaller ones of
/// it. How many words that are, or 0. `form`: 0 blocks of BC7, 1 blocks of ASTC, 2 four bytes for each point and nothing smaller. `grain`: of `finish_with`, in hundredths
#[unsafe(no_mangle)]
pub extern "C" fn finish_larger(width: usize, height: usize, scale: usize, by: usize, form: u32, grain: u32) -> usize {
    PAGE.with_borrow_mut(|Page { block, .. }| {
        let (own, rest) = block.split_at(width * height);
        let larger = rest.chunks_exact(width * height * by * by).map(|words| picture(words, by * width, by * height).colours()).collect();
        *block = packed(picture(own, width, height).finish_with(larger, scale, GOES, grain as f32 / 100.0), form);
        block.len()
    })
}

/// The same without a graphics card: the net runs here.
#[unsafe(no_mangle)]
pub extern "C" fn make_larger(width: usize, height: usize, scale: usize, form: u32, grain: u32) -> usize {
    PAGE.with_borrow_mut(|Page { block, .. }| {
        NET.with_borrow(|net| {
            let Some(net) = net else { return 0 };
            *block = packed(picture(block, width, height).enlarge_with(net, scale, GOES, 1, grain as f32 / 100.0), form);
            block.len()
        })
    })
}

/// The block has the picture and behind it the larger one, `scale` times as large, as `form` 2 has it. It leaves that in the block, softer: enlarge::soft, `share` in hundredths
#[unsafe(no_mangle)]
pub extern "C" fn soften_larger(width: usize, height: usize, scale: usize, share: u32) -> usize {
    PAGE.with_borrow_mut(|Page { block, .. }| {
        let (own, large) = block.split_at(width * height);
        let mut large = picture(large, scale * width, scale * height);
        enlarge::soft::soften(&mut large, &picture(own, width, height), GOES, share as f32 / 100.0);
        *block = packed(large, 2);
        block.len()
    })
}

/// The same for a picture that is large already
#[unsafe(no_mangle)]
pub extern "C" fn pack_picture(width: usize, height: usize, form: u32) -> usize {
    PAGE.with_borrow_mut(|Page { block, .. }| {
        *block = packed(picture(block, width, height), form);
        block.len()
    })
}

fn packed(large: Picture, form: u32) -> Vec<u32> {
    let pack = match form {
        0 => enlarge::bc7::pack,
        1 => enlarge::astc::pack,
        _ => return large.points.into_iter().map(u32::from_le_bytes).collect(),
    };
    let all: Vec<u8> = large.levels().iter().flat_map(|level| level.pack_as(pack)).collect();
    all.as_chunks().0.iter().map(|&four| u32::from_le_bytes(four)).collect()
}

fn bytes(words: &[u32]) -> &[u8] {
    // SAFETY: any words are bytes.
    unsafe { std::slice::from_raw_parts(words.as_ptr().cast(), size_of_val(words)) }
}
