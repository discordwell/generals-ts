//! What the page hands over of a map that the engine in TypeScript has started, as the bytes of `xfer::State`: src/rust/logic.ts writes them in the same order. The world itself is a saved game of this moment. What stands beside it
//! goes as the crates learn to read it, and all of it when this engine starts a map by itself.

use fields::fields;
use start::Mission;
use text::{AsciiString, UnicodeString};
use xfer::State;

fields! {
    pub struct Handed, state {
        seed: u32, state;
        /// A saved game of the original's form, with the blocks of src/rust/beside.ts. What only the picture needs is not in it. Where there are `settings` only its rules and its campaign.
        game: Vec<u8>, state;
        /// The map's own rules, map.ini and solo.ini, as far as it has them
        rulesOfMap: Vec<Vec<u8>>, state;
        /// What the game has made of the map: the height of each point
        heights: Vec<u8>, state;
        /// Of each player whether he can win and lose
        takesPart: Vec<bool>, state;
        /// What one has to have lost: bits of VictoryType
        victoryConditions: i32, state;
        /// By which rules: the number of the repairs of Optimized (docs/repairs.md), or 0 for Original, in the original's order of turns.
        repairs: i32, state;
        /// So many steps of the game in a second: 30 or 60. The page always has 30 frames.
        steps: i32, state;
        /// Of a skirmish that has just begun what its slots say, as in the head of a recording. Then this engine begins it by itself, and plays as many frames as the page has.
        settings: Vec<u8>, state;
        /// The files of its map: it may be one that only the page has. First the name of its folder with nothing, then each by its name.
        mapFiles: Vec<(Vec<u8>, Vec<u8>)>, state;
        frame: u32, state;
        /// CHUNK_Scripts for it: whether the page shows what scripts do, and how long its sounds are
        scripts: Vec<u8>, state;
        /// The random numbers of the logic as they stand: a game by the rules Original goes on with them.
        randomWords: [u32; 6], state;
        /// Of a mission that has just begun what its campaign says. Then this engine begins it by itself too.
        mission: Option<NewMission>, state;
    }
}
fields! {
    pub struct NewMission, state {
        map: AsciiString, state;
        mission: Mission, state;
        /// As they stood before the map was begun
        randomWords: [u32; 6], state;
        /// Of a challenge the general whom the player has chosen: of GameSlot
        slot: Option<Slot>, state;
        startingCash: u32, state;
        superweaponRestriction: u32, state;
    }
}
fields! {
    pub struct Slot, state {
        m_name: UnicodeString, state;
        m_color: i32, state;
        m_startPos: i32, state;
        m_playerTemplate: i32, state;
        m_teamNumber: i32, state;
    }
}
impl NewMission {
    pub fn info(self) -> start::GameInfo {
        let mut game = start::GameInfo {
            m_map: self.map,
            m_startingCash: self.startingCash,
            m_superweaponRestriction: self.superweaponRestriction as u16,
            m_mission: Some(self.mission),
            m_randomWords: Some(self.randomWords),
            ..Default::default()
        };
        if let Some(Slot { m_name, m_color, m_startPos, m_playerTemplate, m_teamNumber }) = self.slot {
            game.m_slot[0] = start::GameSlot { m_state: enums::SlotState::SLOT_PLAYER, m_name, m_color, m_startPos, m_playerTemplate, m_teamNumber };
            game.m_localSlot = Some(0)
        }
        game
    }
}
impl Handed {
    /// What the game begins with, and nothing that the page knows only when it has loaded the map itself
    pub fn beginning(mut self) -> Vec<u8> {
        (self.game, self.heights, self.takesPart, self.scripts) = Default::default();
        (self.victoryConditions, self.frame, self.randomWords) = Default::default();
        let mut bytes = Vec::new();
        self.put(&mut bytes);
        bytes
    }
    pub fn read(mut bytes: &[u8]) -> Handed {
        let mut handed = Handed::default();
        handed.take(&mut bytes).expect("the page writes what this engine reads");
        assert!(bytes.is_empty(), "the page has written more than this engine reads");
        handed
    }
}
