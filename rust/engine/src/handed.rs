//! What the page hands over of a map that the engine in TypeScript has started, as the bytes of `xfer::State`: src/rust/logic.ts writes them in the same order. The world itself is a saved game of this moment. What stands beside it
//! goes as the crates learn to read it, and all of it when this engine starts a map by itself.

use fields::fields;
use xfer::State;

fields! {
    pub struct Handed, state {
        seed: u32, state;
        /// A saved game of the original's form, with the blocks of src/rust/beside.ts. What only the picture needs is not in it.
        game: Vec<u8>, state;
        /// The map's own rules, map.ini and solo.ini, as far as it has them
        rulesOfMap: Vec<Vec<u8>>, state;
        /// What the game has made of the map: the height of each point
        heights: Vec<u8>, state;
        /// Of each player whether he can win and lose
        takesPart: Vec<bool>, state;
        /// What one has to have lost: bits of VictoryType
        victoryConditions: i32, state;
        /// It is played with the repairs of docs/repairs.md, so the files are repaired too.
        isRepaired: bool, state;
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
