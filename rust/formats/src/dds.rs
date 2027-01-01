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

//! Translated to Rust and changed: ddsfile.h, ddsfile.cpp and the enum of ww3dformat.h. Sizes of levels are computed as in the reference.

use crate::structs::FromBytes;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum WW3DFormat {
    WW3D_FORMAT_UNKNOWN = 0,
    WW3D_FORMAT_A8R8G8B8 = 2,
    WW3D_FORMAT_X8R8G8B8 = 3,
    WW3D_FORMAT_DXT1 = 20,
    WW3D_FORMAT_DXT2 = 21,
    WW3D_FORMAT_DXT3 = 22,
    WW3D_FORMAT_DXT4 = 23,
    WW3D_FORMAT_DXT5 = 24,
}
use WW3DFormat::*;
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum DDSType {
    DDS_TEXTURE,
    DDS_CUBEMAP,
    DDS_VOLUME,
}
use DDSType::*;

const DDSCAPS2_CUBEMAP: u32 = 0x00000200;
const DDSCAPS2_VOLUME: u32 = 0x00200000;
/// What is needed of LegacyDDSURFACEDESC2 stands in the file after the four letters `DDS `.
const SIZEOF_LegacyDDSURFACEDESC2: usize = 124;

/// A compressed picture with its smaller levels. The blocks stay as they are in the file. The two smallest levels of the file are never counted.
#[derive(Clone, Debug)]
pub struct DDSFile<'a> {
    pub Format: WW3DFormat,
    pub Type: DDSType,
    pub MipLevels: u32,
    /// Of level 0 of the texture that is not reduced.
    pub FullWidth: u32,
    pub FullHeight: u32,
    pub FullDepth: u32,
    ReductionFactor: u32,
    CubeFaceSize: usize,
    levels: Vec<Level>,
    memory: &'a [u8],
}
#[derive(Clone, Copy, Debug)]
struct Level {
    size: usize,
    offset: usize,
}

impl<'a> DDSFile<'a> {
    /// `reduction_factor`: how many of the largest levels are left out. None where the C++ finds no texture. The name of the file has to end in dds: the C++ changes its last three letters.
    pub fn new(file: &'a [u8], reduction_factor: u32) -> Option<Self> {
        let desc = file.get(4..4 + SIZEOF_LegacyDDSURFACEDESC2)?;
        let number = |at: usize| u32::from_bytes(&desc[at..]);
        if number(0) as usize != SIZEOF_LegacyDDSURFACEDESC2 {
            return None;
        }
        if number(8).max(number(12)) > crate::tga::LARGEST_SIDE {
            return None;
        }
        // Bare numbers of D3DFORMAT, which the C++ would know here, stand in no file.
        let Format = match &desc[80..84] {
            b"DXT1" => WW3D_FORMAT_DXT1,
            b"DXT2" => WW3D_FORMAT_DXT2,
            b"DXT3" => WW3D_FORMAT_DXT3,
            b"DXT4" => WW3D_FORMAT_DXT4,
            b"DXT5" => WW3D_FORMAT_DXT5,
            _ => WW3D_FORMAT_UNKNOWN,
        };
        let Type = match number(108) {
            caps if caps & DDSCAPS2_CUBEMAP != 0 => DDS_CUBEMAP,
            caps if caps & DDSCAPS2_VOLUME != 0 => DDS_VOLUME,
            _ => DDS_TEXTURE,
        };
        let all = number(24).max(1);
        let ReductionFactor = reduction_factor.min(all - 1);
        let left = all - ReductionFactor;
        let mut dds = DDSFile {
            Format,
            Type,
            MipLevels: if left > 2 { left - 2 } else { 1 },
            FullWidth: number(12),
            FullHeight: number(8),
            FullDepth: number(20),
            ReductionFactor,
            CubeFaceSize: 0,
            levels: Vec::new(),
            memory: &[],
        };

        // More levels than a number has bits are only in a damaged file.
        let mut offset = 0;
        for level in 0..dds.MipLevels.min(32) {
            let size = dds.Calculate_Level_Size(ReductionFactor + level);
            dds.levels.push(Level { size, offset });
            offset += size;
        }
        dds.MipLevels = dds.levels.len() as u32;
        if Type == DDS_CUBEMAP {
            // The two smallest levels that are left out. Right for DXT1 without reduction and with three or more levels left. Otherwise the C++ looks for the second face at a wrong place, too.
            dds.CubeFaceSize = offset + if dds.MipLevels > 2 { 16 } else { 0 };
        }
        let skipped: usize = (0..ReductionFactor.min(32)).map(|level| dds.Calculate_Level_Size(level)).sum();
        dds.memory = file.get(4 + SIZEOF_LegacyDDSURFACEDESC2 + skipped..).unwrap_or(&[]);
        Some(dds)
    }

