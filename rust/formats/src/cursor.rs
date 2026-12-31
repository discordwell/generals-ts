//! The pointers of Windows: .cur, one picture or the same one in several sizes, and .ani, a RIFF file with a .cur for each picture of an animation.

use crate::canon::canon;
use crate::structs::FromBytes;

#[derive(Clone, Default, Debug)]
pub struct CursorImage {
    pub width: u32,
    pub height: u32,
    /// The pixel that points.
    pub hotSpotX: u32,
    pub hotSpotY: u32,
    /// Red, green, blue, alpha, the upper row first.
    pub rgba: Vec<u8>,
}
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct CursorStep {
    pub image: u32,
    /// How long it stands, in sixtieths of a second.
    pub jiffies: u32,
}
#[derive(Clone, Default, Debug)]
pub struct Cursor {
    pub images: Vec<CursorImage>,
    /// After the last comes the first again.
    pub steps: Vec<CursorStep>,
}
canon! {
    CursorImage { width, height, hotSpotX, hotSpotY, rgba }
    CursorStep { image, jiffies }
    Cursor { images, steps }
}

/// The chunks of a RIFF file. One with an odd size has a byte behind it that does not count.
pub(crate) struct RiffChunks<'a>(pub &'a [u8]);
impl<'a> Iterator for RiffChunks<'a> {
    type Item = (&'a [u8], &'a [u8]);
    fn next(&mut self) -> Option<Self::Item> {
        let (head, rest) = self.0.split_at_checked(8)?;
        let size = u32::from_bytes(&head[4..]) as usize;
        self.0 = rest.get(size + (size & 1)..).unwrap_or(&[]);
        Some((&head[..4], &rest[..size.min(rest.len())]))
    }
}

fn number<T: FromBytes>(bytes: &[u8], at: usize) -> Option<T> {
    bytes.get(at..)?.get(..T::SIZE).map(T::from_bytes)
}

/// A picture without a header of its own: the colours, the lowest row first, and behind them a mask with a bit for each pixel that lets the screen through.
fn readImage(view: &[u8]) -> Option<CursorImage> {
    let width = usize::try_from(number::<i32>(view, 4)?).ok()?;
    let height = usize::try_from(number::<i32>(view, 8)? >> 1).ok()?;
    let bits = number::<u16>(view, 14)? as usize;
    let isPacked = number::<u32>(view, 16)? != 0;
    if !(1..=256).contains(&width) || !(1..=256).contains(&height) || isPacked || ![1, 4, 8, 24, 32].contains(&bits) {
        return None;
    }
    let rowOf = |bits: usize| (width * bits).div_ceil(32) * 4;
    let colours = match number::<u32>(view, 32)? as usize {
        _ if bits > 8 => 0,
        0 => 1 << bits,
        some => some,
    };
    let palette = number::<u32>(view, 0)? as usize;
    let pixels = palette + 4 * colours;
    let row = rowOf(bits);
    let mask = pixels + row * height;

    let mut rgba = Vec::with_capacity(width * height * 4);
    for y in (0..height).rev() {
        let line = pixels + row * y;
        for x in 0..width {
            let at = if bits > 8 {
                line + x * bits / 8
            } else {
                let byte = *view.get(line + ((x * bits) >> 3))? as usize;
                palette + 4 * (byte >> (8 - bits - ((x * bits) & 7)) & ((1 << bits) - 1))
            };
            let colour = view.get(at..at + 3)?;
            rgba.extend([colour[2], colour[1], colour[0], if bits == 32 { *view.get(at + 3)? } else { 0 }]);
        }
    }
    if rgba.iter().skip(3).step_by(4).all(|&alpha| alpha == 0) {
        for (i, pixel) in rgba.chunks_exact_mut(4).enumerate() {
            let (x, y) = (i % width, height - 1 - i / width);
            let isClear = *view.get(mask + rowOf(1) * y + (x >> 3))? >> (7 - (x & 7)) & 1 != 0;
            // A clear pixel with a colour turns the screen's colours round. No browser does that, so it is drawn.
            pixel[3] = if isClear && pixel[..3] == [0; 3] { 0 } else { 255 };
        }
    }
    // An icon points with its middle.
    Some(CursorImage { width: width as u32, height: height as u32, hotSpotX: width as u32 >> 1, hotSpotY: height as u32 >> 1, rgba })
}

/// Of several pictures Windows takes the one whose size is nearest to that of a pointer, and of those the one with the most colours.
fn readCur(view: &[u8]) -> Option<CursorImage> {
    const SM_CXCURSOR: i32 = 32;
    let mut best = None;
    for i in 0..number::<u16>(view, 4)? as usize {
        let entry = 6 + 16 * i;
        let start = number::<u32>(view, entry + 12)? as usize;
        let bits = number::<u16>(view, start + 14)? as i32;
        let width = match *view.get(entry)? as i32 {
            0 => 256,
            width => width,
        };
        let distance = (width - SM_CXCURSOR).abs() * 64 - bits;
        if best.is_none_or(|(least, _)| distance < least) {
            best = Some((distance, entry))
        }
    }
    let entry = best?.1;
    let mut image = readImage(view.get(number::<u32>(view, entry + 12)? as usize..)?)?;
    if number::<u16>(view, 2)? == 2 {
        image.hotSpotX = number::<u16>(view, entry + 4)? as u32;
        image.hotSpotY = number::<u16>(view, entry + 6)? as u32;
    }
    Some(image)
}

/// None for a file that is no pointer or a damaged one.
pub fn readCursor(bytes: &[u8]) -> Option<Cursor> {
    if bytes.len() < 12 || !bytes.starts_with(b"RIFF") {
        return Some(Cursor { images: vec![readCur(bytes)?], steps: vec![CursorStep::default()] });
    }
    if bytes[8..12] != *b"ACON" {
        return None;
    }
    let mut images = Vec::new();
    let (mut count, mut rate) = (0, 0);
    let (mut rates, mut sequence): (&[u8], &[u8]) = (&[], &[]);
    for (name, data) in RiffChunks(&bytes[12..]) {
        match name {
            b"anih" => (count, rate) = (number::<u32>(data, 8)?, number::<u32>(data, 28)?),
            b"rate" => rates = data,
            b"seq " => sequence = data,
            b"LIST" if data.get(..4)? == b"fram" => {
                for (_, image) in RiffChunks(&data[4..]).filter(|(kind, _)| kind == b"icon") {
                    images.push(readCur(image)?)
                }
            }
            _ => {}
        }
    }
    if images.is_empty() {
        return None;
    }
    let pictures = images.len() as u32;
    let steps = (0..if count == 0 { pictures } else { count.min(1024) }).map(|i| CursorStep {
        image: number::<u32>(sequence, i as usize * 4).unwrap_or(i) % pictures,
        jiffies: number::<u32>(rates, i as usize * 4).unwrap_or(rate).max(1),
    });
    Some(Cursor { steps: steps.collect(), images })
}
