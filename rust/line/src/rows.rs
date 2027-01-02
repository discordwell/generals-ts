//! Two rows of units against each other, for whoever writes a balance set and wants to know what his numbers do. It is a whole game of settings like any other: the events in its set put the rows there (src/packs/rows.ts), one for each of two
//! computers, and a person looks on. So a page that begins with the same settings shows the very fight that was counted here.

use crate::Start;
use files::FileSystem;
use object::{Player, PlayerList};
use std::sync::Arc;
use threads::Threads;

/// How it ended: in this frame, with so many units of the one and so many of the other
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Fight {
    pub frames: u32,
    pub left: [u32; 2],
}
/// Somebody looks after so many frames.
const EVERY: u32 = 6;

/// `seconds`: after that it is over, whoever still stands.
pub fn fight(files: &Arc<FileSystem>, settings: &str, seconds: u32) -> Result<Fight, String> {
    let began = Start::Settings { text: settings.into(), units: 0, steps: 60, isOptimized: true, isAmongOthers: false };
    let (mut w, _) = began.settled(files, Arc::new(Threads::new(1)))?;
    let both: Vec<_> = w.the::<PlayerList>().m_players.iter().copied().filter(|it| w[*it].m_isSkirmishAI).collect();
    let &[one, other] = &both[..] else { return Err("two computers have a row each".into()) };
    let mut left = [0; 2];
    while w.frame < seconds * 60 {
        for _ in 0..EVERY {
            logic::update(&mut w)
        }
        left = [one, other].map(|it| w.ask(|w| Player::strength(w, it)).0);
        // In the first second they get what they have.
        if w.frame > 60 && left.contains(&0) {
            break;
        }
    }
    Ok(Fight { frames: w.frame, left })
}