    pub fn Get_Width(&self, level: u32) -> u32 {
        (self.FullWidth >> self.ReductionFactor.min(31) >> level).max(4)
    }
    pub fn Get_Height(&self, level: u32) -> u32 {
        (self.FullHeight >> self.ReductionFactor.min(31) >> level).max(4)
    }
    pub fn Get_Depth(&self, level: u32) -> u32 {
        (self.FullDepth >> level).max(4)
    }
    pub fn Get_Level_Size(&self, level: u32) -> usize {
        self.levels[level as usize].size
    }

    /// Of a level of the file, counted without the reduction. DX-Tex does not fill the field for the size.
    fn Calculate_Level_Size(&self, level: u32) -> usize {
        let half = |size: u32| if size == 0 { 0 } else { size.checked_shr(level).unwrap_or(0).max(1) as usize };
        let blocks = |size: usize| (size.div_ceil(4)).max(1);
        let size = blocks(half(self.FullWidth)) * blocks(half(self.FullHeight));
        let size = match self.Format {
            WW3D_FORMAT_DXT1 => size * 8,
            WW3D_FORMAT_UNKNOWN => size,
            _ => size * 16,
        };
        if self.Type == DDS_VOLUME { size.saturating_mul(half(self.FullDepth)) } else { size }
    }

    /// The blocks of one level, fewer where the file breaks off. Only a cube map has other faces than 0.
    pub fn Get_Memory_Pointer(&self, face: usize, level: u32) -> &'a [u8] {
        let Level { size, offset } = self.levels[level as usize];
        let rest = self.memory.get(self.CubeFaceSize * face + offset..).unwrap_or(&[]);
        &rest[..size.min(rest.len())]
    }

    /// The pixels of one level, blue first, as the game makes them for a card without compressed textures. Its colours are darker than those of a card, which `decodeDXT` gives, and of DXT2, DXT3 and DXT4 it
    /// makes nothing. The dimensions are multiples of 4.
    pub fn Copy_Level_To_Surface(&self, level: u32) -> Option<Vec<u8>> {
        if self.memory.is_empty() || !matches!(self.Format, WW3D_FORMAT_DXT1 | WW3D_FORMAT_DXT5) {
            return None;
        }
        let (width, height) = (self.Get_Width(level) as usize, self.Get_Height(level) as usize);
        let (across, down) = (width.div_ceil(4), height.div_ceil(4));
        let pitch = across * 16;
        let mut surface = vec![0; pitch * down * 4];
        let memory = self.Get_Memory_Pointer(0, level);
        let dxt1 = self.Format == WW3D_FORMAT_DXT1;
        for (number, block) in memory.chunks_exact(if dxt1 { 8 } else { 16 }).take(across * down).enumerate() {
            let pixels = Get_4x4_Block(block, dxt1);
            let at = number / across * pitch * 4 + number % across * 16;
            for (y, row) in pixels.as_chunks::<4>().0.iter().enumerate() {
                surface[at + y * pitch..][..16].copy_from_slice(row.as_flattened());
            }
        }
        Some(surface)
    }
}

/// Four rows of four pixels: blue, green, red, alpha.
fn Get_4x4_Block(block: &[u8], dxt1: bool) -> [[u8; 4]; 16] {
    let color_block = if dxt1 { block } else { &block[8..] };
    let col0 = RGB565_To_ARGB8888(u16::from_bytes(color_block));
    let col1 = RGB565_To_ARGB8888(u16::from_bytes(&color_block[2..]));
    let four = !dxt1 || col0 > col1;
    let cols =
        if four { [col0, col1, Combine_Colors(col1, col0, 85), Combine_Colors(col0, col1, 85)] } else { [col0, col1, Combine_Colors(col1, col0, 128), 0] };
    let mut lines = u32::from_bytes(&color_block[4..]);

    let mut alphas = [255u8; 8];
    let mut indices = 0;
    if !dxt1 {
        let (a0, a1) = (block[0] as u32, block[1] as u32);
        (alphas[0], alphas[1]) = (block[0], block[1]);
        // 8-alpha or 6-alpha block?
        if a0 > a1 {
            (1..7).for_each(|i| alphas[i as usize + 1] = (((7 - i) * a0 + i * a1 + 3) / 7) as u8);
        } else {
            (1..5).for_each(|i| alphas[i as usize + 1] = (((5 - i) * a0 + i * a1 + 2) / 5) as u8);
            alphas[6] = 0;
        }
        indices = threes(&block[2..]);
    }
    std::array::from_fn(|_| {
        let color = (lines & 3) as usize;
        let alpha = if !dxt1 {
            alphas[(indices & 7) as usize]
        } else if color == 3 && !four {
            0
        } else {
            255
        };
        lines >>= 2;
        indices >>= 3;
        let [b, g, r, _] = cols[color].to_le_bytes();
        [b, g, r, alpha]
    })
}

