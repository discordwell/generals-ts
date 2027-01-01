//! The small copy of a fight (`player::Trial`) against the engine itself (`door::Arena`): who wins, and how much is left, over many fights by chance; and how long each of them takes.

use crate::{Words, files};
use door::{Arena, bookOf};
use player::{Fighter, Trial};
use world::clock;

/// What is held against the engine: the small copy, or the engine itself with other steps
enum Copy {
    Small(Trial),
    Steps(Box<Arena>),
}
impl Copy {
    fn fight(&mut self, all: &mut [Fighter], seconds: f32) {
        match self {
            Copy::Small(trial) => trial.fight(all, seconds, None),
            Copy::Steps(arena) => arena.fight(all, seconds),
        }
    }
}

pub fn try_out(words: &Words) -> std::result::Result<(), String> {
    let (fights, each, seconds) = (words.number("fights", 200), words.number("each", 20) as usize, words.number("seconds", 10) as f32);
    let mut arena = Arena::new(&files(words), words.number("steps", 30))?;
    let book = bookOf(&arena.world);
    let mut trial = match words.number("against", 0) {
        0 => Copy::Small(Trial::new(&book)),
        steps => Copy::Steps(Box::new(Arena::new(&files(words), steps)?)),
    };
    // Whoever is trained somewhere, goes on the ground and can shoot.
    let trained: std::collections::BTreeSet<i32> =
        book.things.iter().flat_map(|it| &it.makes).filter_map(|makes| if let player::Makes::Thing(look) = makes { Some(*look) } else { None }).collect();
    let fights_well = |it: &&player::Thing| {
        it.speed > 0.0
            && it.health > 0.0
            && !it.is("AIRCRAFT")
            && !it.is("DOZER")
            && it.weapons.first().is_some_and(|weapon| weapon.hurts && weapon.hitsGround && weapon.damage > 1.0 && weapon.range > 20.0)
    };
    let all: Vec<&player::Thing> = book.things.iter().filter(|it| trained.contains(&it.look)).filter(fights_well).collect();
    let mut dice = words.number("seed", 1);
    let mut chance = |of: usize| {
        dice = dice.wrapping_mul(1664525).wrapping_add(1013904223);
        (dice >> 8) as usize % of.max(1)
    };
    if let Some(names) = words.get("pairs") {
        // `pairs=A:B,A:C`: how both sides stand after each second, so many against so many
        for (a, b) in names.split(',').filter_map(|pair| pair.split_once(':')) {
            let [a, b] = [a, b].map(|name| book.things.iter().find(|it| it.name == name).ok_or(format!("there is no {name}")));
            let (a, b) = (a?, b?);
            println!(
                "{} against {}: {:?} health {} speed {} | {:?} health {} speed {}",
                a.name, b.name, a.weapons, a.health, a.speed, b.weapons, b.health, b.speed
            );
            for after in 1..=seconds as u32 {
                let crowd = |side: u8, thing: &player::Thing| {
                    (0..each)
                        .map(|n| Fighter {
                            look: thing.look,
                            side,
                            at: [if side == 0 { -140.0 } else { 140.0 }, (n as f32 - each as f32 / 2.0) * 40.0],
                            health: 1.0,
                        })
                        .collect::<Vec<_>>()
                };
                let mut quick = [crowd(0, a), crowd(1, b)].concat();
                let mut slow = quick.clone();
                trial.fight(&mut quick, after as f32);
                arena.fight(&mut slow, after as f32);
                let all = [&quick, &slow].map(|all| {
                    [0, 1].map(|side| {
                        let his = all.iter().filter(|it| it.side == side);
                        (his.clone().map(|it| it.health).sum::<f32>() / each as f32, his.map(|it| it.at[0]).sum::<f32>() / each as f32)
                    })
                });
                println!(
                    "{after:3} s: copy {:.2} at {:4.0}, {:.2} at {:4.0} | engine {:.2} at {:4.0}, {:.2} at {:4.0}",
                    all[0][0].0, all[0][0].1, all[0][1].0, all[0][1].1, all[1][0].0, all[1][0].1, all[1][1].0, all[1][1].1
                )
            }
        }
        return Ok(());
    }
    if words.get("kinds").is_some() {
        return kinds(words, &mut arena, &mut trial, &all, seconds);
    }
    let worth = |it: &Fighter| book.thing(it.look).map_or(0.0, |thing| thing.cost as f32) * it.health;
    let (mut same, mut close, mut decided, mut off) = (0, 0, 0, 0.0);
    let (mut small, mut real) = (0.0, 0.0);
    for fight in 0..fights {
        // Up to three kinds on each side, in two crowds that see each other.
        let mut fighters = Vec::new();
        for side in [0, 1] {
            let kinds = [0; 3].map(|_| all[chance(all.len())]);
            let count = (each / 2 + chance(each)).max(1);
            for i in 0..count {
                let out = 120.0 + chance(60) as f32;
                let at = [if side == 0 { -out } else { out }, chance(200) as f32 - 100.0];
                fighters.push(Fighter { look: kinds[i % (1 + chance(3))].look, side, at, health: 1.0 })
            }
        }
        let (mut quick, mut slow) = (fighters.clone(), fighters);
        let begins = clock(true);
        trial.fight(&mut quick, seconds);
        small += (clock(true) - begins).as_secs_f64();
        let begins = clock(true);
        arena.fight(&mut slow, seconds);
        real += (clock(true) - begins).as_secs_f64();
        // How much of its worth each side has left, in both
        let left = |all: &[Fighter], side: u8| all.iter().filter(|it| it.side == side).map(worth).sum::<f32>();
        let before = |side: u8| slow.iter().filter(|it| it.side == side).map(|it| worth(&Fighter { health: 1.0, ..*it })).sum::<f32>() + 1.0;
        let [a, b] = [&quick, &slow].map(|all| left(all, 0) / before(0) - left(all, 1) / before(1));
        off += (a - b).abs() as f64;
        close += ((a - b).abs() < 0.25) as u32;
        if b.abs() > 0.2 {
            decided += 1;
            same += (a * b > 0.0) as u32
        }
        if words.get("long").is_some() {
            println!(
                "fight {fight}: {} against {}; lead of the first side {a:.2} in the copy, {b:.2} in the engine",
                slow.iter().filter(|it| it.side == 0).count(),
                slow.iter().filter(|it| it.side == 1).count()
            )
        }
    }
    let per = |time: f64| time * 1000.0 / fights as f64;
    println!("{fights} fights of some {each} a side for {seconds} seconds, {} kinds of units", all.len());
    println!(
        "{same} of {decided} that one side clearly leads are led by the same one in the copy. How much one side leads, in parts of what it had, is off by {:.2} in the middle, and by less than a quarter in {close} of {fights}",
        off / fights as f64
    );
    println!("the copy takes {:.3} ms, the engine {:.1} ms", per(small), per(real));
    Ok(())
}

