//! No two of a kind are quite alike to look at: each thing has an outfit, a number that comes out of its own, and by it a page gives it its traits (src/formats/traits.ts). So it is the same on every machine and whenever the match is seen
//! again, and nothing has to be kept. No rule knows of it.
//!
//! A player who is sent only what he sees must not learn the number: it says how much has been made before. So for him the outfit comes out of the number and a secret of the match, which stands in its settings behind the seed and goes wherever
//! that one goes: to the second machine, to whoever watches later, into what stays of the match. docs/seen-only.md

use enums::ObjectID;
use seen::OUTFIT_BITS;
use std::hash::Hasher;

#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Outfits {
    /// None: each page has worked the match out, and everybody knows all numbers.
    secret: Option<[u64; 2]>,
    /// Below this number they are from a time when that was so, and stay as they were.
    from: u32,
}
/// What hides the seed from the pages hides this too, since it stands in the same place: `SD=12345.SECRET-FROM;`
const SEED: &str = "SD=";

impl Outfits {
    /// As the settings of a match have them
    pub fn of(settings: &str) -> Outfits {
        let secret = || {
            let (_, behind) = settings.split(';').find_map(|pair| pair.strip_prefix(SEED))?.split_once('.')?;
            let (secret, from) = behind.split_once('-')?;
            let word = |at: usize| u64::from_str_radix(secret.get(at..at + 16)?, 16).ok();
            Some(Outfits { secret: Some([word(0)?, word(16)?]), from: from.parse().ok()? })
        };
        secret().unwrap_or_default()
    }
    /// The settings with this secret, for all numbers from this one on. One that is there stays.
    pub fn hide(settings: &str, secret: u128, from: u32) -> String {
        let hidden = |pair: &str| match pair.strip_suffix(';') {
            Some(seed) if seed.starts_with(SEED) && !seed.contains('.') => format!("{seed}.{secret:032x}-{from};"),
            _ => pair.into(),
        };
        settings.split_inclusive(';').map(hidden).collect()
    }

    pub fn outfit(&self, id: ObjectID) -> u32 {
        let id = id.0 as u32;
        // As outfitOf of src/engine/outfit.ts
        let open = || {
            let h = (id ^ id >> 16).wrapping_mul(0x85eb_ca6b);
            let h = (h ^ h >> 13).wrapping_mul(0xc2b2_ae35);
            (h ^ h >> 16) >> (32 - OUTFIT_BITS)
        };
        self.secret.filter(|_| id >= self.from).map_or_else(open, |secret| keyed(secret, [id, 0]))
    }
    /// Of somebody in disguise, for who takes him for a thing of this look: by his own one would know him again.
    pub fn disguise(&self, id: ObjectID, look: u16) -> u32 {
        keyed(self.secret.unwrap_or_default(), [id.0 as u32, 1 + u32::from(look)])
    }
}
/// SipHash: whoever knows some of the outfits and their numbers still knows nothing of the secret.
#[expect(deprecated, reason = "the one that takes its place may be another in the next Rust")]
fn keyed([a, b]: [u64; 2], words: [u32; 2]) -> u32 {
    let mut hasher = std::hash::SipHasher::new_with_keys(a, b);
    words.iter().for_each(|word| hasher.write(&word.to_le_bytes()));
    (hasher.finish() >> (64 - OUTFIT_BITS)) as u32
}

#[cfg(test)]
mod tests {
    use super::*;

    const SETTINGS: &str = "US=1;M=07maps/x;SD=12345;S=H:C:;";

    #[test]
    fn with_the_secret_the_numbers_say_nothing_and_from_before_it_they_stay() {
        let plain = Outfits::of(SETTINGS);
        // test/traits.test.ts has the same ones.
        assert_eq!([1, 2, 3, 1000, 70_000].map(|id| plain.outfit(ObjectID(id))), [333_026, 200_524, 548_619, 419_474, 276_179]);
        let hidden = Outfits::hide(SETTINGS, 0x0123_4567_89ab_cdef_0011_2233_4455_6677, 500);
        assert_eq!(hidden, "US=1;M=07maps/x;SD=12345.0123456789abcdef0011223344556677-500;S=H:C:;");
        assert_eq!(Outfits::hide(&hidden, 7, 0), hidden, "a match that goes on keeps the one that it has");
        let secret = Outfits::of(&hidden);
        assert!((0..500).all(|id| secret.outfit(ObjectID(id)) == plain.outfit(ObjectID(id))));
        let same = (500..65_000).filter(|id| secret.outfit(ObjectID(*id)) == plain.outfit(ObjectID(*id))).count();
        assert!(same < 5, "{same}, and by chance it would be none");
        assert_eq!(Outfits::of("SD=1.zz-5;"), Outfits::default());
    }
}
