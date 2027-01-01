//! What many computer players cost: a skirmish of them, everybody against everybody, plays by itself, and behind each of some minutes stands how long its frames took and what for. The games lie in the folders that ZEROHOUR and GENERALS say;
//! our own maps have to lie among theirs, below Maps: judge/limit.ts sees to that.
//!
//!     limit [NAME=VALUE...]
//!         computers=8 level=medium,hard             so many, one after the other easy, medium, hard or brutal as the list says
//!         map=Meridian seed=7 cash=10000            or settings="US=1;..." as in the head of a recording
//!         steps=60 minutes=5,10,20,30               up to the last of these minutes of the game, and a table behind each
//!         deep=1                                    also how long the turns of each class and the deeds of each function took; the watch itself costs some of it
//!         slow=12                                   the longest frames by name: when, how long, and the three stages that took most of it; with deep=1 the six classes and functions too
//!         sums=600                                  the state of each part as a number, each so many frames: where the lines of two runs differ first they have parted
//!         beside=8 from=5000                        the same game once more on so many threads: from this frame on both are compared after each step, and it ends where they part, with the fields that differ. It measures nothing
//!         beside=dozing                             the same with one on which nobody dozes: it ends where something looks another way, or in the whole state every 300 steps another field differs than may, and says who and which
//!         late=500                                  with beside: each so many steps the second one takes the whole state of the first one, as whoever comes late or has parted, and has to go on like him
//!         order=exact                               by the rules Original, with no more than eight
//!         repairs=8                                 Optimized as it was with so many of the repairs (docs/repairs.md): what the newest cost
//!         hackers=10000 armies=1000 aside=1500      in place of computers who build: so many who sit in the middle and earn, and a battle of so many against so many, so far beside them. An easy computer plays against somebody who does nothing
//!         guards=5000 drives=1000                   so many more who guard the spot where they stand, and no enemy is near, and so many who drive from one place to another and back, a new order every 20 seconds
//!         clicks=60,300                             in these steps the first player sends all that he has to the far corner of the map with one order
//!         seconds=10,40                             in place of minutes
//!         thorough=1                                nobody dozes (World::isThorough): another sum of the state, and the same one of what can be seen
//!
//!         laid=8                                    with THREADS=1: a second table of what it would take on so many threads, for a machine that has other work, where no clock says it. Each part of the shared work is measured on the one thread
//!                                                   and goes to the thread that would be free first. What it costs to wake them, and that they share one memory, is not in it: `rust/x run threads` says the first
//!
//!         count=1                                   with THREADS=1: no time but the instructions of the processor, five for a nanosecond. They are the same whatever else the machine does. Linux alone, and only as root or where
//!                                                   kernel.perf_event_paranoid is 2 or less
//!
//! THREADS in the environment says on how many threads. On one it is the processor's time that is measured, where the system tells it.
//! The first word of its last line is a sum of the whole state: it is the same with each number of threads, natively, in Node and in a page.

use ai::AIUpdateInterfaceMembers;
use enums::KindOfType;
use math::basetype::Coord3D;
use object::{AIUpdateInterface, Object, PlayerList, REPAIRS, Rules};
use powers::HackInternetAIUpdate;
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::{Arc, Barrier, Mutex};
use std::time::{Duration, Instant};
use threads::Threads;
use world::{Order, Spent, World, clock};

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    if let Err(error) = play(&words) {
        eprintln!("{error}");
        std::process::exit(1)
    }
}

