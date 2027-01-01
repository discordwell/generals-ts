//! What the page hands over of a map that the engine in TypeScript has started, as the bytes of `xfer::State`: src/rust/logic.ts writes them in the same order. The world itself is a saved game of this moment. What stands beside it
//! goes as the crates learn to read it, and all of it when this engine starts a map by itself.

use bitflags::UpgradeMaskType;
use fields::fields;
use ground::Bridge;
use text::AsciiString;
use xfer::State;

fields! {
    pub struct Handed, state {
        seed: u32, state;
        /// A saved game of the original's form. What only the picture needs is not in it.
        game: Vec<u8>, state;
        /// The map's own rules, map.ini and solo.ini, as far as it has them
        rulesOfMap: Vec<Vec<u8>>, state;
        /// What the game has made of the map: the height of each point, and the bridges
        heights: Vec<u8>, state;
        bridges: Vec<Bridge>, state;
        players: Vec<HandedPlayer>, state;
        /// Their numbers, and whose they are
        teams: Vec<(u32, u32)>, state;
        /// What one has to have lost: bits of VictoryType
        victoryConditions: i32, state;
    }
}
fields! {
    /// Until the crate saves reads the blocks of players and teams
    pub struct HandedPlayer, state {
        name: AsciiString, state;
        template: AsciiString, state;
        playerType: i32, state;
        isSkirmishAI: bool, state;
        /// He can win and lose
        takesPart: bool, state;
        isDead: bool, state;
        color: i32, state;
        nightColor: i32, state;
        mpStartIndex: i32, state;
        /// The number of his default team
        team: u32, state;
        /// What he thinks of each: Relationship
        relationships: Vec<i32>, state;
        money: u32, state;
        /// Three lists of names: what he has, what is disabled and what is hidden
        sciences: Vec<AsciiString>, state;
        sciencesDisabled: Vec<AsciiString>, state;
        sciencesHidden: Vec<AsciiString>, state;
        /// Rank, skill points, purchase points, and the skill points of the next rank and of this one
        rank: [i32; 5], state;
        upgradesCompleted: UpgradeMaskType, state;
        /// How many radars, how many of them need no power, and whether they are off
        radar: [i32; 3], state;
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
