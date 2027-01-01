//! For programs that play without a room: what its relay would say of somebody who goes and comes back.

use orders::{Argument, Message};

/// `take:1@900:2,back:1@9000`: a computer takes the place of the player with this number in this frame, as hard as GameDifficulty says, and gives it back: what the relay of a room says when somebody has gone.
pub fn changesOf(text: &str) -> Result<Vec<(u32, Message)>, String> {
    let all = text.split(',').filter(|it| !it.is_empty()).map(|it| {
        let parts: Vec<&str> = it.split([':', '@']).collect();
        let [what, player, frame, ref level @ ..] = parts[..] else { return Err(format!("{it} is no change: take:PLAYER@FRAME:LEVEL")) };
        let kind = if what == "take" { scripts::MSG_TAKE_OVER } else { scripts::MSG_HAND_BACK };
        let level = level.first().map_or(Ok(1), |level| number(level))?;
        Ok((number(frame)?, Message { kind, player: number(player)? as u8, arguments: vec![Argument([level, 0, 0, 0])] }))
    });
    all.collect()
}
fn number(text: &str) -> Result<u32, String> {
    text.parse().map_err(|_| format!("{text} is no number"))
}
