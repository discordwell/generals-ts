//! One more machine in a room, which nobody owns and nobody sees: it plays along, and what it comes to is right. The relay has a connection to it for each game (tools/relay/referee.ts), says what is in each frame, and hears what has come of it. Each
//! message has its length before it, four bytes as everywhere, and then its kind. Only programs on the same machine reach it.

use line::{Along, Decided};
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

struct Referee {
    along: Along,
    decided: Decided,
}
impl Referee {
    fn frame(&mut self, entries: &[u8]) -> Option<Vec<u8>> {
        let said = self.along.frame(entries)?;
        let Referee { along, decided } = self;
        decided.look(&along.game.world, |slot| along.playerOf(slot));
        Some(said.into_iter().flat_map(|(step, word)| [step, word]).flat_map(u32::to_le_bytes).collect())
    }
    /// The slots of those who have won, and the game
    fn end(&self) -> Vec<u8> {
        let winners = self.decided.winners();
        [&[winners.len() as u8][..], winners, &self.along.game.history()].concat()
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
                let began = Along::begin(folders, String::from_utf8_lossy(rest).into(), threads);
                let answer = began.as_ref().err().cloned().unwrap_or_default().into_bytes();
                referee = began.ok().map(|along| Referee { along, decided: Decided::default() });
                Some(answer)
            }
            (FRAME, Some(referee)) => referee.frame(rest),
            (STATE, Some(referee)) => Some([&referee.along.game.sum().to_le_bytes()[..], &referee.along.state()].concat()),
            (END, Some(referee)) => Some(referee.end()),
            (SUM, Some(referee)) => Some(referee.along.game.sum().to_le_bytes().to_vec()),
            _ => None,
        };
        let Some(answer) = answer else { return Ok(()) };
        to.write_all(&[&(answer.len() as u32 + 1).to_le_bytes()[..], &[kind], &answer].concat())?
    }
}
