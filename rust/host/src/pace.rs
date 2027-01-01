//! How fast the clock of a match can go on so many threads: the same stretch of one match again and again, from one state. What has to be done behind each other counts, the rules and the reading of the engine, and not the letters, which are written beside them (letters.rs).

use crate::game::{Game, files};
use crate::{Words, made};
use door::Door;
use std::path::Path;
use std::sync::Arc;
use std::time::{Duration, Instant};
use threads::Threads;

/// Steps from one look of the door to the next, as in a match of many
const BEAT: u32 = 4;
/// Behind a state much has to be worked out once that is no part of it, so these steps do not count.
const WARM: u32 = 20;

/// `at=300,780` seconds of the match, `on=1,2,4,8` threads, `measured=600` steps of each. The match itself is as for `host play`.
pub fn pace(words: &Words) -> Result<(), String> {
    let list = |name: &str, other: &str| -> Result<Vec<u32>, String> {
        let text = words.text(name).unwrap_or(other);
        text.split(',').map(|it| it.parse().map_err(|_| format!("{name}={text} are no numbers"))).collect()
    };
    let (moments, counts, many) = (list("at", "300,780")?, list("on", "1,2,4,8")?, words.number("measured", 600)?);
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
        let (state, mut sums) = (game.state(), Vec::new());
        println!(
            "second {second}: a state of {:.1} MB, and {many} steps from it. {:.1} ms are there for each",
            state.len() as f64 / 1e6,
            1000.0 / f64::from(setup.steps)
        );
        // Twice, so that one sees how much such a number is worth.
        for count in counts.iter().chain(&counts) {
            let mut other = begin(Threads::new(*count as usize))?;
            other.take(&state, game.rate())?;
            let mut door = Door::new(&mut other.world);
            door.look(&mut other.world);
            (0..WARM).for_each(|_| other.step(&[]));
            door.look(&mut other.world);
            let (mut rules, mut reads, mut longest) = (Duration::ZERO, Duration::ZERO, Duration::ZERO);
            for i in 1..=many {
                let began = Instant::now();
                other.step(&[]);
                let ran = began.elapsed();
                rules += ran;
                longest = longest.max(ran);
                if i.is_multiple_of(BEAT) {
                    let began = Instant::now();
                    door.read(&mut other.world);
                    reads += began.elapsed();
                    door.see()
                }
            }
            let each = |time: Duration| time.as_secs_f64() * 1000.0 / f64::from(many);
            println!(
                "  {count} threads: {:.1} ms a step for the rules and {:.1} to read the engine: {:.0} steps a second at most; the longest step {:.0} ms",
                each(rules),
                each(reads),
                1000.0 / (each(rules) + each(reads)),
                longest.as_secs_f64() * 1000.0
            );
            sums.push(other.sum())
        }
        if sums.iter().any(|it| *it != sums[0]) {
            return Err(format!("they have not all done the same from second {second} on, so the times say nothing: {sums:x?}"));
        }
    }
    Ok(())
}
