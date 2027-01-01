//! Ours and not translated: the lines of a list of changes that bring places, kinds of teams and scripts into a game: what becomes of the events of a pack. src/engine/events.ts says what each line means, and does the same.

use crate::deeds::{ACTIONS, CONDITIONS};
use crate::*;

/// Least and most: how many words follow the first one
const WORDS: [(&str, EventWord, usize, usize); 12] = [
    ("event", EventWord::Event, 1, 1),
    ("army", EventWord::Army, 2, 2),
    ("beaten", EventWord::Beaten, 1, 1),
    ("place", EventWord::Place, 4, 400),
    ("area", EventWord::Area, 3, 3),
    ("way", EventWord::Way, 3, 60),
    ("team", EventWord::Team, 8, 8),
    ("script", EventWord::Script, 3, 3),
    ("if", EventWord::If, 1, 9),
    ("or", EventWord::Or, 0, 0),
    ("do", EventWord::Do, 1, 9),
    ("else", EventWord::Else, 1, 9),
];
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum EventWord {
    Event,
    Army,
    Beaten,
    Place,
    Area,
    Way,
    Team,
    Script,
    If,
    Or,
    Do,
    Else,
}
#[derive(Clone, PartialEq, Debug)]
pub struct EventLine {
    pub does: EventWord,
    pub words: Vec<String>,
}
impl EventLine {
    /// None: it is no such line. Some(None): it is one with too few words or too many.
    pub(crate) fn read(line: &[&[u8]]) -> Option<Option<EventLine>> {
        let (first, words) = line.split_first()?;
        let (_, does, least, most) = WORDS.iter().find(|(word, ..)| word.as_bytes() == *first)?;
        let words: Vec<String> = words.iter().map(|word| String::from_utf8_lossy(word).into_owned()).collect();
        Some((*least..=*most).contains(&words.len()).then_some(EventLine { does: *does, words }))
    }
}
impl Rules {
    /// Does this game have events? Then one more player has all that belongs to nobody.
    pub fn eventArmy(&self) -> Option<&EventLine> {
        self.TheEvents.iter().find(|line| line.does == EventWord::Army)
    }
}
pub const PACK_ARMY: &str = "PackArmy";

// ---- Could events say it? The one in the page has looked already (src/packs/deeds.ts), but a program that plays for a room has only the word of its host.

/// What may stand in a place of a condition or an action: a name, or a number with its ends
#[derive(Clone, Copy, PartialEq, Debug)]
pub(crate) enum Place {
    Side,
    Team,
    Counter,
    Flag,
    Script,
    Thing,
    Way,
    Path,
    Area,
    Label,
    Name,
    Number(i64, i64),
}
/// More than this of a kind nobody gets by events.
const CROWD: i64 = 500;
/// So many lines that make somebody
const MAKERS: usize = 3000;
const WHO: [&str; 4] = ["me", "enemy", "ally", "player"];

