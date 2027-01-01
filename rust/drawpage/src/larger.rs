//! Pictures made larger, for a worker that does nothing else (src/browser/page/larger.ts). It has the same program as the one that draws.

use std::cell::RefCell;

use enlarge::make::{Kind, Picture};
use enlarge::net::{Net, Sheet};
use enlarge::pieces::Making;

use crate::{PAGE, Page};

thread_local! {
    static NET: RefCell<Option<Net>> = const { RefCell::new(None) };
    /// The picture that is being made larger. It has a room of its own, since others are packed while the graphics card is at it.
    static MAKING: RefCell<Option<Making>> = const { RefCell::new(None) };
}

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

/// Begins with the picture in the block, four bytes for each point: `scale` times as large, 2 or 4. `most`: points along a side of what is done at once. `kind`: the number of a `Kind`. How many pieces the net has to
/// make larger, each by `see_piece` and `take_piece`, or by `draw_piece`
#[unsafe(no_mangle)]
pub extern "C" fn begin_larger(width: usize, height: usize, scale: usize, kind: u32, most: usize) -> usize {
    let source = PAGE.with_borrow(|Page { block, .. }| picture(block, width, height));
    let reach = NET.with_borrow(|net| net.as_ref().map_or(0, Net::reach));
    let making = Making::new(source, scale, GOES, Kind::of(kind), most, reach);
    let count = making.count();
    MAKING.set(Some(making));
    count
}

/// Behind it the block has this piece. Its width, its height from the bit 14 on, and from the bit 28 on whether it goes on with its other side: 1 across, 2 down
#[unsafe(no_mangle)]
pub extern "C" fn see_piece(number: usize) -> u32 {
    let Some((Sheet { width, height, .. }, goes, words)) = MAKING.with_borrow(|making| {
        let (sheet, goes) = making.as_ref()?.seen(number);
        let words = Picture::of(&sheet).points.into_iter().map(u32::from_le_bytes).collect();
        Some((sheet, goes, words))
    }) else {
        return 0;
    };
    PAGE.with_borrow_mut(|page| page.block = words);
    width as u32 | (height as u32) << 14 | (goes[0] as u32) << 28 | (goes[1] as u32) << 29
}

/// The block has what the net has made of this piece, `by` times as large.
#[unsafe(no_mangle)]
pub extern "C" fn take_piece(number: usize, by: usize) {
    PAGE.with_borrow(|Page { block, .. }| MAKING.with_borrow_mut(|making| making.iter_mut().for_each(|making| making.take(number, block, by))));
}

/// The net makes this piece larger here, without a graphics card.
#[unsafe(no_mangle)]
pub extern "C" fn draw_piece(number: usize) {
    NET.with_borrow(|net| MAKING.with_borrow_mut(|making| net.iter().zip(making).for_each(|(net, making)| net.draw(making, number, 1))));
}

/// When all pieces are there the block gets the larger picture and all smaller ones of it: how many words that are, or 0. `form`: 0 blocks of BC7, 1 blocks of ASTC, 2 four bytes for each point and nothing smaller
#[unsafe(no_mangle)]
pub extern "C" fn end_larger(form: u32) -> usize {
    let Some(making) = MAKING.take() else { return 0 };
    PAGE.with_borrow_mut(|Page { block, .. }| {
        *block = Vec::new();
        *block = packed(making.done(), form);
        block.len()
    })
}

/// Packs the picture in the block, which is large already.
#[unsafe(no_mangle)]
pub extern "C" fn pack_picture(width: usize, height: usize, form: u32) -> usize {
    PAGE.with_borrow_mut(|Page { block, .. }| {
        *block = packed(picture(block, width, height), form);
        block.len()
    })
}

/// The block has a model of our own as `set_own` takes it. Behind it there are its simpler forms, which come behind it: how many words, or 0.
#[unsafe(no_mangle)]
pub extern "C" fn simplify_own() -> usize {
    PAGE.with_borrow_mut(|Page { block, .. }| {
        *block = draw::enhance_own::less_of(block).unwrap_or_default();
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
