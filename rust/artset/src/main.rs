//! Makes the set of enlarged pictures out of the player's files. What it writes stays out of this repository: names of the game's files and pictures made of the game's.
//!
//!   artset list OUT { FOLDER USES }...                    which pictures there are, and what each has to bear. USES is what tools/art/uses.ts says of the game in that folder
//!   artset make LIST OUT NETS FOLDER [PART/PARTS] [minutes=N] [WORDS] makes OUT/SUM.png of each, OUT/look/SUM.jpg to look at, and OUT/made.txt. What is there already by the same way stays

#![allow(clippy::disallowed_methods)] // A picture may have other last bits on another machine.

mod check;
mod cuts;
mod game;
mod list;
mod make;
mod soft;
mod strip;
mod ways;

fn main() {
    let words: Vec<String> = std::env::args().skip(1).collect();
    let words: Vec<&str> = words.iter().map(String::as_str).collect();
    match words[..] {
        ["list", out, ref games @ ..] if !games.is_empty() && games.len() % 2 == 0 => {
            list::list(out, &games.iter().map(|word| word.to_string()).collect::<Vec<_>>());
        }
        ["make", list, out, nets, folder, ref rest @ ..] => {
            let part = rest.iter().find_map(|word| word.split_once('/')).and_then(|(part, parts)| Some([part.parse().ok()?, parts.parse().ok()?]));
            let minutes = rest.iter().find_map(|word| word.strip_prefix("minutes=")?.parse().ok()).unwrap_or(1e6);
            let only = rest.iter().filter(|word| !word.contains(['/', '='])).map(|word| word.to_string()).collect();
            make::make(&make::Job { list, out, nets, folder, part: part.unwrap_or([0, 1]), minutes, only });
        }
        _ => {
            eprintln!("usage: artset list | make: rust/artset/src/main.rs says more");
            std::process::exit(2);
        }
    }
}
