//! How fast the clock of a match can go on so many threads: the same stretch of one match again and again, from one state. What has to be done behind each other counts, the rules and the reading of the engine, and not the letters, which are written beside them (letters.rs).

use crate::game::{Game, files};
use crate::{Words, made};
use door::Door;
use std::collections::BTreeMap;
use std::path::Path;
use std::sync::Arc;
use std::time::{Duration, Instant};
use threads::Threads;

/// Steps from one look of the door to the next, as in a match of many
const BEAT: u32 = 4;
/// Behind a state much has to be worked out once that is no part of it, so these steps do not count.
const WARM: u32 = 20;

/// `at=300,780` seconds of the match, `on=1,2,4,8` threads, `measured=600` steps of each, or as much of the match with half as many: `rates=60,30`. The match itself is as for `host play`.
pub fn pace(words: &Words) -> Result<(), String> {
    let list = |name: &str, other: &str| -> Result<Vec<u32>, String> {
        let text = words.text(name).unwrap_or(other);
        text.split(',').map(|it| it.parse().map_err(|_| format!("{name}={text} are no numbers"))).collect()
    };
    let (moments, counts, many) = (list("at", "300,780")?, list("on", "1,2,4,8")?, words.number("measured", 600)?);
    let rates = list("rates", "60")?;
    let (files, setup) = (files(words.text("maps").map(Path::new)), made(words)?);
    let begin = |threads: Threads| -> Result<Game, String> {
        let mut game = Game::begin(&files, &setup, Arc::new(threads))?;
        game.step(&[]);
        Ok(game)
    };
    let (mut game, mut step) = (begin(Threads::from_environment())?, 0);
    for second in moments {
        while step < second * setup.steps {
            game.step(&[]);
            game.forgetShown();
            step += 1
        }
        let (state, mut sums) = (game.state(), BTreeMap::new());
        println!(
            "second {second}: a state of {:.1} MB, and {many} steps from it. {:.1} ms are there for each",
            state.len() as f64 / 1e6,
            1000.0 / f64::from(setup.steps)
        );
        // Twice, so that one sees how much such a number is worth.
        for (count, rate) in counts.iter().chain(&counts).flat_map(|count| rates.iter().map(move |rate| (count, *rate))) {
            let (many, beat) = (many * rate / setup.steps, BEAT * rate / setup.steps);
            let mut other = begin(Threads::new(*count as usize))?;
            other.take(&state, game.rate())?;
            let mut door = Door::new(&mut other.world);
            door.look(&mut other.world);
            other.goOnWith(rate);
            (0..WARM * rate / setup.steps).for_each(|_| other.step(&[]));
            door.look(&mut other.world);
            let (mut rules, mut reads, mut longest) = (Duration::ZERO, Duration::ZERO, Duration::ZERO);
            for i in 1..=many {
                let began = Instant::now();
                other.step(&[]);
                let ran = began.elapsed();
                rules += ran;
                longest = longest.max(ran);
                if i.is_multiple_of(beat) {
                    let began = Instant::now();
                    door.read(&mut other.world);
                    reads += began.elapsed();
                    door.see()
                }
            }
            // Of a second of the match, whatever steps it has
            let each = |time: Duration| time.as_secs_f64() * 1000.0 * f64::from(rate) / f64::from(many);
            println!(
                "  {count} threads, {rate} steps: of a second {:.0} ms for the rules and {:.0} to read the engine, {:.0} % in all; {:.1} ms a step, the longest {:.0}",
                each(rules),
                each(reads),
                (each(rules) + each(reads)) / 10.0,
                each(rules) / f64::from(rate),
                longest.as_secs_f64() * 1000.0
            );
            sums.entry(rate).or_insert_with(Vec::new).push(other.sum())
        }
        if sums.values().any(|all: &Vec<u64>| all.iter().any(|it| *it != all[0])) {
            return Err(format!("they have not all done the same from second {second} on, so the times say nothing: {sums:x?}"));
        }
    }
    Ok(())
}
