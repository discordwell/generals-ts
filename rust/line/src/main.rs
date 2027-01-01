//! Plays a game again that a page or a robot has kept (`Game::history`), without a picture. The player's folders are ZEROHOUR and GENERALS.
//!
//!     line again FILE                plays it, and says whether all sums are those that stand in it
//!     line turns FILE log=OUT [from=100] [last=130] [want=FILE] [like=LOG]    what happens in the frames between these two, turn by turn, as judge/rustturns.ts writes it of the other engine, and with its random numbers
//!     line differ FILE A B           two states of this game, of two machines behind the same frame: what differs
//!     line look FILE OBJECT [FROM]   where this thing stands and what its AI does, in each of 30 steps from FROM on, and in between whenever its state changes
//!     line hand FILE [EVERY]         every so many frames a second world takes the state of the first as bytes, and both go on side by side until the next time
//!
//! THREADS=4 on so many threads. BACKWARDS=1: every batch from its end.

use line::{Game, History};
use std::io::Write;
use object::Object;

fn read(path: &str) -> Vec<u8> {
    std::fs::read(path).unwrap_or_else(|error| panic!("{path}: {error}"))
}
fn history(path: &str) -> History {
    History::read(&read(path)).unwrap_or_else(|error| panic!("{path}: {}", error.0))
}
fn begin(history: &History) -> Game {
    let threads = std::env::var("THREADS").ok().and_then(|it| it.parse().ok()).unwrap_or(1);
    let mut game = Game::begin(&page::folders(), &history.began, threads);
    game.world.backwards = std::env::var_os("BACKWARDS").is_some();
    game
}
/// The orders of each step
fn orders(history: &History) -> impl Iterator<Item = (u32, &[u8])> {
    let mut all = history.orders.iter().peekable();
    (0..history.steps).map(move |step| (step, all.next_if(|(at, _)| *at == step).map_or(&[][..], |(_, orders)| &orders[..])))
}
fn show(a: &Game, b: &Game) {
    for it in a.world.differences(&b.world, 3) {
        println!("  {} {}: {}: {}  |  {}", it.part, it.whose, it.field, it.mine, it.its)
    }
}

fn again(path: &str) -> bool {
    let history = history(path);
    let mut game = begin(&history);
    let begins = std::time::Instant::now();
    let mut sums = history.sums.iter().peekable();
    for (step, orders) in orders(&history) {
        if let Some((_, sum)) = sums.next_if(|(at, _)| *at == step)
            && *sum != game.sum()
        {
            println!("{path}: another game somewhere in the 100 steps before step {step}, frame {}", game.world.frame);
            return false;
        }
        game.frame(orders);
    }
    let time = begins.elapsed().as_secs_f64() * 1000.0 / history.steps.max(1) as f64;
    println!("{:08x} behind frame {}, {} sums on the way are the same, {time:.2} ms a frame", game.sum(), game.world.frame, history.sums.len());
    true
}

fn turns(path: &str, words: &[&str]) -> std::io::Result<()> {
    let word = |name: &str| words.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
    let number = |name: &str, other: u32| word(name).and_then(|it| it.parse().ok()).unwrap_or(other);
    let text = |name: &str| word(name).map_or(Ok(String::new()), std::fs::read_to_string);
    let (seeds, wanted) = (saves::seedsOf(&text("like")?), saves::wantedOf(&text("want")?));
    let (from, last) = (number("from", 0), number("last", u32::MAX));
    let mut out = std::fs::File::create(word("log").unwrap_or("turns.log"))?;
    let history = history(path);
    let mut game = Game::beforeItsFirstFrame(&page::folders(), &history.began, 1);
    let rules = game.rules.clone();
    let mut listens = from == 0;
    if listens {
        out.write_all(saves::listen(&mut game.world, &rules, &wanted).as_bytes())?;
        saves::beginFrame(&mut game.world, &seeds, &wanted)
    }
    game.passFirstFrames();
    if listens {
        out.write_all(saves::endFrame(&mut game.world, &rules).as_bytes())?
    }
    for (_, orders) in orders(&history) {
        if !listens && game.world.frame >= from {
            listens = true;
            out.write_all(saves::listen(&mut game.world, &rules, &wanted).as_bytes())?
        }
        if game.world.frame >= last {
            break;
        }
        if listens {
            saves::beginFrame(&mut game.world, &seeds, &wanted)
        }
        game.frame(orders);
        if listens {
            out.write_all(saves::endFrame(&mut game.world, &rules).as_bytes())?
        }
    }
    println!("{}", world::missing().join("\n"));
    Ok(())
}

