//! One more machine in a room, which nobody owns and nobody sees: it plays along, and what it comes to is right. The relay has a connection to it for each game (tools/relay/referee.ts), says what is in each frame, and hears what has come of it. Each
//! message has its length before it, four bytes as everywhere, and then its kind. Only programs on the same machine reach it.

use enums::GameMessage_Type;
use line::{Game, Seat, Start, pack};
use orders::{Argument, Message};
use players::VictoryConditions;
use std::io::{BufReader, Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::sync::Arc;

/// From the relay: the settings of the room, a frame, the wish for the whole state as it is now, and the end, when it says the whole game for `line again` too.
const BEGIN: u8 = 0;
const FRAME: u8 = 1;
const STATE: u8 = 2;
const END: u8 = 3;
/// The sum of all of it as it is now: behind some frames the players say that and not their word.
const SUM: u8 = 4;

/// What the relay writes into the frames beside orders, as CHANGES in src/net/line.ts has it. The engine makes the same orders of it as src/engine/network.ts.
const CHANGES: [Option<(GameMessage_Type, Option<u32>)>; 8] = [
    Some((GameMessage_Type::MSG_SELF_DESTRUCT, Some(0))),
    Some((GameMessage_Type::MSG_SELF_DESTRUCT, Some(0))),
    Some((GameMessage_Type::MSG_SELF_DESTRUCT, Some(1))),
    // A computer of middle strength
    Some((scripts::MSG_TAKE_OVER, Some(1))),
    None,
    Some((scripts::MSG_HAND_BACK, None)),
    Some((line::MSG_STEPS, Some(30))),
    Some((line::MSG_STEPS, Some(60))),
];
/// Of these: his army stands still, and he is back.
const STANDS: u8 = 5;
const BACK: u8 = 6;

struct Bytes<'a>(&'a [u8]);
impl<'a> Bytes<'a> {
    fn take(&mut self, count: usize) -> Option<&'a [u8]> {
        let (taken, rest) = self.0.split_at_checked(count)?;
        self.0 = rest;
        Some(taken)
    }
    fn byte(&mut self) -> Option<u8> {
        self.take(1).map(|it| it[0])
    }
    fn word(&mut self) -> Option<u32> {
        self.take(4).map(|it| u32::from_le_bytes(it.try_into().unwrap()))
    }
}

struct Referee {
    game: Game,
    seats: Vec<Seat>,
    /// Whose orders count, and whose army stands still: by slot
    counts: u128,
    stands: u128,
}
impl Referee {
    fn new(game: Game) -> Referee {
        let seats = game.seats();
        let counts = seats.iter().enumerate().filter(|(_, seat)| seat.isHuman).fold(0, |all, (slot, _)| all | 1 << slot);
        Referee { game, seats, counts, stands: 0 }
    }
    fn playerOf(&self, slot: u8) -> Option<u8> {
        self.seats.get(usize::from(slot))?.number
    }
    /// What a page writes before its state: what only the frames say of the players (Together.behind in src/rust/line.ts)
    fn standing(&self) -> Vec<u8> {
        let of = |slot: usize| (self.counts >> slot & 1) as u8 + 2 * (self.stands >> slot & 1) as u8;
        std::iter::once(self.seats.len() as u8).chain((0..self.seats.len()).map(of)).collect()
    }
    /// An entry of a frame, or nothing where the pages drop it
    fn entry(&mut self, from: &mut Bytes) -> Option<Option<Message>> {
        let (slot, what) = (from.byte()?, from.byte()?);
        let bit = 1 << (slot & 127);
        // Where a computer has played so far somebody has come late.
        if what == BACK && self.playerOf(slot).is_some() {
            self.counts |= bit
        }
        let player = self.playerOf(slot).filter(|_| self.counts & bit != 0);
        if what == 0 {
            let count = from.word()? as usize;
            let order = from.take(count)?;
            return Some(player.filter(|_| self.stands & bit == 0).and_then(|player| orders::fromBytes(&self.game.rules, player, order)));
        }
        let change = CHANGES.get(what as usize - 1)?;
        let arguments = change.iter().filter_map(|(_, argument)| *argument).map(|it| Argument([it, 0, 0, 0])).collect();
        if let Some((line::MSG_STEPS, _)) = change {
            return Some(Some(Message { kind: line::MSG_STEPS, player: 0, arguments }));
        }
        let Some(player) = player else { return Some(None) };
        self.stands = if what == STANDS { self.stands | bit } else { self.stands & !bit };
        Some(change.map(|(kind, _)| {
            if kind == GameMessage_Type::MSG_SELF_DESTRUCT {
                self.counts &= !bit
            }
            Message { kind, player, arguments }
        }))
    }
    fn frame(&mut self, from: &mut Bytes) -> Option<Vec<u8>> {
        let mut orders = Vec::new();
        while !from.0.is_empty() {
            if let Some(order) = self.entry(from)? {
                orders.extend(line::bytesOf(&order))
            }
        }
        self.game.frame(&orders);
        Some(self.game.said().into_iter().flat_map(|(step, word)| [step, word]).flat_map(u32::to_le_bytes).collect())
    }
    /// The slots of those who have won, as soon as it is decided, and the game
    fn end(&self) -> Vec<u8> {
        let victory = self.game.world.the::<VictoryConditions>();
        let hasWon = |slot: &u8| {
            victory.m_singleAllianceRemaining && self.playerOf(*slot).is_some_and(|player| !victory.m_isDefeated.has(player) && victory.m_players.has(player))
        };
        let winners: Vec<u8> = (0..64).filter(hasWon).collect();
        [&[winners.len() as u8][..], &winners, &self.game.history()].concat()
    }
}

