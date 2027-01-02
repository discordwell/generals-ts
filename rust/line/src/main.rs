//! Plays games without a picture: those that a page or a robot has kept (`Game::history`), and battles that begin here. The player's folders are ZEROHOUR and GENERALS.
//!
//!     line again GAME [NAME=VALUE...]     plays it, and says whether all sums are those that stand in it
//!                                         tell=600: after so many steps each time, what each player has. whole=30: what `whole` says of `line wild`.
//!     line hand GAME [every=30]           every so many steps a second world takes the state of the first as bytes, and both go on side by side until the next time
//!                                         With anew=1 it is a fresh world each time, as of a page that has just been loaded.
//!     line save GAME [every=30]           every so many steps the first of two worlds is saved, and both go on side by side: whoever saves a game plays the same one as before
//!     line loaded A B                     two states of a game, one before it was saved and one behind loading (judge/rustsaves.ts --states): each field that is another one then, whoever's rows lie elsewhere
//!     line turns GAME log=OUT [from=100] [last=130] [want=FILE] [like=LOG]
//!                                         what happens in the frames between these two, turn by turn, as judge/rustturns.ts writes it of the other engine, and with its random numbers
//!     line turns GAME brief=OUT [last=9000]
//!                                         nothing but a line for each step: x FRAME DRAWS SEED, a sum of where all stand and how they are, one of who sleeps until when, and one of that in the order of the heap
//!     line turns GAME far=OUT [last=9000] the same as judge/rustturns.ts --brief has it, for judge/rustjudge.ts --far
//!         upgrades=FILE                   of a recording: the numbers by which its orders call upgrades, those of their names in the engine that has made it: judge/rustturns.ts --upgrades
//!     line look GAME object=ID [from=0] [every=30]
//!                                         where this thing stands and what its AI does, in each of 30 steps from there on, and in between whenever its state changes
//!     line time GAME [from=0]             how long the frames of each second take, from this step on, and of the worst second and the slowest frame what for
//!     line trucks GAME [every=600] [player=N]
//!                                         every so many steps what this player has earned (without a number the first person), and where each of those is who bring his supplies
//!     line hundred GAME [count=99] [army=300] [seconds=36]
//!                                         in this battle so many superweapons, a third of each kind, stand around two armies and are fired in one frame by orders of their players: how many struck, and the same as `time`
//!     line scripts GAME [from=0] [last=900]
//!                                         which scripts of its map are carried out, and what each does
//!     line room GAME                      a game that a page has handed over, beside one that begins with its settings alone, as a referee has it: are they the same?
//!     line weigh GAME                     plays it, and says what its state weighs at the end, and how long it takes to sum it up, to write it and to take it
//!     line beside GAME OTHER [later=1]    plays both at once, and says what differs first: a game that a page has kept, and the recording of it (NAME.rep), which begins a step earlier
//!     line differ GAME A B                two states of this game, of two machines behind the same step: what differs
//!     line flip GAME [players=2] [flips=100] [seed=1]
//!                                         so many machines play it in a room, and again and again a bit flips in one of them: is it noticed and healed, and are all the same at the end? To see what stops a game at once:
//!                                         CARGO_PROFILE_FAST_PANIC=unwind, and then such a machine comes back with a state from another one
//!     line wild 1-40 [rate=30] [rates=701] [steps=9000] [pace=15] [every=97] [units=300] [map=NAME] [many=12] [rules=original] [pro=RULES] [balance=FILE] [whole=yes] [keep=FOLDER]
//!                                         games of people who press whatever is there, each from its number, on three machines: one thread, four from the end of every batch, and one that every so many steps goes on from
//!                                         the state of the first. What stops or parts is kept as FOLDER/NUMBER.game, and with all=yes every game. With CARGO_PROFILE_FAST_PANIC=unwind the others go on behind one that stops.
//!                                         A fourth of them, or all with `rates`, goes on with the other number of frames a second each time after so many steps
//!                                         `many`: so many players, a third of them people, on a map that has room for them. `balance`: a balance set as `judge/balance.ts --line` writes it
//!                                         `whole`: and at each sum whatever is kept in two places and does not say the same in both, and who points to somebody who is gone: whole.rs
//!     line late GAME [every=600]          plays it with frames that begin with a high number, lets a copy go on with 30 in place of 60 a second now and then, and names whatever has such a number still: it stands in no list
//!                                         of xfer/src/rate.rs
//!     line referee [port=8200] [most=4] [maps=FOLDER]
//!                                         plays along in rooms of a relay on this machine, in so many games at once: src/net/referee.ts. `maps`: more maps than the game has, a folder for each, as in maps/ of this repository
//!     line rows FILE [seconds=120] [threads=8] [maps=FOLDER]
//!                                         two rows of units against each other, as the page counts them for whoever writes a balance set: each line of the file is the settings of a fight (judge/rows.ts), and each answer its frames and who is left
//!     line where                          where this program lies
//!
//! GAME is such a file, a recording of the original's form (NAME.rep), or the settings of a battle as they stand in the head of a recording: "US=1;M=07maps/NAME;MC=0;MS=0;SD=1;C=100;SR=0;SC=10000;O=N;S=CE,-1,-1,-1,-1:CE,-1,-1,-1,-1:X:X:X:X:X:X:;". With each of them:
//!
//!     threads=4  backwards=1              on so many threads, every batch from its end
//!     steps=900                           not further than this. A battle has 9000 without it
//!     rules=original                      of a battle: in the original's order, with rate=30 as the original plays it
//!     rate=30                             of a battle: frames a second, 60 without it. A step is what the line to others has 30 times a second, so one or two of them
//!     rates=900:30,1800:60                in this step the game goes on with so many frames a second
//!     units=1000                          of a battle: so many units beside what the map has
//!     changes=take:2@900:1,back:2@9000    behind so many steps a computer takes the place of the player with this number (how hard: 0, 1, 2), or gives it back
//!     state=FILE                          the whole state at the end, as a page takes it (`RustLogic.goOn`): `judge/rusttwins.ts --from FILE` goes on there with the page's client
//!     keep=FILE                           what is needed to play it again

