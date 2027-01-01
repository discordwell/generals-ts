//! What the numbers in events, notes and facts of a letter mean. src/seen/kinds.ts says what stands in each of them, and test/seen.test.ts holds the two lists against each other.

#[allow(non_snake_case)]
pub mod KIND {
    pub const EFFECT: u8 = 0;
    pub const SOUND: u8 = 1;
    pub const SHOT: u8 = 2;
    pub const BURST: u8 = 3;
    pub const HIT: u8 = 4;
    pub const DIED: u8 = 5;
    pub const MESSAGE: u8 = 6;
    pub const EVA: u8 = 7;
    pub const FLOATING: u8 = 8;
    pub const LASER: u8 = 9;
    pub const STREAM: u8 = 10;
    pub const PARTICLES: u8 = 11;
    pub const PARTICLES_AT: u8 = 12;
    pub const LOOP: u8 = 13;
    pub const ANIMATION: u8 = 14;
    pub const FLASH: u8 = 15;
    pub const UPLINK: u8 = 16;
    pub const SMOKE: u8 = 17;
    pub const SMOKE_ENDS: u8 = 18;
    pub const DECAL: u8 = 19;
    pub const DECAL_MOVES: u8 = 20;
    pub const DECAL_ENDS: u8 = 21;
    pub const STRAFED: u8 = 22;
    pub const SCORCH: u8 = 23;
    pub const TINT: u8 = 24;
    pub const SELECTED: u8 = 25;
    pub const DESELECTED: u8 = 26;
    pub const OFFSET: u8 = 27;
    pub const HIDDEN: u8 = 28;
    pub const ONCE: u8 = 29;
    pub const GRID: u8 = 30;
    pub const RADAR: u8 = 31;
    pub const DONE: u8 = 32;
    pub const MISC_SOUND: u8 = 33;
    pub const HEALED: u8 = 34;
    pub const DETECTED: u8 = 35;
    pub const PING: u8 = 36;
    pub const ICON: u8 = 37;
    pub const SUB_OBJECTS: u8 = 38;
    pub const SCRIPT: u8 = 39;
    pub const WAVE: u8 = 40;
    pub const ANIMATION_AT: u8 = 41;
    pub const DEBRIS: u8 = 42;
    pub const FADE: u8 = 43;
    pub const ROPE: u8 = 44;
    pub const ROPES_FALL: u8 = 45;
    pub const SWAY: u8 = 47;
    pub const GUNS: u8 = 46;
}

#[allow(non_snake_case)]
pub mod NOTE {
    pub const STATE: u8 = 0;
    pub const PRODUCTION: u8 = 1;
    pub const POWERS: u8 = 2;
    pub const WEAPONS: u8 = 3;
    pub const PLAYER: u8 = 4;
    pub const SCIENCES: u8 = 5;
    pub const CLOCKS: u8 = 6;
    pub const WHO: u8 = 7;
    pub const SCORE: u8 = 8;
    pub const SEEMS: u8 = 9;
    pub const DISGUISE: u8 = 10;
    pub const NAME: u8 = 11;
    pub const PARKING: u8 = 12;
    pub const BOXES: u8 = 13;
    pub const HOLE: u8 = 14;
    pub const OTHER: u8 = 15;
}

#[allow(non_snake_case)]
pub mod FACT {
    pub const MONEY: usize = 0;
    pub const PRODUCTION: usize = 1;
    pub const CONSUMPTION: usize = 2;
    pub const SKILL: usize = 3;
    pub const SCIENCE: usize = 4;
    pub const RANK: usize = 5;
}

/// Their number is for a text.
pub const NAMED: [u8; 16] = [
    KIND::EFFECT,
    KIND::SOUND,
    KIND::SHOT,
    KIND::BURST,
    KIND::MESSAGE,
    KIND::FLOATING,
    KIND::LASER,
    KIND::PARTICLES,
    KIND::PARTICLES_AT,
    KIND::LOOP,
    KIND::SMOKE,
    KIND::DECAL,
    KIND::STRAFED,
    KIND::ONCE,
    KIND::MISC_SOUND,
    KIND::ICON,
];

/// How many bytes a text has, and its bytes, four in a word
pub fn wordsOf(text: &[u8]) -> Vec<i32> {
    let words = text.chunks(4).map(|four| four.iter().rev().fold(0, |word, byte| word << 8 | *byte as i32));
    std::iter::once(text.len() as i32).chain(words).collect()
}
pub fn textOf(words: &[i32]) -> Vec<u8> {
    let Some((long, words)) = words.split_first() else { return Vec::new() };
    let mut text: Vec<u8> = words.iter().flat_map(|word| word.to_le_bytes()).collect();
    text.truncate(*long as usize);
    text
}
