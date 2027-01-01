//! What happens in each frame of a game in the original's order, turn by turn, in the lines that judge/rustturns.ts writes of the engine in TypeScript: its head says what they are. judge/rustjudge.ts holds the two against each
//! other, so the first line that differs says whose turn, which random number or which object it was.

use crate::gamelogic::namesOf;
use crate::*;
use logic::GameLogic;
use object::*;
use std::collections::BTreeMap;
use std::fmt::Write;
use std::sync::{Arc, Mutex, MutexGuard};
use text::shown;
use thing::ObjectMembers;
use world::{Done, Idx, UpdateModule, World};
use xfer::{Result, XferJudge};

/// The names of an object's pieces and their bytes, as hexadecimal digits
type Pieces = Vec<(String, String)>;
#[derive(Default)]
struct Log {
    rules: Option<Arc<Rules>>,
    text: String,
    /// The objects that are wanted in this frame, and how they stood when somebody looked last
    watched: BTreeMap<u32, Pieces>,
}
static LOG: Mutex<Log> = Mutex::new(Log { rules: None, text: String::new(), watched: BTreeMap::new() });
fn log() -> MutexGuard<'static, Log> {
    LOG.lock().unwrap_or_else(|error| error.into_inner())
}

/// What is read of the other engine's log: its random numbers at the beginning of each frame
pub type Seeds = BTreeMap<u32, (u32, [u32; 6])>;
pub fn seedsOf(text: &str) -> Seeds {
    let mut all = Seeds::new();
    for line in text.lines().filter_map(|line| line.strip_prefix("frame ")) {
        let words: Vec<&str> = line.split(' ').collect();
        if let [frame, draws, seed @ ..] = &words[..]
            && let (Ok(frame), Ok(draws)) = (frame.parse(), draws.parse())
        {
            let mut all_six = [0; 6];
            seed.iter().zip(&mut all_six).for_each(|(word, to)| *to = u32::from_str_radix(word, 16).unwrap_or(0));
            all.insert(frame, (draws, all_six));
        }
    }
    all
}
/// A line for each frame, with the numbers of those who are wanted in it
pub fn wantedOf(text: &str) -> BTreeMap<u32, Vec<u32>> {
    text.lines()
        .filter_map(|line| {
            let mut numbers = line.split(' ').filter_map(|word| word.parse().ok());
            Some((numbers.next()?, numbers.collect()))
        })
        .collect()
}

/// Whoever asks a weapon for its status lets it note that it has loaded, and in the original many ask only for the picture. Also those that a module has beside the three of its thing.
/// The answer is what they had noted, for `forget`: that the judge has asked changes nothing in the game.
fn askWeapons(w: &mut World, of: Option<Obj>) -> Vec<(Idx<Weapon>, enums::WeaponStatus)> {
    let all: Vec<Idx<Weapon>> = w.all::<Weapon>().filter(|it| of.is_none() || w.owner(*it) == of).collect();
    let ask = |weapon: Idx<Weapon>| {
        let (noted, status) = (w[weapon].m_status, w[weapon].statusAt(w.frame));
        if status != enums::WeaponStatus::PRE_ATTACK {
            w[weapon].m_status = status
        }
        (weapon, noted)
    };
    all.into_iter().map(ask).collect()
}
fn forget(w: &mut World, noted: Vec<(Idx<Weapon>, enums::WeaponStatus)>) {
    noted.into_iter().for_each(|(weapon, status)| w[weapon].m_status = status)
}
fn sumOf(w: &mut World, names: &mut Names, object: Obj, detail: bool) -> Result<XferJudge> {
    let mut judge = XferJudge::new(detail);
    judge.leavesOut = true;
    w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut judge, names }))?;
    Ok(judge)
}
fn piecesOf(w: &mut World, rules: &Arc<Rules>, object: Obj) -> Pieces {
    let noted = askWeapons(w, Some(object));
    let mut names = namesOf(w, rules.clone());
    let sum = sumOf(w, &mut names, object, true);
    forget(w, noted);
    match sum {
        Ok(judge) => judge
            .detail
            .unwrap_or_default()
            .lines()
            .filter_map(|line| line.strip_prefix(". ")?.split_once(" raw "))
            .map(|(name, bytes)| (name.into(), bytes.into()))
            .collect(),
        Err(error) => vec![("?".into(), error.0.into())],
    }
}
fn seed(w: &World) -> String {
    w.random.words.iter().fold(w.random.draws.to_string(), |text, word| format!("{text} {word:x}"))
}

