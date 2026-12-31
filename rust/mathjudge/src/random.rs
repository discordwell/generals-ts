//! The random numbers and the checksum, call by call as in tools/original/random.cpp.
use crate::judge::Judge;
use math::crc::CRC;
use math::randomvalue::{DistributionType, RandomStream, RandomValue, RandomVariable, Seed};

/** Counts the numbers that are drawn. */
struct Counted<'a> {
    from: &'a mut Seed,
    draws: &'a mut u32,
}
impl RandomStream for Counted<'_> {
    fn randomValue(&mut self) -> u32 {
        *self.draws += 1;
        self.from.randomValue()
    }
}

struct Port {
    values: RandomValue,
    draws: u32,
}

impl Port {
    fn state(&self, j: &mut Judge) {
        for i in 0..6 {
            j.word(self.values.theGameLogicSeed.0[i]);
            j.word(self.values.theGameClientSeed.0[i]);
            j.word(self.values.theGameAudioSeed.0[i]);
        }
        j.word(self.values.GetGameLogicRandomSeed());
        j.word(self.values.GetGameLogicRandomSeedCRC());
        j.word(self.draws);
    }
    fn logic(&mut self) -> Counted<'_> {
        Counted { from: &mut self.values.theGameLogicSeed, draws: &mut self.draws }
    }

    fn call(&mut self, j: &mut Judge, reference: bool) {
        let which = j.next() % 3;
        if j.next() & 1 != 0 {
            let (lo, hi) = bounds_real(j);
            if !(reference && which != 0 && lo >= hi) {
                j.put(match which {
                    0 => self.logic().real(lo, hi),
                    1 => self.values.GameClientRandomValueReal(lo, hi),
                    _ => self.values.GameAudioRandomValueReal(lo, hi),
                });
            }
        } else {
            let (lo, hi) = bounds_int(j);
            if !(reference && which != 0 && lo >= hi) {
                j.int(match which {
                    0 => self.logic().int(lo, hi),
                    1 => self.values.GameClientRandomValue(lo, hi),
                    _ => self.values.GameAudioRandomValue(lo, hi),
                });
            }
        }
    }

    fn variable(&mut self, j: &mut Judge, reference: bool, logic: bool) {
        let (lo, hi) = bounds_real(j);
        let kind = DistributionType::ALL[j.next() as usize % 6];
        if reference && !logic && lo >= hi {
            return;
        }
        let mut value = |v: &RandomVariable| if logic { v.getValue(&mut self.logic()) } else { v.getValue(&mut self.values.theGameClientSeed) };
        let v = RandomVariable::new(lo, hi, DistributionType::UNIFORM);
        j.int(v.m_type as i32);
        j.put(value(&v));
        let v = RandomVariable::new(lo, hi, kind);
        j.int(v.m_type as i32);
        j.put(v.m_low);
        j.put(v.m_high);
        j.put(value(&v));
        for c in DistributionType::Names[kind as usize].bytes() {
            j.word(c as u32);
        }
    }
}

fn bounds_int(j: &mut Judge) -> (i32, i32) {
    let (kind, a, b) = (j.next() & 3, j.next(), j.next());
    match kind {
        0 => (a as i32, b as i32),
        1 => (a as i32, a.wrapping_add(b % 5).wrapping_sub(3) as i32),
        2 => ((a % 201) as i32 - 100, (b % 201) as i32 - 100),
        _ => (0, (b % 1000) as i32),
    }
}
fn bounds_real(j: &mut Judge) -> (f32, f32) {
    let (kind, a, b) = (j.next() & 3, j.next(), j.next());
    if kind == 0 {
        return (f32::from_bits(a), f32::from_bits(b));
    }
    let (lo, hi) = (a as i32 as f32 / 65536.0, b as i32 as f32 / 65536.0);
    match kind {
        1 => match b % 8 {
            0 => (-0.0, 0.0),
            1 => (f32::INFINITY, f32::INFINITY),
            _ => (lo, lo),
        },
        2 => (-hi, hi),
        _ => (lo, hi),
    }
}

/** All words that the C++ writes. The reference asks the client's and the audio's generators nothing when lo >= hi, and Electronic Arts' code does. */
pub fn run(j: &mut Judge, reference: bool) {
    j.state = 1;
    let mut port = Port { values: RandomValue::default(), draws: 0 };
    let words = [0, 1, 0x80000000, 0xfffffffe, 0xffffffff];
    port.state(j);

    // With the last but one of these the state's lowest word runs over at the 20th draw.
    let seeds = [0, 1, 0x7fffffff, 0x80000000, 0xffffffff, 5, 0_u32.wrapping_sub(0x6fdf3b64 + 20), 0_u32.wrapping_sub(7)];
    for s in 0..4096 {
        let seed = seeds.get(s).copied().unwrap_or_else(|| j.next());
        if s & 3 == 3 && !reference {
            port.values.InitGameLogicRandom(seed)
        } else {
            port.values.InitRandom(seed)
        }
        port.state(j);
        for _ in 0..64 {
            port.call(j, reference);
        }
        port.state(j);
    }

    // Every state made of the five words, which no seed reaches. The bounds 0 and -2 give the number itself.
    for s in 0..15625 {
        let mut rest = s;
        for i in 0..6 {
            port.values.theGameLogicSeed.0[i] = words[rest % 5];
            rest /= 5;
        }
        j.int(port.logic().int(0, -2));
        port.state(j);
    }

    port.values.InitRandom(5);
    for _ in 0..20000 {
        port.variable(j, reference, true);
        port.variable(j, reference, false);
    }
    port.state(j);

    for _ in 0..2000 {
        for length in 0..10 {
            let kind = j.next() & 3;
            let buffer: [u8; 10] = std::array::from_fn(|_| {
                let any = j.next();
                [0xff, 0, any as u8, any as u8][kind as usize]
            });
            let mut crc = CRC::new();
            crc.computeCRC(&buffer[..length]);
            j.word(crc.get());
            // added into what is there, until bits come round
            for _ in 0..8 {
                crc.computeCRC(&buffer[..length]);
            }
            // The C++ is asked for no buffer and for less than no bytes too: both change nothing.
            for _ in 0..3 {
                j.word(crc.get());
            }
            crc.clear();
            j.word(crc.get());
            crc.computeCRC(&buffer[1..length.max(1)]);
            j.word(crc.get());
        }
    }
}
