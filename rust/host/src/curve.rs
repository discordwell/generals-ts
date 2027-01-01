//! How much one machine bears: battles of so many units (battle.rs), and of each the same ten seconds on so many threads. One command for a machine that nobody knows yet: it says first what machine that is, and behind each figure how much of its processors was taken away from it meanwhile.

use crate::battle::{self, standing};
use crate::game::{Game, files};
use crate::pace::{BEAT, Stages, WARM};
use crate::watch::taken;
use crate::{Words, hours, made};
use door::Door;
use std::path::Path;
use std::sync::Arc;
use std::time::{Duration, Instant};
use threads::Threads;

fn machine() -> String {
    let text = |path: &str| std::fs::read_to_string(path).unwrap_or_default();
    let (cpu, memory) = (text("/proc/cpuinfo"), text("/proc/meminfo"));
    let of = |name: &str| cpu.lines().find_map(|line| line.strip_prefix(name)?.split_once(':')).map_or("?".into(), |(_, it)| it.trim().to_string());
    let gigabytes = memory.split_whitespace().nth(1).and_then(|it| it.parse::<f64>().ok()).unwrap_or(0.0) / 1e6;
    let caches: Vec<String> = (0..4)
        .map(|i| format!("/sys/devices/system/cpu/cpu0/cache/index{i}"))
        .map(|at| (text(&format!("{at}/level")), text(&format!("{at}/size")), text(&format!("{at}/shared_cpu_list"))))
        .filter(|(level, ..)| !level.is_empty() && level.trim() != "1")
        .map(|(level, size, whose)| format!("L{} {} for processors {}", level.trim(), size.trim(), whose.trim()))
        .collect();
    let [stolen, all] = taken();
    format!(
        "{}, family {} model {}, {} processors at {} MHz, {}, {gigabytes:.0} GB; load {}; {:.1} % of its processors were taken away since it began",
        of("model name"),
        of("cpu family"),
        of("model\t"),
        std::thread::available_parallelism().map_or(0, |it| it.get()),
        of("cpu MHz"),
        caches.join(", "),
        text("/proc/loadavg").split_whitespace().take(3).collect::<Vec<_>>().join(" "),
        stolen * 100.0 / all.max(1.0)
    )
}