mod flip;
mod hundred;
mod loaded;
mod referee;
mod time;
mod trucks;
mod whole;
mod wild;

use line::{Game, History, Start, recording};
use object::{Object, W};
use std::io::Write;
use std::time::Instant;

struct Words(Vec<String>);
impl Words {
    fn get(&self, name: &str) -> Option<&str> {
        self.0.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='))
    }
    /// The environment says it where the program runs in other ways too: `rust/x same`.
    fn threads(&self) -> usize {
        let other = std::env::var("THREADS").ok().and_then(|text| text.parse().ok()).unwrap_or(1);
        self.number("threads", other) as usize
    }
    fn number(&self, name: &str, other: u32) -> u32 {
        self.get(name).map_or(other, |text| text.parse().unwrap_or_else(|_| panic!("{name}={text} is no number")))
    }
}
use world::World;

/// As WebAssembly it sees the player's two folders and nothing else: there the file lies in the one of Generals (judge/rustways.ts).
fn read(path: &str) -> Vec<u8> {
    if cfg!(target_family = "wasm") {
        let (disk, (folder, name)) = (&page::folders()[1], path.rsplit_once('/').unwrap_or(("", path)));
        let entry = disk.list(folder).into_iter().find(|entry| entry.name == name).unwrap_or_else(|| panic!("{path} is not there"));
        let mut bytes = vec![0; entry.size as usize];
        disk.read(path, 0, &mut bytes);
        return bytes;
    }
    std::fs::read(path).unwrap_or_else(|error| panic!("{path}: {error}"))
}
/// What the first word says, and how many steps of it are to be played
fn history(words: &Words) -> History {
    let game = &words.0[1];
    let mut history = if game.contains("M=") {
        History {
            began: Start::Settings {
                text: game.clone(),
                units: words.number("units", 0),
                steps: words.number("rate", 60),
                isOptimized: words.get("rules") != Some("original"),
                isAmongOthers: true,
            },
            steps: 9000,
            ..Default::default()
        }
    } else {
        History::read(&read(game)).unwrap_or_else(|error| panic!("{game}: {}", error.0))
    };
    callUpgrades(&mut history, game, words);
    history.steps = words.get("steps").map_or(history.steps, |_| words.number("steps", 0));
    for (step, change) in start::changesOf(words.get("changes").unwrap_or_default()).unwrap_or_else(|error| panic!("{error}")) {
        let words = [change.kind.0 as u32, change.player as u32, change.arguments.len() as u32];
        let bytes = words.into_iter().chain(change.arguments.iter().flat_map(|it| it.0)).flat_map(u32::to_le_bytes);
        let at = history.orders.partition_point(|(at, _)| *at < step);
        if history.orders.get(at).is_none_or(|(at, _)| *at != step) {
            history.orders.insert(at, (step, Vec::new()))
        }
        history.orders[at].1.extend(bytes)
    }
    for change in words.get("rates").unwrap_or_default().split(',').filter(|it| !it.is_empty()) {
        let (at, to) =
            change.split_once(':').and_then(|(at, to)| Some((at.parse().ok()?, to.parse().ok()?))).unwrap_or_else(|| panic!("rates={change} is no STEP:30"));
        giveAt(&mut history, at, rateOrder(to))
    }
    history
}
/// Only in a recording the orders call them by other numbers.
fn callUpgrades(history: &mut History, file: &str, words: &Words) {
    if let Some(names) = words.get("upgrades").filter(|_| file.ends_with(".rep")) {
        let rules = line::rulesOf(&page::folders()).unwrap_or_else(|error| panic!("{error}"));
        recording::callUpgrades(history, &String::from_utf8_lossy(&read(names)), &rules)
    }
}
/// From this step on so many frames a second
fn rateOrder(steps: u32) -> Vec<u8> {
    [line::MSG_STEPS.0 as u32, 0, 1, steps, 0, 0, 0].map(u32::to_le_bytes).concat()
}
/// One more order in this step, before all others
fn giveAt(history: &mut History, step: u32, mut bytes: Vec<u8>) {
    match history.orders.binary_search_by_key(&step, |(at, _)| *at) {
        Ok(at) => {
            bytes.append(&mut history.orders[at].1);
            history.orders[at].1 = bytes
        }
        Err(at) => history.orders.insert(at, (step, bytes)),
    }
}
fn begin(history: &History, words: &Words) -> Game {
    let mut game = Game::begin(&page::folders(), history.began.clone(), words.threads()).unwrap_or_else(|error| panic!("{error}"));
    game.world.backwards = words.get("backwards").is_some();
    game
}
/// The orders of each step
fn orders(history: &History) -> impl Iterator<Item = (u32, &[u8])> {
    let mut all = history.orders.iter().peekable();
    (0..history.steps).map(move |step| (step, all.next_if(|(at, _)| *at == step).map_or(&[][..], |(_, orders)| &orders[..])))
}
fn show(a: &Game, state: &[u8]) {
    for it in a.differences_to(state) {
        println!("  {} {}: {}: {}  |  {}", it.part, it.whose, it.field, it.mine, it.its)
    }
}
fn milliseconds(since: Instant) -> f64 {
    since.elapsed().as_secs_f64() * 1000.0
}
fn units(game: &Game) -> usize {
    game.world.all::<object::Object>().count()
}

