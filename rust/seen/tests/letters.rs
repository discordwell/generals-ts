//! The same worlds as test/seen.test.ts has, and the same letters to the last byte. `node judge/seenrust.ts --things 12 --frames 40 --keep rust/seen/tests/letters.bin` makes them anew, out of the host in TypeScript, when the form changes.

use seen::{About, Event, For, Guest, KIND, M, NOTE, Note, Settings, Thing, View, Viewer, World, has};

const VIEW: View = View { x: 800.0, y: 800.0, across: 300.0, up: 200.0 };

#[test]
fn the_host_in_typescript_writes_the_same() {
    let bytes = include_bytes!("letters.bin");
    let long = |at: usize| u32::from_le_bytes(bytes[at..at + 4].try_into().unwrap()) as usize;
    let words: Vec<i32> = bytes[4..4 + long(0)].as_chunks().0.iter().map(|four| i32::from_le_bytes(*four)).collect();
    let (mut words, mut next) = (&words[..], 4 + long(0));
    let mut world = World::default();
    let mut seats: Vec<(Viewer, Option<Guest>)> = [0, 2].map(|player| (Viewer::new(player, Settings::new(12345)), None)).into();
    while world.take(&mut words).is_some() {
        for (viewer, guest) in &mut seats {
            let guest = guest.get_or_insert_with(|| Guest::new(world.across, world.clear.len(), viewer.player));
            let [newest, low, high] = [words[0], words[1], words[2]];
            words = &words[3..];
            viewer.confirm(newest, low as u32 as u64 | (high as u32 as u64) << 32);
            viewer.look(&world);
            let letter = viewer.letter(&world, &VIEW);
            assert!(letter == bytes[next + 4..next + 4 + long(next)], "frame {}, player {}", world.frame, viewer.player);
            next += 4 + letter.len();
            guest.read(&letter).unwrap();
            // Whom he sees he has on his screen, and nobody else but buildings that he has seen.
            let seen = world.seenBy.iter().filter(|seenBy| has(**seenBy, viewer.player)).count();
            let (remembered, shown): (Vec<_>, Vec<_>) = guest.shown.iter().partition(|(name, _)| {
                viewer
                    .meant(**name, guest.newest)
                    .is_none_or(|id| !world.things.iter().enumerate().any(|(i, it)| it.id == id && has(world.seenBy[i], viewer.player)))
            });
            assert_eq!(shown.len(), seen);
            assert!(remembered.iter().all(|(_, it)| it.row[seen::F::MARKS] & M::BUILDING as i32 != 0))
        }
    }
    assert_eq!(next, bytes.len())
}

#[test]
fn spoilt_letters_are_refused() {
    let bytes = include_bytes!("letters.bin");
    let mut number = 1u32;
    for _ in 0..3000 {
        let letter: Vec<u8> = (0..200)
            .map(|i| {
                number = number.wrapping_mul(1664525).wrapping_add(1013904223);
                if i == 2 { 0 } else { bytes[number as usize % bytes.len()] }
            })
            .collect();
        // It ends, and does not panic.
        let _ = Guest::new(1600.0, 1600, 0).read(&letter);
    }
    assert!(Guest::new(1600.0, 1600, 0).read(&[1]).is_err())
}

/// Of a world in which each step makes other things of all, in plain sight
fn change(world: &mut World, step: u32) {
    const MANY: u32 = 300;
    world.frame = step as i32 * 2;
    world.things.clear();
    world.cells.clear();
    for i in 0..MANY {
        let at = (i % 40) as f32 * 40.0;
        world.add(Thing { id: 1 + step * MANY + i, x: at, y: (i / 40) as f32 * 40.0, owner: 1, seemsOwner: 1, ..Thing::default() }, &[i % 1600])
    }
    world.see()
}
/// Each of these things took a name for which the host waited to hear that its end is known, and after 65,535 of them it broke off: rust/host's match of sixty-four ended for all because one page stood still.
#[test]
fn who_hears_nothing_for_long_takes_no_names_and_sees_all_when_he_is_back() {
    let mut world = World { across: 1600.0, cellsWide: 40, cellsHigh: 40, clear: vec![1; 1600], explored: vec![1; 1600], ..World::default() };
    world.allies = vec![1, 2];
    let (mut asleep, mut silent) = (Viewer::new(0, Settings::new(1)), Viewer::new(0, Settings::new(1)));
    asleep.sleep();
    for step in 0..400 {
        change(&mut world, step);
        asleep.look(&world);
        silent.look(&world);
        // He hears none of them, and that is his loss alone.
        if step % 50 == 0 {
            silent.letter(&world, &VIEW);
        }
    }
    asleep.again();
    let mut guest = Guest::new(world.across, world.clear.len(), 0);
    for step in 400..420 {
        // They stay now.
        world.frame = step * 2;
        world.see();
        asleep.look(&world);
        guest.read(&asleep.letter(&world, &VIEW)).unwrap();
        let (newest, before) = guest.confirmation();
        asleep.confirm(newest, before)
    }
    assert_eq!(guest.shown.len(), 300);
    assert!(guest.shown.keys().all(|name| *name < 300))
}