/// Each kind against some others, one kind a side: of which kinds the small copy thinks too well or too little
fn kinds(words: &Words, arena: &mut Arena, trial: &mut Copy, all: &[&player::Thing], seconds: f32) -> std::result::Result<(), String> {
    let (each, step) = (words.number("each", 8), words.number("step", 7) as usize);
    let mut off: Vec<(f32, f32, String)> = Vec::new();
    for (i, one) in all.iter().enumerate() {
        let others: Vec<_> = all.iter().enumerate().filter(|(j, _)| (i + j) % step == 0).map(|it| it.1).collect();
        let (mut sum, mut size) = (0.0, 0.0);
        let mut said = String::new();
        for other in &others {
            let crowd = |side: u8, thing: &player::Thing| {
                (0..each)
                    .map(move |n| (side, n))
                    .map(|(side, n)| Fighter {
                        look: thing.look,
                        side,
                        at: [if side == 0 { -140.0 } else { 140.0 } + (n % 3) as f32 * 20.0, (n as f32 - each as f32 / 2.0) * 25.0],
                        health: 1.0,
                    })
                    .collect::<Vec<_>>()
            };
            let mut quick = [crowd(0, one), crowd(1, other)].concat();
            let mut slow = quick.clone();
            trial.fight(&mut quick, seconds);
            arena.fight(&mut slow, seconds);
            let left = |all: &[Fighter], side: u8| all.iter().filter(|it| it.side == side).map(|it| it.health).sum::<f32>() / each as f32;
            let [a, b] = [&quick, &slow].map(|all| [left(all, 0), left(all, 1)]);
            sum += (a[0] - a[1]) - (b[0] - b[1]);
            size += ((a[0] - a[1]) - (b[0] - b[1])).abs();
            said += &format!(" | {} {:.2}:{:.2} engine {:.2}:{:.2}", other.name, a[0], a[1], b[0], b[1])
        }
        off.push((size / others.len() as f32, sum / others.len() as f32, format!("{}{said}", one.name)))
    }
    off.sort_by(|a, b| b.0.total_cmp(&a.0));
    off.iter().for_each(|(size, sum, name)| println!("{size:.2} {sum:+.2} {name}"));
    println!("off by {:.3} in the middle", off.iter().map(|it| it.0).sum::<f32>() / off.len() as f32);
    Ok(())
}