/// Each answer in the order of its question
fn rows(text: &[u8], words: &Words) -> bool {
    let [game, generals] = page::folders();
    #[cfg(not(target_family = "wasm"))]
    let game = words.get("maps").map_or(game.clone(), |maps| files::withMaps(game, files::Folder::new(maps)));
    let (files, seconds) = (line::openFiles(&[game, generals]), words.number("seconds", 120));
    let all: Vec<&str> = std::str::from_utf8(text).expect("settings are text").lines().collect();
    let (next, answers) = (std::sync::atomic::AtomicUsize::new(0), std::sync::Mutex::new(vec![None; all.len()]));
    std::thread::scope(|scope| {
        for _ in 0..words.threads() {
            scope.spawn(|| {
                while let Some((at, settings)) = Some(next.fetch_add(1, std::sync::atomic::Ordering::Relaxed)).and_then(|at| Some((at, all.get(at)?))) {
                    answers.lock().unwrap()[at] = Some(line::fight(&files, settings, seconds))
                }
            });
        }
    });
    for answer in answers.into_inner().unwrap().into_iter().flatten() {
        match answer {
            Ok(line::Fight { frames, left: [one, other] }) => println!("{frames} {one} {other}"),
            Err(error) => println!("{error}"),
        }
    }
    true
}

