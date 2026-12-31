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

//! The pictures on models. Translated to Rust and changed: textureloader.cpp, bitmaphandler.cpp and W3DAssetManager.cpp, as far as they make them.

use draw::gl;
use draw::store::SkinHead;
use formats::dds::{DDSFile, WW3DFormat};
use formats::tga::{Targa, TargaOptions};
use formats::w3d_file::*;
use text::equalNoCase;

/// As the crate `draw` takes it: all colours of a level, then those of the next one.
pub struct Picture {
    pub head: SkinHead,
    pub bytes: Vec<u8>,
}

const NEAREST_MIPMAP_NEAREST: u32 = 0x2700;

type Pixel = [u8; 4];

impl Picture {
    /// `first` says how many smaller pictures there may be, `last` how it is laid on. None if the file is missing or is no picture.
    pub fn load(name: &[u8], [first, last]: [u32; 2], palette: &[u32], is_trilinear: bool, read: &dyn Fn(&[u8]) -> Option<Vec<u8>>) -> Option<Picture> {
        let stem = &name[..name.len().checked_sub(3)?];
        let most = match (first & W3DTEXTURE_NO_LOD != 0, first & W3DTEXTURE_MIP_LEVELS_MASK) {
            (true, _) => 1,
            (_, W3DTEXTURE_MIP_LEVELS_2) => 2,
            (_, W3DTEXTURE_MIP_LEVELS_3) => 3,
            (_, W3DTEXTURE_MIP_LEVELS_4) => 4,
            _ => u32::MAX,
        };
        let mut head = SkinHead {
            width: 0,
            height: 0,
            levels: 0,
            layers: 1,
            internal: gl::RGBA8,
            format: gl::RGBA,
            kind: gl::UNSIGNED_BYTE,
            min_filter: match (last & W3DTEXTURE_NO_LOD != 0, is_trilinear) {
                (true, _) => gl::LINEAR,
                (_, false) => NEAREST_MIPMAP_NEAREST + 1,
                (_, true) => NEAREST_MIPMAP_NEAREST + 3,
            },
            mag_filter: gl::LINEAR,
            wrap: [W3DTEXTURE_CLAMP_U, W3DTEXTURE_CLAMP_V].map(|flag| if last & flag != 0 { gl::CLAMP_TO_EDGE } else { gl::REPEAT }),
        };
        if let Some(file) = read(&[stem, b"dds"].concat())
            && let Some(dds) = DDSFile::new(&file, 0)
        {
            head.internal = match dds.Format {
                WW3DFormat::WW3D_FORMAT_DXT1 => gl::S3TC_DXT1,
                WW3DFormat::WW3D_FORMAT_DXT2 | WW3DFormat::WW3D_FORMAT_DXT3 => gl::S3TC_DXT1 + 1,
                WW3DFormat::WW3D_FORMAT_DXT4 | WW3DFormat::WW3D_FORMAT_DXT5 => gl::S3TC_DXT1 + 2,
                _ => return None,
            };
            (head.format, head.kind) = (0, 0);
            (head.width, head.height) = (dds.Get_Width(0), dds.Get_Height(0));
            // Begin_Compressed_Load: none that is as small as a block, but the first
            let own = (0..32).take_while(|level| 4 << level < head.width && 4 << level < head.height).count() as u32 + 1;
            head.levels = dds.MipLevels.min(most).min(own);
            let bytes = (0..head.levels).flat_map(|level| {
                let mut blocks = dds.Get_Memory_Pointer(0, level).to_vec();
                blocks.resize(dds.Get_Level_Size(level), 0);
                blocks
            });
            return Some(Picture { bytes: bytes.collect(), head });
        }

        // DX8 has the first row above.
        let targa = Targa::Load(&read(&[stem, b"tga"].concat())?, TargaOptions { flip: true, ..Default::default() }).ok()?;
        (head.width, head.height) = (targa.Header.Width as u32, targa.Header.Height as u32);
        let depth = targa.Header.BytesPerPixel();
        if depth < 3 || !head.width.is_power_of_two() || !head.height.is_power_of_two() {
            return None; // No model of the game has one of these.
        }
        let plain: Vec<Pixel> = targa.Image.chunks_exact(depth).map(|bgra| [bgra[2], bgra[1], bgra[0], bgra.get(3).copied().unwrap_or(255)]).collect();
        // The original knows a second kind, with the shades of the colour in its first row. No model of the game has one.
        let takes_colour = name.get(..4).is_some_and(|name| equalNoCase(name, b"zhca"));
        let mut layers = vec![levels(plain.clone(), &head, cut_mean)];
        if depth == 3 {
            layers[0].iter_mut().flatten().for_each(|pixel| pixel[3] = 255);
        }
        for &colour in palette.iter().skip(1).filter(|_| takes_colour) {
            let mut own = plain.clone();
            remap_alpha(&mut own, colour);
            layers.push(levels(own, &head, round_mean));
        }
        head.layers = layers.len() as u32;
        head.levels = (layers[0].len() as u32).min(most);
        let bytes = (0..head.levels as usize).flat_map(|level| layers.iter().flat_map(move |layer| layer[level].iter().flatten().copied()));
        Some(Picture { bytes: bytes.collect(), head })
    }
}

