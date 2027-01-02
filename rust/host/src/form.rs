//! What a page and the host say to each other: the same forms as in src/net/hosted.ts, which says what each of them is for.

use crate::bytes::*;

pub const HOSTED: u32 = 6;
pub type Ticket = [u8; 16];
/// The place of somebody who has been sent away has this one, and nobody comes in with it.
pub const NOBODY: Ticket = [0; 16];

const ORDER: u32 = 0x7fff;
const CHAT: u32 = 200;
const BLOCKS: u32 = 64;
/// Nothing that is counted in a match comes near it.
const COUNTED: u32 = 1 << 30;
/// The longest one is the setup, in whose settings a balance set stands as a whole: docs/balance.md.
const NEWS: u32 = 0x60000;
/// No letter is longer, and no packet of a page
pub const LETTER: usize = 0x3000;
pub const LARGEST_UP: usize = 0x9000;
/// For whoever only watches
pub const WATCHER: u8 = 255;

#[derive(Debug, PartialEq, Clone, Copy)]
pub struct Hello {
    pub ticket: Ticket,
    pub life: u32,
    pub series: u32,
    pub news: u32,
}
#[derive(Debug, PartialEq, Clone, Copy)]
pub struct Confirmed {
    pub series: u32,
    pub newest: u32,
    /// The lowest bit is the letter just before the newest.
    pub before: u64,
    pub held: u32,
}
#[derive(Debug, PartialEq, Clone, Copy, Default)]
pub struct View {
    pub x: u32,
    pub y: u32,
    pub across: u32,
    pub up: u32,
}
#[derive(Debug, PartialEq, Clone)]
pub enum UpBlock {
    Order {
        series: u32,
        letter: u32,
        bytes: Vec<u8>,
    },
    Chat {
        isForAllies: bool,
        text: String,
    },
    Pause(bool),
    Leave,
    /// The others shall go on without whoever sits in this slot, though he still has time.
    Without(u8),
}
#[derive(Debug, PartialEq, Clone, Default)]
pub struct Up {
    pub hello: Option<Hello>,
    pub letters: Option<Confirmed>,
    pub news: Option<u32>,
    pub view: Option<View>,
    /// The number of the first, and they
    pub blocks: Option<(u32, Vec<UpBlock>)>,
    pub again: Option<u32>,
    pub ping: Option<u32>,
}
impl Up {
    pub fn read(mut bytes: &[u8]) -> Read<Up> {
        let from = &mut bytes;
        let mut up = Up::default();
        let parts = byte(from)?;
        if parts >> 7 != 0 {
            return Err(Malformed);
        }
        let has = |bit: u8| parts >> bit & 1 != 0;
        if has(0) {
            upTo(from, HOSTED).and_then(|it| if it == HOSTED { Ok(()) } else { Err(Malformed) })?;
            up.hello = Some(Hello { ticket: exactly(from)?, life: word(from)?, series: upTo(from, COUNTED)?, news: upTo(from, COUNTED)? })
        }
        if has(1) {
            up.letters = Some(Confirmed { series: uint(from)?, newest: uint(from)?, before: u64::from_le_bytes(exactly(from)?), held: uint(from)? })
        }
        if has(2) {
            up.news = Some(uint(from)?)
        }
        if has(3) {
            up.view = Some(View { x: uint(from)?, y: uint(from)?, across: uint(from)?, up: uint(from)? })
        }
        if has(4) {
            let first = upTo(from, COUNTED)?;
            let count = upTo(from, BLOCKS)?;
            up.blocks = Some((first, (0..count).map(|_| UpBlock::read(from)).collect::<Read<_>>()?))
        }
        if has(5) {
            up.again = Some(uint(from)?)
        }
        if has(6) {
            up.ping = Some(word(from)?)
        }
        if from.is_empty() { Ok(up) } else { Err(Malformed) }
    }
    /// For guests that a program makes
    pub fn write(&self) -> Vec<u8> {
        let to = &mut Writer::default();
        let has = [
            self.hello.is_some(),
            self.letters.is_some(),
            self.news.is_some(),
            self.view.is_some(),
            self.blocks.is_some(),
            self.again.is_some(),
            self.ping.is_some(),
        ];
        to.byte(has.iter().enumerate().fold(0, |parts, (bit, has)| parts | (*has as u8) << bit));
        if let Some(Hello { ticket, life, series, news }) = self.hello {
            to.uint(HOSTED);
            to.put(&ticket);
            to.word(life);
            to.uint(series);
            to.uint(news)
        }
        if let Some(Confirmed { series, newest, before, held }) = self.letters {
            to.uint(series);
            to.uint(newest);
            to.put(&before.to_le_bytes());
            to.uint(held)
        }
        self.news.into_iter().for_each(|news| to.uint(news));
        if let Some(View { x, y, across, up }) = self.view {
            [x, y, across, up].into_iter().for_each(|it| to.uint(it))
        }
        if let Some((first, blocks)) = &self.blocks {
            to.uint(*first);
            to.uint(blocks.len() as u32);
            blocks.iter().for_each(|block| block.write(to))
        }
        self.again.into_iter().for_each(|again| to.uint(again));
        self.ping.into_iter().for_each(|ping| to.word(ping));
        std::mem::take(&mut to.0)
    }
}
impl UpBlock {
    fn read(from: &mut &[u8]) -> Read<UpBlock> {
        match byte(from)? {
            0 => Ok(UpBlock::Order { series: uint(from)?, letter: uint(from)?, bytes: blob(from, ORDER)?.into() }),
            1 => Ok(UpBlock::Chat { isForAllies: flag(from)?, text: text(from, CHAT)? }),
            2 => Ok(UpBlock::Pause(flag(from)?)),
            3 => Ok(UpBlock::Leave),
            4 => Ok(UpBlock::Without(upTo(from, 255)? as u8)),
            _ => Err(Malformed),
        }
    }
    fn write(&self, to: &mut Writer) {
        match self {
            UpBlock::Order { series, letter, bytes } => {
                to.byte(0);
                to.uint(*series);
                to.uint(*letter);
                to.blob(bytes)
            }
            UpBlock::Chat { isForAllies, text } => {
                to.byte(1);
                to.flag(*isForAllies);
                to.text(text)
            }
            UpBlock::Pause(is) => {
                to.byte(2);
                to.flag(*is)
            }
            UpBlock::Leave => to.byte(3),
            UpBlock::Without(slot) => {
                to.byte(4);
                to.uint(u32::from(*slot))
            }
        }
    }
}

