//! A game from its beginning, in the engine without a picture. The games lie in the folders that ZEROHOUR and GENERALS say.
//!
//!     start "US=1;M=07maps/NAME;...;S=..." [NAME=VALUE...]    the settings as they stand in the head of a recording: judge/start.ts calls them `skirmish SETTINGS`
//!         last=900         up to this frame
//!         dump=OUT         the judge's dump of each frame, in detail=1-2 with all fields
//!         draws=OUT        each random number of a frame, and who has drawn it: the lines `d` of judge/rustturns.ts --log
//!         turns=OUT        what happens in each frame, turn by turn: judge/rustturns.ts --log writes the same of the other engine
//!         save=OUT         the game as it stands then, with the blocks that this engine knows
//!         order=fast       as Optimized, and not as the original: threads=4, on so many
//!         steps=60         so many in a second
//!         every=300        says how everybody stands, each so many frames, and the sum of the whole state: on other machines and threads it has to be the same

use files::FileSystem;
use object::{Player, PlayerList, Rules};
use std::fmt::Write;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    if let Err(error) = play(&words) {
        eprintln!("{error}");
        std::process::exit(1)
    }
}
fn play(words: &[String]) -> Result<(), String> {
    let settings = words.first().ok_or("usage: start SETTINGS [last=FRAME] [dump=OUT] [detail=1-2] [order=fast] [threads=4] [every=300]")?;
    let word = |name: &str| words[1..].iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
    let number = |text: &str| text.parse::<u32>().map_err(|_| format!("{text} is no number"));
    let numberOf = |name: &str, other: u32| word(name).map_or(Ok(other), number);
    let order = if word("order") == Some("fast") { Order::Fast(1) } else { Order::Exact };
    let mut files = FileSystem::default();
    let first = b"C:\\Generals\\";
    for (path, disk) in [&b""[..], first].into_iter().zip(page::folders()) {
        files.mount(path, disk)
    }
    files.init(first);
    let files = Arc::new(files);
    let rules = Rules::load(&files).map_err(|error| error.to_string())?;
    let mut game = start::GameInfo::parse(settings, &rules).ok_or("these settings are not understood")?;
    let threads = Arc::new(Threads::new(numberOf("threads", 1)? as usize));
    let (mut w, rules) = start::startNewGame(rules, &files, &mut game, order, numberOf("steps", 30)?, threads)?;

    let detail = match word("detail").map(|detail| detail.split_once('-').unwrap_or((detail, detail))) {
        Some((first, last)) => number(first)?..=number(last)?,
        None => u32::MAX..=u32::MAX,
    };
    let (last, every) = (numberOf("last", 1)?, numberOf("every", u32::MAX)?);
    let (mut dump, mut draws) = (String::new(), String::new());
    w.drawn = word("draws").map(|_| Vec::new());
    let mut turns = if word("turns").is_some() { saves::listen(&mut w, &rules, &Default::default()) } else { String::new() };
    println!("{}", standing(&mut w));
    while w.frame < last {
        if word("turns").is_some() {
            turns += &saves::frame(&mut w, &rules, &Default::default(), &Default::default())
        } else {
            logic::update(&mut w)
        }
        if let Some(drawn) = &mut w.drawn {
            let _ = writeln!(draws, "frame {}", w.frame);
            drawn.drain(..).for_each(|line| draws += &format!("{line}\n"))
        }
        if word("dump").is_some() {
            let isDetail = detail.contains(&w.frame);
            dump.push_str(&saves::dump(&mut w, rules.clone(), isDetail).map_err(|error| error.0.to_string())?)
        }
        if w.frame % every == 0 {
            println!("{}", standing(&mut w))
        }
    }
    if let Some(out) = word("dump") {
        let _ = writeln!(dump, "end");
        std::fs::write(out, dump).map_err(|error| error.to_string())?
    }
    if let Some(out) = word("turns") {
        std::fs::write(out, turns).map_err(|error| error.to_string())?
    }
    if let Some(out) = word("draws") {
        std::fs::write(out, draws).map_err(|error| error.to_string())?
    }
    if let Some(out) = word("save") {
        let bytes = saves::save(&mut w, rules).map_err(|error| error.0.to_string())?;
        std::fs::write(out, bytes).map_err(|error| error.to_string())?
    }
    println!("{}\nNot there yet: {}", standing(&mut w), world::missing().join(", "));
    Ok(())
}
/// What each player has
fn standing(w: &mut World) -> String {
    let sum = w.sums().iter().fold(0, |sum: u64, (_, it)| sum.rotate_left(7) ^ it);
    let mut text = format!("frame {}, the sum of all {sum:016x}:", w.frame);
    for player in w.the::<PlayerList>().m_players.clone() {
        let things = w.now(player, |w| Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()).count());
        let row = &w[player];
        let _ = write!(
            text,
            " | {} {}: {} things, {} dollars, power {} of {}",
            row.m_playerIndex,
            text::shown(&row.m_side),
            things,
            row.m_money.countMoney(),
            row.m_energy.m_energyConsumption,
            row.m_energy.m_energyProduction
        );
    }
    text
}
