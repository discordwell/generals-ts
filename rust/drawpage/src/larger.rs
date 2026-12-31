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

/// The block has the picture, four bytes for each point. Behind it there is the larger one in blocks of BC7, and all smaller ones of it. How many words that are, or 0
#[unsafe(no_mangle)]
pub extern "C" fn make_larger(width: usize, height: usize, scale: usize) -> usize {
    PAGE.with_borrow_mut(|Page { block, .. }| {
        NET.with_borrow(|net| {
            let Some(net) = net.as_ref().filter(|_| block.len() == width * height && matches!(scale, 2 | 4)) else { return 0 };
            let picture = Picture { width, height, points: block.iter().map(|word| word.to_le_bytes()).collect() };
            // A picture that goes on with its other side is the rule, and does no harm to others: they end in one colour.
            let levels = picture.enlarge(net, scale, [true, true], 1).levels();
            let all: Vec<u8> = levels.iter().flat_map(Picture::pack).collect();
            *block = all.as_chunks().0.iter().map(|&four| u32::from_le_bytes(four)).collect();
            block.len()
        })
    })
}

fn bytes(words: &[u32]) -> &[u8] {
    // SAFETY: any words are bytes.
    unsafe { std::slice::from_raw_parts(words.as_ptr().cast(), size_of_val(words)) }
}
