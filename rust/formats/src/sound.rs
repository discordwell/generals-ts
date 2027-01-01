//! What the head of a sound says: WAV files, as the game has them with 8 or 16 bits or as IMA ADPCM with 4 bits, and how long an MP3 plays. The page plays them.

use crate::canon::canon;
use crate::structs::FromBytes;

pub const WAVE_FORMAT_PCM: u16 = 1;
pub const WAVE_FORMAT_IMA_ADPCM: u16 = 0x11;

#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Wav {
    pub format: u16,
    pub channels: u16,
    pub rate: u32,
    pub bits: u16,
    /// The bytes of a block of ADPCM
    pub blockAlign: u16,
    /// Where the data begins, and how many bytes it has
    pub offset: u32,
    pub length: u32,
    /// The samples of one channel
    pub samples: u32,
    /// As the head says it
    pub bytesPerSecond: u32,
}
canon! {
    Wav { format, channels, rate, bits, blockAlign, offset, length, samples, bytesPerSecond }
}

/// `read` fills the buffer with the bytes of the file from a place on, and says how many there were. `size` is that of the file.
pub fn parseWav(read: impl Fn(u64, &mut [u8]) -> usize, size: u64) -> Option<Wav> {
    let mut head = [0; 12];
    if read(0, &mut head) < 12 || head[..4] != *b"RIFF" || head[8..] != *b"WAVE" {
        return None;
    }
    let mut wav = Wav::default();
    let mut fact = u32::MAX;
    let mut at = 12;
    while at + 8 <= size {
        let mut chunk = [0; 24];
        read(at, &mut chunk);
        let number = |at: usize| u32::from_bytes(&chunk[at..]);
        let short = |at: usize| u16::from_bytes(&chunk[at..]);
        let length = number(4);
        match &chunk[..4] {
            b"fmt " => {
                (wav.format, wav.channels, wav.rate) = (short(8), short(10), number(12));
                (wav.bytesPerSecond, wav.blockAlign, wav.bits) = (number(16), short(20), short(22))
            }
            b"fact" => fact = number(8),
            b"data" => {
                wav.offset = at as u32 + 8;
                wav.length = (length as u64).min(size - wav.offset as u64) as u32;
                break;
            }
            _ => {}
        }
        at += 8 + length as u64 + (length & 1) as u64;
    }
    if wav.channels == 0 || wav.offset == 0 || wav.rate == 0 {
        return None;
    }
    let (channels, isPacked) = (wav.channels as u32, wav.format == WAVE_FORMAT_IMA_ADPCM);
    let (block, least) = (wav.blockAlign as u32, if isPacked { 4 * channels } else { (channels * wav.bits as u32) >> 3 });
    if least == 0 || isPacked && block < least {
        return None; // Damaged: nothing of it can be heard.
    }
    wav.samples = if isPacked {
        // The first sample stands in the head of the block.
        let samplesOf = |bytes: u32| if bytes < least { 0 } else { (bytes - least) / least * 8 + 1 };
        fact.min(wav.length / block * samplesOf(block) + samplesOf(wav.length % block))
    } else {
        wav.length / least
    };
    Some(wav)
}

/// Kilobits a second of layer III, for MPEG 1 and for MPEG 2 and 2.5
const RATES: [[u32; 15]; 2] =
    [[0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]];
const FREQUENCIES: [u32; 3] = [44100, 48000, 32000];

/// 0 without a frame of an MP3.
pub fn mp3Milliseconds(read: impl Fn(u64, &mut [u8]) -> usize, size: u64) -> u32 {
    let mut start = 0;
    let mut tag = [0; 10];
    if read(0, &mut tag) == 10 && tag.starts_with(b"ID3") {
        start = 10 + tag[6..].iter().fold(0u64, |all, &b| all << 7 | b as u64);
    }
    let mut bytes = [0; 8192];
    let count = read(start, &mut bytes);
    let bytes = &bytes[..count];
    for i in 0..count.saturating_sub(40) {
        let [a, b, c, d] = bytes[i..i + 4].try_into().unwrap();
        // Eleven bits, and layer III
        if a != 0xff || b & 0xe6 != 0xe2 {
            continue;
        }
        let version = b >> 3 & 3; // 3 is MPEG 1, 2 MPEG 2, 0 MPEG 2.5
        let one = version == 3;
        let kilobits = RATES[!one as usize].get(c as usize >> 4).copied().unwrap_or(0);
        let Some(&frequency) = FREQUENCIES.get(c as usize >> 2 & 3) else { continue };
        if version == 1 || kilobits == 0 {
            continue;
        }

        // With a changing rate the first frame has no sound, but the number of frames.
        let mono = d >> 6 == 3;
        let info = i
            + 4
            + if one {
                if mono { 17 } else { 32 }
            } else if mono {
                9
            } else {
                17
            };
        let number = |at: usize| u32::from_be_bytes(bytes[at..at + 4].try_into().unwrap());
        if info + 12 <= count && matches!(&bytes[info..info + 4], b"Xing" | b"Info") && number(info + 4) & 1 != 0 {
            let samples = number(info + 8) as u64 * if one { 1152 } else { 576 };
            return (samples * 1000
                / (frequency
                    >> if one {
                        0
                    } else if version == 2 {
                        1
                    } else {
                        2
                    }) as u64) as u32;
        }
        let mut tag = [0; 3];
        let end = if size >= 128 && read(size - 128, &mut tag) == 3 && tag == *b"TAG" { size - 128 } else { size };
        return ((end - start - i as u64) * 8 / kilobits as u64) as u32;
    }
    0
}