/// Why the host ends a line
#[derive(Debug, PartialEq, Clone, Copy)]
#[repr(u8)]
pub enum Closed {
    Ticket,
    Malformed = 2,
    Elsewhere,
    Over,
    Later,
}
#[derive(Debug, PartialEq, Clone, Copy)]
pub struct Letter<'a> {
    pub series: u32,
    /// When it was due, in milliseconds of the match, and how fast their clock goes, in percent
    pub at: u32,
    pub speed: u32,
    pub bytes: &'a [u8],
}
impl<'a> Letter<'a> {
    fn read(from: &mut &'a [u8]) -> Read<Letter<'a>> {
        Ok(Letter { series: uint(from)?, at: uint(from)?, speed: upTo(from, 100)?, bytes: blob(from, LETTER as u32)? })
    }
}
#[derive(Default)]
pub struct Down<'a> {
    pub closed: Option<Closed>,
    pub letter: Option<Letter<'a>>,
    pub heard: Option<u32>,
    /// The number of the first block, and they
    pub news: Option<(u32, &'a [Vec<u8>])>,
    /// Whose ping, and for how many milliseconds it has waited
    pub pong: Option<(u32, u32)>,
    /// Only a relay says it, which has led the lines of the guests to another program (tools/relay/pages.ts): they say once more who they are.
    pub anew: bool,
}
impl Down<'_> {
    pub fn write(&self) -> Vec<u8> {
        let to = &mut Writer(Vec::with_capacity(40 + self.letter.map_or(0, |it| it.bytes.len())));
        let has = [self.closed.is_some(), self.letter.is_some(), self.heard.is_some(), self.news.is_some(), self.pong.is_some(), self.anew];
        to.byte(has.iter().enumerate().fold(0, |parts, (bit, has)| parts | (*has as u8) << bit));
        self.closed.into_iter().for_each(|why| to.byte(why as u8));
        if let Some(Letter { series, at, speed, bytes }) = self.letter {
            [series, at, speed].into_iter().for_each(|it| to.uint(it));
            to.blob(bytes)
        }
        self.heard.into_iter().for_each(|heard| to.uint(heard));
        if let Some((first, blocks)) = self.news {
            to.uint(first);
            to.uint(blocks.len() as u32);
            blocks.iter().for_each(|block| to.blob(block))
        }
        if let Some((id, held)) = self.pong {
            to.word(id);
            to.uint(held)
        }
        if self.anew {
            to.flag(true)
        }
        std::mem::take(&mut to.0)
    }
    /// For guests that a program makes: what has come, with the letter and the blocks as they lie in `bytes`.
    pub fn read(mut bytes: &[u8]) -> Read<Heard<'_>> {
        let from = &mut bytes;
        let parts = byte(from)?;
        let has = |bit: u8| parts >> bit & 1 != 0;
        Ok(Heard {
            closed: if has(0) { Some(byte(from)?) } else { None },
            letter: if has(1) { Some(Letter::read(from)?) } else { None },
            heard: if has(2) { Some(uint(from)?) } else { None },
            news: if has(3) {
                let first = uint(from)?;
                let count = upTo(from, BLOCKS)?;
                Some((first, (0..count).map(|_| blob(from, NEWS)).collect::<Read<_>>()?))
            } else {
                None
            },
            pong: if has(4) { Some((word(from)?, uint(from)?)) } else { None },
            anew: has(5) && byte(from)? == 1,
        })
    }
}
pub struct Heard<'a> {
    pub closed: Option<u8>,
    pub letter: Option<Letter<'a>>,
    pub heard: Option<u32>,
    pub news: Option<(u32, Vec<&'a [u8]>)>,
    #[cfg_attr(not(test), expect(dead_code, reason = "only pages measure by it"))]
    pub pong: Option<(u32, u32)>,
    pub anew: bool,
}

