//! "Upscaled", pictures: puffs of smoke, fire, dust and flying earth that we have drawn ourselves (rust/paint/src/puff.rs) in the place of the game's. What burns where, how large, how fast and in which colour the game's rules
//! say, as before. Ours covers as much as the player's own picture does, is as bright and as wide, and smoke has its light from where the sun stands.

use std::collections::BTreeMap;

use paint::puff::{KINDS, Kind, VARIANTS};

use crate::effects::{ALPHA, ALPHA_TEST, Puff};
use crate::enhance_ground::Dust;
use crate::enhance_powder::PICTURE;
use crate::gl;
use crate::ground::Ground;

/// Bits of `Quad::look`: it is one of ours, which of the variants, and by how many quarters it is turned
pub const OWN: u32 = 1 << 26;
const VARIANT: u32 = 27;

/// As many pictures as the shader has room for
const MOST: usize = 128;
/// The last of them is none of the game's: a lump of earth.
pub const LUMP: u16 = MOST as u16 - 1;
const UNIT: u32 = 9;
/// How much of what is behind it a fold of fire hides
const HIDES: &str = ".55";
/// By night: how much of what shines behind it something hides that is as bright as it can be
const NIGHT: &str = ".6";
/// How red the dust of the game is, which has the colour of sand everywhere
const SANDY: f32 = 225.0;
/// Brightnesses of a point
const STEPS: usize = 256;

/// What the page says of the player's own picture for a kind of effect
#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Theirs {
    /// `Kind` by its number
    kind: u32,
    /// The mean over all of it: as it shines, or where it covers
    colour: [f32; 3],
    /// How much it covers on average, 0 if it only shines
    cover: f32,
    /// How far from its middle it lies, in half sides
    radius: f32,
}
impl crate::format::Plain for Theirs {}

/// How many points of a kind are so bright, as parts of all, and how far they lie from the middle
pub const SHAPE: usize = STEPS + 1;

#[derive(Default)]
pub struct Puffs {
    theirs: Vec<Option<Theirs>>,
    texture: u32,
    shapes: Vec<[f32; SHAPE]>,
    /// Two for each picture: the first layer or -1, how much smaller it is laid on, the power for what it covers; the powers for three colours, or its colour
    rows: Vec<[f32; 4]>,
    pub is_on: bool,
    /// Our own are to be seen, as soon as they are there.
    pub is_chosen: bool,
    /// Dust and earth are mostly snow here.
    is_winter: bool,
    /// Where the programs take texture and rows
    places: BTreeMap<u32, [i32; 2]>,
}

impl Puffs {
    pub fn tell(&mut self, number: u32, block: &[u32]) -> Option<()> {
        let number = number as usize;
        let theirs = crate::format::rows::<Theirs>(block, 1)?.0[0];
        if number >= LUMP as usize || theirs.kind as usize >= KINDS.len() {
            return None;
        }
        self.theirs.resize(MOST, None);
        self.theirs[number] = Some(theirs);
        self.fill_rows();
        Some(())
    }

    /// Ours are on the card: layers by kind and variant, and the shape of each kind.
    pub fn set_pictures(&mut self, texture: u32, shapes: &[u32]) {
        self.texture = texture;
        self.shapes = shapes.chunks_exact(SHAPE).map(|shape| std::array::from_fn(|k| f32::from_bits(shape[k]))).collect();
        self.fill_rows();
    }

    /// Another picture of our own beside those that stand for the game's: a kind, its colour, how much it covers and how wide it lies. Once.
    pub fn add(&mut self, number: u16, kind: Kind, colour: [f32; 3], [cover, radius]: [f32; 2]) {
        if self.theirs.get(number as usize).is_none_or(Option::is_none) {
            self.theirs.resize((number as usize + 1).max(self.theirs.len()), None);
            self.theirs[number as usize] = Some(Theirs { kind: kind as u32, colour, cover, radius });
            self.fill_rows();
        }
    }

    pub fn set_winter(&mut self, is_winter: bool) {
        if std::mem::replace(&mut self.is_winter, is_winter) != is_winter {
            self.fill_rows();
        }
    }

    fn fill_rows(&mut self) {
        self.theirs.resize(MOST, None);
        self.theirs[LUMP as usize] = Some(Theirs { kind: Kind::Earth as u32, colour: [1.0; 3], cover: 0.3, radius: 0.55 });
        self.rows = vec![[-1.0, 1.0, 1.0, 0.0]; 2 * self.theirs.len()];
        for (number, (theirs, rows)) in self.theirs.iter().zip(self.rows.chunks_exact_mut(2)).enumerate() {
            let Some((theirs, shape)) = theirs.as_ref().and_then(|theirs| Some((theirs, self.shapes.get(theirs.kind as usize)?))) else { continue };
            let wide = (theirs.radius / shape[STEPS]).clamp(0.75, 1.35);
            let power = |mean: f32| power_for(mean / (wide * wide), shape);
            let first = (theirs.kind as usize * VARIANTS) as f32;
            if theirs.cover > 0.0 {
                let much = if self.is_winter && number != PICTURE as usize { [0.0, 0.8, 0.0, 0.45][theirs.kind as usize % KINDS.len()] } else { 0.0 };
                let [r, g, b]: [f32; 3] = std::array::from_fn(|k| theirs.colour[k] + ([0.74, 0.78, 0.84][k] - theirs.colour[k]) * much);
                rows[0] = [first, 1.0 / wide, power(theirs.cover), 0.0];
                rows[1] = [r, g, b, 1.0];
            } else {
                rows[0] = [first, 1.0 / wide, 1.0, 0.0];
                let [r, g, b] = theirs.colour.map(power);
                rows[1] = [r, g, b, 0.0];
            }
        }
    }