/// What each player has: money, buildings, and what of his can drive or walk
fn tell(game: &Game) {
    let w = &game.world;
    let has = |player: &object::Idx<object::Player>| {
        let index = w[*player].m_playerIndex;
        let his: Vec<_> = w.all::<Object>().filter(|it| w[*it].m_team.is_some_and(|team| w[team].m_player == index) && !w[*it].isEffectivelyDead()).collect();
        let buildings = his.iter().filter(|it| w.rules::<object::Rules>().thing(w[**it].m_template).isKindOf(enums::KindOfType::KINDOF_STRUCTURE)).count();
        format!("{index}: {} money, {buildings} buildings, {} units", w[*player].m_money.countMoney(), his.len() - buildings)
    };
    let all = w.the::<object::PlayerList>().m_players.iter().filter(|player| w[**player].m_isPlayableSide).map(has);
    println!("frame {}: {}", w.frame, all.collect::<Vec<_>>().join("; "))
}

/// Whoever was there from the start has said his first word by this step.
const FIRST_WORDS: u32 = 100;
fn play(history: &History, words: &Words) -> Option<Game> {
    let mut game = begin(history, words);
    let begins = Instant::now();
    let (written, mut alike): (std::collections::BTreeMap<u32, u32>, usize) = (history.words.iter().copied().collect(), 0);
    let (tells, looks) = (words.number("tell", u32::MAX), words.number("whole", u32::MAX));
    let (mut known, mut owners) = (std::collections::BTreeSet::new(), whole::Owners::new());
    for (step, orders) in orders(history) {
        game.frame(orders);
        if step % tells == tells - 1 {
            tell(&game)
        }
        if step % looks == looks - 1 {
            for fault in whole::faults(&mut game.world, &mut owners).into_iter().filter(|it| known.insert(it.clone())) {
                println!("frame {}: {fault}", game.world.frame)
            }
        }
        for (step, word) in game.said() {
            // Where a state was asked for the word is another number.
            let Some(other) = written.get(&step).filter(|_| !history.asked.contains(&step)) else { continue };
            if *other != word {
                let first = history.words.first().map_or(0, |(at, _)| *at);
                let why = if first > FIRST_WORDS {
                    format!(
                        ". Its player went on from the state of another machine behind step {first}, and has no orders from before: take the game of somebody who was there all the time"
                    )
                } else {
                    String::new()
                };
                println!("another game within the last steps before step {step}, frame {}{why}", game.world.frame);
                return None;
            }
            alike += 1
        }
    }
    let time = milliseconds(begins) / history.steps.max(1) as f64;
    println!(
        "{:08x} behind frame {}, {} things, {} words on the way are the same, {time:.2} ms a frame. Not there yet: {}",
        game.sum(),
        game.world.frame,
        units(&game),
        alike,
        world::missing().join(", ")
    );
    // Only a build with debug assertions knows them.
    world::readAgain().iter().for_each(|place| println!("reads somebody again after a deed: {place}"));
    if let Some(file) = words.get("keep") {
        std::fs::write(file, game.history()).unwrap_or_else(|error| panic!("{file}: {error}"))
    }
    if let Some(file) = words.get("state") {
        std::fs::write(file, line::pack(&game.state())).unwrap_or_else(|error| panic!("{file}: {error}"))
    }
    Some(game)
}

