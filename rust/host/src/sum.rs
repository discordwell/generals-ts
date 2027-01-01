//! The checksum of what stays of a match: SHA-256, as `sha256sum` says it.

/// The first 32 bits behind the point of the square roots (`true`) or the cube roots of the first primes
fn roots<const N: usize>(isSquare: bool) -> [u32; N] {
    let mut primes = (2u128..).filter(|it| (2..*it).all(|other| it % other != 0));
    std::array::from_fn(|_| {
        let prime = primes.next().unwrap_or_default();
        // The largest whole number whose square or cube is not above the prime moved 64 or 96 bits to the left
        let (mut root, power) = (0u128, if isSquare { prime << 64 } else { prime << 96 });
        for bit in (0..38).rev() {
            let more = root | 1 << bit;
            if (if isSquare { more * more } else { more * more * more }) <= power {
                root = more
            }
        }
        root as u32
    })
}
pub fn sha256(bytes: &[u8]) -> [u8; 32] {
    let (k, mut sum): ([u32; 64], [u32; 8]) = (roots(false), roots(true));
    let mut end = bytes[bytes.len() / 64 * 64..].to_vec();
    end.push(0x80);
    end.resize((end.len() + 8).div_ceil(64) * 64 - 8, 0);
    end.extend((bytes.len() as u64 * 8).to_be_bytes());
    for block in bytes.chunks_exact(64).chain(end.chunks_exact(64)) {
        let mut w = [0u32; 64];
        for (to, four) in w.iter_mut().zip(block.as_chunks::<4>().0) {
            *to = u32::from_be_bytes(*four)
        }
        for i in 16..64 {
            let (a, b) = (w[i - 15], w[i - 2]);
            let (small, large) = (a.rotate_right(7) ^ a.rotate_right(18) ^ a >> 3, b.rotate_right(17) ^ b.rotate_right(19) ^ b >> 10);
            w[i] = w[i - 16].wrapping_add(small).wrapping_add(w[i - 7]).wrapping_add(large)
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut h] = sum;
        for (k, w) in k.iter().zip(w) {
            let one =
                (e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25)).wrapping_add(e & f ^ !e & g).wrapping_add(h).wrapping_add(*k).wrapping_add(w);
            let two = (a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22)).wrapping_add(a & b ^ a & c ^ b & c);
            (h, g, f, e, d, c, b, a) = (g, f, e, d.wrapping_add(one), c, b, a, one.wrapping_add(two))
        }
        sum.iter_mut().zip([a, b, c, d, e, f, g, h]).for_each(|(to, it)| *to = to.wrapping_add(it))
    }
    std::array::from_fn(|i| sum[i / 4].to_be_bytes()[i % 4])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_is_the_one_that_sha256sum_says() {
        let of = |text: &[u8]| crate::hex(&sha256(text));
        assert_eq!(of(b""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
        assert_eq!(of(b"abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        // So many that its length no longer has room in the last block
        assert_eq!(of(&[b'a'; 60]), "11ee391211c6256460b6ed375957fadd8061cafbb31daf967db875aebd5aaad4");
        assert_eq!(of(&[b'a'; 1_000_000]), "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0")
    }
}
