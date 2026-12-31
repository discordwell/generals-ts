//! What the page hands over of a map that the engine in TypeScript has started, as the bytes of `xfer::State`: src/rust/logic.ts writes them in the same order. The world itself is a saved game of this moment. What stands beside it
//! goes as the crates learn to read it, and all of it when this engine starts a map by itself.

use fields::fields;
use xfer::State;

fields! {
    pub struct Handed, state {
        seed: u32, state;
        /// A saved game of the original's form. What only the picture needs is not in it.
        game: Vec<u8>, state;
        /// The map's own rules, map.ini and solo.ini, as far as it has them
        rulesOfMap: Vec<Vec<u8>>, state;
        /// The height map that the logic goes by: columns, rows, border, and a byte for each point
        size: [i32; 3], state;
        heights: Vec<u8>, state;
        /// For each player what he thinks of each: Relationship
        relationships: Vec<Vec<i32>>, state;
        /// Their numbers, and whose they are
        teams: Vec<(u32, u32)>, state;
    }
}
impl Handed {
    pub fn read(mut bytes: &[u8]) -> Handed {
        let mut handed = Handed::default();
        handed.take(&mut bytes).expect("the page writes what this engine reads");
        assert!(bytes.is_empty(), "the page has written more than this engine reads");
        handed
    }
}
