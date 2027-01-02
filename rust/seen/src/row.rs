//! What a player's machine is told of one thing: a row of whole numbers in small steps, and how a row is said by what has changed since one that both sides have.

use crate::bits::{Coded, Coder, NUMBER, oneOf, signed};
use crate::world::{M, NOBODY, World};

/// Half a unit of the map is about a point of the screen.
pub const PLACE: i32 = 2;
pub const TURN: i32 = 256;
/// From the way it looks to the way it goes
pub const DRIFT: i32 = 64;
/// How far up its guns look
pub const PITCH: i32 = 64;
const SPEED: i32 = 32;
const CLIMB: i32 = 8;
/// The bar over a thing has no more steps than this for those who are not on its side.
const BAR: f64 = 32.0;

/// Of what it wears: src/formats/traits.ts
pub const OUTFIT_BITS: u32 = 20;

/// The places in a row
#[allow(non_snake_case)]
pub mod F {
    pub const X: usize = 0;
    pub const Y: usize = 1;
    pub const HIGH: usize = 2;
    pub const ANGLE: usize = 3;
    pub const SPEED: usize = 4;
    /// From the way it looks to the way it goes. In a crowd they are not the same.
    pub const DRIFT: usize = 5;
    pub const CLIMB: usize = 6;
    pub const TURRET: usize = 7;
    pub const PITCH: usize = 8;
    pub const HEALTH: usize = 9;
    /// 128 bits
    pub const CONDITIONS: usize = 10;
    pub const MARKS: usize = 14;
    pub const LEVEL: usize = 15;
    pub const BUILT: usize = 16;
    pub const LOOK: usize = 17;
    pub const OWNER: usize = 18;
    /// From here on for its owner alone.
    pub const TASK: usize = 19;
    pub const LOAD: usize = 20;
    pub const PROGRESS: usize = 21;
    /// 1 + the name of whom it is in or on, or 0
    pub const HOLDER: usize = 22;
    /// For all who see it: by which it differs from others of its kind. It is another one only where its look is, and a shell has none.
    pub const OUTFIT: usize = 23;
}
pub const FIELDS: usize = 24;
pub type Row = [i32; FIELDS];
/// Those that change seldom. They are asked for with one question together.
const SELDOM: [usize; 5] = [F::MARKS, F::LEVEL, F::BUILT, F::LOOK, F::OWNER];
const OWN: [usize; 4] = [F::TASK, F::LOAD, F::PROGRESS, F::HOLDER];
/// Marks that somebody may know who is not on its side.
const OPEN: u16 = M::BUILDING | M::RIDES | M::DEAD | M::FOUND | M::SHOT | M::OFF;

/// Math.round
pub(crate) fn round(value: f64) -> i32 {
    (value + 0.5).floor() as i32
}
fn turnOf(radians: f32, steps: i32) -> i32 {
    round(radians as f64 / (2.0 * std::f64::consts::PI) * steps as f64).rem_euclid(steps)
}

/// The thing as this player may know it. `holder` is 1 + his name for that in which it is, or 0.
pub fn rowOf(world: &World, i: usize, player: u8, holder: i32) -> Row {
    let it = &world.things[i];
    let (isOwn, isMine) = (world.isAlly(player, it.owner), it.owner == player);
    // Who pretends to be on his side is told as those of his side are: by the steps of its health alone one would know it.
    let (seemsOwn, seemsMine) = (isOwn || world.isAlly(player, it.seemsOwner), !isOwn && it.seemsOwner == player);
    let mut to = [0; FIELDS];
    to[F::X] = round(it.x as f64 * PLACE as f64);
    to[F::Y] = round(it.y as f64 * PLACE as f64);
    to[F::HIGH] = round(it.high as f64);
    to[F::ANGLE] = turnOf(it.angle, TURN);
    to[F::SPEED] = round(it.speed as f64 * SPEED as f64);
    to[F::DRIFT] = if to[F::SPEED] == 0 { 0 } else { turnOf(it.drift, DRIFT) };
    to[F::CLIMB] = round(it.climb as f64 * CLIMB as f64);
    to[F::TURRET] = turnOf(it.turret, 256);
    to[F::PITCH] = turnOf(it.pitch, PITCH);
    to[F::HEALTH] = (it.health as f64 * if seemsOwn { 255.0 } else { BAR }).ceil() as i32;
    for (to, word) in to[F::CONDITIONS..].iter_mut().zip(if isOwn { it.conditions } else { it.seemsConditions }) {
        *to = word as i32
    }
    to[F::MARKS] = if isOwn { it.marks } else { it.marks & OPEN } as i32;
    to[F::LEVEL] = it.level as i32;
    to[F::BUILT] = it.built as i32;
    to[F::LOOK] = if isOwn { it.look } else { it.seemsLook } as i32;
    to[F::OWNER] = if isOwn { it.owner } else { it.seemsOwner } as i32;
    to[F::OUTFIT] = if it.marks & M::SHOT != 0 { 0 } else { (if isOwn { it.outfit } else { it.seemsOutfit }) as i32 };
    if isMine {
        to[F::TASK] = it.task as i32;
        to[F::LOAD] = it.load as i32;
        to[F::PROGRESS] = it.progress as i32;
        to[F::HOLDER] = holder
    } else if seemsMine {
        to[F::TASK] = it.seemsTask as i32;
        to[F::LOAD] = it.seemsLoad as i32
    }
    to
}