fn look(path: &str, object: u32, from: u32) -> bool {
    let history = history(path);
    let mut game = begin(&history);
    let mut last = None;
    for (step, orders) in orders(&history) {
        game.frame(orders);
        let w = &game.world;
        let Some(it) = w.find::<Object>(object).filter(|_| step >= from) else { continue };
        let at = w[it].getPosition();
        let mut line = format!("frame {}: {:.1}, {:.1}, {:.1}", w.frame, at.x, at.y, at.z);
        let ai = w[it].m_ai.map(|ai| &w[ai]);
        let state = ai.map(|ai| (ai.m_stateMachine.m_currentState, ai.m_hasPath, ai.m_waitingForPath, ai.m_isBlocked, ai.m_isBlockedAndStuck));
        if let Some(ai) = ai {
            let goal = ai.m_stateMachine.m_goalPosition;
            line += &format!(
                ", state {}, goal {:.0}, {:.0}{}{}{}{}, source {:?}, victim {:?}",
                ai.m_stateMachine.m_currentState,
                goal.x,
                goal.y,
                if ai.m_hasPath { ", has a way" } else { "" },
                if ai.m_waitingForPath { ", waits for one" } else { "" },
                if ai.m_isBlocked { ", blocked" } else { "" },
                if ai.m_isBlockedAndStuck { ", stuck" } else { "" },
                ai.m_lastCommandSource,
                ai.m_currentVictimID
            )
        }
        if step % 30 == 0 || state != last {
            println!("{line}")
        }
        last = state
    }
    true
}

fn hand(path: &str, every: u32) -> bool {
    let history = history(path);
    let (mut first, mut second) = (begin(&history), begin(&history));
    let (mut bytes, mut wrong) = (0, 0);
    for (step, orders) in orders(&history) {
        if step % every == 0 {
            let state = first.state();
            bytes = state.len();
            if let Err(error) = second.take(&state) {
                println!("step {step}: {}", error.0);
                return false;
            }
        }
        first.frame(orders);
        second.frame(orders);
        if first.sum() != second.sum() {
            println!("frame {}, {} steps after the state was taken:", first.world.frame, step % every + 1);
            show(&first, &second);
            wrong += 1;
            if wrong == 3 {
                return false;
            }
            second.take(&first.state()).unwrap_or_else(|error| panic!("{}", error.0))
        }
    }
    println!("behind frame {} both are the same; the last state had {bytes} bytes", first.world.frame);
    wrong == 0
}

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    let isGood = match &words.iter().map(String::as_str).collect::<Vec<_>>()[..] {
        ["again", file] => again(file),
        ["where"] => {
            println!("{}", std::env::current_exe().expect("it has a place").display());
            true
        }
        ["turns", file, words @ ..] => turns(file, words).inspect_err(|error| eprintln!("{error}")).is_ok(),
        ["look", file, object, from @ ..] => {
            look(file, object.parse().expect("the number of an object"), from.first().map_or(0, |from| from.parse().expect("a frame")))
        }
        ["hand", file] => hand(file, 30),
        ["hand", file, every] => hand(file, every.parse().expect("a number of frames")),
        ["differ", file, a, b] => {
            let history = history(file);
            let [a, b] = [a, b].map(|path| {
                let mut game = begin(&history);
                game.take(&read(path)).unwrap_or_else(|error| panic!("{path}: {}", error.0));
                game
            });
            show(&a, &b);
            true
        }
        _ => {
            println!("line again FILE | line look FILE OBJECT [FROM] | line hand FILE [EVERY] | line differ FILE A B");
            false
        }
    };
    std::process::exit(!isGood as i32)
}
