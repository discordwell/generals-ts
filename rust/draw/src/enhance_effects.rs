//! "Upscaled", pictures: puffs of smoke, fire, dust and flying earth that we have drawn ourselves (rust/paint/src/puff.rs) in the place of the game's. What burns where, how large, how fast and in which colour the game's rules
//! say, as before. Ours covers as much as the player's own picture does, is as bright and as wide, and smoke has its light from where the sun stands.

use std::collections::BTreeMap;

use paint::field::smooth;
use paint::puff::{KINDS, Kind, VARIANTS};

use crate::effects::{ADD, ALPHA, ALPHA_TEST, Puff};
use crate::enhance_ground::Dust;
use crate::enhance_powder::PICTURE;
use crate::gl;
use crate::ground::Ground;

/// Bits of `Quad::look`: it is one of ours; then, where a picture of the game says how long it is, which of the variants, and by how many quarters it is turned
pub const OWN: u32 = 1 << 30;
const VARIANT: u32 = 26;

/// As many pictures as the shader has room for
const MOST: usize = 128;
/// The last of them is none of the game's: a lump of earth.
pub const LUMP: u16 = MOST as u16 - 1;
const UNIT: u32 = 9;
/// How much of what is behind it a fold of fire hides
const HIDES: &str = ".55";
/// By night: how much of what shines behind it something hides that is as bright as it can be
const NIGHT: &str = ".6";
/// Where flames over each other have so much light together in the picture of the game they hide half as much of what is behind them, and ever less the more there is. 1 is as bright as white.
const THICK: f32 = 3.0;
/// By night an atom bomb blinds, and nothing else does: there is a flash as wide as this, from where on it counts to where it does all, and beside it so much light of flames over each other.
pub const FLASH: [f32; 2] = [350.0, 450.0];
const BLINDS: [f32; 2] = [0.5, 1.5];
/// How red the dust of the game is, which has the colour of sand everywhere
const SANDY: f32 = 225.0;
/// So solid is a picture whose cloud was cut out with a hard edge, as if of cotton wool. The soft ones are well below it.
const CUT_OUT: f32 = 0.9;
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
    /// The share of it that is solid: 1 if each point covers all or nothing, less the more of it is thin. 0 for who does not ask
    solid: f32,
}
impl crate::format::Plain for Theirs {}

/// How many points of a kind are so bright, as parts of all, and how far they lie from the middle
pub const SHAPE: usize = STEPS + 1;

