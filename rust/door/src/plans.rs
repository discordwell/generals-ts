//! Plans held against each other: each plays the same matches, in macro mode or in full, and how many points it has made. And whether both ways of playing put two plans in the same order (docs/macro.md).

use crate::play::{Begun, Table, Took};
use crate::{Words, files};
use std::collections::BTreeMap;
use std::io::Write;
use std::sync::Mutex;
use std::sync::atomic::{AtomicI32, AtomicUsize, Ordering};
use std::time::Instant;

/// One match: under which conditions, who, its number, and what came of it. So it stands in a file, a line each, with a stroke between.
struct Line {
    case: String,
    plan: String,
    seed: u32,
    /// 1 for a victory, 0 for a defeat. When the time is over, his part of what both have
    points: f64,
    minutes: f64,
    /// Seconds of a processor
    took: f64,
    /// Steps a second, and his words in the file of plans: whoever changes one of them does not get the matches of before.
    steps: u32,
    player: String,
}
impl Line {
    fn read(text: &str) -> Option<Line> {
        let words: Vec<&str> = text.splitn(8, '|').collect();
        let [case, plan, seed, points, minutes, took, steps, player] = words[..] else { return None };
        Some(Line {
            case: case.into(),
            plan: plan.into(),
            seed: seed.parse().ok()?,
            points: points.parse().ok()?,
            minutes: minutes.parse().ok()?,
            took: took.parse().ok()?,
            steps: steps.parse().ok()?,
            player: player.into(),
        })
    }
    fn write(&self) -> String {
        let Line { case, plan, seed, points, minutes, took, steps, player } = self;
        format!("{case}|{plan}|{seed}|{points:.3}|{minutes:.2}|{took:.2}|{steps}|{player}")
    }
}
fn readAll(path: &str) -> std::result::Result<Vec<Line>, String> {
    let text = std::fs::read_to_string(path).map_err(|error| format!("{path}: {error}"))?;
    let (read, others): (Vec<_>, Vec<_>) = text.lines().map(Line::read).partition(Option::is_some);
    if !others.is_empty() {
        eprintln!("{path}: {} lines cannot be read and do not count", others.len())
    }
    Ok(read.into_iter().flatten().collect())
}