    /// Dust and earth that the game throws up are brown, whatever lies there. Out of snow comes snow; smoke is grey or black, and stays so.
    pub fn colour_of(&self, colour: [u8; 4]) -> [u8; 4] {
        let [r, g, b, a] = colour;
        let [x, y, z] = [r, g, b].map(|k| k as f32);
        if !self.is_winter || !self.is_chosen || x < 40.0 || z > 0.88 * x || y < 0.55 * x {
            return colour;
        }
        let bright = (0.3 * x + 0.59 * y + 0.11 * z).max(70.0);
        let much = ((0.88 * x - z) / (0.2 * x)).clamp(0.0, 1.0);
        let [r, g, b] = [(x, 1.02), (y, 1.07), (z, 1.14)].map(|(k, hue)| (k + ((0.45 * bright + 120.0) * hue - k) * much).min(255.0) as u8);
        [r, g, b, (a as f32 * (1.0 - 0.35 * much)) as u8]
    }

    /// Which picture a puff has: what effects.rs says, or one of ours
    pub fn look(&self, look: u32, puff: &Puff) -> u32 {
        let is_ours = self.is_on && puff.way <= ALPHA_TEST && self.rows.get(2 * puff.picture as usize).is_some_and(|row| row[0] >= 0.0);
        if !is_ours || (puff.way == ALPHA) != (self.rows[2 * puff.picture as usize + 1][3] > 0.0) {
            return look;
        }
        let chance = (puff.tremble as u32).wrapping_mul(0x9e37_79b1) >> 16;
        look | OWN | (chance % (4 * VARIANTS as u32)) << VARIANT
    }

    /// Dust has the colour of the ground from which it comes, and there is as much of it as that gives: none of sand flies over grass. What the rules give another colour, such as poison, keeps it, and so do clouds that are larger
    /// than wheels make: `off_ground`.
    pub fn dusty(&self, puff: &Puff, ground: Option<&Ground>) -> [u8; 4] {
        let [r, g, b, alpha] = puff.colour;
        let theirs = self
            .theirs
            .get(puff.picture as usize)
            .and_then(Option::as_ref)
            .filter(|theirs| theirs.kind == Kind::Dust as u32 || theirs.kind == Kind::Earth as u32);
        if puff.picture == LUMP {
            return puff.colour;
        }
        let is_brown = r >= g && g >= b && r as u32 >= b as u32 * 6 / 5;
        let (Some(theirs), Some(ground)) = (theirs.filter(|_| is_brown), ground) else { return self.colour_of(puff.colour) };
        let Some(Dust { colour, much: Some(much), .. }) = ground.dust_at(puff.place) else { return self.colour_of(puff.colour) };
        // Its picture has a colour too, which goes, and the light of an evening or a night colours it as it does the ground.
        let (hue, light) = (even(theirs.colour), even(ground.light()));
        off_ground([r, g, b, alpha], puff.size, std::array::from_fn(|k| colour[k] * light[k] / hue[k].max(0.3)), much)
    }

    pub fn is_there(&self) -> bool {
        self.texture != 0 && !self.rows.is_empty()
    }

    pub fn bind(&mut self, program: u32) {
        let [puffs, ours] = *self.places.entry(program).or_insert_with(|| ["puffs", "ours"].map(|name| gl::uniform(program, name)));
        gl::active_texture(gl::TEXTURE0 + UNIT);
        gl::bind_texture(gl::TEXTURE_2D_ARRAY, self.texture);
        gl::uniform1i(puffs, UNIT as i32);
        gl::uniform4fv(ours, &self.rows);
    }
}

/// A colour without its brightness
fn even(colour: [f32; 3]) -> [f32; 3] {
    let bright = (0.3 * colour[0] + 0.59 * colour[1] + 0.11 * colour[2]).max(0.01);
    colour.map(|k| k / bright)
}

/// From this size on a cloud is no longer all of the ground on which it lies, and from that on not at all: a tank is 20 long.
const DUG_UP: [f32; 2] = [20.0, 50.0];

/// The colour of dust and how much it covers, over ground that gives this colour and so `much`. A large cloud was dug up from below or comes out of a house: it stays as the rules have it, for a player has to see that somebody
/// comes out of the ground there.
fn off_ground(theirs: [u8; 4], size: f32, colour: [f32; 3], much: f32) -> [u8; 4] {
    let own = ((size - DUG_UP[0]) / (DUG_UP[1] - DUG_UP[0])).clamp(0.0, 1.0);
    let light = theirs[0] as f32 / SANDY;
    let mix = |ground: f32, theirs: u8| (ground + (theirs as f32 - ground) * own) as u8;
    let [r, g, b] = std::array::from_fn(|k| mix(colour[k] * 255.0 * light, theirs[k]));
    [r, g, b, mix(theirs[3] as f32 * much, theirs[3])]
}