fn isWord(word: &str, more: &str, most: usize) -> bool {
    !word.is_empty() && word.len() <= most && word.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || more.as_bytes().contains(&c))
}
/// `<me>` and the others, with `what` behind the word
fn isWho(word: &str, what: &str) -> bool {
    word.strip_prefix('<').and_then(|it| it.strip_suffix('>')).and_then(|it| it.strip_suffix(what)).is_some_and(|who| WHO.contains(&who))
}
/// A name of packs: no line can speak of a counter, a script or a team of the map or of a computer.
fn isOwn(word: &str) -> bool {
    let isPlain = |it: &str| it.strip_prefix("Pack.").is_some_and(|it| isWord(it, ".", 80));
    let isFor = |it: &str| it == "<start>" || isWho(it, "") || isWho(it, " start");
    isPlain(word) || word.rsplit_once('.').is_some_and(|(before, last)| isPlain(before) && isFor(last))
}
fn isScript(word: &str) -> bool {
    !word.contains('<') && isOwn(word) || word.strip_suffix(".<me>").is_some_and(|it| !it.contains('<') && isOwn(it))
}
fn isNumber(word: &str, least: i64, most: i64) -> bool {
    word.len() <= 10 && word.parse::<i64>().is_ok_and(|n| n >= least && n <= most)
}
/// Where a place, an area or a way is: see `placeOf` in the crate `ground`
fn isWhere(word: &str) -> bool {
    let isName = |it: &str| it == "Player_<start>_Start" || !it.is_empty() && it.chars().count() <= 100 && !it.contains(['<', '>']);
    let Some((kind, rest)) = word.split_once(':') else { return false };
    let isPair = |most| rest.split_once(':').is_some_and(|(x, y)| isNumber(x, 0, most) && isNumber(y, 0, most));
    match kind {
        "way" | "area" | "edge" => isName(rest),
        "front" => rest.split_once(':').is_some_and(|(far, name)| isNumber(far, 0, 9999) && isName(name)),
        "at" => isPair(99999),
        "map" => isPair(999),
        _ => false,
    }
}
fn isLabel(word: &str) -> bool {
    let mut words = word.split(' ');
    let isPair = |it: &str| it.split_once('=').is_some_and(|(name, its)| isWord(name, "", 40) && (isWho(its, "") || isOwn(its)));
    // `<me start>` has a space in it, and no label speaks of it.
    words.next().and_then(|it| it.strip_prefix("PACK:")).is_some_and(|it| isWord(it, "", 40)) && words.all(isPair)
}
impl Place {
    fn has(self, word: &str) -> bool {
        match self {
            Place::Side => word == PACK_ARMY || word.strip_prefix("player").is_some_and(|it| isWho(it, "")),
            Place::Team => word == "<This Team>" || isWho(word, " team") || isOwn(word),
            Place::Counter | Place::Flag | Place::Script | Place::Path | Place::Area => isOwn(word),
            Place::Thing | Place::Name => isWord(word, ".-", 120),
            Place::Way => word.rsplit_once(' ').is_some_and(|(name, number)| isOwn(name) && isNumber(number, 0, 999)),
            Place::Label => isLabel(word),
            Place::Number(least, most) => isNumber(word.strip_suffix("*<players>").unwrap_or(word), least, most),
        }
    }
}
fn isDeed(table: &[(&str, &[Place])], words: &[String]) -> bool {
    let places = table.iter().find(|(name, _)| *name == words[0]).map(|(_, places)| *places);
    places.is_some_and(|places| places.len() == words.len() - 1 && places.iter().zip(&words[1..]).all(|(place, word)| place.has(word)))
}
/// What belongs to the script that was the last one
#[derive(Default)]
struct Inside {
    isInScript: bool,
    hasRoom: bool,
    made: usize,
}
impl Inside {
    fn may(&mut self, line: &EventLine) -> bool {
        let words: Vec<&str> = line.words.iter().map(|word| &word[..]).collect();
        if matches!(line.does, EventWord::If | EventWord::Or | EventWord::Do | EventWord::Else) {
            if !self.isInScript {
                return false;
            }
        } else {
            (self.isInScript, self.hasRoom) = (line.does == EventWord::Script, false)
        }
        let isName = |word: &str| (1..=60).contains(&word.encode_utf16().count());
        match (line.does, &words[..]) {
            (EventWord::Event, [name]) => isName(name),
            (EventWord::Army, [name, color]) => isName(name) && color.len() == 6 && color.bytes().all(|c| c.is_ascii_hexdigit()),
            (EventWord::Beaten, [when]) => ["buildings", "units", "all", "events"].contains(when),
            (EventWord::Place, [name, place, count, distances @ ..]) => {
                let isPair = |it: &&str| it.split_once(',').is_some_and(|(x, y)| isNumber(x, -9999, 9999) && isNumber(y, -9999, 9999));
                isOwn(name) && isWhere(place) && isNumber(count, 1, 100) && distances.iter().all(isPair)
            }
            (EventWord::Area, [name, place, half]) => isOwn(name) && isWhere(place) && isNumber(half, 1, 5000),
            (EventWord::Way, [name, places @ ..]) => isOwn(name) && places.iter().all(|it| isWhere(it)),
            (EventWord::Team, [name, whose, owner, things, free, scripts @ ..]) => {
                isScript(name)
                    && (*whose == "player" || whose.is_empty() && *owner == PACK_ARMY)
                    && (*owner == PACK_ARMY || *owner == "player<me>")
                    && things.split(' ').all(|it| isWord(it, ".-", 120))
                    && ["0", "1"].contains(free)
                    && scripts.iter().all(|it| it.is_empty() || isScript(it))
            }
            (EventWord::Script, [name, whose, how]) => {
                isScript(name) && ["", "player", "human", "computer", "alone"].contains(whose) && ["once", "again", "called"].contains(how)
            }
            (EventWord::If, [deed, ..]) => {
                // Who makes somebody asks first how many there are.
                self.hasRoom |= *deed == "PLAYER_HAS_OBJECT_COMPARISON"
                    && words.len() == 5
                    && words[2] == "0"
                    && isNumber(words[3].strip_suffix("*<players>").unwrap_or(words[3]), 0, CROWD);
                isDeed(CONDITIONS, &line.words)
            }
            // Then the other way has to ask it too: no set says that.
            (EventWord::Or, []) => !self.hasRoom,
            (EventWord::Do | EventWord::Else, [deed, ..]) => {
                let makes = *deed == "CREATE_REINFORCEMENT_TEAM";
                self.made += makes as usize;
                isDeed(ACTIONS, &line.words) && (!makes || line.does == EventWord::Do && self.hasRoom && self.made <= MAKERS)
            }
            _ => false,
        }
    }
}
/// None when events could say all of these lines, or the first one that they could not. Their order counts: what belongs to a script stands behind it.
pub(crate) fn noEvents(lines: &[EventLine]) -> Option<&EventLine> {
    let mut inside = Inside::default();
    let armies = lines.iter().filter(|line| line.does == EventWord::Army).count();
    lines.iter().find(|line| !inside.may(line)).or_else(|| lines.first().filter(|_| armies != 1))
}