fn mix(sum: u32, word: u32) -> u32 {
    (sum ^ word).wrapping_mul(16777619)
}
/// Small sums of the state that another engine can make too: for `brief`
fn sumsOf(world: &mut World) -> [u32; 3] {
    const BASIS: u32 = 2166136261;
    let one = |w: &W, it: object::Obj| {
        let (m, at) = (&w[it].m_transform, w[it].getPosition());
        let health = Object::getActiveBody(w, it).map_or(0.0, |body| w[body].m_currentHealth);
        [at.x, at.y, at.z, m[0][0], m[1][0], health].iter().fold(mix(BASIS, w.number(it)), |sum, it| mix(sum, it.to_bits()))
    };
    let places = world.ask(|w| object::allObjects(w).map(|it| one(w, it)).fold(0u32, u32::wrapping_add));
    let w = &*world;
    let owner = |module| w.owner::<_, Object>(module).map_or(0, |it| w.number(it));
    let (sleeps, heap) = w.heap().fold((0u32, BASIS), |(all, order), (module, frame)| {
        let one = mix(mix(BASIS, owner(module)), frame);
        (all.wrapping_add(one), mix(order, one))
    });
    [places, sleeps, heap]
}
/// Until it stops, or comes to the end
fn brief(history: &History, words: &Words, last: u32, mut out: impl Write) -> std::io::Result<()> {
    let mut game = begin(history, words);
    for (_, orders) in orders(history) {
        let (random, [places, sleeps, heap]) = (game.world.random, sumsOf(&mut game.world));
        writeln!(out, "x {} {} {:x?} {places:x} {sleeps:x} {heap:x}", game.world.frame, random.draws, random.words)?;
        out.flush()?;
        if game.world.frame >= last {
            break;
        }
        game.frame(orders);
    }
    println!("{}", world::missing().join(", "));
    Ok(())
}
/// What judge/rustturns.ts writes of the other engine, for judge/rustjudge.ts --far: a line behind each frame, and with each 30th one sum of all things
fn far(mut game: Game, history: &History, last: u32, out: &str) -> std::io::Result<()> {
    let mut out = std::io::BufWriter::new(std::fs::File::create(out)?);
    let rules = game.rules.clone();
    for (_, orders) in orders(history) {
        if game.world.frame >= last {
            break;
        }
        game.frame(orders);
        out.write_all(saves::brief(&mut game.world, &rules).as_bytes())?
    }
    println!("{}", world::missing().join("\n"));
    out.flush()
}
fn turns(history: &History, words: &Words) -> std::io::Result<()> {
    let text = |name: &str| words.get(name).map_or(Ok(String::new()), std::fs::read_to_string);
    let (seeds, wanted) = (saves::seedsOf(&text("like")?), saves::wantedOf(&text("want")?));
    let (from, last) = (words.number("from", 0), words.number("last", u32::MAX));
    if let Some(path) = words.get("brief") {
        return brief(history, words, last, std::io::BufWriter::new(std::fs::File::create(path)?));
    }
    if let Some(out) = words.get("far") {
        return far(begin(history, words), history, last, out);
    }
    let mut out = std::fs::File::create(words.get("log").unwrap_or("turns.log"))?;
    let mut game = Game::beforeItsFirstFrame(&page::folders(), history.began.clone(), 1).unwrap_or_else(|error| panic!("{error}"));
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
    for (_, orders) in orders(history) {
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

fn look(history: &History, words: &Words) -> bool {
    let (object, from, every) = (words.number("object", 1), words.number("from", 0), words.number("every", 30));
    let mut game = begin(history, words);
    let mut last = None;
    for (step, orders) in orders(history) {
        game.frame(orders);
        let Some(it) = game.world.find::<Object>(object).filter(|_| step >= from) else { continue };
        let health = game.world.ask(|w| Object::getActiveBody(w, it).map_or(0.0, |body| w[body].m_currentHealth));
        let w = &game.world;
        let at = w[it].getPosition();
        let mut line = format!("frame {}: {:.1}, {:.1}, {:.1}, health {health}, angle {:?}", w.frame, at.x, at.y, at.z, w[it].getOrientation());
        let ai = w[it].m_ai.map(|ai| &w[ai]);
        let state = ai.map(|ai| (ai.m_stateMachine.m_currentState, ai.m_hasPath, ai.m_waitingForPath, ai.m_isBlocked, ai.m_isBlockedAndStuck));
        if let Some(ai) = ai {
            let goal = ai.m_stateMachine.m_goalPosition;
            line += &format!(
                ", state {}, goal {:.0}, {:.0}{}{}{}{}, source {:?}, victim {:?}",
                ai.m_stateMachine.m_currentState,
                goal.x,
                goal.y,
                ai.m_path
                    .filter(|_| ai.m_hasPath)
                    .and_then(|path| w[path].m_nodes.last())
                    .map_or(String::new(), |end| format!(", has a way to {:.0}, {:.0}", end.m_pos.x, end.m_pos.y)),
                if ai.m_waitingForPath { ", waits for one" } else { "" },
                if ai.m_isBlocked { ", blocked" } else { "" },
                if ai.m_isBlockedAndStuck { ", stuck" } else { "" },
                ai.m_lastCommandSource,
                ai.m_currentVictimID
            )
        }
        if step % every == 0 || state != last {
            println!("{line}")
        }
        last = state
    }
    true
}

/// What happens in a mission: each script whose conditions hold, and behind it what it does.
fn scripts(history: &History, words: &Words) -> bool {
    let (from, last) = (words.number("from", 0), words.number("last", u32::MAX));
    let mut game = begin(history, words);
    for (_, orders) in orders(history) {
        let isAsked = (from..=last).contains(&game.world.frame);
        game.world.the_mut::<scripts::ScriptEngine>().m_trace = isAsked.then(Vec::new);
        game.frame(orders);
        let trace = game.world.the_mut::<scripts::ScriptEngine>().m_trace.take().unwrap_or_default();
        trace.iter().filter(|line| !line.ends_with(" 0")).for_each(|line| println!("{line}"));
        if game.world.frame > last {
            break;
        }
    }
    true
}

/// A game that a page has handed over, beside one that begins with its settings alone, as a referee has it. Both have to have the same states.
fn room(history: &History, words: &Words) -> bool {
    let Start::Handed(bytes) = &history.began else { return false };
    let settings = Start::Room(String::from_utf8_lossy(&line::Handed::read(bytes).settings).into());
    let (mut page, mut referee) = (begin(history, words), begin(&History { began: settings, ..Default::default() }, words));
    for (step, orders) in orders(history) {
        if page.sum() != referee.sum() {
            println!("step {step}: the referee has another state than the page");
            show(&referee, &page.state());
            return false;
        }
        page.frame(orders);
        referee.frame(orders);
    }
    println!("behind frame {} both are the same, {} things", page.world.frame, units(&page));
    true
}

fn hand(history: &History, words: &Words) -> bool {
    let every = words.number("every", 30);
    let (mut first, mut second) = (begin(history, words), begin(history, words));
    let (mut bytes, mut wrong) = (0, 0);
    for (step, orders) in orders(history) {
        if step % every == 0 {
            let state = first.state();
            bytes = state.len();
            if words.get("anew").is_some() {
                second = begin(history, words)
            }
            if let Err(error) = second.take(&state) {
                println!("step {step}: {}", error.0);
                return false;
            }
        }
        if first.sum() != second.sum() {
            println!("step {step}: the sums are not the same when the state has just been taken");
            for (one, other) in first.world.sums().into_iter().zip(second.world.sums()).filter(|(one, other)| one != other) {
                println!("  {}: {:x}, {:x}", one.0, one.1, other.1)
            }
            return false;
        }
        first.frame(orders);
        second.frame(orders);
        if first.sum() != second.sum() {
            println!("frame {}, {} steps after the state was taken:", first.world.frame, step % every + 1);
            show(&first, &second.state());
            wrong += 1;
            if wrong == 5 {
                return false;
            }
            second.take(&first.state()).unwrap_or_else(|error| panic!("{}", error.0))
        }
    }
    println!("behind frame {} both are the same, {} things; the last state had {bytes} bytes", first.world.frame, units(&first));
    wrong == 0
}

fn save(history: &History, words: &Words) -> bool {
    let every = words.number("every", 30);
    let (mut first, mut second) = (begin(history, words), begin(history, words));
    let (mut bytes, mut wrong) = (0, 0);
    for (step, orders) in orders(history) {
        if step % every == 0 {
            bytes = first.save().unwrap_or_else(|error| panic!("step {step}: {}", error.0)).len()
        }
        first.frame(orders);
        second.frame(orders);
        if first.sum() != second.sum() {
            println!("frame {}, {} steps after it was saved:", first.world.frame, step % every + 1);
            show(&first, &second.state());
            wrong += 1;
            if wrong == 5 {
                return false;
            }
            second.take(&first.state()).unwrap_or_else(|error| panic!("{}", error.0))
        }
    }
    println!("behind frame {} both are the same, {} things; the last file had {bytes} bytes", first.world.frame, units(&first));
    wrong == 0
}

fn late(history: &History, words: &Words) -> bool {
    const LATE: u32 = 0x1f53_a000;
    let every = words.number("every", 600);
    let (mut game, mut copy) = (begin(history, words), begin(history, words));
    let mut found = std::collections::BTreeMap::new();
    for (step, orders) in orders(history) {
        // Frame 0 stands for none.
        if step == 1 {
            game.world.goOnLater(LATE)
        }
        game.frame(orders);
        if step % every != every - 1 {
            continue;
        }
        copy.take(&game.state()).unwrap_or_else(|error| panic!("{}", error.0));
        copy.frame(&rateOrder(30));
        let high = LATE..game.world.frame + 20_000;
        copy.world.eachField(|class, field, bytes| {
            let number = |four: &[u8]| four.first_chunk().map_or(0, |it| u32::from_le_bytes(*it));
            let isHigh = |it: &u32| high.contains(it);
            // What has no names may have it anywhere.
            let one = if field.is_empty() { bytes.windows(4).map(number).find(isHigh) } else { bytes.rchunks_exact(4).map(number).find(isHigh) };
            if let Some(number) = one {
                let name: String = field.split(['[', ']']).step_by(2).collect();
                found.entry(format!("{class}: {name}")).or_insert((step, number - LATE));
            }
        })
    }
    println!("{} things behind frame {}", units(&game), game.world.frame - LATE);
    found.iter().for_each(|(name, (step, frame))| println!("  {name}, in step {step}: {frame}"));
    found.is_empty()
}

fn beside(history: &History, other: &History, words: &Words) -> bool {
    let (mut first, mut second) = (begin(history, words), begin(other, words));
    let (ours, mut theirs) = (orders(history), orders(other));
    for _ in 0..words.number("later", 1) {
        second.frame(theirs.next().map_or(&[], |(_, orders)| orders));
    }
    // An army that somebody has left to chance is drawn here, and the page that kept the game had drawn it before. By Optimized nobody asks these numbers any more.
    if !first.world.isExact() {
        second.world.random = first.world.random
    }
    // Each order as its kind, its player and the first words of its arguments
    let text = |mut orders: &[u8]| {
        let mut all = Vec::new();
        let word = |at: usize, orders: &[u8]| orders.get(at * 4..at * 4 + 4).map_or(0, |it| u32::from_le_bytes([it[0], it[1], it[2], it[3]]));
        while orders.len() >= 12 {
            let count = word(2, orders) as usize;
            let arguments: Vec<String> = (0..count).map(|at| word(3 + 4 * at, orders).to_string()).collect();
            all.push(format!("{} of {} ({})", word(0, orders), word(1, orders), arguments.join(" ")));
            orders = orders.get(12 + 16 * count..).unwrap_or_default()
        }
        all.join(", ")
    };
    let mut last = (String::new(), String::new());
    for ((step, ours), (_, theirs)) in ours.zip(theirs) {
        if first.sum() != second.sum() {
            println!("before step {step}, frame {} and {}:", first.world.frame, second.world.frame);
            println!("  the orders of the last step: {}\n  and there: {}", last.0, last.1);
            show(&first, &second.state());
            return false;
        }
        last = (text(ours), text(theirs));
        first.frame(ours);
        second.frame(theirs);
    }
    println!("behind frame {} both are the same, {} things", first.world.frame, units(&first));
    true
}

fn weigh(history: &History, words: &Words) -> bool {
    let Some(mut game) = play(history, words) else { return false };
    let was = game.state();
    for steps in [30, 60, 30] {
        let begins = Instant::now();
        game.frame(&rateOrder(steps));
        println!("a step in which the game goes on with {steps} a second: {:.2} ms", milliseconds(begins))
    }
    game.take(&was).unwrap_or_else(|error| panic!("{}", error.0));
    let mut parts = game.world.weigh();
    parts.sort_by_key(|part| std::cmp::Reverse(part.2));
    println!("{} bytes of {} things:", parts.iter().map(|part| part.2).sum::<usize>(), units(&game));
    for (name, rows, bytes) in parts.iter().take(25) {
        println!("  {name}: {bytes} in {rows}")
    }
    let least = |does: &mut dyn FnMut()| {
        let round = |_| {
            let begins = Instant::now();
            does();
            milliseconds(begins)
        };
        (0..20).map(round).fold(f64::INFINITY, |a, b| if b < a { b } else { a })
    };
    println!("milliseconds, the least of 20 times: the sums {:.2}", least(&mut || drop(std::hint::black_box(game.world.sums()))));
    println!(
        "  a share of them in each step {:.3}",
        least(&mut || {
            std::hint::black_box((0..120).fold(0, |all, share| all ^ game.world.sum_of_share(share, 120)));
        }) / 120.0
    );
    println!("  the state written {:.2}", least(&mut || drop(std::hint::black_box(game.state()))));
    let state = game.state();
    println!("  and packed {:.2}: {} bytes become {}", least(&mut || drop(std::hint::black_box(line::pack(&state)))), state.len(), line::pack(&state).len());
    println!("  and taken {:.2}", least(&mut || game.take(&state).unwrap_or_else(|error| panic!("{}", error.0))));
    true
}

fn main() {
    let words = Words(std::env::args().skip(1).collect());
    let isGood = match &words.0.iter().map(String::as_str).collect::<Vec<_>>()[..] {
        ["again", _, ..] => play(&history(&words), &words).is_some(),
        ["room", _, ..] => room(&history(&words), &words),
        ["hand", _, ..] => hand(&history(&words), &words),
        ["save", _, ..] => save(&history(&words), &words),
        ["loaded", before, after, ..] => loaded::loaded([before, after], &words),
        ["turns", _, ..] => turns(&history(&words), &words).inspect_err(|error| eprintln!("{error}")).is_ok(),
        ["where"] => {
            println!("{}", std::env::current_exe().expect("it has a place").display());
            true
        }
        ["flip", _, ..] => flip::flip(&history(&words), &words),
        ["wild", _, ..] => wild::wild(&words),
        ["late", _, ..] => late(&history(&words), &words),
        ["look", _, ..] => look(&history(&words), &words),
        ["scripts", _, ..] => scripts(&history(&words), &words),
        ["time", _, ..] => time::time(&history(&words), &words),
        ["trucks", _, ..] => trucks::trucks(&history(&words), &words),
        ["hundred", _, ..] => hundred::hundred(&history(&words), &words),
        ["referee", ..] => {
            referee::referee(words.number("port", 8200) as u16, words.number("most", 4) as usize, words.number("threads", 1) as usize, words.get("maps"))
                .inspect_err(|error| eprintln!("{error}"))
                .is_ok()
        }
        ["rows", file, ..] => rows(&read(file), &words),
        ["weigh", _, ..] => weigh(&history(&words), &words),
        ["beside", _, file, ..] => {
            let mut other = History::read(&read(file)).unwrap_or_else(|error| panic!("{file}: {}", error.0));
            callUpgrades(&mut other, file, &words);
            beside(&history(&words), &other, &words)
        }
        ["differ", _, a, b] => {
            let history = history(&words);
            let mut game = begin(&history, &words);
            game.take(&line::unpack(&read(a), usize::MAX).unwrap_or_default()).unwrap_or_else(|error| panic!("{a}: {}", error.0));
            show(&game, &line::unpack(&read(b), usize::MAX).unwrap_or_default());
            true
        }
        _ => {
            println!(
                "line again | hand | save | late | time | hundred | scripts | weigh | flip GAME [NAME=VALUE...] | line wild NUMBERS | line differ GAME A B"
            );
            false
        }
    };
    std::process::exit(!isGood as i32)
}