/// To which power brightnesses from 0 to 1 have to be taken so that their mean is this
fn power_for(mean: f32, shape: &[f32; SHAPE]) -> f32 {
    let mean_at = |power: f32| (1..STEPS).map(|k| shape[k] * (k as f32 / (STEPS - 1) as f32).powf(power)).sum::<f32>();
    let (mut least, mut most) = (0.3f32, 7.0f32);
    for _ in 0..24 {
        let middle = (least * most).sqrt();
        if mean_at(middle) > mean { least = middle } else { most = middle }
    }
    least
}

pub const VERTEX_HEAD: &str = "
flat out float shines; // by night, and it adds light
#ifdef OWN
uniform vec4 ours[2 * 128];
flat out vec4 mine;
flat out vec4 hue;
flat out vec3 sunward;
flat out vec2 quarter;
#endif
";
pub const VERTEX: &str = "
  shines = (look >> 31) != 0u ? suns[6].w : 0.;
#ifdef OWN
  mine = vec4(-1.);
  hue = vec4(0.);
  if (((look >> 26) & 1u) != 0u) {
    int which = int(look & 65535u);
    mine = ours[2 * which];
    mine.x += float((look >> 27) & 3u);
    hue = ours[2 * which + 1];
  }
  vec3 sun = normalize(sunPlace.xyz);
  sunward = vec3(dot(sun, normalize(fromHalf)), dot(sun, normalize(from - to)), dot(sun, normalize(eye.xyz - from)));
  quarter = vec2[4](vec2(1., 0.), vec2(0., 1.), vec2(-1., 0.), vec2(0., -1.))[(look >> 29) & 3u];
  sunward.xy = vec2(dot(sunward.xy, quarter), dot(sunward.xy, vec2(-quarter.y, quarter.x)));
#endif
";
const PIXEL_HEAD: &str = "
flat in float shines;
#ifdef OWN
flat in vec4 mine;
flat in vec4 hue;
flat in vec3 sunward;
flat in vec2 quarter;
float hides = 0.;
uniform sampler2DArray puffs; // how much, where it looks to the side and up, how bright
vec4 ownAt(vec2 at) {
  vec2 to = vec2(at.x - .5, .5 - at.y) * mine.y;
  to = vec2(dot(to, quarter), dot(to, vec2(-quarter.y, quarter.x))) + .5;
  vec4 p = texture(puffs, vec3(to, mine.x));
  if (hue.w == 0.) {
    // Its folds hide some of what burns behind it, so that many puffs stay a body. Where it is hot it only shines, and many together go to white.
    hides = HIDES * p.g * (1. - smoothstep(.15, .7, p.r));
    return vec4(1.08 * pow(p.rrr, hue.rgb), 1.);
  }
  vec2 side = p.gb * 2. - 1.;
  float lit = .5 + .5 * dot(vec3(side, sqrt(max(0., 1. - dot(side, side)))), sunward);
  return vec4(hue.rgb * (.35 + .95 * lit) * (.72 + .56 * p.a), pow(p.r, mine.z));
}
#endif
";
pub const PIXEL: &str = "
#ifdef OWN
  if (mine.x >= 0.) c = ownAt(at) * colour;
  hides *= max(colour.r, max(colour.g, colour.b));
#endif
";
pub fn pixel_head() -> String {
    PIXEL_HEAD.replace("HIDES", HIDES)
}
/// Behind the colour of a point
pub fn pixel_end() -> String {
    PIXEL_END.replace("NIGHT", NIGHT)
}
const PIXEL_END: &str = "
#ifdef OWN
  pixel.a += hides;
#endif
#if defined(OWN) || defined(GLOWS)
  // By night fire has little blue, and where it is hot it hides what shines behind it: many flames together go from orange to yellow, where they were a white hole.
  if (shines > 0.) {
    float most = max(pixel.r, max(pixel.g, pixel.b));
    pixel.rgb *= mix(vec3(1.), vec3(1., .88, .5), smoothstep(-.02, .06, pixel.r - pixel.b));
    pixel.a = max(pixel.a, NIGHT * most * most);
  }
#endif
";

const _: () = assert!(Kind::Earth as usize == KINDS.len() - 1 && VARIANTS == 4);

#[cfg(test)]
mod tests {
    use super::off_ground;

    #[test]
    fn dust_of_wheels_is_of_the_ground_and_a_cloud_as_large_as_a_house_is_seen_on_grass_too() {
        let (brown, grass) = ([220, 148, 96, 200], [0.2, 0.25, 0.1]);
        let [r, g, _, cover] = off_ground(brown, 8.0, grass, 0.35);
        assert!(g > r && cover == 70);
        assert_eq!(off_ground(brown, 60.0, grass, 0.35), brown);
    }
}
