//! Holds this host against the one in TypeScript: `seen IN OUT SECRET PLAYER,PLAYER...`. IN has Worlds as words, and behind each of them for each of the players what he has confirmed by then (the newest letter, and two words for those before it).
//! OUT gets each letter, with its length before it. test/seenrust.ts writes the one and reads the other.

use seen::{Guest, Settings, View, Viewer, World};

fn main() {
    let [from, to, secret, players] = &std::env::args().skip(1).collect::<Vec<_>>()[..] else {
        eprintln!("usage: seen IN OUT SECRET PLAYER,PLAYER...");
        std::process::exit(2)
    };
    let words: Vec<i32> = std::fs::read(from).expect("IN").chunks_exact(4).map(|four| i32::from_le_bytes(four.try_into().unwrap_or_default())).collect();
    let settings = Settings::new(secret.parse().expect("SECRET"));
    let mut viewers: Vec<Viewer> = players.split(',').map(|player| Viewer::new(player.parse().expect("PLAYER"), settings.clone())).collect();
    let (mut world, mut words, mut out) = (World::default(), &words[..], Vec::new());
    let mut guests: Vec<Guest> = Vec::new();
    while world.take(&mut words).is_some() {
        for (i, viewer) in viewers.iter_mut().enumerate() {
            if guests.len() <= i {
                guests.push(Guest::new(world.across, world.clear.len(), viewer.player))
            }
            let [newest, low, high, ref rest @ ..] = *words else { panic!("more words") };
            words = rest;
            viewer.confirm(newest, low as u32 as u64 | (high as u32 as u64) << 32);
            viewer.look(&world);
            let letter = viewer.letter(&world, &View { x: 800.0, y: 800.0, across: 300.0, up: 200.0 });
            guests[i].read(&letter).expect("what this host writes this guest reads");
            out.extend((letter.len() as u32).to_le_bytes());
            out.extend(letter)
        }
    }
    std::fs::write(to, out).expect("OUT")
}
