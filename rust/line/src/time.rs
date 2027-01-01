//! How long the frames of a kept game take: what counts is its worst second.

use crate::{Words, begin, orders};
use line::History;
use std::collections::BTreeMap;
use world::{World, clock};

/// Of each stage, what of it was on one thread, each class and each function that leaves deeds: how long, in milliseconds, and how many
type Spent = BTreeMap<String, (f64, u64)>;
fn spent(w: &World) -> Spent {
    let Some(watch) = &w.watch else { return Spent::new() };
    let ms = |time: std::time::Duration| time.as_secs_f64() * 1e3;
    // Of the name of a closure in a closure: the function in which it stands
    let site = |name: &str| {
        let inner = name.rsplit_once('<').map_or(name, |(_, inner)| inner);
        let words: Vec<&str> = inner.split("::").filter(|word| !word.starts_with("{{")).collect();
        words[words.len().saturating_sub(2)..].join("::")
    };
    let mut all = Spent::new();
    for it in watch.stages.iter().filter(|stage| stage.name != "between frames") {
        all.insert(format!("stages {}", it.name), (ms(it.time), 0));
        all.insert(format!("alone {}", it.name), (ms(it.time.saturating_sub(it.shared)), 0));
    }
    all.extend(watch.turns.iter().map(|(name, it)| (format!("turns {name}"), (ms(it.all), it.count))));
    for (name, it) in &watch.sites {
        let of = all.entry(format!("deeds {}", site(name))).or_default();
        *of = (of.0 + ms(it.all), of.1 + it.count)
    }
    all
}
/// What took the most of one of these between two moments, in a frame
fn most(what: &str, before: &Spent, now: &Spent, frames: f64) -> String {
    let of = now.iter().filter_map(|(name, (time, count))| {
        let (past, many) = before.get(name).copied().unwrap_or_default();
        Some((name.strip_prefix(what)?.trim(), (time - past) / frames, (count - many) as f64 / frames))
    });
    let mut all: Vec<_> = of.filter(|it| it.1 > 0.0).collect();
    all.sort_by(|a, b| b.1.total_cmp(&a.1));
    let text =
        all.iter().take(20).map(|(name, time, count)| if *count == 0.0 { format!("{name} {time:.2}") } else { format!("{name} {time:.2} ({count:.0})") });
    format!("{what}, {:.2} in all: {}", all.iter().map(|it| it.1).sum::<f64>(), text.collect::<Vec<_>>().join(", "))
}

/// It is played twice: first without a watch, and then again with one, which costs some time itself and says what the worst second and the slowest frame are made of. On one thread it is the processor's time, where the system tells it.
pub fn time(history: &History, words: &Words) -> bool {
    let from = words.number("from", 0);
    let (mut worst, mut slowest) = ((0.0, 0), (0.0, 0));
    println!("second | ms of a frame of the line, middle | 95 of 100 | slowest | things");
    let mut game = begin(history, words);
    let isAlone = game.world.threads.count() == 1;
    let mut times = Vec::new();
    for (step, orders) in orders(history) {
        let begins = clock(isAlone);
        game.frame(orders);
        if step < from {
            continue;
        }
        let time = (clock(isAlone) - begins).as_secs_f64() * 1e3;
        slowest = if time > slowest.0 { (time, step) } else { slowest };
        times.push(time);
        if times.len() == 30 {
            let (second, sum) = ((step + 1 - from) / 30, times.iter().sum::<f64>());
            times.sort_by(f64::total_cmp);
            worst = if sum > worst.0 { (sum, second) } else { worst };
            println!("{second} | {:.2} | {:.2} | {:.2} | {}", times[15], times[28], times[29], game.world.the::<object::GameLogic>().objects.len());
            times.clear()
        }
    }
    let (threads, steps) = (game.world.threads.count(), game.world.steps());
    println!(
        "{threads} threads, {steps} steps a second: the worst second is {}, with {:.2} ms a frame; the slowest frame is {}, with {:.2}; state {:08x}",
        worst.1,
        worst.0 / 30.0,
        slowest.1,
        slowest.0,
        game.sum()
    );

    let (first, mut game) = (from + (worst.1 - 1) * 30, begin(history, words));
    game.world.watch_it(true);
    let (mut before, mut last) = (Spent::new(), Spent::new());
    for (step, orders) in orders(history) {
        if step == first {
            before = spent(&game.world)
        }
        if step == slowest.1 {
            last = spent(&game.world)
        }
        game.frame(orders);
        if step == slowest.1 {
            println!(
                "Milliseconds of the slowest frame, {step}:\n  {}\n  {}",
                most("stages", &last, &spent(&game.world), 1.0),
                most("deeds", &last, &spent(&game.world), 1.0)
            )
        }
        if step == first + 29 {
            println!("Milliseconds of a frame in second {}, and how many:", worst.1);
            for what in ["stages", "alone", "turns", "deeds"] {
                println!("  {}", most(what, &before, &spent(&game.world), 30.0))
            }
        }
        if step >= slowest.1 && step >= first + 29 {
            break;
        }
    }
    true
}
