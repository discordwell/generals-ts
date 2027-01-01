//! The same worlds as test/seen.test.ts has, and the same letters to the last byte. `node judge/seenrust.ts --things 12 --frames 40 --keep rust/seen/tests/letters.bin` makes them anew, out of the host in TypeScript, when the form changes.

use seen::{Guest, M, Settings, Thing, View, Viewer, World, has};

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