/// `door plans plans=FILE ...`: each plan of the file against one enemy, in each case as often, the places changed with every second match.
pub fn plans(words: &Words) -> std::result::Result<(), String> {
    let path = words.get("plans").ok_or("plans: plans=FILE is missing")?;
    let text = std::fs::read_to_string(path).map_err(|error| format!("{path}: {error}"))?;
    let lines = text.lines().map(str::trim).filter(|line| !line.is_empty() && !line.starts_with('#'));
    let plans: Vec<(&str, &str)> = lines
        .map(|line| line.split_once(':').map(|(name, player)| (name.trim(), player.trim())).ok_or(format!("{line}: a plan is NAME: PLAYER")))
        .collect::<std::result::Result<_, _>>()?;
    let list = |name: &str, other: &str| -> Vec<String> { words.get(name).unwrap_or(other).split(',').map(String::from).collect() };
    let (maps, sides, against, count) =
        (list("maps", "Tournament Desert"), list("sides", "2:3"), words.get("against").unwrap_or("hard"), words.number("matches", 8));
    let files = files(words);
    // Those of one case one after the other, so that a thread stays at a beginning that it has.
    let mut tables = Vec::new();
    for map in &maps {
        for both in &sides {
            let (his, other) = both.split_once(':').ok_or("sides=2:3,4:3: his army and the other's")?;
            for (name, player) in &plans {
                let table =
                    Table { words, files: &files, map: map.clone(), who: vec![player.to_string(), against.into()], sides: vec![his.into(), other.into()] };
                tables.push((format!("{map} {both} {against}"), *name, table))
            }
        }
    }
    let to = words.get("to");
    // What stands there already is not played again.
    let before = to.and_then(|to| readAll(to).ok()).unwrap_or_default();
    // Before anything is played: matches that nobody can keep are an hour for nothing.
    let keep = match to {
        Some(to) => Some(std::fs::OpenOptions::new().append(true).create(true).open(to).map_err(|error| format!("{to}: {error}"))?),
        None => None,
    };
    let steps = words.number("steps", 60);
    isGoneOnWith(&before, &plans, steps).map_err(|error| format!("{}: {error}", to.unwrap_or("")))?;
    let first = words.number("seed", 1);
    let all: Vec<(usize, u32)> = (0..tables.len()).flat_map(|at| (0..count).map(move |i| (at, first + i))).collect();
    let all: Vec<_> =
        all.into_iter().filter(|(at, seed)| !before.iter().any(|it| it.seed == *seed && it.case == tables[*at].0 && it.plan == tables[*at].1)).collect();
    let (next, done, began) = (AtomicUsize::new(0), Mutex::new(before), Instant::now());
    let processors = std::thread::available_parallelism().map_or(1, |count| count.get()) as u32;
    let (fault, lost): (Mutex<Option<String>>, _) = (Mutex::new(None), AtomicI32::new(0));
    std::thread::scope(|scope| {
        for _ in 0..words.number("jobs", processors).max(1) {
            scope.spawn(|| {
                let mut begun = Begun::new();
                while let Some((at, seed)) = all.get(next.fetch_add(1, Ordering::Relaxed)) {
                    let (case, plan, table) = &tables[*at];
                    match table.play(*seed, seed % 2 == 0, &mut begun) {
                        Ok(took) => {
                            lost.fetch_add(took.lost, Ordering::Relaxed);
                            let line = lineOf(case, plan, &took, steps, &table.who[0]);
                            // In one go, or two threads write into each other's lines.
                            if let Some(Err(error)) = keep.as_ref().map(|mut file| file.write_all(format!("{}\n", line.write()).as_bytes())) {
                                *fault.lock().expect("nobody has panicked") = Some(error.to_string())
                            }
                            done.lock().expect("nobody has panicked").push(line)
                        }
                        Err(error) => *fault.lock().expect("nobody has panicked") = Some(error),
                    }
                }
            });
        }
    });
    if let Some(error) = fault.into_inner().expect("nobody has panicked") {
        return Err(error);
    }
    let done = done.into_inner().expect("nobody has panicked");
    for (case, plans) in table(&done) {
        println!("{case}");
        let mut plans: Vec<_> = plans.into_iter().collect();
        plans.sort_by(|a, b| b.1.0.total_cmp(&a.1.0));
        for (plan, (points, doubt, count)) in plans {
            println!("  {:3.0} of 100, +-{:2.0}, {count} matches: {plan}", points * 100.0, doubt * 100.0)
        }
    }
    let sum = |of: &dyn Fn(&Line) -> f64| done.iter().map(of).sum::<f64>();
    println!(
        "{} matches of {:.1} minutes in the middle, {:.2} s of a processor each: {:.0} an hour on one. {:.0} s in all, {} units lost in each that was played now",
        done.len(),
        sum(&|it| it.minutes) / done.len() as f64,
        sum(&|it| it.took) / done.len() as f64,
        done.len() as f64 * 3600.0 / sum(&|it| it.took),
        began.elapsed().as_secs_f64(),
        lost.into_inner() / all.len().max(1) as i32
    );
    Ok(())
}
/// Whether these matches are some of those that would be played now. Whoever has changed a plan and left it its name would hear how the old one did.
fn isGoneOnWith(before: &[Line], plans: &[(&str, &str)], steps: u32) -> std::result::Result<(), String> {
    match before.iter().find(|it| it.steps != steps || plans.iter().any(|(name, player)| *name == it.plan && *player != it.player)) {
        Some(Line { plan, player, steps, .. }) => {
            Err(format!("there '{plan}' is {player} with {steps} steps a second. Give the plan another name, or take another file"))
        }
        None => Ok(()),
    }
}
fn lineOf(case: &str, plan: &str, took: &Took, steps: u32, player: &str) -> Line {
    Line {
        case: case.into(),
        plan: plan.into(),
        seed: took.seed,
        points: took.points[0],
        minutes: took.outcome.seconds as f64 / 60.0,
        took: took.begin + took.steps + took.players,
        steps,
        player: player.into(),
    }
}
/// By case and plan: the points in the middle, how far they may be off by chance (a standard error), and out of how many matches
type Points = BTreeMap<String, (f64, f64, usize)>;
fn table(lines: &[Line]) -> BTreeMap<String, Points> {
    let mut all: BTreeMap<String, BTreeMap<String, Vec<f64>>> = BTreeMap::new();
    for line in lines {
        all.entry(line.case.clone()).or_default().entry(line.plan.clone()).or_default().push(line.points)
    }
    let middle = |points: Vec<f64>| {
        let (n, sum) = (points.len() as f64, points.iter().sum::<f64>());
        // As if there had been one victory and one defeat more: of eight matches that are all won nobody knows that the ninth is.
        let (of, wins) = (n + 2.0, sum + 1.0);
        (sum / n, (wins / of * (1.0 - wins / of) / of).sqrt(), points.len())
    };
    all.into_iter().map(|(case, plans)| (case, plans.into_iter().map(|(plan, points)| (plan, middle(points))).collect())).collect()
}

