/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: TARGA.H and TARGA.CPP, with the reference's checks of the sizes in the header.

use crate::canon::canon;
use crate::structs::structure;

pub const TGA_CMAPPED: i8 = 1;
pub const TGA_TRUECOLOR: i8 = 2;
pub const TGA_MONO: i8 = 3;
pub const TGA_CMAPPED_ENCODED: i8 = 9;
pub const TGA_TRUECOLOR_ENCODED: i8 = 10;
pub const TGA_MONO_ENCODED: i8 = 11;

pub const TGAIDF_XORIGIN: i8 = 1 << 4;
pub const TGAIDF_YORIGIN: i8 = 1 << 5;

pub const TGAERR_READ: i32 = -2;
pub const TGAERR_NOTSUPPORTED: i32 = -6;

/// Points in a row or a column. Nothing of the game has more than 2048, and a few bytes can promise a picture of gigabytes.
pub(crate) const LARGEST_SIDE: u32 = 8192;

const SIZEOF_TGA2FOOTER: usize = 26;
const SIZEOF_TGA2EXTENSION: usize = 495;

structure!(TGAHeader 18 {
    IDLength: i8 = 0,
    ColorMapType: i8 = 1,
    ImageType: i8 = 2,
    CMapStart: i16 = 3,
    CMapLength: i16 = 5,
    CMapDepth: i8 = 7,
    XOffset: i16 = 8,
    YOffset: i16 = 10,
    Width: i16 = 12,
    Height: i16 = 14,
    PixelDepth: i8 = 16,
    ImageDescriptor: i8 = 17,
});

impl TGAHeader {
    /// None when the header is invalid, as in ImageBufferSize.
    fn PaletteBufferSize(&self) -> Option<usize> {
        let valid = self.CMapStart >= 0 && self.CMapLength > 0 && matches!(self.CMapDepth, 16 | 24 | 32);
        valid.then(|| (self.CMapStart as usize + self.CMapLength as usize) * (self.CMapDepth as usize >> 3))
    }
    fn ImagePixelCount(&self) -> usize {
        self.Width.max(0) as usize * self.Height.max(0) as usize
    }
    pub fn BytesPerPixel(&self) -> usize {
        if matches!(self.PixelDepth, 8 | 16 | 24 | 32) { self.PixelDepth as usize / 8 } else { 0 }
    }
    fn ImageBufferSize(&self) -> Option<usize> {
        let isLarge = self.Width > LARGEST_SIDE as i16 || self.Height > LARGEST_SIDE as i16;
        Some(self.ImagePixelCount() * self.BytesPerPixel()).filter(|&size| size > 0 && !isLarge)
    }
}

/// How a picture is wanted.
#[derive(Clone, Copy, Default)]
pub struct TargaOptions {
    /// Red first in a pixel, where the file has blue first. Not for 16 bits.
    pub invert_image: bool,
    /// The game turns this bit of the descriptor round for its textures: then the upper row comes first where the lower one would.
    pub flip: bool,
    /// The palette too: with 0 one of the size that the file has, else one of so many bytes.
    pub palette: Option<usize>,
}

/// Colours stand as in the file, blue first, and the lowest row of the picture comes first, unless the options say otherwise.
#[derive(Clone, Default, Debug)]
pub struct Targa {
    pub Header: TGAHeader,
    pub Image: Vec<u8>,
    pub Palette: Option<Vec<u8>>,
}
canon! {
    Targa { Header, Image, Palette }
}

/// The header of the file, and where what comes behind it begins.
pub fn OpenTarga(file: &[u8]) -> Result<(TGAHeader, usize), i32> {
    let read = |at: usize, size: usize| file.get(at..at + size).ok_or(TGAERR_READ);
    // A newer file has a footer at its end, and it can name an extension.
    let footer = read(file.len().saturating_sub(SIZEOF_TGA2FOOTER), SIZEOF_TGA2FOOTER)?;
    if footer[8..24] == *b"TRUEVISION-XFILE" {
        let Extension = i32::from_le_bytes(footer[..4].try_into().unwrap());
        if Extension != 0 {
            read(Extension.max(0) as usize, SIZEOF_TGA2EXTENSION)?;
        }
    }
    let header: TGAHeader = crate::structs::FromBytes::from_bytes(read(0, 18)?);
    let behind = (18 + header.IDLength as i32).clamp(0, file.len() as i32) as usize;
    Ok((header, behind))
}

