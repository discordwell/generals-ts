//! A recording of the original's form (RecorderClass), read as a game that is played again: its settings, and the orders of each frame as a page would have written them. judge/recording.ts reads and writes the same files.

use crate::{History, Start};
use enums::{GameMessage_Type, GameMessageArgumentDataType as Kind};
use object::Rules;
use std::collections::BTreeMap;
use xfer::{Error, Result};

pub const BEGINS: &[u8] = b"GENREP";
/// Of the kinds of games, as MSG_NEW_GAME has them
const GAME_SINGLE_PLAYER: u32 = 0;
const GAME_LAN: u32 = 1;

struct Reader<'a>(&'a [u8]);
impl<'a> Reader<'a> {
    fn bytes(&mut self, count: usize) -> Result<&'a [u8]> {
        let (now, rest) = self.0.split_at_checked(count).ok_or(Error("RECORDING_ENDS"))?;
        self.0 = rest;
        Ok(now)
    }
    fn byte(&mut self) -> Result<u32> {
        Ok(self.bytes(1)?[0].into())
    }
    fn short(&mut self) -> Result<u32> {
        Ok(u16::from_le_bytes(*self.bytes(2)?.first_chunk().unwrap()).into())
    }
    fn word(&mut self) -> Result<u32> {
        Ok(u32::from_le_bytes(*self.bytes(4)?.first_chunk().unwrap()))
    }
    fn ascii(&mut self) -> Result<&'a [u8]> {
        let end = self.0.iter().position(|byte| *byte == 0).ok_or(Error("RECORDING_ENDS"))?;
        Ok(&self.bytes(end + 1)?[..end])
    }
    fn unicode(&mut self) -> Result<()> {
        while self.short()? != 0 {}
        Ok(())
    }
}

/// RecorderClass::ReplayHeader: of all that stands there a game needs its settings and its kind.
fn head(from: &mut Reader) -> Result<(String, u32)> {
    from.bytes(BEGINS.len() + 4 + 4 + 4 + 2 + 8)?; // when it began and ended, its frames, whether it was lost and by whom
    from.unicode()?; // its name
    from.bytes(16)?; // the date
    from.unicode()?; // the program, and when it was built
    from.unicode()?;
    from.bytes(12)?; // its number, and the sums of the program and the rules
    let settings = String::from_utf8_lossy(from.ascii()?).into_owned();
    from.ascii()?; // who has recorded it
    from.word()?; // difficulty
    let kind = from.word()?;
    if kind == GAME_SINGLE_PLAYER {
        return Err(Error("RECORDING_OF_A_MISSION"));
    }
    from.bytes(8)?; // points of experience, which only a mission gives, and pictures a second
    Ok((settings, kind))
}
/// RecorderClass::appendNextCommand, behind its frame. In the page's form an argument has four words.
fn order(from: &mut Reader, to: &mut Vec<u32>) -> Result<()> {
    to.extend([from.word()?, from.word()?]);
    let count = from.byte()?;
    let rows = (0..count).map(|_| Ok((Kind(from.byte()? as i32), from.byte()?))).collect::<Result<Vec<_>>>()?;
    to.push(rows.iter().map(|(_, count)| count).sum());
    for (kind, count) in rows {
        for _ in 0..count {
            let mut words = [0; 4];
            match kind {
                Kind::ARGUMENTDATATYPE_BOOLEAN => words[0] = from.byte()?,
                Kind::ARGUMENTDATATYPE_WIDECHAR => words[0] = from.short()?,
                Kind::ARGUMENTDATATYPE_LOCATION => words[..3].iter_mut().try_for_each(|word| from.word().map(|it| *word = it))?,
                Kind::ARGUMENTDATATYPE_PIXEL => words[..2].iter_mut().try_for_each(|word| from.word().map(|it| *word = it))?,
                Kind::ARGUMENTDATATYPE_PIXELREGION => words.iter_mut().try_for_each(|word| from.word().map(|it| *word = it))?,
                _ => words[0] = from.word()?,
            }
            to.extend(words)
        }
    }
    Ok(())
}

/// Orders call an upgrade by the number of its name, and that depends on all names which the engine that has made the recording had met before. `names`: a line for each upgrade, its number there and its name.
pub fn callUpgrades(history: &mut History, names: &str, rules: &Rules) {
    let numbers: BTreeMap<u32, u32> = names
        .lines()
        .filter_map(|line| {
            let (number, name) = line.split_once(' ')?;
            Some((number.parse().ok()?, rules.TheNameKeyGenerator.findKey(name.as_bytes())?.0 as u32))
        })
        .collect();
    for (_, orders) in &mut history.orders {
        let mut words: Vec<u32> = orders.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
        let mut at = 0;
        while let Some([kind, _, count]) = words.get(at..at + 3).and_then(|head| head.first_chunk::<3>()).copied() {
            let argument = match GameMessage_Type(kind as i32) {
                GameMessage_Type::MSG_QUEUE_UPGRADE => Some(1),
                GameMessage_Type::MSG_CANCEL_UPGRADE => Some(0),
                _ => None,
            };
            if let Some(number) = argument.and_then(|argument| words.get_mut(at + 3 + 4 * argument)) {
                *number = numbers.get(number).copied().unwrap_or(0)
            }
            at += 3 + 4 * count as usize
        }
        *orders = words.into_iter().flat_map(u32::to_le_bytes).collect()
    }
}

/// The repairs of a game by the rules Optimized stand behind its slots: src/engine/gameinfo.ts. The original knows nothing there.
fn isOptimized(settings: &str) -> bool {
    settings.split(";S=").nth(1).is_some_and(|slots| slots.split([':', ';']).skip(8).any(|word| word.strip_prefix('F').is_some_and(|number| number != "0")))
}

/// The game that a recording tells of. A file that breaks off in the middle of an order is played up to there.
pub fn read(bytes: &[u8]) -> Result<History> {
    let mut from = Reader(bytes);
    let (text, kind) = head(&mut from)?;
    let isOptimized = isOptimized(&text);
    let began = Start::Settings { units: 0, steps: if isOptimized { 60 } else { 30 }, isOptimized, isAmongOthers: kind == GAME_LAN, text };
    let mut orders: Vec<(u32, Vec<u8>)> = Vec::new();
    let mut steps = 0;
    while let Ok(frame) = from.word() {
        let mut words = Vec::new();
        if order(&mut from, &mut words).is_err() {
            break;
        }
        steps = frame;
        if orders.last().is_none_or(|(step, _)| *step != steps) {
            orders.push((steps, Vec::new()))
        }
        orders.last_mut().unwrap().1.extend(words.into_iter().flat_map(u32::to_le_bytes))
    }
    Ok(History { began, orders, steps, ..Default::default() })
}