#[derive(Default)]
pub struct Puffs {
    theirs: Vec<Option<Theirs>>,
    texture: u32,
    shapes: Vec<[f32; SHAPE]>,
    /// Two for each picture: the first layer or -1, how much smaller it is laid on, the power for what it covers, and what makes the game's picture as bright as white if it makes clouds, below 0 if it is `CUT_OUT`; the powers
    /// for three colours and 0, or its colour and how much firmer it is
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
        self.set(number, theirs);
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
            self.set(number as usize, Theirs { kind: kind as u32, colour, cover, radius, solid: 0.0 });
        }
    }

    pub fn set_winter(&mut self, is_winter: bool) {
        if std::mem::replace(&mut self.is_winter, is_winter) != is_winter {
            self.fill_rows();
        }
    }

    fn set(&mut self, number: usize, theirs: Theirs) {
        self.theirs.resize(MOST, None);
        self.theirs[number] = Some(theirs);
        if self.rows.is_empty() { self.fill_rows() } else { self.fill_row(number) }
    }

    fn fill_rows(&mut self) {
        self.theirs.resize(MOST, None);
        self.theirs[LUMP as usize] = Some(Theirs { kind: Kind::Earth as u32, colour: [1.0; 3], cover: 0.3, radius: 0.55, solid: 0.0 });
        self.rows = vec![[-1.0, 1.0, 1.0, 0.0]; 2 * MOST];
        (0..MOST).for_each(|number| self.fill_row(number));
    }

    fn fill_row(&mut self, number: usize) {
        let Some((theirs, shape)) = self.theirs[number].and_then(|theirs| Some((theirs, self.shapes.get(theirs.kind as usize)?))) else { return };
        let covers = theirs.cover > 0.0;
        let most = if covers { theirs.cover } else { theirs.colour.into_iter().fold(0.0, f32::max) };
        let mut wide = (theirs.radius / shape[STEPS]).clamp(0.75, 1.35);
        // A picture that is bright nearly everywhere takes more room in place of more heat: ours would be a flat disc without folds.
        while wide < 1.6 && power_for(most / (wide * wide), shape) < 0.8 {
            wide *= 1.05;
        }
        let first = (theirs.kind as usize * VARIANTS) as f32;
        let rows = if covers {
            let much = if self.is_winter && number != PICTURE as usize { [0.0, 0.8, 0.0, 0.45][theirs.kind as usize % KINDS.len()] } else { 0.0 };
            let [r, g, b]: [f32; 3] = std::array::from_fn(|k| theirs.colour[k] + ([0.74, 0.78, 0.84][k] - theirs.colour[k]).max(0.0) * much);
            let solid = if theirs.kind == Kind::Earth as u32 { 0.0 } else { theirs.solid };
            let [power, firm] = body_for(theirs.cover / (wide * wide), solid, shape);
            let light = if solid > 0.0 { 1.0 / bright(theirs.colour).max(0.05) } else { 0.0 };
            [[first, 1.0 / wide, power, if solid > CUT_OUT { -light } else { light }], [r, g, b, firm]]
        } else {
            let [r, g, b] = theirs.colour.map(|mean| power_for(mean / (wide * wide), shape));
            [[first, 1.0 / wide, 1.0, 0.0], [r, g, b, 0.0]]
        };
        self.rows[2 * number..2 * number + 2].copy_from_slice(&rows);
    }

    /// Dust and earth that the game throws up are brown, whatever lies there. Out of snow comes snow; smoke is grey or black, poison is green, and both stay so.
    pub fn colour_of(&self, colour: [u8; 4]) -> [u8; 4] {
        let [r, g, b, a] = colour;
        let [x, y, z] = [r, g, b].map(|k| k as f32);
        if !self.is_winter || !self.is_chosen || x < 40.0 || z > 0.88 * x || y < 0.55 * x || y > 1.05 * x {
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
        look & !(15 << VARIANT) | OWN | (chance % (4 * VARIANTS as u32)) << VARIANT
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

    /// How bright a flame of ours is over all of its picture, or 0 for all else
    pub fn flame(&self, puff: &Puff, colour: [u8; 4]) -> f32 {
        if !self.is_on || puff.way != ADD {
            return 0.0;
        }
        let theirs = self.theirs.get(puff.picture as usize).copied().flatten().filter(|theirs| theirs.cover == 0.0);
        let Some(theirs) = theirs else { return 0.0 };
        (0..3).map(|k| theirs.colour[k] * colour[k] as f32).sum::<f32>() / (3.0 * 255.0)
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

/// How much light of flames lies over each other in each place of the picture. In the game it adds up, and a large fire or the ball of an atom bomb is white in the middle. Ours hide what is behind them, or none of their
/// folds would be seen, and a hundred together were a heap of brown lumps: so the more there are, the less they hide. Each flame stands in the grid whose cells are about half as wide as it is.
#[derive(Default)]
pub struct Blaze {
    grids: Vec<f32>,
    /// A bit for each grid in which there is a flame
    used: u32,
    /// How bright the widest flash in the picture is, from 0 to 1
    flash: f32,
    /// How much it blinds where it does most
    pub blinds: f32,
}

/// Cells on a side of the finest grid, and how many there are. Each of the others has half of the cells of the one before.
const CELLS: usize = 128;
const GRIDS: usize = 6;
/// The edge of the grids, where that of the picture is 1
const SPAN: f32 = 1.5;
/// What a flame gives to its own place by `around`, on average
const OWN_PLACE: f32 = 0.3;

impl Blaze {
    /// `flames`: where each one is in the picture, from -1 to 1, how large half a side of it is, and how bright it is over all of its picture
    pub fn lay(&mut self, flames: impl Iterator<Item = ([f32; 3], f32)>) {
        self.grids.resize(GRIDS * CELLS * CELLS, 0.0);
        for (_, cells) in self.grids.chunks_exact_mut(CELLS * CELLS).enumerate().filter(|(grid, _)| self.used >> grid & 1 != 0) {
            cells.fill(0.0);
        }
        self.used = 0;
        for ([x, y, half], light) in flames.filter(|([x, y, _], _)| x.abs().max(y.abs()) < SPAN) {
            // So many cells of the finest grid it is wide.
            let wide = half * CELLS as f32 / SPAN;
            let grid = ((wide.max(2.0) as u32).ilog2() as usize - 1).min(GRIDS - 1);
            self.used |= 1 << grid;
            let light = light * wide.min(1.0).powi(2) / OWN_PLACE;
            around(grid, [x, y], |at, part| self.grids[at] += light * part);
        }
    }

    /// Each thing that shines: where it is in the picture, how wide in the world, and its colour
    pub fn flash(&mut self, lights: impl Iterator<Item = ([f32; 2], f32, [u8; 4])>) {
        (self.flash, self.blinds) = (0.0, 0.0);
        for (place, size, [r, g, b, _]) in lights {
            let flash = smooth(FLASH[0], FLASH[1], size) * (r.max(g).max(b) as f32 / 160.0).min(1.0);
            self.flash = self.flash.max(flash);
            self.blinds = self.blinds.max(flash * smooth(BLINDS[0], BLINDS[1], self.at(place)));
        }
    }

    fn at(&self, place: [f32; 2]) -> f32 {
        let mut sum = 0.0;
        for grid in (0..GRIDS).filter(|grid| self.used >> grid & 1 != 0) {
            around(grid, place, |at, part| sum += self.grids[at] * part);
        }
        sum
    }

    /// What something that shines is told of this place, as its opacity: from 255 down to 128 a flame hides less and less of what is behind it, the more light lies over each other there, and from there down to 0 it goes from a fire to
    /// what blinds.
    pub fn told(&self, place: [f32; 2]) -> u8 {
        let light = self.at(place);
        let hides = 1.0 / (1.0 + (light / THICK).powf(1.5));
        let blinds = self.flash * smooth(BLINDS[0], BLINDS[1], light);
        (127.0 * hides + 128.0 * (1.0 - blinds)) as u8
    }
}

/// The nine cells of a grid around a place, and how near it is to each. Who moves from cell to cell changes nothing suddenly.
fn around(grid: usize, place: [f32; 2], mut each: impl FnMut(usize, f32)) {
    let side = (CELLS >> grid) as f32;
    let [(column, across), (row, up)] = place.map(|k| {
        let k = ((k / SPAN * 0.5 + 0.5) * side).clamp(1.0, side - 1.001);
        let part = k.fract();
        (k as usize - 1, [0.5 * (1.0 - part) * (1.0 - part), 0.5 + part - part * part, 0.5 * part * part])
    });
    let first = (grid * CELLS + row) * CELLS + column;
    for (i, up) in up.into_iter().enumerate() {
        for (k, across) in across.into_iter().enumerate() {
            each(first + i * CELLS + k, across * up);
        }
    }
}

fn bright([r, g, b]: [f32; 3]) -> f32 {
    0.3 * r + 0.59 * g + 0.11 * b
}
/// A colour without its brightness
fn even(colour: [f32; 3]) -> [f32; 3] {
    let bright = bright(colour).max(0.01);
    colour.map(|k| k / bright)
}

/// From this size on a cloud is no longer all of the ground on which it lies, and from that on not at all: a tank is 20 long.
const DUG_UP: [f32; 2] = [20.0, 50.0];

/// How bright it is at least, beside what the rules say
const POWDER: f32 = 0.8;

/// The colour of dust and how much it covers, over ground that gives this colour and so `much`. A large cloud was dug up from below or comes out of a house: it stays as the rules have it, for a player has to see that somebody
/// comes out of the ground there.
fn off_ground(theirs: [u8; 4], size: f32, colour: [f32; 3], much: f32) -> [u8; 4] {
    let own = ((size - DUG_UP[0]) / (DUG_UP[1] - DUG_UP[0])).clamp(0.0, 1.0);
    // Dry powder is no darker than the rules have it, or that of dark ground would be soot.
    let least = bright(std::array::from_fn(|k| theirs[k] as f32 / 255.0)) * POWDER / bright(colour).max(0.01);
    let light = least.max(theirs[0] as f32 / SANDY);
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

/// The power and how much firmer it has to be for what covers to have this mean and to be as solid: `min(1, firm * points ^ power)`. A cloud of the game is mostly a thick ball with a thin rim, and a few of them one behind the other
/// hide all that is behind them. One that is thin all over never does, however many there are.
fn body_for(mean: f32, solid: f32, shape: &[f32; SHAPE]) -> [f32; 2] {
    let soft = power_for(mean, shape);
    // How solid it gets with this power, and how much firmer it is then
    let with = |power: f32| {
        let points: [f32; STEPS] = std::array::from_fn(|k| (k as f32 / (STEPS - 1) as f32).powf(power));
        let sum = |firm: f32, of: fn(f32) -> f32| (1..STEPS).map(|k| shape[k] * of((firm * points[k]).min(1.0))).sum::<f32>();
        let firm = halve([1.0, 400.0], |firm| sum(firm, |k| k) < mean);
        [sum(firm, |k| k * k) / sum(firm, |k| k).max(1e-6), firm]
    };
    if with(soft)[0] >= solid {
        return [soft, 1.0];
    }
    let power = halve([soft, MOST_POWER.max(soft)], |power| with(power)[0] < solid);
    [power, with(power)[1]]
}
/// With more it has an edge like cut paper.
const MOST_POWER: f32 = 5.0;

/// Where between these two something ends to be so
fn halve([mut least, mut most]: [f32; 2], is_so: impl Fn(f32) -> bool) -> f32 {
    for _ in 0..14 {
        let middle = (least * most).sqrt();
        if is_so(middle) { least = middle } else { most = middle }
    }
    least
}

pub const VERTEX_HEAD: &str = "
flat out float burns; // by night
#ifdef OWN
uniform vec4 ours[2 * 128];
flat out vec4 mine;
flat out vec4 hue;
flat out vec3 sunward;
flat out vec2 quarter;
flat out float large;
#endif
";
/// Ours is as wide as the picture of the game lies in its square, and some are wider than that: then the square grows, or it would cut their edges off.
pub const VERTEX_WIDE: &str = "
#ifdef OWN
  mine = vec4(-1.);
  hue = vec4(0.);
  large = 0.;
  if (((look >> 30) & 1u) != 0u) {
    int which = int(look & 65535u);
    mine = ours[2 * which];
    mine.x += float((look >> 26) & 3u);
    hue = ours[2 * which + 1];
    large = mine.w == 0. ? 0. : smoothstep(1., 1.5, length(fromHalf) / (mine.w < 0. ? 3. : 12.));
    if (large < 1.) {
      float wide = max(1. / mine.y, 1.);
      vec3 middle = .5 * (from + to);
      place = middle + wide * (place - middle);
      at = .5 + wide * (at - .5);
    }
  }
#endif
";
pub const VERTEX: &str = "
  burns = (look >> 31) != 0u ? suns[6].w : 0.;
#ifdef OWN
  // A glow that is no flame, such as the flare on a hull, shows no edge at what stands behind it, and would lose its bright heart to it.
  if (mine.x < 0. && (look >> 31) != 0u) depth = min(depth, clamp(.1 * length(fromHalf), 1., 8.));
  burns *= min(2. * first.a, 1.); // Blaze::told
  vec3 sun = normalize(sunPlace.xyz);
  sunward = vec3(dot(sun, normalize(fromHalf)), dot(sun, normalize(from - to)), dot(sun, normalize(eye.xyz - from)));
  quarter = vec2[4](vec2(1., 0.), vec2(0., 1.), vec2(-1., 0.), vec2(0., -1.))[(look >> 28) & 3u];
  sunward.xy = vec2(dot(sunward.xy, quarter), dot(sunward.xy, vec2(-quarter.y, quarter.x)));
#endif
";
const PIXEL_HEAD: &str = "
flat in float burns;
#ifdef OWN
flat in vec4 mine;
flat in vec4 hue;
flat in vec3 sunward;
flat in vec2 quarter;
flat in float large;
float hides = 0.;
uniform sampler2DArray puffs; // how much, where it looks to the side and up, how bright
// A large cloud has the shape of the game's, and the light and dark that are painted in it. Ours are the lumps on it, and that the sun shines on them.
vec3 lumpsAt(vec2 to) { return vec3(.6 * to + .37 * mod(mine.x, 4.), BILLOWS); }
vec4 cloudAt(vec2 to, vec4 theirs, vec4 p) {
  vec2 ball = 2. * to, side = .6 * ball + .5 * (2. * p.gb - 1.);
  side /= max(1., 1.02 * length(side));
  float lit = .5 + .5 * dot(vec3(side, sqrt(1. - dot(side, side))), sunward), through = .36 * (.4 - sunward.z);
  float light = (.5 + .7 * lit + through) * (.76 + .48 * p.a);
  // The lumps tear its rim. Its middle and they reach farther into the ground than the rim and the hollows, so it does not end there along a line.
  float cover = max(abs(ball.x), abs(ball.y)) < 1. ? clamp(theirs.a + 4. * theirs.a * (1. - theirs.a) * (p.r - .5), 0., 1.) : 0.;
  hollow = large * clamp(1. - .7 * sqrt(max(1. - dot(ball, ball), 0.)) - .6 * p.r, 0., .7);
  return vec4(hue.rgb * dot(theirs.rgb, vec3(.3, .59, .11)) * abs(mine.w) * light, cover);
}
vec4 ownAt(vec2 at, vec4 theirs) {
  vec2 to = vec2(at.x - .5, .5 - at.y);
  to = vec2(dot(to, quarter), dot(to, vec2(-quarter.y, quarter.x)));
  bool isCloud = large == 1.;
  vec4 p = texture(puffs, isCloud ? lumpsAt(to) : vec3(clamp(to * mine.y + .5, 0., 1.), mine.x));
  if (isCloud) return cloudAt(to, theirs, p);
  if (hue.w == 0.) {
    // Its folds hide some of what burns behind it, so that many puffs stay a body. Where it is hot it only shines, and many together go to white.
    hides = HIDES * p.g * (1. - smoothstep(.15, .7, p.r));
    return vec4(1.08 * pow(p.rrr, hue.rgb), 1.);
  }
  vec2 side = p.gb * 2. - 1.;
  float lit = .5 + .5 * dot(vec3(side, sqrt(max(0., 1. - dot(side, side)))), sunward);
  // As a whole it is as bright as the rules say, from wherever one looks: with the sun before the camera it lets light through.
  float through = .36 * (.4 - sunward.z);
  float shade = (.35 + .95 * lit + through) * (.72 + .56 * p.a);
  // White clouds throw the light to and fro in themselves: their hollows are bright too.
  shade = mix(shade, 1.08, .5 * smoothstep(.45, .85, dot(hue.rgb * colour.rgb, vec3(.3, .59, .11))));
  vec4 small = vec4(hue.rgb * shade, min(hue.w * pow(p.r, mine.z), 1.));
  return large > 0. ? mix(small, cloudAt(to, theirs, texture(puffs, lumpsAt(to))), large) : small;
}
#endif
";
pub const PIXEL: &str = "
#ifdef OWN
  if (mine.x >= 0.) c = ownAt(at, theirs) * colour;
  hides *= max(colour.r, max(colour.g, colour.b)) * max(2. * colour.a - 1., 0.);
#endif
";
pub fn pixel_head() -> String {
    PIXEL_HEAD.replace("HIDES", HIDES).replace("BILLOWS", &format!("{}.", KINDS.len() * VARIANTS))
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
  if (burns > 0.) {
    float most = max(pixel.r, max(pixel.g, pixel.b));
    pixel.rgb *= mix(vec3(1.), vec3(1., .88, .5), burns * smoothstep(-.02, .06, pixel.r - pixel.b));
    pixel.a = max(pixel.a, burns * NIGHT * most * most);
  }
#endif
";

const _: () = assert!(Kind::Earth as usize == KINDS.len() - 1 && VARIANTS == 4);

#[cfg(test)]
mod tests {
    use paint::puff::puff;

    use super::{Blaze, KINDS, Kind, LUMP, Puffs, SHAPE, STEPS, Theirs, body_for, off_ground};

    #[test]
    fn many_flames_over_each_other_shine_through_and_a_single_one_has_folds() {
        let told = |count: usize, half: f32, x: f32, flash: f32| {
            let mut blaze = Blaze::default();
            blaze.lay(vec![([0.0, 0.1, half], 0.3); count].into_iter());
            blaze.flash([([0.0, 0.1], 40.0, [255; 4]), ([0.0, 0.1], flash, [200; 4])].into_iter());
            blaze.told([x, 0.1])
        };
        // Of whatever size they are, and however near one looks at them
        for half in [0.01, 0.1, 0.9] {
            assert!(told(1, half, 0.0, 40.0) > 245 && told(3, half, 0.0, 40.0) > 200);
            assert!((128..=175).contains(&told(25, half, 0.0, 40.0)) && (128..=130).contains(&told(200, half, 0.0, 40.0)));
            // By night the fires of a battle stay orange, and the ball of an atom bomb does not.
            assert!(told(1, half, 0.0, 500.0) > 200 && told(200, half, 0.0, 500.0) < 3);
        }
        assert!(told(200, 0.05, 0.8, 500.0) > 250);
    }

    #[test]
    fn a_picture_that_is_bright_all_over_is_no_flat_disc() {
        let mut shape = [0.0; SHAPE];
        let points = puff(Kind::Fire, 0, 64);
        points.iter().for_each(|point| shape[point[0] as usize] += 1.0 / points.len() as f32);
        shape[STEPS] = 0.43;
        let mut puffs = Puffs { shapes: vec![shape; KINDS.len()], ..Puffs::default() };
        let theirs = Theirs { kind: Kind::Fire as u32, colour: [0.39, 0.29, 0.13], cover: 0.0, radius: 0.55, solid: 0.0 };
        puffs.tell(3, crate::format::words(&[theirs]));
        let ([_, narrow, ..], [red, ..]) = (puffs.rows[6], puffs.rows[7]);
        assert!(red > 0.7 && narrow > 0.6, "{red} {narrow}");
    }

    #[test]
    fn a_cloud_is_as_solid_as_that_of_the_game_and_covers_as_much() {
        let mut shape = [0.0; SHAPE];
        let points = puff(Kind::Dust, 0, 64);
        points.iter().for_each(|point| shape[point[0] as usize] += 1.0 / points.len() as f32);
        let all =
            |[power, firm]: [f32; 2], of: fn(f32) -> f32| (1..STEPS).map(|k| shape[k] * of((firm * (k as f32 / 255.0).powf(power)).min(1.0))).sum::<f32>();
        let thin = body_for(0.3, 0.0, &shape);
        let thick = body_for(0.3, 0.85, &shape);
        for body in [thin, thick] {
            assert!((all(body, |k| k) - 0.3).abs() < 0.01, "{body:?}");
        }
        let solid = |body| all(body, |k| k * k) / all(body, |k| k);
        assert!(thin[1] == 1.0 && solid(thick) > 0.84 && solid(thin) < 0.8);
    }

    #[test]
    fn a_large_cloud_has_the_light_of_the_game_s_picture_and_what_has_no_picture_there_has_none() {
        let mut puffs = Puffs { shapes: vec![[1.0 / SHAPE as f32; SHAPE]; KINDS.len()], ..Puffs::default() };
        let theirs = |solid: f32| Theirs { kind: Kind::Dust as u32, colour: [0.5; 3], cover: 0.3, radius: 0.5, solid };
        let light = [0.94, 0.7].map(|solid| {
            puffs.tell(3, crate::format::words(&[theirs(solid)]));
            puffs.rows[6][3]
        });
        puffs.add(4, Kind::Dust, [0.5; 3], [0.3, 0.5]);
        assert!((light[0] + 2.0).abs() < 1e-3 && (light[1] - 2.0).abs() < 1e-3, "{light:?}");
        assert!([4, LUMP as usize].map(|number| puffs.rows[2 * number][3]) == [0.0; 2]);
    }

    #[test]
    fn the_smoke_of_poison_stays_green_on_snow() {
        let puffs = Puffs { is_winter: true, is_chosen: true, ..Puffs::default() };
        let (poison, dust) = ([80, 127, 20, 200], [186, 168, 112, 200]);
        assert!(puffs.colour_of(poison) == poison && puffs.colour_of(dust) != dust);
    }

    #[test]
    fn dust_of_wheels_is_of_the_ground_and_a_cloud_as_large_as_a_house_is_seen_on_grass_too() {
        let (brown, grass) = ([220, 148, 96, 200], [0.2, 0.25, 0.1]);
        let [r, g, _, cover] = off_ground(brown, 8.0, grass, 0.35);
        assert!(g > r && cover == 70);
        // Out of dark earth comes no soot: what a motorcycle threw up was black against the sky.
        assert!(g > 110, "{g}");
        assert_eq!(off_ground(brown, 60.0, grass, 0.35), brown);
    }
}
