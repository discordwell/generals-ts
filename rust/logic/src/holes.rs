//! Frames with holes: only some modules have turns, and only some parts of a frame run, so that what is there can be compared before the rest is. judge/holes.ts does the same to the engine in TypeScript, by the same words.

use crate::MODULES;
use object::ones;
use std::collections::BTreeSet;
use world::One;
use xfer::State;

/// What a frame does beside the turns of the modules
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Debug)]
pub enum Part {
    scripts,
    terrain,
    paths,
    players,
    build,
    touch,
    destroy,
    delayed,
    victory,
}
const PARTS: [(&str, Part); 9] = [
    ("scripts", Part::scripts),
    ("terrain", Part::terrain),
    ("paths", Part::paths),
    ("players", Part::players),
    ("build", Part::build),
    ("touch", Part::touch),
    ("destroy", Part::destroy),
    ("delayed", Part::delayed),
    ("victory", Part::victory),
];

/// `None` is all of them, as in every game.
#[derive(Clone, Default)]
pub struct Holes {
    /// The classes of modules that have turns
    pub turns: Option<BTreeSet<u16>>,
    pub parts: Option<BTreeSet<Part>>,
}
impl Holes {
    /// As the words behind --turns and --parts: names between commas, or `all`
    pub fn new(turns: &str, parts: &str) -> Result<Holes, String> {
        let words = |text: &str| text.split(',').filter(|word| !word.is_empty()).map(str::to_string).collect::<Vec<_>>();
        let class = |name: String| MODULES.iter().find(|it| it.class.name == name).map(|it| it.class.number).ok_or(format!("there is no class {name}"));
        let part = |name: String| PARTS.iter().find(|(it, _)| *it == name).map(|(_, part)| *part).ok_or(format!("there is no part {name}"));
        Ok(Holes {
            turns: if turns == "all" { None } else { Some(words(turns).into_iter().map(class).collect::<Result<_, _>>()?) },
            parts: if parts == "all" { None } else { Some(words(parts).into_iter().map(part).collect::<Result<_, _>>()?) },
        })
    }
    #[inline]
    pub(crate) fn hasTurn(&self, class: u16) -> bool {
        self.turns.as_ref().is_none_or(|turns| turns.contains(&class))
    }
}
impl One for Holes {
    const NUMBER: usize = ones::HOLES;
}
/// A game has none, and whoever makes some says it to each engine himself.
impl State for Holes {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> xfer::Result<()> {
        Ok(())
    }
}