/// Sixteen numbers of three bits in six bytes.
fn threes(bytes: &[u8]) -> u64 {
    bytes[..6].iter().rev().fold(0, |all, &b| all << 8 | b as u64)
}

fn RGB565_To_ARGB8888(rgb: u16) -> u32 {
    let rgb = rgb as u32;
    (rgb & 0x001f) << 3 | (rgb & 0x07e0) << 5 | (rgb & 0xf800) << 8
}
fn Combine_Colors(col1: u32, col2: u32, rel: u32) -> u32 {
    const R_B_MASK: u32 = 0x00ff00ff;
    const G_MASK: u32 = 0x0000ff00;
    let rel2 = 255 - rel;
    // Red times 255 needs all 32 bits and no more.
    let r_b = ((col1 & R_B_MASK).wrapping_mul(rel).wrapping_add((col2 & R_B_MASK).wrapping_mul(rel2)) >> 8) & R_B_MASK;
    let g = (((col1 & G_MASK) * rel + (col2 & G_MASK) * rel2) >> 8) & G_MASK;
    r_b | g
}

/// From the reference's D3D8FormatUtils.cpp, where it stands in for a card without compressed textures: red, green, blue, alpha. What the file does not have stays empty.
pub fn decodeDXT(source: &[u8], width: usize, height: usize, format: WW3DFormat) -> Vec<u8> {
    let dxt1 = format == WW3D_FORMAT_DXT1;
    let four_bits = matches!(format, WW3D_FORMAT_DXT2 | WW3D_FORMAT_DXT3);
    let premultiplied = matches!(format, WW3D_FORMAT_DXT2 | WW3D_FORMAT_DXT4);
    if !dxt1 && !four_bits && !premultiplied && format != WW3D_FORMAT_DXT5 {
        return Vec::new();
    }
    let decode565 = |value: u16| {
        let part = |shift: u32, most: u32| ((value as u32 >> shift & most) * 255 / most) as u8;
        [part(11, 31), part(5, 63), part(0, 31), 255]
    };

    let mut rgba = vec![0; width * height * 4];
    let across = width.div_ceil(4).max(1);
    for (number, block) in source.chunks_exact(if dxt1 { 8 } else { 16 }).take(across * height.div_ceil(4)).enumerate() {
        let colorBlock = if dxt1 { block } else { &block[8..] };
        let (first, second) = (u16::from_bytes(colorBlock), u16::from_bytes(&colorBlock[2..]));
        let opaque = first > second || !dxt1;
        let (a, b) = (decode565(first), decode565(second));
        let mix = |x: u32, y: u32| std::array::from_fn(|c| ((x * a[c] as u32 + y * b[c] as u32) / (x + y)) as u8);
        let colors: [[u8; 4]; 4] = if opaque { [a, b, mix(2, 1), mix(1, 2)] } else { [a, b, mix(1, 1), [0; 4]] };
        let lines = u32::from_bytes(&colorBlock[4..]);

        let mut values = [0u8; 8];
        let mut alphas = 0;
        if four_bits {
            alphas = u32::from_bytes(block) as u64 | (u32::from_bytes(&block[4..]) as u64) << 32
        } else if !dxt1 {
            let (a, b) = (block[0] as u32, block[1] as u32);
            (values[0], values[1]) = (block[0], block[1]);
            if a > b {
                (1..=6).for_each(|i| values[i as usize + 1] = (((7 - i) * a + i * b) / 7) as u8);
            } else {
                (1..=4).for_each(|i| values[i as usize + 1] = (((5 - i) * a + i * b) / 5) as u8);
                values[7] = 255;
            }
            alphas = threes(&block[2..]);
        }

        let (left, top) = (number % across * 4, number / across * 4);
        for y in 0..4.min(height - top) {
            for x in 0..4.min(width - left) {
                let pixel = y * 4 + x;
                let color = colors[(lines >> (2 * pixel) & 3) as usize];
                let alpha = match () {
                    _ if dxt1 => color[3],
                    _ if four_bits => (alphas >> (4 * pixel) & 15) as u8 * 17,
                    _ => values[(alphas >> (3 * pixel) & 7) as usize],
                };
                let at = ((top + y) * width + left + x) * 4;
                for c in 0..3 {
                    rgba[at + c] = if premultiplied && alpha > 0 && alpha < 255 {
                        ((color[c] as u32 * 255 + (alpha as u32 >> 1)) / alpha as u32).min(255) as u8
                    } else {
                        color[c]
                    };
                }
                rgba[at + 3] = alpha;
            }
        }
    }
    rgba
}