fn play(words: &[String]) -> Result<(), String> {
    let word = |name: &str| words.iter().find_map(|word| word.strip_prefix(name)?.strip_prefix('='));
    let number = |name: &str, other: u32| word(name).map_or(Ok(other), |text| text.parse::<u32>().map_err(|_| format!("{name}={text} is no number")));
    let (steps, slow) = (number("steps", 60)?, number("slow", 12)? as usize);
    let (times, second) = word("seconds").map_or((word("minutes").unwrap_or("5,10,20,30"), 60), |seconds| (seconds, 1));
    let until = times.split(',').map(|text| text.parse::<u32>().map(|time| time * second).map_err(|_| format!("{text} is no time")));
    let until: Vec<u32> = until.collect::<Result<_, _>>()?;
    let [hackers, guards, drives, armies] =
        [number("hackers", 0)?, number("guards", 0)?, number("drives", 0)?, number("armies", 0)?].map(|count| count as usize);
    let isPlaced = hackers + guards + drives + armies > 0;

    let mut files = files::FileSystem::default();
    let first = b"C:\\Generals\\";
    for (path, disk) in [&b""[..], first].into_iter().zip(page::folders()) {
        files.mount(path, disk)
    }
    files.init(first);
    let files = Arc::new(files);
    let order = if word("order") == Some("exact") { Order::Exact } else { Order::Fast(1) };
    let rules = || -> Result<Rules, String> {
        let mut rules = Rules::load(&files).map_err(|error| error.to_string())?;
        if order != Order::Exact {
            rules.repairFiles(number("repairs", REPAIRS as u32)? as i32)
        }
        Ok(rules)
    };
    let settings = match word("settings") {
        Some(settings) => settings.into(),
        None => {
            let slots = match isPlaced {
                true => "HNobody,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1:X:X:X:X:X:X:".into(),
                false => slotsOf(number("computers", 8)? as usize, word("level").unwrap_or("medium,hard"))?,
            };
            let (map, seed, cash) = (word("map").unwrap_or("Meridian"), number("seed", 7)?, number("cash", 10000)?);
            format!("US=1;SR=0;SC={cash};O=N;M=07maps/{map};MC=0;MS=0;SD={seed};C=100;S={slots};")
        }
    };
    let mut game = start::GameInfo::parse(&settings, &rules()?).ok_or_else(|| format!("these settings are not understood: {settings}"))?;
    let aside = number("aside", 0)? as f32;
    // What is placed, and who of them are to drive
    let put = |w: &mut World| -> Result<Vec<object::Obj>, String> {
        if !isPlaced {
            return Ok(Vec::new());
        }
        let middle = start::placed::middle(w);
        start::placed::hackers(w, hackers, middle).ok_or("nobody earns by these rules")?;
        start::placed::armies(w, armies, Coord3D { x: middle.x + aside, ..middle });
        start::placed::guards(w, guards, middle);
        Ok(start::placed::drivers(w, drives, middle))
    };
    if word("beside").is_some() {
        let areDozing = word("beside") == Some("dozing");
        let on = |threads: usize| -> Result<World, String> {
            let (mut w, _) = start::startNewGame(rules()?, &files, &mut game.clone(), order, steps, Arc::new(Threads::new(threads)))?;
            put(&mut w)?;
            Ok(w)
        };
        let mut both = [on(1)?, on(if areDozing { 1 } else { number("beside", 8)? as usize })?];
        both[1].isThorough = areDozing;
        return compare(both, number("from", 0)?, until.iter().max().unwrap_or(&0) * steps, number("late", 0)?, areDozing);
    }
    let begin = Instant::now();
    let (mut w, _) = start::startNewGame(rules()?, &files, &mut game, order, steps, Arc::new(Threads::from_environment()))?;
    println!("{} computers, {} threads, {steps} steps a second; begun in {:.1} s", computers(&w).len(), w.threads.count(), begin.elapsed().as_secs_f64());

    let isAlone = w.threads.count() == 1;
    if number("count", 0)? != 0 && !(isAlone && threads::count_instructions()) {
        return Err("the instructions of the processor cannot be counted here: it takes one thread, and a system that allows it".into());
    }
    w.watch_it(number("deep", 0)? != 0);
    w.isThorough = number("thorough", 0)? != 0;
    let (mut turns, mut sites) = (Done::new(), Done::new());
    let (sums, laid) = (number("sums", 0)?, number("laid", 1)?);
    w.threads.laid_on.store(laid as usize, Relaxed);
    let (mut last, mut sofar) = (0, BTreeMap::new());
    let drivers = put(&mut w)?;
    if isPlaced {
        let middle = start::placed::middle(&w);
        println!(
            "around {:.0} {:.0}: {hackers} who sit and earn, {guards} who stand on guard, {drives} who drive, and {armies} of each side who fight",
            middle.x, middle.y
        )
    }
    let clicks =
        word("clicks").unwrap_or("").split(',').filter(|text| !text.is_empty()).map(|text| text.parse::<u32>().map_err(|_| format!("{text} is no step")));
    let clicks: Vec<u32> = clicks.collect::<Result<_, _>>()?;
    for until in until {
        let mut frames = Vec::new();
        while w.frame < until * steps {
            let turn = w.frame / (20 * steps);
            if !drivers.is_empty() && (w.frame % (20 * steps) == 0 || frames.is_empty() && last == 0) {
                start::placed::drive(&mut w, &drivers, turn % 2 == 1)
            }
            let (frame, begin) = (w.frame, clock(isAlone));
            if clicks.contains(&frame) {
                start::placed::sendAll(&mut w)
            }
            logic::update(&mut w);
            let time = clock(isAlone) - begin;
            if sums != 0 && w.frame % sums == 0 {
                let all: Vec<String> = w.sums().iter().filter(|(_, sum)| *sum != 0).map(|(name, sum)| format!("{name} {:08x}", *sum as u32)).collect();
                println!("sums {}: {}", w.frame, all.join(", "))
            }
            let mut what = Vec::new();
            if let Some(watch) = &mut w.watch {
                for (all, more) in [(&mut turns, std::mem::take(&mut watch.turns)), (&mut sites, std::mem::take(&mut watch.sites))] {
                    what.extend(more.iter().map(|(name, it)| (*name, it.all)));
                    more.iter().for_each(|(name, it)| all.entry(name).or_default().add(it))
                }
            }
            what.sort_by_key(|it| std::cmp::Reverse(it.1));
            what.truncate(6);
            frames.push(Frame { frame, time, stages: stagesOf(&w, &mut sofar), what })
        }
        let name = if second == 1 { "Seconds" } else { "Minutes" };
        println!("\n{name} {last} to {}: {}", until / second, standing(&mut w));
        sayMemory(&w);
        say(&frames, slow, steps);
        if laid > 1 && isAlone {
            println!("  The same, laid on {laid} threads:");
            frames.iter_mut().for_each(Frame::lay);
            say(&frames, slow, steps)
        }
        sayDeep(std::mem::take(&mut turns), std::mem::take(&mut sites), frames.len());
        last = until / second
    }
    let sum = w.sums().iter().fold(0, |sum: u64, (_, it)| sum.rotate_left(7) ^ it);
    println!("\n{:016x} is what can be seen", logic::seen(&mut w));
    println!("Not there yet: {}\n{sum:016x} is the state in frame {}", world::missing().join(", "), w.frame);
    Ok(())
}