/// What a stretch has taken on so many threads
struct Run {
    threads: usize,
    /// Milliseconds of each step for the rules, in their order
    steps: Vec<f64>,
    /// Of a second of the match, to read the engine for the letters
    reads: f64,
    /// Percent of this machine's processors
    taken: f64,
    memory: usize,
    /// By the names of the stages: milliseconds of a step, and what of that one thread has done alone
    stages: Vec<(&'static str, [f64; 2])>,
    sum: u64,
}
impl Run {
    fn mean(&self) -> f64 {
        self.steps.iter().sum::<f64>() / self.steps.len() as f64
    }
    fn say(&self, rate: u32) {
        let mut all = self.steps.clone();
        all.sort_by(f64::total_cmp);
        let at = |share: f64| all[((all.len() as f64 * share) as usize).min(all.len() - 1)];
        let clock = 100_000.0 / (self.mean() * f64::from(rate) + self.reads);
        println!(
            "{:>9}{:>10.1}{:>10.1}{:>10.1}{:>10.0}{:>14.0}{clock:>12.0} %{:>10.1} %{:>8}",
            self.threads,
            self.mean(),
            at(0.5),
            at(0.99),
            at(1.0),
            self.reads,
            self.taken,
            self.memory
        )
    }
}

/// `totals=5000,10000,20000,50000` units that fight, as `host battle` places them: `people=2` or `computers=64`, `deep=8`, and `from=FILE` into a kept state of a war. Each battle is played to its `second=10`, and the next `lasts=10` are measured on `on=1,2,4,8,16` threads (without it: on all that this machine has, and half as many down to one),
/// `rounds=2` times, with `rates=60` steps a second or `rates=60,30`.
pub fn curve(words: &Words) -> Result<(), String> {
    let list = |name: &str, other: &str| -> Result<Vec<u32>, String> {
        let text = words.text(name).unwrap_or(other);
        text.split(',').map(|it| it.parse().map_err(|_| format!("{name}={text} are no numbers"))).collect()
    };
    let all = std::thread::available_parallelism().map_or(1, |it| it.get() as u32);
    let halves: Vec<String> = std::iter::successors(Some(all), |it| (*it > 1).then_some(it / 2)).map(|it| it.to_string()).collect();
    let (totals, counts, rates) = (list("totals", "5000,10000,20000,50000")?, list("on", &halves.join(","))?, list("rates", "60")?);
    let (second, lasts, rounds) = (words.number("second", 10)?, words.number("lasts", 10)?, words.number("rounds", 2)?);
    let (files, setup) = (files(words.text("maps").map(Path::new)), made(words)?);
    println!("{}", machine());
    for total in totals {
        let (state, step) = {
            let (mut game, _) = battle::begun(words, &files, &setup)?;
            let armies = start::placed::battle(&mut game.world, total as usize, words.number("deep", 8)? as usize);
            (0..second * setup.steps).for_each(|_| {
                game.step(&[]);
                game.forgetShown()
            });
            let players: Vec<u8> = armies.iter().map(|it| it.0).collect();
            let battle::Standing { units, attack, shoot, things, .. } = game.world.ask(|w| standing(w, &players));
            println!(
                "\n{} units of {} armies. In second {second} {} live, {attack} attack, {shoot} have shot in the last ten seconds; {things} things in all",
                armies.iter().map(|it| it.1).sum::<usize>(),
                armies.len(),
                units.iter().sum::<u32>()
            );
            (game.state(), game.rate())
        };
        for rate in &rates {
            println!("{rate} steps a second, {:.1} ms for each. The {lasts} seconds from there on:", 1000.0 / f64::from(*rate));
            println!("  threads  ms a step    middle 99 of 100   longest  reads, ms/s    the clock taken away      MB");
            let mut runs: Vec<Run> = Vec::new();
            for count in (0..rounds).flat_map(|_| &counts) {
                let mut game = Game::begin(&files, &setup, Arc::new(Threads::new(*count as usize)))?;
                game.step(&[]);
                game.take(&state, step)?;
                let mut door = Door::new(&mut game.world);
                door.look(&mut game.world);
                game.goOnWith(*rate);
                (0..WARM * rate / setup.steps).for_each(|_| game.step(&[]));
                door.look(&mut game.world);
                game.world.watch_it(false);
                let (mut steps, mut reads, mut stages, before) = (Vec::new(), Duration::ZERO, Stages::default(), taken());
                for i in 1..=lasts * rate {
                    let began = Instant::now();
                    game.step(&[]);
                    steps.push(began.elapsed().as_secs_f64() * 1000.0);
                    stages.note(&game.world);
                    if i.is_multiple_of(BEAT * rate / setup.steps) {
                        let began = Instant::now();
                        door.read(&mut game.world);
                        reads += began.elapsed()
                    }
                }
                let after = taken();
                let run = Run {
                    threads: *count as usize,
                    steps,
                    reads: reads.as_secs_f64() * 1000.0 / f64::from(lasts),
                    taken: (after[0] - before[0]) * 100.0 / (after[1] - before[1]).max(1.0),
                    memory: hours::memory()[0],
                    stages: stages.ofAStep(),
                    sum: game.sum(),
                };
                run.say(*rate);
                runs.push(run)
            }
            parts(&mut runs);
            let isSame = runs.iter().all(|it| it.sum == runs[0].sum);
            println!("  {}", if isSame { format!("all come to the same state: {:016x}", runs[0].sum) } else { "THEY DO NOT COME TO THE SAME STATE".into() })
        }
    }
    Ok(())
}
/// What of a step takes how long with so many threads, in the quickest round of each, and how much of that one thread does alone: that no other thread makes any shorter
fn parts(runs: &mut [Run]) {
    runs.sort_by(|a, b| (a.threads, a.mean()).partial_cmp(&(b.threads, b.mean())).expect("they are numbers"));
    let mut best: Vec<&Run> = Vec::new();
    for run in runs.iter() {
        if best.last().is_none_or(|it| it.threads != run.threads) {
            best.push(run)
        }
    }
    let Some(most) = best.last() else { return };
    let of = |run: &Run, name: &str, i: usize| run.stages.iter().find(|it| it.0 == name).map_or(0.0, |it| it.1[i]);
    let mut names: Vec<&str> = most.stages.iter().map(|it| it.0).collect();
    names.sort_by(|a, b| of(most, b, 0).total_cmp(&of(most, a, 0)));
    println!("  {:<22}{}{:>16}", "ms of a step with", best.iter().map(|it| format!("{:>8}", it.threads)).collect::<String>(), "by one alone");
    let row =
        |name: &str, times: Vec<f64>, alone: f64| println!("  {name:<22}{}{alone:>16.2}", times.iter().map(|it| format!("{it:>8.2}")).collect::<String>());
    for name in names.iter().take(18) {
        row(name, best.iter().map(|it| of(it, name, 0)).collect(), of(most, name, 1))
    }
    let sum = |run: &Run, i: usize| run.stages.iter().map(|it| it.1[i]).sum::<f64>();
    row("all", best.iter().map(|it| sum(it, 0)).collect(), sum(most, 1))
}
