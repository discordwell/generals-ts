//! What the match costs, second by second, and the few words that the program says. No name, no address and no ticket is ever in them.

use crate::net::Net;
use std::collections::BTreeMap;
use std::sync::atomic::Ordering::Relaxed;
use std::time::{Duration, Instant};

/// What one second has cost
#[derive(Clone, Copy, Default, Debug)]
pub struct Second {
    /// Since the beginning
    pub at: u32,
    /// Milliseconds of the rules and of the letters, and of the longest step with both
    pub rules: f64,
    /// For the door to read the engine, and that with all letters
    pub reads: f64,
    pub letters: f64,
    pub longest: f64,
    pub steps: u32,
    /// Letters and their bytes, without heads, and all bytes of all lines
    pub count: u32,
    pub bytes: u64,
    pub up: u64,
    pub down: u64,
    /// Milliseconds of all processors together for this program, also on a machine that has other work
    pub processor: u64,
}
/// What the clock waits for in a step, one thing behind the other
#[derive(Clone, Copy)]
pub enum Part {
    /// What has come over the lines, and the letters that are ready on their way out
    Hears,
    /// Who is there, the orders of all, and the log
    Orders,
    /// The sums for the second machine, and the state that is kept
    Keeps,
    Rules,
    /// The door reads the engine.
    Reads,
    /// What each letter shall have, and what there is to say beside them
    Turns,
}
const PARTS: [&str; 6] = ["what comes", "orders", "what is kept", "the rules", "to read the engine", "turns"];
/// So many steps are the worst ones of a minute.
const WORST: usize = 100;
/// Of this program since it began, in milliseconds, and its memory in megabytes, where the system tells them
fn usage() -> (u64, u64) {
    let stat = std::fs::read_to_string("/proc/self/stat").unwrap_or_default();
    // Behind the name, which may have anything in it
    let words: Vec<u64> = stat.rsplit(')').next().unwrap_or("").split_whitespace().skip(1).map(|word| word.parse().unwrap_or(0)).collect();
    let at = |i: usize| words.get(i).copied().unwrap_or(0);
    ((at(10) + at(11)) * 10, at(20) * 4096 / 1_000_000)
}
/// Of each thread of this program since it began: its name without a number, how long it has worked, and how long it has waited for a processor, in milliseconds
fn threads() -> BTreeMap<u64, (String, [f64; 2])> {
    let all = std::fs::read_dir("/proc/self/task").into_iter().flatten().flatten();
    all.filter_map(|it| {
        let name = std::fs::read_to_string(it.path().join("comm")).ok()?;
        let times = std::fs::read_to_string(it.path().join("schedstat")).ok()?;
        let mut times = times.split_whitespace().map(|word| word.parse::<f64>().unwrap_or(0.0) / 1e6);
        let name = name.trim().trim_end_matches(|it: char| it.is_ascii_digit() || it == ' ').to_string();
        Some((it.file_name().to_str()?.parse().ok()?, (name, [times.next()?, times.next()?])))
    })
    .collect()
}
/// Of all processors of this machine since it began: what was wanted and somebody else has had, on a rented machine that shares them with others, and all of it
pub fn taken() -> [f64; 2] {
    let all = std::fs::read_to_string("/proc/stat").unwrap_or_default();
    let words: Vec<f64> = all.lines().next().unwrap_or("").split_whitespace().skip(1).take(8).map(|word| word.parse().unwrap_or(0.0)).collect();
    [words.get(7).copied().unwrap_or(0.0), words.iter().sum()]
}
pub struct Watch {
    steps: u32,
    taken: [f64; 2],
    /// Milliseconds of each part of this step, and of all steps of this minute
    parts: [f32; PARTS.len()],
    minutes: Vec<[f32; PARTS.len()]>,
    threads: BTreeMap<u64, (String, [f64; 2])>,
    threadsAt: Instant,
    began: Instant,
    secondAt: Instant,
    pub beats: u32,
    beatsBefore: u32,
    now: Second,
    last: Second,
    /// Those of this minute, or of so many seconds as MINUTE in the environment says, for whoever measures something that lasts a minute
    seconds: Vec<Second>,
    each: usize,
    traffic: (usize, usize),
    /// How large the last state was that was kept, and for how long the clock waited for it, in milliseconds
    state: (usize, f64),
    processor: u64,
    rate: u32,
}
impl Watch {
    /// The lines are older than the match, when it is not the first one.
    pub fn new(steps: u32, net: &Net) -> Watch {
        let now = Instant::now();
        Watch {
            steps,
            taken: taken(),
            parts: Default::default(),
            minutes: Vec::new(),
            threads: threads(),
            threadsAt: now,
            began: now,
            secondAt: now,
            beats: 0,
            beatsBefore: 0,
            now: Second::default(),
            last: Second { steps, ..Default::default() },
            seconds: Vec::new(),
            each: std::env::var("MINUTE").ok().and_then(|it| it.parse().ok()).unwrap_or(60),
            state: (0, 0.0),
            traffic: (net.up.load(Relaxed), net.down.load(Relaxed)),
            processor: usage().0,
            rate: steps,
        }
    }
    pub fn say(&self, text: &str) {
        println!("{:>6} s: {text}", self.began.elapsed().as_secs())
    }
    /// Since `from` the clock has waited for this.
    pub fn waited(&mut self, part: Part, from: Instant) {
        self.parts[part as usize] += from.elapsed().as_secs_f32() * 1000.0
    }
    pub fn letter(&mut self, size: usize) {
        self.now.count += 1;
        self.now.bytes += size as u64
    }
    pub fn looked(&mut self, from: Instant) {
        self.now.reads += from.elapsed().as_secs_f64() * 1000.0
    }
    /// They are written beside the match, which does not wait for them.
    pub fn letters(&mut self, took: Duration) {
        self.now.letters += took.as_secs_f64() * 1000.0
    }
    /// Whether a beat of so many steps has come round with the last one. With half as many steps the count goes up by two.
    pub fn isBeat(&self, every: u32) -> bool {
        self.beats / every != self.beatsBefore / every
    }
    /// How fast the clock of the match goes, in percent
    pub fn speed(&self) -> u32 {
        (self.last.steps * 100 / self.steps).clamp(1, 100)
    }
    /// `counted`: how far the clock of the match has gone, in steps as it had them at its beginning. `rate`: how many it makes a second now
    pub fn step(&mut self, counted: u32, rate: u32, began: Instant, ran: Instant, net: &Net) {
        self.beatsBefore = self.beats;
        self.beats += counted.max(1);
        self.now.steps += counted;
        self.rate = rate;
        self.minutes.push(std::mem::take(&mut self.parts));
        self.now.rules += ran.duration_since(began).as_secs_f64() * 1000.0;
        let all = began.elapsed().as_secs_f64() * 1000.0;
        if all > self.now.longest {
            self.now.longest = all
        }
        if self.secondAt.elapsed().as_secs_f64() < 1.0 {
            return;
        }
        let (up, down) = (net.up.load(Relaxed), net.down.load(Relaxed));
        (self.now.up, self.now.down) = ((up - self.traffic.0) as u64, (down - self.traffic.1) as u64);
        self.traffic = (up, down);
        let (processor, _) = usage();
        self.now.processor = processor - self.processor;
        self.processor = processor;
        self.now.at = self.began.elapsed().as_secs() as u32;
        self.last = std::mem::take(&mut self.now);
        self.seconds.push(self.last);
        self.secondAt = Instant::now();
        if self.seconds.len() == self.each {
            self.say(&self.minute());
            self.say(&self.whatWaits());
            let works = self.whoWorks();
            self.say(&works);
            self.seconds.clear();
            self.minutes.clear()
        }
    }
    /// For what the clock has waited in a step of the last minute, in the middle and in the worst hundred
    fn whatWaits(&self) -> String {
        let mut all: Vec<&[f32; PARTS.len()]> = self.minutes.iter().collect();
        let whole = |it: &[f32; PARTS.len()]| it.iter().sum::<f32>();
        all.sort_by(|a, b| whole(b).total_cmp(&whole(a)));
        let of = |some: &[&[f32; PARTS.len()]], part: usize| some.iter().map(|it| it[part]).sum::<f32>() / some.len().max(1) as f32;
        let worst = &all[..all.len().min(WORST)];
        let parts: Vec<String> = PARTS.iter().enumerate().map(|(i, name)| format!("{name} {:.2} ({:.1})", of(&all, i), of(worst, i))).collect();
        format!("    of a step, in milliseconds, and of the {} worst of {}: {}", worst.len(), all.len(), parts.join(", "))
    }
    /// How many processors the threads of each name have had since the last time, and how many they have waited for
    fn whoWorks(&mut self) -> String {
        let (now, lasts) = (threads(), self.threadsAt.elapsed().as_secs_f64() * 1000.0);
        let mut all: BTreeMap<&str, (u32, [f64; 2])> = BTreeMap::new();
        for (thread, (name, times)) in &now {
            let before = self.threads.get(thread).map_or([0.0; 2], |(_, times)| *times);
            let (count, sum) = all.entry(name).or_default();
            *count += 1;
            (0..2).for_each(|i| sum[i] += (times[i] - before[i]) / lasts)
        }
        let all: Vec<String> = all.iter().map(|(name, (count, [works, waits]))| format!("{count} {name} {works:.2} ({waits:.2})")).collect();
        let (before, taken) = (self.taken, taken());
        let part = (taken[0] - before[0]) * 100.0 / (taken[1] - before[1]).max(1.0);
        (self.threads, self.threadsAt, self.taken) = (now, Instant::now(), taken);
        format!(
            "    processors by threads, and those that they have waited for: {}; {part:.1} % of this machine's were taken away from it by whoever it belongs to",
            all.join(", ")
        )
    }
    pub fn saved(&mut self, size: usize, began: Instant) {
        self.state = (size, began.elapsed().as_secs_f64() * 1000.0)
    }
    /// The last minute in a line
    pub fn minute(&self) -> String {
        let last = &self.seconds[..];
        let count = last.len().max(1) as f64;
        let most = |of: fn(&Second) -> f64| last.iter().map(of).fold(0.0, |most, it| if it > most { it } else { most });
        let mean = |of: fn(&Second) -> f64| last.iter().map(of).sum::<f64>() / count;
        let tens = last.windows(last.len().clamp(1, 10)).map(|ten| ten.iter().map(|it| it.steps).sum::<u32>() as f64 / ten.len() as f64);
        let worstTen = tens.fold(f64::MAX, |least, it| if it < least { it } else { least });
        format!(
            "the clock at {:.0} % of its speed, in the worst second {:.0}, with {} steps a second; of a second {:.0} ms for the rules ({:.0} at most) and {:.0} to read the engine; beside it {:.0} ms for letters ({:.0}); the longest step {:.1} ms; {:.2} processors ({:.2} at most), {} MB; {:.0} letters of {:.0} bytes; {:.2} Mbit/s out ({:.2} at most), {:.2} in; the state {:.1} MB, in {:.0} ms; in the worst ten seconds the clock at {:.0} %",
            mean(|it| f64::from(it.steps)) * 100.0 / f64::from(self.steps),
            f64::from(last.iter().map(|it| it.steps).min().unwrap_or(0)) * 100.0 / f64::from(self.steps),
            self.rate,
            mean(|it| it.rules),
            most(|it| it.rules),
            mean(|it| it.reads),
            mean(|it| it.letters),
            most(|it| it.letters),
            most(|it| it.longest),
            mean(|it| it.processor as f64) / 1000.0,
            most(|it| it.processor as f64) / 1000.0,
            usage().1,
            mean(|it| f64::from(it.count)),
            mean(|it| it.bytes as f64) / mean(|it| f64::from(it.count)).max(1.0),
            mean(|it| it.down as f64) * 8e-6,
            most(|it| it.down as f64) * 8e-6,
            mean(|it| it.up as f64) * 8e-6,
            self.state.0 as f64 / 1e6,
            self.state.1,
            worstTen * 100.0 / f64::from(self.steps),
        )
    }
}