/// The cosines of a quarter turn in 64 steps, of 16384. Whole numbers, since both ends have to come to the same place, and no two browsers have to agree on a cosine.
#[rustfmt::skip]
const COSINES: [i32; 65] = [
  16384, 16379, 16364, 16340, 16305, 16261, 16207, 16143, 16069, 15986, 15893, 15791, 15679, 15557, 15426, 15286, 15137, 14978, 14811, 14635, 14449, 14256,
  14053, 13842, 13623, 13395, 13160, 12916, 12665, 12406, 12140, 11866, 11585, 11297, 11003, 10702, 10394, 10080, 9760, 9434, 9102, 8765, 8423, 8076,
  7723, 7366, 7005, 6639, 6270, 5897, 5520, 5139, 4756, 4370, 3981, 3590, 3196, 2801, 2404, 2006, 1606, 1205, 804, 402, 0,
];
const WHOLE: i32 = 16384;
fn cosine(turn: i32) -> i32 {
    let at = turn & 255;
    let half = if at > 128 { 256 - at } else { at } as usize;
    if half > 64 { -COSINES[128 - half] } else { COSINES[half] }
}

/// Where it will be `frames` later if it goes on as it goes: X, Y and HIGH.
pub fn ahead(row: &Row, frames: i32) -> [f64; 3] {
    let high = row[F::HIGH] as f64 + row[F::CLIMB] as f64 * frames as f64 / CLIMB as f64;
    let (x, y, speed) = (row[F::X] as f64, row[F::Y] as f64, row[F::SPEED]);
    if speed == 0 {
        return [x, y, high];
    }
    let turn = row[F::ANGLE] + row[F::DRIFT] * (TURN / DRIFT);
    let on = |turn| cosine(turn) as f64 * speed as f64 * frames as f64 * PLACE as f64 / (SPEED * WHOLE) as f64;
    [x + on(turn), y + on(turn - 64), high]
}

/// The places of the guesses. Whoever moves changes otherwise than whoever stands.
mod G {
    const fn n(n: usize) -> usize {
        16 + n * super::NUMBER
    }
    pub const LISTED: usize = 0;
    pub const KIND: usize = 4;
    pub const PLACE: usize = 12;
    pub const X: usize = 16;
    pub const Y: usize = n(1);
    pub const HIGH: usize = n(2);
    pub const HAS_HIGH: usize = n(3);
    pub const HAS_ANGLE: usize = n(3) + 2;
    pub const ANGLE: usize = n(3) + 4;
    pub const HAS_SPEED: usize = n(4) + 4;
    pub const SPEED: usize = n(4) + 6;
    pub const HAS_TURRET: usize = n(5) + 6;
    pub const TURRET: usize = n(5) + 8;
    pub const HAS_HEALTH: usize = n(6) + 8;
    pub const HEALTH: usize = n(6) + 10;
    pub const HAS_CONDITIONS: usize = n(7) + 10;
    pub const CONDITION: usize = n(7) + 12;
    pub const HAS_SELDOM: usize = n(7) + 140;
    pub const HAS_ONE: usize = n(7) + 142;
    pub const SELDOM: usize = n(7) + 152;
    pub const HAS_OWN: usize = n(12) + 152;
    pub const HAS_OWN_ONE: usize = n(12) + 154;
    pub const OWN: usize = n(12) + 160;
    pub const HAS_DRIFT: usize = n(16) + 160;
    pub const DRIFT: usize = n(16) + 162;
    pub const HAS_CLIMB: usize = n(17) + 162;
    pub const CLIMB: usize = n(17) + 164;
    pub const HAS_PITCH: usize = n(18) + 164;
    pub const PITCH: usize = n(18) + 166;
    pub const REST: usize = n(19) + 166;
}
/// Whoever says more than rows has the places from REST on.
pub(crate) use G::{KIND, LISTED, REST};

const EMPTY: Row = {
    let mut row = [0; FIELDS];
    row[F::OWNER] = NOBODY as i32;
    row
};

/// The number, as how far it is from one that both sides have
fn from<C: Coder>(c: &mut C, has: usize, at: usize, value: &mut i32, before: i32) -> Coded<()> {
    *value = before.wrapping_add(if c.bit(has, *value != before) { signed(c, at, value.wrapping_sub(before))? } else { 0 });
    Ok(())
}

