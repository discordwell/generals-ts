//! How fast the clock of a match can go on so many threads: the same stretch of one match again and again, from one state. What has to be done behind each other counts, the rules and the reading of the engine, and not the letters, which are written beside them (letters.rs).

use crate::form::View;
use crate::game::{Game, files};
use crate::letters::{Letters, Moment, Shared, Turn};
use crate::log::{Entry, Log};
use crate::tape::{Player, Tape};
use crate::{Words, made};
use door::{Door, Limit, Viewer, Who};
use std::collections::BTreeMap;
use std::path::Path;
use std::sync::{Arc, RwLock};
use std::time::{Duration, Instant};
use threads::Threads;

/// Steps from one look of the door to the next, as in a match of many
pub const BEAT: u32 = 4;
/// Behind a state much has to be worked out once that is no part of it, so these steps do not count.
pub const WARM: u32 = 20;
/// So large a letter may be.
const ROOM: usize = 2400;
/// So many of the steps of a stretch are its worst ones.
const WORST: usize = 100;

/// Letters for so many, as in a match, out of what the door has read
struct Guests {
    door: Arc<RwLock<Door>>,
    letters: Letters,
    viewers: Vec<Shared>,
    beat: u32,
    took: Duration,
}
impl Guests {
    fn new(game: &Game, door: Door, count: usize, threads: usize) -> Result<Guests, String> {
        let viewer = |player: &u8| Shared::new(Viewer::new(Who::Player(*player), 7, Limit::default()));
        let (door, viewers) = (Arc::new(RwLock::new(door)), game.players.iter().flatten().cycle().take(count).map(viewer).collect());
        let letters = Letters::new(door.clone(), threads, || ()).map_err(|error| error.to_string())?;
        Ok(Guests { door, letters, viewers, beat: 0, took: Duration::ZERO })
    }
    /// Whether the door may read: the last letters are written.
    fn areDone(&mut self) -> bool {
        self.took += self.letters.take().map_or(Duration::ZERO, |it| it.took);
        self.letters.isFree()
    }
    fn write(&mut self) {
        let across = self.door.read().map_or(0.0, |door| door.world.across);
        let at = |i: usize| (across * (0.1 + (i % 9) as f32 / 10.0)) as u32;
        // He looks somewhere, and elsewhere after some seconds. What he says comes back a tenth of a second later.
        let (beat, confirmed) = (self.beat as usize, self.beat.checked_sub(2).map(|it| (it, u64::MAX)));
        let turns = self.viewers.iter().enumerate().map(|(who, viewer)| Turn {
            who,
            viewer: viewer.clone(),
            series: 0,
            becomes: None,
            confirmed: confirmed.into_iter().collect(),
            view: View { x: at(who + beat / 50), y: at(who / 9 + beat / 70), across: 300, up: 200 },
            room: Some(ROOM),
        });
        self.letters.begin(Moment { at: 0, step: 0, speed: 100 }, None, turns.collect());
        self.beat += 1
    }
}

/// Of each step what its stages took, and how much of it was done by one thread alone, in milliseconds
#[derive(Default)]
pub struct Stages {
    names: Vec<&'static str>,
    before: Vec<[f64; 2]>,
    steps: Vec<Vec<[f64; 2]>>,
}
impl Stages {
    pub fn note(&mut self, world: &world::World) {
        let Some(watch) = &world.watch else { return };
        let milliseconds = |time: Duration| time.as_secs_f64() * 1000.0;
        // What was between two steps is not of them.
        let stages = || watch.stages.iter().filter(|it| it.name != "between frames");
        let now: Vec<[f64; 2]> = stages().map(|it| [milliseconds(it.time), milliseconds(it.time.saturating_sub(it.shared))]).collect();
        self.names = stages().map(|it| it.name).collect();
        self.before.resize(now.len(), [0.0; 2]);
        self.steps.push(now.iter().zip(&self.before).map(|(now, before)| [0, 1].map(|i| now[i] - before[i])).collect());
        self.before = now
    }
    /// Of each stage the time of a step, and what of it was done by one thread alone
    pub fn ofAStep(&self) -> Vec<(&'static str, [f64; 2])> {
        let mean =
            |stage: usize| [0, 1].map(|i| self.steps.iter().filter_map(|it| it.get(stage)).map(|it| it[i]).sum::<f64>() / self.steps.len().max(1) as f64);
        self.names.iter().enumerate().map(|(stage, name)| (*name, mean(stage))).collect()
    }
    fn say(mut self, rate: f64) {
        let whole = |it: &Vec<[f64; 2]>| it.iter().map(|it| it[0]).sum::<f64>();
        self.steps.sort_by(|a, b| whole(b).total_cmp(&whole(a)));
        let of =
            |some: &[Vec<[f64; 2]>], stage: usize, i: usize| some.iter().filter_map(|it| it.get(stage)).map(|it| it[i]).sum::<f64>() / some.len().max(1) as f64;
        let worst = &self.steps[..self.steps.len().min(WORST)];
        let mut all: Vec<usize> = (0..self.names.len()).collect();
        all.sort_by(|a, b| of(&self.steps, *b, 0).total_cmp(&of(&self.steps, *a, 0)));
        for stage in all.into_iter().take(24) {
            let [time, alone, worstTime, worstAlone] = [(&self.steps[..], 0), (&self.steps[..], 1), (worst, 0), (worst, 1)].map(|(some, i)| of(some, stage, i));
            println!(
                "    {:<20} {:6.1} ms of a second, {:6.1} by one thread; a step {time:5.2}, {alone:5.2}; of the worst {worstTime:5.2}, {worstAlone:5.2}",
                self.names[stage],
                time * rate,
                alone * rate
            )
        }
    }
}

