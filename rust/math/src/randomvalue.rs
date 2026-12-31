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

// Translated to Rust and changed: RandomValue.cpp and RandomValue.h, LogicRandomValue.h, ClientRandomValue.h, AudioRandomValue.h.

use crate::crc::CRC;

/** 2 to the power of -32: powf(2, 8 * sizeof(UnsignedInt)) as a float less 1 is the same again. */
pub(crate) const theMultFactor: f32 = 1.0 / 4294967296.0;

/**
 * Where a rule gets its random numbers. In the exact order all rules ask the one stream of the game (`Seed`), in the fast order each unit has its own (`UnitRandom`).
 * A rule asks for GameLogicRandomValue and does not know which.
 */
pub trait RandomStream {
    /** The next number, any of the 2 to the power of 32. */
    fn randomValue(&mut self) -> u32;

    /** From `lo` to `hi`, both included. With bounds the wrong way round delta is a large number and the result can be any. Equal bounds take a number, and only the whole range does not. */
    #[inline]
    fn int(&mut self, lo: i32, hi: i32) -> i32 {
        let delta = hi.wrapping_sub(lo).wrapping_add(1) as u32;
        if delta == 0 {
            return hi;
        }
        (self.randomValue() % delta).wrapping_add(lo as u32) as i32
    }

    /** From `lo` to `hi`. Without a distance between them no number is taken. */
    #[inline]
    fn real(&mut self, lo: f32, hi: f32) -> f32 {
        let delta = hi - lo;
        if delta <= 0.0 {
            return hi;
        }
        self.randomValue() as f32 * theMultFactor * delta + lo
    }
}

/** The state of one of the original's generators: add with carry. */
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Seed {
    pub words: [u32; 6],
    /** How many numbers it has given since the program began. The judge's dump says it for each frame, as TheJudgeLogicDraws and TheJudgeClientDraws do in the TypeScript. */
    pub draws: u32,
}

impl Default for Seed {
    /** Initial seed values. */
    fn default() -> Seed {
        Seed { words: [0xf22d0e56, 0x883126e9, 0xc624dd2f, 0x702c49c, 0x9e353f7d, 0x6fdf3b64], draws: 0 }
    }
}

impl Seed {
    pub fn new(SEED: u32) -> Seed {
        let mut seed = Seed::default();
        seed.seedRandom(SEED);
        seed
    }
    pub fn seedRandom(&mut self, SEED: u32) {
        self.words = Seed::default().words.map(|initial| initial.wrapping_add(SEED));
    }
}

impl RandomStream for Seed {
    /**
     * Add with carry, five times. The C++ has a macro for it, ADC(SUM, A, B, C): SUM = A + B + C; C = SUM < A || SUM < B.
     * From the second time on SUM and A are the same variable, so only B is compared: that loses the carry where B is the largest number and C is 1.
     */
    #[inline]
    fn randomValue(&mut self) -> u32 {
        self.draws = self.draws.wrapping_add(1);
        let seed = &mut self.words;
        let (mut ax, mut c) = seed[5].overflowing_add(seed[4]);
        seed[4] = ax;
        for i in (0..4).rev() {
            ax = ax.wrapping_add(seed[i]).wrapping_add(c as u32);
            c = ax < seed[i];
            seed[i] = ax;
        }

        // Increment seed array, bubbling up the carries
        for i in (0..6).rev() {
            seed[i] = seed[i].wrapping_add(1);
            if seed[i] != 0 {
                break;
            }
        }
        // The result has the last carry too.
        self.words[0]
    }
}

/**
 * The generators of a game. It is necessary to separate the GameClient and GameLogic usage of random values to ensure that the GameLogic remains
 * deterministic, regardless of the effects displayed on the GameClient.
 */
#[derive(Clone, Debug, Default)]
pub struct RandomValue {
    pub theGameClientSeed: Seed,
    pub theGameAudioSeed: Seed,
    pub theGameLogicBaseSeed: u32,
    pub theGameLogicSeed: Seed,
}

impl RandomValue {
    /** Get the seed (used for replays) */
    pub fn GetGameLogicRandomSeed(&self) -> u32 {
        self.theGameLogicBaseSeed
    }

    /** Get the seed (used for CRCs) */
    pub fn GetGameLogicRandomSeedCRC(&self) -> u32 {
        crcOf(&self.theGameLogicSeed)
    }