/// `was` is what both sides have, None for somebody new, and `frames` how long ago that was. The row lies in `row` and comes to lie there. `player` is the one to whom it is said.
pub(crate) fn sayRow<C: Coder>(c: &mut C, row: &mut Row, was: Option<&Row>, frames: i32, player: u8, across: u32) -> Coded<()> {
    let (isNew, before) = (was.is_none(), was.unwrap_or(&EMPTY));
    let moves = (!isNew && before[F::SPEED] != 0) as usize;
    let goes = ahead(before, frames);
    if isNew {
        row[F::X] = place(c, row[F::X], across);
        row[F::Y] = place(c, row[F::Y], across)
    } else {
        let (x, y) = (round(goes[0]), round(goes[1]));
        let is = c.bit(G::PLACE + moves, row[F::X] != x || row[F::Y] != y);
        row[F::X] = x + if is { signed(c, G::X, row[F::X] - x)? } else { 0 };
        row[F::Y] = y + if is { signed(c, G::Y, row[F::Y] - y)? } else { 0 }
    }
    let high = round(goes[2]);
    let flies = (high != 0) as usize;
    from(c, G::HAS_HIGH + flies, G::HIGH, &mut row[F::HIGH], high)?;
    from(c, G::HAS_CLIMB + flies, G::CLIMB, &mut row[F::CLIMB], before[F::CLIMB])?;
    row[F::ANGLE] = around(c, G::HAS_ANGLE + moves, G::ANGLE, row[F::ANGLE], before[F::ANGLE], TURN)?;
    from(c, G::HAS_SPEED + moves, G::SPEED, &mut row[F::SPEED], before[F::SPEED])?;
    row[F::DRIFT] =
        if row[F::SPEED] == 0 { 0 } else { around(c, G::HAS_DRIFT + (before[F::DRIFT] != 0) as usize, G::DRIFT, row[F::DRIFT], before[F::DRIFT], DRIFT)? };
    row[F::TURRET] = around(c, G::HAS_TURRET + moves, G::TURRET, row[F::TURRET], before[F::TURRET], 256)?;
    row[F::PITCH] = around(c, G::HAS_PITCH + moves, G::PITCH, row[F::PITCH], before[F::PITCH], PITCH)?;
    from(c, G::HAS_HEALTH + moves, G::HEALTH, &mut row[F::HEALTH], before[F::HEALTH])?;
    sayConditions(c, row, before, moves);
    few(c, [G::HAS_SELDOM + isNew as usize, G::HAS_ONE, G::SELDOM], row, before, &SELDOM)?;
    if row[F::OWNER] == player as i32 {
        few(c, [G::HAS_OWN + moves, G::HAS_OWN_ONE, G::OWN], row, before, &OWN)?
    } else {
        OWN.iter().for_each(|field| row[*field] = 0)
    }
    row[F::OUTFIT] = if row[F::MARKS] & M::SHOT as i32 != 0 {
        0
    } else if isNew || row[F::LOOK] != before[F::LOOK] {
        c.plain(OUTFIT_BITS, row[F::OUTFIT] as u32) as i32
    } else {
        before[F::OUTFIT]
    };
    Ok(())
}
fn few<C: Coder>(c: &mut C, [has, one, at]: [usize; 3], row: &mut Row, before: &Row, fields: &[usize]) -> Coded<()> {
    let some = c.bit(has, fields.iter().any(|field| row[*field] != before[*field]));
    for (n, field) in fields.iter().enumerate() {
        if some { from(c, one + n, at + n * NUMBER, &mut row[*field], before[*field])? } else { row[*field] = before[*field] }
    }
    Ok(())
}

/// Planes come from outside the map: there is room for half of it on each side.
fn place<C: Coder>(c: &mut C, value: i32, across: u32) -> i32 {
    let half = 1 << (across - 1);
    c.plain(across + 1, (value + half).max(0).min(4 * half - 1) as u32) as i32 - half
}

fn around<C: Coder>(c: &mut C, has: usize, at: usize, value: i32, before: i32, steps: i32) -> Coded<i32> {
    if !c.bit(has, value != before) {
        return Ok(before);
    }
    let step = ((value - before + steps + steps / 2) % steps) - steps / 2;
    Ok((before.wrapping_add(signed(c, at, step)?).wrapping_add(steps)) % steps)
}

/// The numbers of the bits that have turned.
fn sayConditions<C: Coder>(c: &mut C, row: &mut Row, before: &Row, moves: usize) {
    let mut turned = [0u32; 4];
    for (n, turned) in turned.iter_mut().enumerate() {
        let field = F::CONDITIONS + n;
        *turned = if C::IS_READER { 0 } else { (row[field] ^ before[field]) as u32 };
        row[field] = before[field]
    }
    for _ in 0..=128 {
        let word = turned.iter().position(|bits| *bits != 0);
        if !c.bit(G::HAS_CONDITIONS + moves, word.is_some()) {
            return;
        }
        let number = word.map_or(0, |word| word as u32 * 32 + turned[word].trailing_zeros());
        let number = oneOf(c, G::CONDITION, 7, number);
        row[F::CONDITIONS + (number >> 5) as usize] ^= 1 << (number & 31);
        if let Some(word) = word {
            turned[word] &= turned[word] - 1
        }
    }
}