/// What the turns of each class have taken in a second of the match, on all threads together, and what the deeds of each function, which one thread does
fn deeply(world: &world::World, seconds: f64) {
    for (what, all) in world.watch.iter().flat_map(|watch| [("turns", &watch.turns), ("deeds", &watch.sites)]) {
        let mut all: Vec<_> = all.iter().collect();
        all.sort_by_key(|(_, spent)| std::cmp::Reverse(spent.all));
        for (name, spent) in all.into_iter().take(30) {
            let [time, longest] = [spent.all, spent.longest].map(|it| it.as_secs_f64() * 1000.0);
            println!("    {what} {name:<60} {:6.1} ms of a second, {:7.0} of them, the longest {longest:.2}", time / seconds, spent.count as f64 / seconds)
        }
    }
}

/// `at=300,780` seconds of the match, `on=1,2,4,8` threads, `measured=600` steps of each, or as much of the match with half as many: `rates=60,30`. The match itself is as for `host play`. In the place of `at`: `from=FILE,FILE`, states that `host hours` has left with the same words.
/// `viewers=64`: for so many letters are written beside it, on half as many threads or `letters=2`. `clocked=yes`: no step begins before it is due, as in a match. `stages=yes`: what of a step takes how long, and how much of that is done by one thread alone;
/// `stages=deep`: also each class and each deed, whose measuring itself takes some of the time. With `count=yes` and `on=1` these are no times but the instructions of the processor, five for a nanosecond: the same whatever else the machine does, for a before and after.
pub fn pace(words: &Words) -> Result<(), String> {
    let list = |name: &str, other: &str| -> Result<Vec<u32>, String> {
        let text = words.text(name).unwrap_or(other);
        text.split(',').map(|it| it.parse().map_err(|_| format!("{name}={text} are no numbers"))).collect()
    };
    let (moments, counts, many) = (list("at", "300,780")?, list("on", "1,2,4,8")?, words.number("measured", 600)?);
    let (rates, viewers, isClocked) = (list("rates", "60")?, words.number("viewers", 0)? as usize, words.text("clocked").is_some());
    let (files, setup) = (files(words.text("maps").map(Path::new)), made(words)?);
    if words.text("count").is_some() && !threads::count_instructions() {
        return Err("count=yes: this system does not count them, or does not say so".into());
    }
    let begin = |threads: Threads| -> Result<Game, String> {
        let mut game = Game::begin(&files, &setup, Arc::new(threads))?;
        game.step(&[]);
        Ok(game)
    };
    // Each state with its step, and how many steps a second it has
    let mut played = None;
    let mut reached = |second: u32| -> Result<(u32, u32, Vec<u8>), String> {
        let (game, step) = match &mut played {
            Some(it) => it,
            none => none.insert((begin(Threads::from_environment())?, 0)),
        };
        while *step < second * setup.steps {
            game.step(&[]);
            game.forgetShown();
            *step += 1
        }
        Ok((*step, game.rate(), game.state()))
    };
    let read = |file: &str| match Log::stateIn(&std::fs::read(file).map_err(|error| format!("{file}: {error}"))?) {
        Some(Entry::State { step, rate, bytes, .. }) => Ok((step, rate, bytes)),
        _ => Err(format!("{file} is no state")),
    };
    let stretches = match words.text("from") {
        Some(all) => all.split(',').map(String::from).collect(),
        None => vec![String::new(); moments.len()],
    };
    for (i, file) in stretches.iter().enumerate() {
        let (step, rateThen, state) = if file.is_empty() { reached(moments[i])? } else { read(file)? };
        let mut sums = BTreeMap::new();
        println!(
            "second {}: a state of {:.1} MB, and {many} steps from it. {:.1} ms are there for each",
            step / setup.steps,
            state.len() as f64 / 1e6,
            1000.0 / f64::from(setup.steps)
        );
        // Twice, so that one sees how much such a number is worth.
        for (count, rate) in counts.iter().chain(&counts).flat_map(|count| rates.iter().map(move |rate| (count, *rate))) {
            let (many, beat) = (many * rate / setup.steps, BEAT * rate / setup.steps);
            let mut other = begin(Threads::new(*count as usize))?;
            other.take(&state, rateThen)?;
            let mut door = Door::new(&mut other.world);
            door.look(&mut other.world);
            other.goOnWith(rate);
            (0..WARM * rate / setup.steps).for_each(|_| other.step(&[]));
            door.look(&mut other.world);
            let mut guests = Guests::new(&other, door, viewers, words.number("letters", count.div_ceil(2))? as usize)?;
            let (mut steps, mut isDue, mut stages) = (Vec::new(), false, Stages::default());
            if let Some(how) = words.text("stages") {
                other.world.watch_it(how == "deep")
            }
            let period = Duration::from_secs_f64(1.0 / f64::from(rate));
            let (start, mut next) = (Instant::now(), Instant::now());
            for i in 1..=many {
                if isClocked {
                    std::thread::sleep(next.saturating_duration_since(Instant::now()));
                    next = (next + period).max(Instant::now())
                }
                let began = Instant::now();
                other.step(&[]);
                let (ran, mut read) = (began.elapsed(), Duration::ZERO);
                stages.note(&other.world);
                isDue |= i.is_multiple_of(beat);
                if isDue && guests.areDone() {
                    isDue = false;
                    let began = Instant::now();
                    if let Ok(mut door) = guests.door.write() {
                        door.read(&mut other.world)
                    }
                    read = began.elapsed();
                    guests.write()
                }
                steps.push([ran, read])
            }
            let lasted = start.elapsed();
            let sum = |of: usize, all: &[[Duration; 2]]| all.iter().map(|it| it[of]).sum::<Duration>().as_secs_f64() * 1000.0;
            // Of a second of the match, whatever steps it has
            let each = |time: f64| time * f64::from(rate) / f64::from(many);
            let (rules, reads, letters) = (each(sum(0, &steps)), each(sum(1, &steps)), each(guests.took.as_secs_f64() * 1000.0));
            steps.sort_by_key(|[ran, read]| std::cmp::Reverse(*ran + *read));
            // Of the rules alone: in the middle, and of 99 in 100
            let mut rulesOnly: Vec<f64> = steps.iter().map(|[ran, _]| ran.as_secs_f64() * 1000.0).collect();
            rulesOnly.sort_by(f64::total_cmp);
            let share = |share: f64| rulesOnly.get((rulesOnly.len() as f64 * share) as usize).copied().unwrap_or(0.0);
            let worst = &steps[..steps.len().min(WORST)];
            let ofWorst = |of: usize| sum(of, worst) / worst.len().max(1) as f64;
            let [ran, read] = steps.first().copied().unwrap_or_default();
            println!(
                "  {count} threads, {rate} steps: of a second {rules:.0} ms for the rules and {reads:.0} to read the engine, {:.0} % in all, beside it {letters:.0} for letters; {:.1} ms a step for the rules, {:.1} in the middle, {:.1} of 99 in 100, in the worst {} {:.1} and {:.1} to read, the longest {:.0} with both; the clock at {:.0} %; {} MB",
                (rules + reads) / 10.0,
                rules / f64::from(rate),
                share(0.5),
                share(0.99),
                worst.len(),
                ofWorst(0),
                ofWorst(1),
                (ran + read).as_secs_f64() * 1000.0,
                f64::from(many) / f64::from(rate) / lasted.as_secs_f64() * 100.0,
                crate::hours::memory()[0]
            );
            stages.say(f64::from(rate));
            deeply(&other.world, f64::from(many) / f64::from(rate));
            sums.entry(rate).or_insert_with(Vec::new).push(other.sum())
        }
        // For whoever compares two builds of this program
        sums.iter().for_each(|(rate, all)| println!("  the state behind it with {rate} steps: {:016x}", all[0]));
        if sums.values().any(|all: &Vec<u64>| all.iter().any(|it| *it != all[0])) {
            return Err(format!("they have not all done the same from step {step} on, so the times say nothing: {sums:x?}"));
        }
    }
    Ok(())
}