/// Whoever is watched has changed since the last look: in the turn of `author`.
fn look(w: &mut World, log: &mut Log, author: &str) {
    let Some(rules) = log.rules.clone() else { return };
    for (id, before) in &mut log.watched {
        let Some(object) = w.find::<Object>(*id) else { continue };
        let now = piecesOf(w, &rules, object);
        if now == *before {
            continue;
        }
        if before.len() != now.len() && !before.is_empty() {
            let _ = write!(log.text, "w {id} {author}|:{}", before.len());
            before.iter().chain(&now).for_each(|(name, bytes)| _ = write!(log.text, "|{name}|{bytes}"));
            log.text.push('\n')
        } else if !before.is_empty() {
            let _ = write!(log.text, "w {id} {author}");
            for ((name, now), (_, before)) in now.iter().zip(&*before).filter(|(now, before)| now.1 != before.1) {
                let _ = write!(log.text, "|{name}|{before}|{now}");
            }
            log.text.push('\n')
        }
        *before = now
    }
}
fn drawn(w: &mut World, log: &mut Log) {
    for line in w.drawn.as_mut().map(std::mem::take).unwrap_or_default() {
        let _ = writeln!(log.text, "{line}");
    }
}
fn done(w: &mut World, what: Done) {
    let mut log = log();
    drawn(w, &mut log);
    match what {
        Done::Turn(module, sleep) => {
            let author = authorOf(w, module);
            let _ = writeln!(log.text, "t {author} {}", sleep.min(0x3fffffff));
            look(w, &mut log, &author)
        }
        Done::Part(name) => {
            let _ = writeln!(log.text, "p {name}");
            look(w, &mut log, name)
        }
    }
}

