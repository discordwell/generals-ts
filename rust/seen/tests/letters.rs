//! The same worlds as test/seen.test.ts has, and the same letters to the last byte. `node judge/seenrust.ts --things 12 --frames 40 --keep rust/seen/tests/letters.bin` makes them anew, out of the host in TypeScript, when the form changes.

use seen::{Guest, M, Settings, View, Viewer, World, has};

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