/// Until it is ended. At most so many games at once, and one more waits for nothing: its room has no referee.
pub fn referee(port: u16, most: usize, threads: usize, maps: Option<&str>) -> std::io::Result<()> {
    let [zeroHour, generals] = page::folders();
    let folders = [maps.map_or(zeroHour.clone(), |maps| files::withMaps(zeroHour, files::Folder::new(maps))), generals];
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, port))?;
    println!("games to play along with are taken at {}", listener.local_addr()?);
    let playing = Arc::new(());
    for line in listener.incoming() {
        let (Ok(line), one, folders) = (line, playing.clone(), folders.clone()) else { continue };
        if Arc::strong_count(&playing) <= most + 1 {
            std::thread::spawn(move || {
                // Whoever has gone wants nothing any more.
                let _ = (game(line, &folders, threads), one);
            });
        }
    }
    Ok(())
}
fn game(line: TcpStream, folders: &[Arc<dyn files::Disk>; 2], threads: usize) -> std::io::Result<()> {
    line.set_nodelay(true)?;
    let (mut from, mut to) = (BufReader::new(line.try_clone()?), line);
    let mut referee = None::<Referee>;
    loop {
        let mut length = [0; 4];
        from.read_exact(&mut length)?;
        let mut message = vec![0; u32::from_le_bytes(length) as usize];
        from.read_exact(&mut message)?;
        let Some((&kind, rest)) = message.split_first() else { return Ok(()) };
        let answer = match (kind, &mut referee) {
            (BEGIN, _) => {
                let began = Game::begin(folders, Start::Room(String::from_utf8_lossy(rest).into()), threads);
                let answer = began.as_ref().err().cloned().unwrap_or_default().into_bytes();
                referee = began.ok().map(Referee::new);
                Some(answer)
            }
            (FRAME, Some(referee)) => referee.frame(&mut Bytes(rest)),
            (STATE, Some(referee)) => Some([&referee.game.sum().to_le_bytes()[..], &referee.standing(), &pack(&referee.game.state())].concat()),
            (END, Some(referee)) => Some(referee.end()),
            (SUM, Some(referee)) => Some(referee.game.sum().to_le_bytes().to_vec()),
            _ => None,
        };
        let Some(answer) = answer else { return Ok(()) };
        to.write_all(&[&(answer.len() as u32 + 1).to_le_bytes()[..], &[kind], &answer].concat())?
    }
}