    /** The C++ has a second one, called once when the program starts: this one with time(NULL) as the seed. */
    pub fn InitRandom(&mut self, seed: u32) {
        self.theGameAudioSeed.seedRandom(seed);
        self.theGameClientSeed.seedRandom(seed);
        self.InitGameLogicRandom(seed);
    }

    /** Set the GameLogic seed to a known value at game start */
    pub fn InitGameLogicRandom(&mut self, seed: u32) {
        self.theGameLogicSeed.seedRandom(seed);
        self.theGameLogicBaseSeed = seed;
    }

    pub fn GameLogicRandomValue(&mut self, lo: i32, hi: i32) -> i32 {
        self.theGameLogicSeed.int(lo, hi)
    }
    pub fn GameClientRandomValue(&mut self, lo: i32, hi: i32) -> i32 {
        self.theGameClientSeed.int(lo, hi)
    }
    pub fn GameAudioRandomValue(&mut self, lo: i32, hi: i32) -> i32 {
        self.theGameAudioSeed.int(lo, hi)
    }
    pub fn GameLogicRandomValueReal(&mut self, lo: f32, hi: f32) -> f32 {
        self.theGameLogicSeed.real(lo, hi)
    }
    pub fn GameClientRandomValueReal(&mut self, lo: f32, hi: f32) -> f32 {
        self.theGameClientSeed.real(lo, hi)
    }
    pub fn GameAudioRandomValueReal(&mut self, lo: f32, hi: f32) -> f32 {
        self.theGameAudioSeed.real(lo, hi)
    }
}

/**
 * CONSTANT represents a single, constant, value.
 * UNIFORM represents a uniform distribution of random values.
 * GAUSSIAN represents a normally distributed set of random values.
 * TRIANGULAR represents a distribution of random values in the shape of a triangle, with the peak probability midway between low and high.
 * LOW_BIAS represents a distribution of random values with maximum probability at low, and zero probability at high.
 * HIGH_BIAS represents a distribution of random values with zero probability at low, and maximum probability at high.
 */
#[repr(i32)]
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum DistributionType {
    #[default]
    CONSTANT = 0,
    UNIFORM = 1,
    GAUSSIAN = 2,
    TRIANGULAR = 3,
    LOW_BIAS = 4,
    HIGH_BIAS = 5,
}

impl DistributionType {
    pub const Names: [&str; 6] = ["CONSTANT", "UNIFORM", "GAUSSIAN", "TRIANGULAR", "LOW_BIAS", "HIGH_BIAS"];
    pub const ALL: [DistributionType; 6] = [
        DistributionType::CONSTANT,
        DistributionType::UNIFORM,
        DistributionType::GAUSSIAN,
        DistributionType::TRIANGULAR,
        DistributionType::LOW_BIAS,
        DistributionType::HIGH_BIAS,
    ];
}

/** Represents a distribution of random values from which discrete values can be retrieved: GameClientRandomVariable and GameLogicRandomVariable, which differ in the generator that they ask. */
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct RandomVariable {
    pub m_type: DistributionType,
    pub m_low: f32,
    pub m_high: f32,
}
pub type GameClientRandomVariable = RandomVariable;
pub type GameLogicRandomVariable = RandomVariable;

impl RandomVariable {
    /** define the range of random values, and the distribution of values: UNIFORM where the C++ says nothing */
    pub const fn new(low: f32, high: f32, distribution: DistributionType) -> RandomVariable {
        RandomVariable { m_type: distribution, m_low: low, m_high: high }
    }

    /** return a value from the random distribution */
    pub fn getValue(&self, from: &mut impl RandomStream) -> f32 {
        match self.m_type {
            DistributionType::CONSTANT if self.m_low == self.m_high => self.m_low,
            DistributionType::CONSTANT | DistributionType::UNIFORM => from.real(self.m_low, self.m_high),
            // Nonuniform ones were never written. The DEBUG_CRASH here is empty in the game as it was sold.
            _ => 0.0,
        }
    }
}
/** The checksum of a generator, as GetGameLogicRandomSeedCRC gives that of the logic's. */
pub fn crcOf(seed: &Seed) -> u32 {
    let mut c = CRC::new();
    for word in seed.words {
        c.computeCRC(&word.to_le_bytes());
    }
    c.get()
}