/// `door agree FULL MACRO`: of each two plans that have played under the same conditions, whether both files have them in the same order.
pub fn agree(words: &Words) -> std::result::Result<(), String> {
    let [_, full, quick, ..] = &words.0[..] else { return Err("agree FULL MACRO: two files of 'plans to=FILE'".into()) };
    let [full, quick] = [readAll(full)?, readAll(quick)?].map(|lines| table(&lines));
    // All pairs of which neither is at the same points, and of these those that the full matches tell apart for certain
    let (mut all, mut sure) = (Vec::new(), Vec::new());
    for (case, plans) in &full {
        let Some(others) = quick.get(case) else { continue };
        let both: Vec<_> = plans.iter().filter_map(|(plan, points)| Some((plan, points, others.get(plan)?))).collect();
        let (mut same, mut count) = (0.0, 0);
        for (i, a) in both.iter().enumerate() {
            for b in &both[..i] {
                let (here, there) = (a.1.0 - b.1.0, a.2.0 - b.2.0);
                if here == 0.0 {
                    continue;
                }
                // Equal in macro mode is half right.
                let right = if there == 0.0 { 0.5 } else { (here * there > 0.0) as u32 as f64 };
                let isSure = here.abs() > 2.0 * (a.1.1 * a.1.1 + b.1.1 * b.1.1).sqrt();
                all.push((a.0, b.0, right));
                if isSure {
                    sure.push((a.0, b.0, right));
                    count += 1;
                    same += right;
                    if right < 1.0 || words.get("long").is_some() {
                        println!(
                            "{case}: {} {:.0}, {} {:.0}; in macro mode {:.0} and {:.0}{}",
                            a.0,
                            a.1.0 * 100.0,
                            b.0,
                            b.1.0 * 100.0,
                            a.2.0 * 100.0,
                            b.2.0 * 100.0,
                            if right < 1.0 { ": NOT THE SAME" } else { "" }
                        )
                    }
                }
            }
        }
        println!("{case}: {same} of {count} pairs that full matches tell apart")
    }
    for (what, pairs) in [("that full matches tell apart", &sure), ("in all", &all)] {
        if pairs.is_empty() {
            println!("no pairs {what}: it takes more matches, or plans that differ more");
            continue;
        }
        let (right, count) = (pairs.iter().map(|it| it.2).sum::<f64>(), pairs.len());
        let [low, high] = spread(pairs);
        println!(
            "{right} of {count} pairs {what} are in the same order: {:.0} of 100 (by chance 50), and {low:.0} to {high:.0} with other plans of this kind (95 of 100)",
            right * 100.0 / count as f64
        )
    }
    Ok(())
}
/// How many of 100 would be right with other plans: pairs share their plans, so the plans are drawn anew and not the pairs.
fn spread(pairs: &[(&String, &String, f64)]) -> [f64; 2] {
    let mut names: Vec<&String> = pairs.iter().flat_map(|it| [it.0, it.1]).collect();
    names.sort_unstable();
    names.dedup();
    let mut dice = 1u32;
    let mut shares: Vec<f64> = (0..2000)
        .filter_map(|_| {
            let mut often: BTreeMap<&String, f64> = BTreeMap::new();
            for _ in &names {
                dice = dice.wrapping_mul(1664525).wrapping_add(1013904223);
                *often.entry(names[(dice >> 8) as usize % names.len()]).or_default() += 1.0
            }
            let weight = |it: &(&String, &String, f64)| often.get(it.0).unwrap_or(&0.0) * often.get(it.1).unwrap_or(&0.0);
            let of: f64 = pairs.iter().map(weight).sum();
            (of > 0.0).then(|| pairs.iter().map(|it| weight(it) * it.2).sum::<f64>() * 100.0 / of)
        })
        .collect();
    shares.sort_by(f64::total_cmp);
    [0.025, 0.975].map(|part| shares.get((part * shares.len() as f64) as usize).copied().unwrap_or(f64::NAN))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_plan_that_was_changed_does_not_get_the_matches_of_before() {
        let line = Line::read("field 2:3 hard|rush|7|0.250|12.50|3.10|5|run:some | more").expect("as it is written");
        assert_eq!(line.write(), "field 2:3 hard|rush|7|0.250|12.50|3.10|5|run:some | more");
        let isGoneOnWith = |player, steps| isGoneOnWith(std::slice::from_ref(&line), &[("rush", player), ("new", "hard")], steps).is_ok();
        assert!(isGoneOnWith("run:some | more", 5));
        assert!(!isGoneOnWith("run:some | less", 5) && !isGoneOnWith("run:some | more", 60))
    }
}