/// What a second of readings weighs, what it takes to keep and to read them, and whether whoever watches later gets the same letters out of them, byte for byte: `from=FILE seconds=60 whole=10` (each so many seconds a whole one), and the words of the match
pub fn tape(words: &Words) -> Result<(), String> {
    let (files, setup) = (files(words.text("maps").map(Path::new)), made(words)?);
    let (seconds, whole) = (words.number("seconds", 60)?, words.number("whole", 10)?);
    let mut game = Game::begin(&files, &setup, Arc::new(Threads::from_environment()))?;
    game.step(&[]);
    let bytes = std::fs::read(words.text("from").ok_or("from=FILE")?).map_err(|error| error.to_string())?;
    let Some(Entry::State { rate, bytes, .. }) = Log::stateIn(&bytes) else { return Err("from=FILE is no state".into()) };
    game.take(&bytes, rate)?;
    let (mut door, mut tape, mut player) = (Door::new(&mut game.world), Tape::default(), Player::default());
    let viewer = || Viewer::new(Who::Watcher, 7, Limit::default());
    let mut pairs: Vec<[Viewer; 2]> = (0..3).map(|_| [viewer(), viewer()]).collect();
    let (beats, every) = (seconds * 15, whole * 15);
    let (mut sizes, mut wholes, mut writes, mut reads, mut sees, mut differ, mut letters) = (Vec::new(), Vec::new(), Vec::new(), Vec::new(), Vec::new(), 0, 0);
    let milliseconds = |from: Instant| from.elapsed().as_secs_f64() * 1000.0;
    for beat in 0..beats {
        (0..game.rate() / 15).for_each(|_| game.step(&[]));
        door.stands = game.stands();
        door.read(&mut game.world);
        let began = Instant::now();
        door.see();
        sees.push(milliseconds(began));
        let (began, isWhole) = (Instant::now(), beat % every == 0);
        let bytes = tape.write(&door.world, isWhole);
        writes.push(milliseconds(began));
        if isWhole {
            wholes.push(bytes.len())
        } else {
            sizes.push(bytes.len())
        }
        let began = Instant::now();
        player.read(&bytes).map_err(|_| format!("reading {beat} cannot be read"))?;
        reads.push(milliseconds(began));
        for (i, pair) in pairs.iter_mut().enumerate() {
            let across = f64::from(door.world.across);
            let view = seen::View { x: across * (0.2 + 0.3 * i as f64), y: across * (0.3 + 0.2 * ((beat / 75) % 3) as f64), across: 300.0, up: 200.0 };
            let mut made = pair.iter_mut().zip([&door, &player.door]).map(|(viewer, door)| {
                viewer.look(door);
                viewer.confirm(beat as i32 - 2, u64::MAX);
                viewer.letter(door, &view, ROOM)
            });
            letters += 1;
            differ += u32::from(made.next() != made.next())
        }
    }
    let mean = |all: &[f64]| all.iter().sum::<f64>() / all.len().max(1) as f64;
    let most = |all: &[f64]| all.iter().copied().fold(0.0, |most: f64, it| if it > most { it } else { most });
    let (sum, large) = (sizes.iter().sum::<usize>() as f64 / sizes.len().max(1) as f64, wholes.iter().sum::<usize>() as f64 / wholes.len().max(1) as f64);
    println!(
        "{} things, {} events that last, {} notes; a reading {:.1} kB ({:.1} at most), a whole one {:.0} kB: a second {:.0} kB, 180 seconds {:.0} MB",
        door.world.things.len(),
        door.world.lasting.len(),
        door.world.notes.len(),
        sum / 1e3,
        sizes.iter().max().copied().unwrap_or(0) as f64 / 1e3,
        large / 1e3,
        (sum * 15.0 + large / f64::from(whole)) / 1e3,
        (sum * 15.0 + large / f64::from(whole)) * 180.0 / 1e6
    );
    println!(
        "  to keep one {:.2} ms ({:.1} at most), to read it and to see {:.2} ({:.1}); the door's own see {:.2} ({:.1})",
        mean(&writes),
        most(&writes),
        mean(&reads),
        most(&reads),
        mean(&sees),
        most(&sees)
    );
    println!("  {letters} letters for who watches, {differ} of them others than out of the door itself");
    Ok(())
}