/// Each world has its frames on a thread of its own, as in a program of its own: what a search leaves behind for the next one lies there.
fn compare(worlds: [World; 2], from: u32, last: u32, late: u32, areDozing: bool) -> Result<(), String> {
    let worlds = worlds.map(Mutex::new);
    let (steps, done) = (Barrier::new(3), Barrier::new(3));
    let isOver = AtomicBool::new(false);
    std::thread::scope(|scope| {
        for world in &worlds {
            let (steps, done, isOver) = (&steps, &done, &isOver);
            scope.spawn(move || {
                loop {
                    steps.wait();
                    if isOver.load(Relaxed) {
                        return;
                    }
                    logic::update(&mut world.lock().unwrap());
                    done.wait();
                }
            });
        }
        let mut result = Ok(());
        loop {
            steps.wait();
            if isOver.load(Relaxed) {
                return result;
            }
            done.wait();
            let (mut one, mut other) = (worlds[0].lock().unwrap(), worlds[1].lock().unwrap());
            // The cells of a map are many, and who walks over them stands in his own row too.
            let isSmall = |name: &str| name != "Pathfinder" && name != "PartitionManager";
            if one.frame % 1000 == 0 {
                println!("frame {}", one.frame)
            }
            if areDozing {
                // All that there is every ten seconds of thirty frames, and what can be seen in each step
                let (isSame, isWhole) = (logic::seen(&mut one) == logic::seen(&mut other), one.frame % 300 == 0);
                if one.frame >= from && (!isSame || isWhole) {
                    let mut state = Vec::new();
                    other.put_state(&mut state);
                    let all = one.differencesBut(&state, 100_000, &MAY_DIFFER).unwrap_or_default();
                    if !isSame || !all.is_empty() {
                        let (mine, its) = (looks(&mut one), looks(&mut other));
                        let differ = mine.iter().zip(&its).filter(|(a, b)| a != b).take(8);
                        differ.for_each(|(a, b)| println!("{a}\n  and where nobody dozes\n{b}"));
                        all.iter().take(40).for_each(|it| println!("  {} {}: {}: {} and {}", it.part, it.whose, it.field, it.mine, it.its));
                        let what = if isSame { "nobody sees it yet, but all is not the same" } else { "they have parted" };
                        result = Err(format!("{what} in frame {}: {} things and {}", one.frame, mine.len(), its.len()))
                    }
                }
            } else if one.frame >= from && one.sumsOf(isSmall) != other.sumsOf(isSmall) {
                let mut state = Vec::new();
                other.put_state(&mut state);
                for it in one.differences(&state, 6).unwrap_or_default() {
                    println!("{} of {}: {}: {} and {}", it.part, it.whose, it.field, it.mine, it.its)
                }
                result = Err(format!("they have parted in frame {}", one.frame))
            }
            if late != 0 && one.frame % late == 0 && result.is_ok() {
                let mut state = Vec::new();
                one.put_state(&mut state);
                result = other.take_state(&mut &state[..]).map_err(|error| format!("frame {}: {}", one.frame, error.0))
            }
            isOver.store(result.is_err() || one.frame >= last, Relaxed)
        }
    })
}
/// What is another where somebody dozes: when he has his next turn; what a hacker counts, as the frame in which he is done in place of the turns until then; when he would brake, which each order to walk sets anew; and a speed that is worked
/// out when somebody asks for it
const MAY_DIFFER: [&str; 5] = ["nextCallFrame", "sleepTill", "framesRemaining", "donutTimer", "velMag"];
/// How each thing looks, in words
fn looks(w: &mut World) -> Vec<String> {
    w.ask(|w| {
        let of = |it: object::Obj| {
            let (me, body) = (&w[it], Object::getActiveBody(w, it).map_or(0.0, |body| w[body].m_currentHealth));
            let pos = me.getPosition();
            let state = me.m_ai.map_or(0, |ai| w[ai].getCurrentStateID());
            let name = text::shown(&Object::getTemplate(w, it).m_nameString);
            format!(
                "{} {name}: {} {} {}, {}, health {body}, state {state}, {:?} {:?} {:?}",
                w.number(it),
                pos.x,
                pos.y,
                pos.z,
                me.getOrientation(),
                me.m_modelCondition,
                me.m_status,
                me.m_disabledMask
            )
        };
        w.the::<object::GameLogic>().objects.iter().map(|it| of(*it)).collect()
    })
}
/// Everybody has a side and a place by chance.
fn slotsOf(computers: usize, levels: &str) -> Result<String, String> {
    let level = |level| match level {
        "easy" => Ok("CE"),
        "medium" => Ok("CM"),
        "hard" => Ok("CH"),
        "brutal" => Ok("CB"),
        _ => Err(format!("{level} is none of easy, medium, hard and brutal")),
    };
    let levels: Vec<&str> = levels.split(',').map(level).collect::<Result<_, _>>()?;
    let slot = |i: usize| if i < computers { format!("{},-1,-1,-1,-1:", levels[i % levels.len()]) } else { "X:".into() };
    Ok((0..start::MAX_SLOTS.max(computers)).map(slot).collect())
}
fn computers(w: &World) -> Vec<u8> {
    let list = w.the::<PlayerList>();
    (0u8..).zip(&list.m_players).filter(|(_, player)| w[**player].m_isSkirmishAI).map(|(i, _)| i).collect()
}
/// Who is there at the end of these minutes
fn standing(w: &mut World) -> String {
    let (mut units, mut buildings, mut all) = (BTreeMap::new(), BTreeMap::new(), 0);
    w.ask(|w| {
        for it in w.the::<object::GameLogic>().objects.iter().copied() {
            all += 1;
            let Some(player) = Object::getPlayerIndex(w, it).filter(|_| !w[it].isEffectivelyDead()) else { continue };
            let is = |kind| Object::isKindOf(w, it, kind);
            if is(KindOfType::KINDOF_STRUCTURE) {
                *buildings.entry(player).or_insert(0) += 1
            } else if is(KindOfType::KINDOF_INFANTRY) || is(KindOfType::KINDOF_VEHICLE) || is(KindOfType::KINDOF_AIRCRAFT) {
                *units.entry(player).or_insert(0) += 1
            }
        }
    });
    // What they are at: who sits and earns, who is on his way, who shoots at somebody, and who stands
    let mut are = [0; 4];
    w.ask(|w| {
        for it in w.the::<object::GameLogic>().objects.iter().copied().filter(|it| !w[*it].isEffectivelyDead()) {
            let is = |kind| Object::isKindOf(w, it, kind);
            let Some(ai) = w[it].m_ai.filter(|_| is(KindOfType::KINDOF_INFANTRY) || is(KindOfType::KINDOF_VEHICLE) || is(KindOfType::KINDOF_AIRCRAFT)) else {
                continue;
            };
            let earns = ai.down::<HackInternetAIUpdate>().is_some_and(|ai| w[ai].isHackingPackingOrUnpacking());
            are[if earns {
                0
            } else if w[ai].m_currentVictimID != enums::ObjectID::INVALID_ID {
                2
            } else if AIUpdateInterface::isMoving(w, ai) {
                1
            } else {
                3
            }] += 1
        }
    });
    let players = computers(w);
    let of = |counts: &BTreeMap<u8, u32>| players.iter().filter_map(|player| counts.get(player)).sum::<u32>();
    let alive = players.iter().filter(|player| buildings.contains_key(player)).count();
    format!(
        "{alive} computers have a building, {} units and {} buildings are theirs, {all} things in all; of all units {} sit and earn, {} are on their way, {} shoot at somebody, {} stand",
        of(&units),
        of(&buildings),
        are[0],
        are[1],
        are[2],
        are[3]
    )
}
fn sayMemory(w: &World) {
    let mut rows = w.room();
    rows.sort_by_key(|(_, bytes, _)| std::cmp::Reverse(*bytes));
    let all = rows.iter().map(|it| it.1).sum::<usize>() >> 20;
    let most: Vec<String> = rows.iter().take(6).map(|(name, bytes, size)| format!("{name} {} (each {size} bytes)", bytes >> 20)).collect();
    let room: Vec<String> = w.the::<large::Large>().room().iter().map(|(what, bytes)| format!("{what} {}", bytes >> 20)).collect();
    println!("  memory {} MB: rows {all}, most of it {}; {}", memory(), most.join(", "), room.join(", "))
}
/// Of the whole program, in MB
fn memory() -> usize {
    #[cfg(target_family = "wasm")]
    return core::arch::wasm32::memory_size(0) >> 4;
    #[cfg(not(target_family = "wasm"))]
    {
        let text = std::fs::read_to_string("/proc/self/statm").unwrap_or_default();
        text.split(' ').nth(1).and_then(|pages| pages.parse::<usize>().ok()).unwrap_or(0) >> 8
    }
}

