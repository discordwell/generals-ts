//! Two machines of a room compare 32 bits of their sums, and a bit anywhere in a thing has to be seen in them.

/// Of a thing that was alone in its share of the sum nobody saw what differed in the upper half of its last eight bytes. Beside another thing the carries of the addition showed it.
#[test]
fn each_bit_of_a_thing_is_seen_in_the_short_sum_also_when_it_is_alone_there() {
    for others in [0, xfer::sum(b"another thing")] {
        for length in 1..40 {
            let bytes: Vec<u8> = (0..length).map(|at| (at * 37) as u8).collect();
            let word = |bytes: &[u8]| xfer::shorter(xfer::sum(bytes).wrapping_add(others).rotate_left(35));
            for bit in 0..length * 8 {
                let mut other = bytes.clone();
                other[bit / 8] ^= 1 << (bit % 8);
                assert_ne!(word(&bytes), word(&other), "bit {bit} of {length} bytes")
            }
        }
    }
}