/// A war on a large map: so many things, of which in each step some go and others come in their places, with what there is to say of them, and what is to be seen and heard of it.
fn war(world: &mut World, step: u32, count: u32, chance: &mut impl FnMut(u32) -> u32) {
    const LIVES: u32 = 100;
    world.turn();
    world.frame = step as i32 * 2;
    for i in 0..count {
        let id = 1 + i + count * ((step + i % LIVES) / LIVES);
        let (x, y) = ((i % 60) as f32 * 160.0, (i / 60) as f32 * 160.0);
        let look = 7 + (id.wrapping_mul(77) % 400) as u16;
        let (health, of) = ((1 + chance(8)) as f32 / 8.0, [1u32, 3, 5, 7].map(|n| id.wrapping_mul(0x9e37_79b9).wrapping_mul(n)));
        world.add(
            Thing {
                id,
                x,
                y,
                owner: 1,
                seemsOwner: 1,
                look,
                seemsLook: look,
                health,
                angle: (id % 7) as f32,
                conditions: of,
                seemsConditions: of,
                ..Thing::default()
            },
            &[i],
        );
        let words = (0..12).map(|n| if n < 3 { chance(5000) as i32 } else { (id * n) as i32 }).collect();
        world.notes.push(Note { kind: NOTE::STATE, about: About::Thing(i), to: For::Thing, words, ..Note::default() })
    }
    world.events = (0..300)
        .map(|_| {
            let cell = chance(world.clear.len() as u32);
            let at = [(cell % world.cellsWide) as f32 * 30.0, (cell / world.cellsWide) as f32 * 30.0, 0.0];
            Event { kind: KIND::EFFECT, number: chance(200 + 4 * step) as u16, at, cell: Some(cell), ..Event::default() }
        })
        .collect();
    world.see()
}
/// A satellite shows somebody all of a large map at once, half a hundred thousand cells in one letter, and how long a row and a note are was guessed from the length of whole letters. From then on he had room for a few in each, and since few said nothing of their length it stayed so to
/// the end of the match: his picture stood still, and what he could not be told piled up here.
#[test]
fn whoever_has_seen_the_whole_map_at_once_is_told_as_much_as_before() {
    let (cells, mut number) = (320 * 320, 1u32);
    let mut chance = |of: u32| {
        number = number.wrapping_mul(1664525).wrapping_add(1013904223);
        (number >> 8) % of
    };
    let mut world = World { across: 9600.0, cellsWide: 320, cellsHigh: 320, clear: vec![0; cells], explored: vec![0; cells], ..World::default() };
    world.allies = vec![1, 2];
    world.names = (0..4000).map(|i| format!("FX_Name{i}").into_bytes()).collect();
    world.clear[..600].fill(1);
    let mut viewer = Viewer::new(0, Settings { most: 2400, ..Settings::new(1) });
    let (mut guest, mut longest) = (Guest::new(world.across, cells, 0), 0);
    for step in 0..900 {
        // From the 200th letter to the 400th he sees all, but what lies behind hills.
        if step == 200 || step == 400 {
            world.turned = (600..cells as u32).filter(|cell| (cell / 23) % 5 != 0 || cell % 7 < 2).collect();
            world.turned.iter().for_each(|cell| world.clear[*cell as usize] = (step == 200) as u128)
        }
        war(&mut world, step, 3000, &mut chance);
        viewer.look(&world);
        world.turned.clear();
        let letter = viewer.letter(&world, &VIEW);
        if step % 50 == 0 {
            println!("{step}: {} bytes, {} of {}, {:?}", letter.len(), guest.shown.len(), world.things.len(), viewer.counts())
        }
        if step > 20 && step != 200 && step != 400 {
            longest = longest.max(letter.len())
        }
        guest.read(&letter).unwrap();
        let (newest, before) = guest.confirmation();
        viewer.confirm(newest, before)
    }
    let ending = viewer.counts().iter().find(|(name, _)| *name == "ending").unwrap().1;
    let (seen, shown) = (world.seenBy.iter().filter(|it| has(**it, 0)).count(), guest.shown.len());
    assert!(
        ending < 200 && seen.abs_diff(shown) < 100 && longest <= 4800,
        "{ending} wait for their end, he has {shown} on his screen of {seen} whom he sees, and a letter had {longest} bytes"
    )
}
/// What he was told of the map, what is on its way and what nobody has told him yet: all of it comes when he begins anew, and each cell once.
#[test]
fn whoever_begins_anew_is_told_the_whole_map_again() {
    let mut world = World { across: 1600.0, cellsWide: 40, cellsHigh: 40, clear: vec![0; 1600], explored: vec![0; 1600], ..World::default() };
    world.allies = vec![1, 2];
    world.explored[..500].fill(1);
    let mut viewer = Viewer::new(0, Settings::new(1));
    let mut guest = Guest::new(world.across, 1600, 0);
    for step in 0..9 {
        world.frame = step;
        world.turned = (500 + step as u32 * 100..600 + step as u32 * 100).collect();
        world.turned.iter().for_each(|cell| world.clear[*cell as usize] = 1);
        world.see();
        viewer.look(&world);
        match step {
            // Nobody hears the last ones, and then he is there again.
            0..5 => {
                guest.read(&viewer.letter(&world, &VIEW)).unwrap();
                let (newest, before) = guest.confirmation();
                viewer.confirm(newest, before)
            }
            5..7 => drop(viewer.letter(&world, &VIEW)),
            7 => viewer.sleep(),
            _ => viewer.again(),
        }
    }
    let mut guest = Guest::new(world.across, 1600, 0);
    let letter = guest.read(&viewer.letter(&world, &VIEW)).unwrap().unwrap();
    assert_eq!(letter.cells.len(), 1400);
    assert!((0..1600).all(|cell| guest.cells[cell] == if cell < 500 { 1 } else { 2 * (cell < 1400) as u8 }))
}
/// A bomb truck may pretend to be another one of its kind: then its look is the same, and what it wears is not. The page never heard of that.
#[test]
fn who_looks_the_same_and_wears_something_else_is_told_once() {
    let mut world = World { across: 1600.0, cellsWide: 40, cellsHigh: 40, clear: vec![1; 1600], explored: vec![1; 1600], ..World::default() };
    world.allies = vec![1, 2];
    world.add(
        Thing { id: 7, owner: 1, seemsOwner: 1, look: 3, seemsLook: 3, outfit: 5, x: 800.0, y: 800.0, health: 1.0, built: 101, ..Thing::default() },
        &[820],
    );
    let (mut viewer, mut guest) = (Viewer::new(0, Settings::new(1)), Guest::new(world.across, 1600, 0));
    let mut told = Vec::new();
    for step in 0..40 {
        world.frame = step;
        world.things[0].seemsOutfit = if step < 10 { 5 } else { 9 };
        world.see();
        viewer.look(&world);
        let letter = guest.read(&viewer.letter(&world, &VIEW)).unwrap().unwrap();
        let (newest, before) = guest.confirmation();
        viewer.confirm(newest, before);
        told.push((letter.listed.len(), guest.shown.iter().next().unwrap().1.row[seen::F::OUTFIT]))
    }
    assert!(told[5..10].iter().all(|it| *it == (0, 5)) && told[15..].iter().all(|it| *it == (0, 9)), "{told:?}")
}
/// Whoever sees all of a large battle hears of smoke, sounds and tints faster than letters can say it. What is old is no matter to him, and nothing may pile up: he had 150,000 of them waiting after four minutes of a war of sixty-four, which took a gigabyte in an hour.
#[test]
fn what_goes_on_with_the_things_of_a_large_battle_does_not_pile_up() {
    const MANY: u32 = 600;
    let mut world = World { across: 9600.0, cellsWide: 40, cellsHigh: 40, clear: vec![1; 1600], explored: vec![1; 1600], ..World::default() };
    world.allies = vec![1, 2];
    world.names = (0..40).map(|i| format!("Smoke{i}").into_bytes()).collect();
    let (mut viewer, mut guest) = (Viewer::new(0, Settings::new(1)), Guest::new(world.across, 1600, 0));
    let mut smoke: std::collections::BTreeMap<u16, i32> = Default::default();
    let mut most = 0;
    for step in 0..700u32 {
        world.turn();
        world.frame = step as i32 * 2;
        // Two go with each step, and others come in their places, who burn a step later. At the end nothing changes any more, and all of it has to arrive.
        let busy = step.min(390);
        let idOf = |i: u32| 1 + i + MANY * ((busy + i) / 300);
        for i in 0..MANY {
            world.add(Thing { id: idOf(i), x: (i % 40) as f32 * 240.0, y: (i / 40) as f32 * 240.0, owner: 1, seemsOwner: 1, ..Thing::default() }, &[i])
        }
        world.events.clear();
        for i in (0..MANY).filter(|i| step < 400 && (i + step) % 2 == 0) {
            let number = (step / 7 % 40) as u16;
            world.events.push(Event {
                kind: KIND::SMOKE,
                number,
                things: vec![Some(i)],
                cell: Some(i),
                more: vec![2, i as i32],
                to: For::Thing,
                isSure: true,
                ..Event::default()
            })
        }
        world.see();
        viewer.look(&world);
        let letter = guest.read(&viewer.letter(&world, &VIEW)).unwrap().unwrap();
        for event in letter.events.iter().filter(|it| it.kind == KIND::SMOKE) {
            smoke.insert(event.things[0] as u16, event.more[1]);
        }
        let (newest, before) = guest.confirmation();
        viewer.confirm(newest, before);
        most = most.max(viewer.counts().iter().find(|(name, _)| *name == "events").unwrap().1)
    }
    assert!(most < 3 * MANY as usize, "{most} events were waiting");
    // Each of those who are there has his smoke, and not that of somebody else.
    let wrong = guest.shown.iter().filter(|(name, it)| smoke.get(name) != Some(&(it.row[seen::F::X] / 480 + it.row[seen::F::Y] / 480 * 40))).count();
    assert!(guest.shown.len() == MANY as usize && wrong == 0, "{} things, of {wrong} he has not heard the last word", guest.shown.len())
}