/// Of a stage its time, what of it was on one thread, and what more threads would have spared
type Times = (Duration, Duration, Duration);
struct Frame {
    frame: u32,
    time: Duration,
    stages: BTreeMap<&'static str, Times>,
    /// With deep=1 what took most of it: turns of a class, deeds and what else has a name
    what: Vec<(&'static str, Duration)>,
}
impl Frame {
    /// As it would be with more threads
    fn lay(&mut self) {
        for (all, _, spared) in self.stages.values_mut() {
            *all = all.saturating_sub(*spared);
            self.time = self.time.saturating_sub(std::mem::take(spared))
        }
    }
}
type Done = BTreeMap<&'static str, Spent>;
fn stagesOf(w: &World, sofar: &mut BTreeMap<&'static str, Times>) -> BTreeMap<&'static str, Times> {
    let stages = w.watch.iter().flat_map(|watch| &watch.stages).filter(|stage| stage.name != "between frames");
    let since = |stage: &world::Stage| {
        let now = (stage.time, stage.time.saturating_sub(stage.shared), stage.spared);
        let before = sofar.insert(stage.name, now).unwrap_or_default();
        (stage.name, (now.0 - before.0, now.1.saturating_sub(before.1), now.2 - before.2))
    };
    stages.map(since).collect()
}
fn ms(time: Duration) -> f64 {
    time.as_secs_f64() * 1e3
}
/// The middle one, 95 and 99 of 100, and the longest
fn parts(mut list: Vec<f64>) -> String {
    list.sort_by(f64::total_cmp);
    [0.5, 0.95, 0.99, 1.0].map(|part| format!("{:9.3}", list[((part * list.len() as f64) as usize).min(list.len() - 1)])).concat()
}
fn say(frames: &[Frame], slow: usize, steps: u32) {
    if frames.is_empty() {
        return;
    }
    let count = frames.len() as f64;
    let over = |most: f64| frames.iter().filter(|it| ms(it.time) > most).count();
    println!("  ms of a step                 mean      50%      95%      99%  longest   of it on one thread");
    println!("  {:22}{:9.3}{}", "all", frames.iter().map(|it| ms(it.time)).sum::<f64>() / count, parts(frames.iter().map(|it| ms(it.time)).collect()));
    let mut stages: BTreeMap<&str, (f64, f64)> = BTreeMap::new();
    for (name, (all, alone, _)) in frames.iter().flat_map(|it| &it.stages) {
        let sum = stages.entry(name).or_default();
        *sum = (sum.0 + ms(*all), sum.1 + ms(*alone))
    }
    let mut stages: Vec<(&str, (f64, f64))> = stages.into_iter().collect();
    stages.sort_by(|a, b| b.1.0.total_cmp(&a.1.0));
    for (name, (all, alone)) in stages.into_iter().filter(|(_, (all, _))| *all / count >= 0.001) {
        let each = frames.iter().map(|it| it.stages.get(name).map_or(0.0, |times| ms(times.0))).collect();
        println!("  {name:22}{:9.3}{}{:12.3}", all / count, parts(each), alone / count)
    }
    let seconds = frames.chunks(steps as usize).map(|second| (second.iter().map(|it| ms(it.time)).sum::<f64>(), second[0].frame));
    let worst = seconds.max_by(|a, b| a.0.total_cmp(&b.0)).unwrap_or_default();
    println!("  longer than 5 ms: {}, 10: {}, 16: {}, 30: {}, of {}", over(5.0), over(10.0), over(16.0), over(30.0), frames.len());
    println!("  the worst second of the game took {:.0} ms, from frame {} on", worst.0, worst.1);
    // What a picture shows is not one step, but whether the clock goes on: a game is at full speed as long as ten seconds of it take no more than ten.
    let ten = 10 * steps as usize;
    if frames.len() >= ten {
        let sums = frames.windows(ten).step_by(steps as usize).map(|ten| ten.iter().map(|it| ms(it.time)).sum::<f64>());
        println!("  the worst ten seconds: {:.3} ms a step", sums.fold(0.0, |most, it| if it > most { it } else { most }) / ten as f64)
    }
    let mut longest: Vec<&Frame> = frames.iter().collect();
    longest.sort_by_key(|it| std::cmp::Reverse(it.time));
    for it in longest.into_iter().take(slow) {
        let mut stages: Vec<_> = it.stages.iter().collect();
        stages.sort_by_key(|(_, times)| std::cmp::Reverse(times.0));
        let stages: Vec<String> = stages.into_iter().take(3).map(|(name, times)| format!("{name} {:.1}", ms(times.0))).collect();
        let what: Vec<String> = it.what.iter().map(|(name, time)| format!("{} {:.1}", site(name), ms(*time))).collect();
        println!("    frame {} ({:.1} s): {:.1} ms: {}", it.frame, it.frame as f64 / steps as f64, ms(it.time), stages.join(", "));
        if !what.is_empty() {
            println!("        {}", what.join(", "))
        }
    }
}
/// Of the name of a closure in a closure: the function in which it stands
fn site(name: &str) -> String {
    let inner = name.rsplit_once('<').map_or(name, |(_, inner)| inner);
    let words: Vec<&str> = inner.split("::").filter(|word| !word.starts_with("{{")).collect();
    words[words.len().saturating_sub(2)..].join("::")
}
/// Of the turns and deeds of these minutes
fn sayDeep(turns: Done, sites: Done, count: usize) {
    let count = count.max(1) as f64;
    let list = |all: Done, short: fn(&str) -> String| {
        let mut list: Vec<(&&str, &Spent)> = all.iter().filter(|(_, it)| ms(it.all) * 1e3 / count >= 0.5 || ms(it.longest) >= 1.0).collect();
        list.sort_by_key(|(_, it)| std::cmp::Reverse(it.all));
        for (name, it) in list.into_iter().take(60) {
            println!("  {:60}{:10.1}{:10.2}{:10.2}", short(name), ms(it.all) * 1e3 / count, it.count as f64 / count, ms(it.longest))
        }
    };
    if !turns.is_empty() {
        println!("  turns of each class on all threads together   microseconds of a step, how many, the longest in ms");
        list(turns, |name| name.into());
        println!("  deeds, conditions and actions of scripts");
        list(sites, site)
    }
}