#[derive(Debug, Clone, Copy, PartialEq)]
#[repr(u8)]
pub enum Is {
    Here,
    Gone,
    Computer,
    Out,
    /// He is gone, and his army stands still until he is back.
    Stands,
    /// He was gone for too long, and his allies have what he had.
    Allies,
}
#[derive(Debug, Clone, Default)]
pub struct Player {
    pub slot: u8,
    pub index: u8,
    pub name: String,
    pub isComputer: bool,
    /// One more than the number in the files, and 0 for what he shall not know yet
    pub side: u32,
    pub color: u32,
    pub start: u32,
    pub team: u32,
}
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Score {
    pub slot: u8,
    pub hasWon: bool,
    /// Units built, lost and destroyed, the same of buildings, what he has earned, and his seconds
    pub numbers: [u32; 8],
}
/// The longer side of the map, and its cells of the fog each way
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct Ground {
    pub across: u32,
    pub wide: u32,
    pub high: u32,
}
pub enum News<'a> {
    Setup {
        number: u32,
        me: u8,
        steps: u32,
        letters: u32,
        settings: &'a str,
        players: &'a [Player],
        ground: Ground,
    },
    Seat {
        slot: u8,
        is: Is,
    },
    /// `name`: of somebody who has no slot, or ''
    Chat {
        slot: u8,
        name: &'a str,
        isForAllies: bool,
        text: &'a str,
    },
    /// `name`: who alone has asked for it, or '' when all have. `seconds`: so long it lasts at most, 0 when nobody knows
    Pause {
        is: bool,
        name: &'a str,
        seconds: u32,
    },
    Over {
        seconds: u32,
        scores: &'a [Score],
    },
    Waits(&'a Waits),
    /// Whoever sits there is called so from now on.
    Name {
        slot: u8,
        name: &'a str,
    },
    /// For whoever is out: what his own army has done
    Score(&'a Score),
    /// For whom the clock stands still now, and how many others there are who can say that they want to go on. Nobody: it goes again.
    Away {
        all: &'a [Away],
        others: u32,
    },
}
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Away {
    pub slot: u8,
    /// His page is here, and has not come as far as the others yet.
    pub isHere: bool,
    /// that he still has
    pub seconds: u32,
    /// So many want to go on without him.
    pub votes: u32,
}
/// For whom the clock waits: at the beginning for `name` and `more` others, for so many seconds at most
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Waits {
    pub why: Why,
    pub name: String,
    pub more: u32,
    pub seconds: u32,
}
#[derive(Debug, Clone, Copy, Default, PartialEq)]
#[repr(u8)]
pub enum Why {
    #[default]
    Nobody,
    Loading,
    /// More than half are gone at once.
    Most,
}
impl Score {
    fn write(&self, to: &mut Writer) {
        to.uint(u32::from(self.slot));
        to.flag(self.hasWon);
        self.numbers.iter().for_each(|it| to.uint(*it))
    }
}
impl News<'_> {
    pub fn write(&self) -> Vec<u8> {
        let to = &mut Writer::default();
        match self {
            News::Setup { number, me, steps, letters, settings, players, ground } => {
                to.byte(0);
                to.uint(*number);
                to.uint(u32::from(*me));
                to.uint(*steps);
                to.uint(*letters);
                to.text(settings);
                to.uint(players.len() as u32);
                for Player { slot, index, name, isComputer, side, color, start, team } in *players {
                    to.uint(u32::from(*slot));
                    to.uint(u32::from(*index));
                    to.text(name);
                    to.flag(*isComputer);
                    [side, color, start, team].into_iter().for_each(|it| to.uint(*it))
                }
                [ground.across, ground.wide, ground.high].into_iter().for_each(|it| to.uint(it))
            }
            News::Seat { slot, is } => {
                to.byte(1);
                to.uint(u32::from(*slot));
                to.byte(*is as u8)
            }
            News::Chat { slot, name, isForAllies, text } => {
                to.byte(2);
                to.uint(u32::from(*slot));
                to.text(name);
                to.flag(*isForAllies);
                to.text(text)
            }
            News::Pause { is, name, seconds } => {
                to.byte(3);
                to.flag(*is);
                to.text(name);
                to.uint(*seconds)
            }
            News::Waits(Waits { why, name, more, seconds }) => {
                to.byte(5);
                to.byte(*why as u8);
                to.text(name);
                to.uint(*more);
                to.uint(*seconds)
            }
            News::Name { slot, name } => {
                to.byte(6);
                to.uint(u32::from(*slot));
                to.text(name)
            }
            News::Score(score) => {
                to.byte(7);
                score.write(to)
            }
            News::Away { all, others } => {
                to.byte(8);
                to.uint(all.len() as u32);
                for Away { slot, isHere, seconds, votes } in *all {
                    to.uint(u32::from(*slot));
                    to.flag(*isHere);
                    to.uint(*seconds);
                    to.uint(*votes)
                }
                to.uint(*others)
            }
            News::Over { seconds, scores } => {
                to.byte(4);
                to.uint(*seconds);
                to.uint(scores.len() as u32);
                for score in *scores {
                    score.write(to)
                }
            }
        }
        std::mem::take(&mut to.0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The lines that test/hosted.test.ts writes of the same values
    fn line(number: usize) -> Vec<u8> {
        let hex = include_str!("forms.txt").lines().nth(number).and_then(|line| line.split(' ').nth(1)).expect("so many lines");
        (0..hex.len() / 2).map(|i| u8::from_str_radix(&hex[2 * i..2 * i + 2], 16).expect("hexadecimal digits")).collect()
    }
    #[test]
    fn what_a_page_writes_is_read_and_written_the_same() {
        let first = Up::read(&line(0)).expect("a good packet");
        let ticket = std::array::from_fn(|i| i as u8 * 7);
        assert_eq!(first, Up { hello: Some(Hello { ticket, life: 0x89abcdef, series: 2, news: 300 }), ping: Some(5), ..Default::default() });
        assert_eq!(first.write(), line(0));
        let second = Up::read(&line(1)).expect("a good packet");
        assert_eq!(second.letters, Some(Confirmed { series: 1, newest: 70000, before: 0x8000_0000_0000_01ff, held: 12 }));
        let blocks = vec![
            UpBlock::Order { series: 1, letter: 69999, bytes: b"abc".into() },
            UpBlock::Chat { isForAllies: true, text: "grüße".into() },
            UpBlock::Pause(true),
            UpBlock::Leave,
            UpBlock::Without(3),
        ];
        assert_eq!(second.blocks, Some((9, blocks)));
        assert_eq!(second.write(), line(1))
    }
    #[test]
    fn what_the_host_writes_is_the_same() {
        let player = Player { slot: 1, index: 3, name: "Ännë".into(), isComputer: false, side: 4, color: 2, start: 0, team: 1 };
        let ground = Ground { across: 4000, wide: 100, high: 90 };
        let setup = News::Setup { number: 2, me: 1, steps: 60, letters: 30, settings: "US=1;S=X:;", players: &[player], ground };
        let score = Score { slot: 1, hasWon: true, numbers: [1, 2, 3, 4, 5, 6, 70000, 900] };
        let all = [
            setup,
            News::Seat { slot: 3, is: Is::Computer },
            News::Chat { slot: 255, name: "Zoë", isForAllies: false, text: "ok" },
            News::Pause { is: true, name: "Ännë", seconds: 180 },
            News::Over { seconds: 900, scores: &[score] },
        ];
        all.iter().enumerate().for_each(|(i, news)| assert_eq!(news.write(), line(2 + i)));
        let letter = Letter { series: 1, at: 123456, speed: 98, bytes: b"letter" };
        let blocks = [b"a".to_vec(), b"bc".to_vec()];
        let down = Down { letter: Some(letter), heard: Some(7), news: Some((2, &blocks)), pong: Some((5, 3)), ..Default::default() }.write();
        assert_eq!(down, line(7));
        let heard = Down::read(&down).expect("a good packet");
        assert_eq!((heard.letter, heard.pong, heard.news), (Some(letter), Some((5, 3)), Some((2, vec![&b"a"[..], b"bc"]))));
        assert_eq!(Down { closed: Some(Closed::Later), ..Default::default() }.write(), line(8));
        let waits = Waits { why: Why::Loading, name: "Ännë".into(), more: 3, seconds: 72 };
        assert_eq!(News::Waits(&waits).write(), line(9));
        assert_eq!(News::Name { slot: 3, name: "Player 4" }.write(), line(10));
        assert_eq!(News::Score(&Score { slot: 1, hasWon: false, numbers: [1, 2, 3, 4, 5, 6, 70000, 900] }).write(), line(11));
        assert_eq!(Down { anew: true, ..Default::default() }.write(), line(12));
        assert!(Down::read(&line(12)).expect("a good packet").anew);
        let all = [Away { slot: 3, isHere: true, seconds: 28, votes: 1 }, Away { slot: 63, isHere: false, seconds: 300, votes: 0 }];
        assert_eq!(News::Away { all: &all, others: 5 }.write(), line(13));
        [Is::Stands, Is::Allies].into_iter().enumerate().for_each(|(i, is)| assert_eq!(News::Seat { slot: 3, is }.write(), line(14 + i)))
    }
    #[test]
    fn nothing_that_is_spoilt_is_taken() {
        for number in 0..2 {
            let good = line(number);
            for cut in 0..good.len() {
                assert!(Up::read(&good[..cut]).is_err())
            }
            assert!(Up::read(&[&good[..], &[0]].concat()).is_err());
            // Whatever a byte becomes, it is read or refused, and nothing else happens.
            for at in 0..good.len() {
                for value in 0..=255 {
                    let mut spoilt = good.clone();
                    spoilt[at] = value;
                    let _ = Up::read(&spoilt);
                }
            }
        }
    }
}