/// Combine_A8R8G8B8: each cut off to six bits
fn cut_mean(four: [u8; 4]) -> u8 {
    four.iter().map(|part| part >> 2).sum()
}
/// D3DXFilterTexture, with a box
fn round_mean(four: [u8; 4]) -> u8 {
    ((four.iter().map(|&part| part as u32).sum::<u32>() + 2) >> 2) as u8
}

/// The picture and all smaller ones
fn levels(first: Vec<Pixel>, head: &SkinHead, mean: fn([u8; 4]) -> u8) -> Vec<Vec<Pixel>> {
    let (mut width, mut height) = (head.width as usize, head.height as usize);
    let mut levels = vec![first];
    while width > 1 || height > 1 {
        let above = levels.last().unwrap();
        let (right, below) = ((width > 1) as usize, if height > 1 { width } else { 0 });
        let small = [(width / 2).max(1), (height / 2).max(1)];
        let pixel = |x: usize, y: usize| {
            let at = 2 * y * width + 2 * x;
            let four = [above[at], above[at + right], above[at + below], above[at + below + right]];
            std::array::from_fn(|part| mean(four.map(|pixel| pixel[part])))
        };
        let next = (0..small[1]).flat_map(|y| (0..small[0]).map(move |x| (x, y))).map(|(x, y)| pixel(x, y)).collect();
        levels.push(next);
        [width, height] = small;
    }
    levels
}

fn unit_colour(colour: u32) -> [f32; 3] {
    [16, 8, 0].map(|shift| (colour >> shift & 0xff) as f32 / 255.0)
}

/// Where one could see through, the colour takes the hue of the player's.
fn remap_alpha(pixels: &mut [Pixel], colour: u32) {
    let own = to_hsv(unit_colour(colour));
    for pixel in pixels {
        let [r, g, b, a] = *pixel;
        if a != 255 {
            let [_, s, v] = to_hsv([r, g, b].map(|part| part as f32 / 255.0));
            let [r, g, b] = to_rgb([own[0], s * own[1], v]).map(|part| (part * 255.0) as u8);
            *pixel = [r, g, b, 255];
        }
    }
}

/// RGB_To_HSV
fn to_hsv([r, g, b]: [f32; 3]) -> [f32; 3] {
    let most = r.max(g).max(b);
    let delta = most - r.min(g).min(b);
    let s = if most != 0.0 { delta / most } else { 0.0 };
    if s == 0.0 {
        return [-1.0, s, most];
    }
    let h = if r == most {
        (g - b) / delta
    } else if g == most {
        2.0 + (b - r) / delta
    } else {
        4.0 + (r - g) / delta
    } * 60.0;
    [if h < 0.0 { h + 360.0 } else { h }, s, most]
}

/// HSV_To_RGB
fn to_rgb([h, s, v]: [f32; 3]) -> [f32; 3] {
    if s == 0.0 {
        return [v; 3];
    }
    let h = if h == 360.0 { 0.0 } else { h } / 60.0;
    let f = h - h.floor();
    let (p, q, t) = (v * (1.0 - s), v * (1.0 - s * f), v * (1.0 - s * (1.0 - f)));
    match h as i32 {
        0 => [v, t, p],
        1 => [q, v, p],
        2 => [p, v, t],
        3 => [p, q, v],
        4 => [t, p, v],
        _ => [v, p, q],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A picture of 4 by 2 points, half of it where the colour of a player goes
    #[test]
    fn a_picture_for_each_player() {
        let mut file = vec![0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, 0, 2, 0, 32, 8];
        for point in 0..8 {
            file.extend([200, 100, 40, if point % 2 == 0 { 255 } else { 0 }]);
        }
        file.extend([0; 26]); // The original looks for a footer of so many bytes.
        let read = |name: &[u8]| (name == b"zhca_x.tga").then(|| file.clone());
        let picture = Picture::load(b"zhca_x.tga", [0, 0], &[0, 0x00ff_0000], false, &read).unwrap();
        let head = &picture.head;
        assert_eq!((head.width, head.height, head.levels, head.layers), (4, 2, 3, 2));
        assert_eq!(picture.bytes.len(), 2 * 4 * (8 + 2 + 1));
        assert_eq!(picture.bytes[..8], [40, 100, 200, 255, 40, 100, 200, 0]);
        // Blue became red where one could see through, and as bright. What is left over is cut off.
        assert_eq!(picture.bytes[32..40], [40, 100, 200, 255, 200, 39, 39, 255]);
        assert!(Picture::load(b"other.tga", [0, 0], &[0], false, &read).is_none());
    }

    #[test]
    fn a_hue_there_and_back() {
        for colour in [[0.2, 0.4, 0.6], [1.0, 0.5, 0.0], [0.3, 0.3, 0.3], [0.9, 0.1, 0.7]] {
            let back = to_rgb(to_hsv(colour));
            assert!(colour.iter().zip(back).all(|(a, b)| (a - b).abs() < 1e-6), "{colour:?} {back:?}");
        }
    }
}