impl Targa {
    pub fn Load(file: &[u8], options: TargaOptions) -> Result<Targa, i32> {
        let (mut Header, mut at) = OpenTarga(file)?;
        let mut take = |size: usize| {
            let bytes = &file[at..(at + size).min(file.len())];
            at += bytes.len();
            bytes
        };
        if options.flip {
            Header.ImageDescriptor ^= TGAIDF_YORIGIN
        }

        let mut Palette = None;
        if options.palette.is_some_and(|size| size > 0) {
            Palette = options.palette.map(|size| vec![0; size])
        }
        if Header.ColorMapType == 1 && options.palette == Some(0) {
            Palette = Some(vec![0; Header.PaletteBufferSize().ok_or(TGAERR_NOTSUPPORTED)?])
        }
        let image_size = Header.ImageBufferSize().ok_or(TGAERR_NOTSUPPORTED)?;
        if Header.ColorMapType == 1 {
            let depth = (Header.CMapDepth >> 3).max(0) as usize;
            let size = Header.CMapLength.max(0) as usize * depth;
            match &mut Palette {
                Some(palette) if Header.CMapLength > 0 => {
                    if Header.PaletteBufferSize().is_none_or(|size| size > palette.len()) {
                        return Err(TGAERR_NOTSUPPORTED);
                    }
                    // From its first colour on.
                    let start = Header.CMapStart as usize * depth;
                    palette.get_mut(start..start + size).ok_or(TGAERR_READ)?.copy_from_slice(whole(take(size), size)?);
                }
                _ => _ = take(size),
            }
        }

        let mut Image = match Header.ImageType {
            TGA_CMAPPED | TGA_TRUECOLOR | TGA_MONO => whole(take(image_size), image_size)?.to_vec(),
            TGA_CMAPPED_ENCODED | TGA_TRUECOLOR_ENCODED => DecodeImage(&Header, take).ok_or(TGAERR_READ)?,
            _ => return Err(TGAERR_NOTSUPPORTED),
        };

        let depth = Header.BytesPerPixel();
        let stride = Header.Width as usize * depth;
        if options.invert_image && depth > 2 && matches!(Header.ImageType, TGA_TRUECOLOR | TGA_TRUECOLOR_ENCODED) {
            Image.chunks_exact_mut(depth).for_each(|pixel| pixel.reverse());
        }
        // The first pixel is the lower left one.
        if Header.ImageDescriptor & TGAIDF_XORIGIN != 0 {
            for row in Image.chunks_exact_mut(stride) {
                row.reverse();
                row.chunks_exact_mut(depth).for_each(|pixel| pixel.reverse());
            }
            Header.ImageDescriptor &= !TGAIDF_XORIGIN;
        }
        // Zero Hour's assembly leaves the last (stride & 15) bytes of each row where they are. Generals and the reference move them too.
        if Header.ImageDescriptor & TGAIDF_YORIGIN != 0 {
            let mut rows = Image.chunks_exact_mut(stride);
            while let (Some(top), Some(bottom)) = (rows.next(), rows.next_back()) {
                top.swap_with_slice(bottom)
            }
            Header.ImageDescriptor &= !TGAIDF_YORIGIN;
        }
        Ok(Targa { Header, Image, Palette })
    }
}

fn whole(bytes: &[u8], size: usize) -> Result<&[u8], i32> {
    if bytes.len() == size { Ok(bytes) } else { Err(TGAERR_READ) }
}

/// Runs of equal pixels and of different ones. The low 7 bits of a run's head have the number of its pixels less one, the highest says that it is one pixel for all.
fn DecodeImage<'a>(header: &TGAHeader, mut take: impl FnMut(usize) -> &'a [u8]) -> Option<Vec<u8>> {
    let depth = header.BytesPerPixel();
    let mut remaining = header.ImagePixelCount();
    let mut image = Vec::with_capacity(remaining * depth);
    while remaining > 0 {
        let head = *take(1).first()?;
        let count = (head & 0x7f) as usize + 1;
        if count > remaining {
            return None;
        }
        let repeated = head & 0x80 != 0;
        let size = if repeated { depth } else { count * depth };
        let pixels = whole(take(size), size).ok()?;
        for _ in 0..if repeated { count } else { 1 } {
            image.extend_from_slice(pixels)
        }
        remaining -= count;
    }
    Some(image)
}