/// From now on all that happens is written down. The answer is how all stands now.
pub fn listen(w: &mut World, rules: &Arc<Rules>, wanted: &BTreeMap<u32, Vec<u32>>) -> String {
    w.done = Some(done);
    w.drawn = Some(Vec::new());
    *log() = Log { rules: Some(rules.clone()), ..Default::default() };
    watch(w, w.frame, wanted);
    let heap: String = heap(w).into_iter().map(|line| format!("h {line}\n")).collect();
    stand(w, rules) + &heap
}
fn heap(w: &World) -> Vec<String> {
    w.heap().map(|(module, frame)| format!("{} {frame}", authorOf(w, module))).collect()
}
fn authorOf(w: &World, module: Idx<UpdateModule>) -> String {
    let owner = w.owner::<_, Object>(module).map_or(0, |owner| w.number(owner));
    format!("{}#{owner}", w.the::<ModuleClasses>().get(module.class()).class.name)
}
fn watch(w: &mut World, frame: u32, wanted: &BTreeMap<u32, Vec<u32>>) {
    let mut log = log();
    log.watched = wanted.get(&frame).into_iter().flatten().map(|id| (*id, Vec::new())).collect();
    look(w, &mut log, "begin")
}
/// A frame, and what has happened in it and how all stands then. Its random numbers begin as those of the other engine do.
pub fn frame(w: &mut World, rules: &Arc<Rules>, seeds: &Seeds, wanted: &BTreeMap<u32, Vec<u32>>) -> String {
    beginFrame(w, seeds, wanted);
    logic::update(w);
    endFrame(w, rules)
}
/// The two halves, for whoever lets the frame pass himself.
pub fn beginFrame(w: &mut World, seeds: &Seeds, wanted: &BTreeMap<u32, Vec<u32>>) {
    let number = w.frame + 1;
    if let Some((draws, words)) = seeds.get(&number) {
        (w.random.draws, w.random.words) = (*draws, *words)
    }
    let _ = writeln!(log().text, "frame {number} {}", seed(w));
    watch(w, number, wanted)
}
pub fn endFrame(w: &mut World, rules: &Arc<Rules>) -> String {
    {
        let mut log = log();
        drawn(w, &mut log);
        look(w, &mut log, "disabled")
    }
    stand(w, rules)
}
/// How all stands now
fn stand(w: &mut World, rules: &Arc<Rules>) -> String {
    let mut text = std::mem::take(&mut log().text);
    let _ = writeln!(text, "end {} {}", w.frame, seed(w));
    let noted = askWeapons(w, None);
    let mut names = namesOf(w, rules.clone());
    let list: Vec<Obj> = w.the::<GameLogic>().objects.iter().rev().copied().collect();
    for object in list {
        // What cannot be written is wrong: it points to somebody who is not there.
        let sum = sumOf(w, &mut names, object, false).map_or_else(|error| error.0.into(), |judge| format!("{:08x}", judge.sum));
        let _ = writeln!(text, "o {} {} {sum}", w.number(object), shown(&rules.TheThingFactory[w[object].m_template].m_nameString));
    }
    let sum = w.now_nobody(|w| {
        let mut judge = XferJudge::new(false);
        crate::teamfactory::xferTeamFactory(w, &mut Linked { xfer: &mut judge, names: &mut names }).map(|()| judge.sum)
    });
    forget(w, noted);
    let _ = writeln!(text, "b TeamFactory {}", sum.map_or_else(|error| error.0.into(), |sum| format!("{sum:08x}")));
    w.now_nobody(|w| {
        for kind in &w.the::<TeamFactory>().m_prototypes {
            for team in &w[*kind].m_teamInstances {
                let members: Vec<String> = Team::members(w, *team).map(|it| w.number(it).to_string()).collect();
                if !members.is_empty() {
                    let _ = writeln!(text, "m {} {} {}", w[*team].m_id, w[*kind].m_id, members.join(" "));
                }
            }
        }
    });
    let watched: Vec<u32> = log().watched.keys().copied().collect();
    for id in watched {
        let Some(object) = w.find::<Object>(id) else { continue };
        let pieces: Vec<String> = piecesOf(w, rules, object).into_iter().map(|(name, bytes)| format!("{name}|{bytes}")).collect();
        let _ = writeln!(text, "f {id} {}", pieces.join("|"));
    }
    text
}

/// A line that says little: the frame, its random numbers, and now and then one number for all objects and one for the heap of those who wait for their turns.
pub fn brief(w: &mut World, rules: &Arc<Rules>) -> String {
    const EVERY: u32 = 30;
    let mut line = format!("x {} {}", w.frame, seed(w));
    if w.frame.is_multiple_of(EVERY) {
        let noted = askWeapons(w, None);
        let mut names = namesOf(w, rules.clone());
        let list: Vec<Obj> = w.the::<GameLogic>().objects.iter().rev().copied().collect();
        let sum = list.into_iter().fold(XferJudge::BASIS, |sum, object| {
            let own = sumOf(w, &mut names, object, false).map_or(0, |judge| judge.sum);
            [w.number(object), own].iter().fold(sum, |sum, word| (sum ^ word).wrapping_mul(16777619))
        });
        let waiting = heap(w).iter().flat_map(|line| line.bytes()).fold(XferJudge::BASIS, |sum, byte| (sum ^ byte as u32).wrapping_mul(16777619));
        forget(w, noted);
        let _ = write!(line, " {sum:x}.{waiting:x}");
    }
    line + "\n"
}
/// The random numbers go on from here: the words of a line of `brief`, behind the frame.
pub fn startFrom(w: &mut World, words: &str) {
    if let Some((draws, words)) = seedsOf(&format!("frame 0 {words}")).remove(&0) {
        (w.random.draws, w.random.words) = (draws, words)
    }
}
