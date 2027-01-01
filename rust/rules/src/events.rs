//! Ours and not translated: the lines of a list of changes that bring places, kinds of teams and scripts into a game: what becomes of the events of a pack. src/engine/events.ts says what each line means, and does the same.

use crate::deeds::{ACTIONS, CONDITIONS};
use crate::*;
use std::collections::{BTreeMap, BTreeSet};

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
    List,
    Thing,
    Way,
    Path,
    Area,
    Label,
    Kind,
    Name,
    Number(i64, i64),
}
/// More than this of a kind nobody gets by events, and not more than this of all kinds together.
const CROWD: u64 = 500;
const CROWDS: u64 = 20_000;
/// So many lines that make somebody
const MAKERS: usize = 3000;
/// With so many players everything has to go on that a list may say.
const PLAYERS: u64 = 64;
/// What all scripts together may ask and do in one turn, and how many way points and areas there may be, among so many players
const DEEDS: u64 = 2_000_000;
const POINTS: u64 = 100_000;
const AREAS: u64 = 2000;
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
fn isDigits(word: &str) -> bool {
    !word.is_empty() && word.bytes().all(|c| c.is_ascii_digit())
}
fn isNumber(word: &str, least: i64, most: i64) -> bool {
    word.len() <= 10 && isDigits(word.strip_prefix('-').unwrap_or(word)) && word.parse::<i64>().is_ok_and(|n| n >= least && n <= most)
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
            Place::List => word.strip_prefix("Pack.list").is_some_and(|it| it.len() <= 4 && isDigits(it)),
            Place::Thing | Place::Name => isWord(word, ".-", 120),
            Place::Way => word.rsplit_once(' ').is_some_and(|(name, number)| isOwn(name) && isNumber(number, 0, 999)),
            Place::Label => isLabel(word),
            // All who can be chosen: units and buildings
            Place::Kind => word == "SELECTABLE",
            Place::Number(least, most) => isNumber(word.strip_suffix("*<players>").unwrap_or(word), least, most),
        }
    }
}
fn isDeed(table: &[(&str, &[Place])], words: &[String]) -> bool {
    let places = table.iter().find(|(name, _)| *name == words[0]).map(|(_, places)| *places);
    places.is_some_and(|places| places.len() == words.len() - 1 && places.iter().zip(&words[1..]).all(|(place, word)| place.has(word)))
}
/// Of the other players, whom a line stands for: it is there once for each of them.
fn others(words: &[String]) -> usize {
    ["enemy", "ally", "player"].iter().filter(|who| words.iter().any(|word| word.contains(&format!("<{who}>")) || word.contains(&format!("<{who} ")))).count()
}
/// Of whomever it is: the name of a script, a team
fn anyones(name: &str) -> String {
    let plain = ["<enemy>", "<ally>", "<player>"].iter().find_map(|who| name.strip_suffix(who));
    plain.map_or_else(|| name.into(), |plain| format!("{plain}<me>"))
}
fn forEach(name: &str) -> u64 {
    if name.contains('<') { PLAYERS } else { 1 }
}
struct Team<'a> {
    owner: &'a str,
    things: Vec<&'a str>,
}
#[derive(Default)]
struct Told<'a> {
    whose: &'a str,
    how: &'a str,
    lines: Vec<&'a [String]>,
}
/// All lines together, and then one after the other
#[derive(Default)]
struct Look<'a> {
    teams: BTreeMap<&'a str, Team<'a>>,
    lists: BTreeMap<&'a str, BTreeSet<&'a str>>,
    scripts: BTreeMap<&'a str, Told<'a>>,
    called: BTreeSet<String>,
    /// The scripts of teams for when one is made
    born: BTreeSet<&'a str>,
    /// Of which kind somebody may have how many by events
    crowds: BTreeMap<(String, &'a str), u64>,
    seen: BTreeSet<&'a str>,
    /// The script whose lines are read, and where it asks how many there are, in each of the ways in which it may hold
    script: &'a str,
    ways: Vec<Vec<&'a [String]>>,
    made: usize,
    deeds: u64,
    points: u64,
    areas: u64,
}
impl<'a> Look<'a> {
    fn new(lines: &'a [EventLine]) -> Look<'a> {
        let mut it = Look::default();
        let mut last = "";
        for EventLine { does, words } in lines {
            match (does, &words[..]) {
                (EventWord::Team, [name, _, owner, things, _, born, ..]) => {
                    it.teams.insert(name, Team { owner, things: things.split(' ').collect() });
                    it.born.insert(born);
                }
                (EventWord::Script, [name, whose, how]) => {
                    last = name;
                    it.scripts.insert(name, Told { whose, how, lines: Vec::new() });
                }
                (EventWord::If | EventWord::Do | EventWord::Else, words) => {
                    if let Some(script) = it.scripts.get_mut(last) {
                        script.lines.push(words)
                    }
                    match words {
                        [deed, name] if deed == "CALL_SUBROUTINE" => {
                            it.called.insert(anyones(name));
                        }
                        [deed, list, thing] if deed == "OBJECTLIST_ADDOBJECTTYPE" => {
                            it.lists.entry(list).or_default().insert(thing);
                        }
                        _ => {}
                    }
                }
                _ => {}
            }
        }
        it
    }
    fn costOf(&self, script: &Told) -> u64 {
        let times = |words: &[String]| (if script.whose.is_empty() { 1 } else { PLAYERS }) * (if others(words) == 0 { 1 } else { PLAYERS });
        let called = |words: &[String]| match words {
            [deed, name] if deed == "CALL_SUBROUTINE" => self.scripts.get(&anyones(name)[..]).map_or(0, |it| it.lines.len() as u64),
            _ => 0,
        };
        script.lines.iter().map(|words| times(words) * (1 + called(words))).sum()
    }
    /// Who makes somebody asks first how many of these there are, and not of others, in each of these ways.
    fn hasRoom(&mut self, team: &str) -> bool {
        let Some(it) = self.teams.get(&anyones(team)[..]) else { return false };
        let owner: String = if team.ends_with('>') { format!("player{}", &team[team.rfind('<').unwrap_or(0)..]) } else { it.owner.into() };
        let isOf = |kind: &str| it.things.iter().all(|thing| *thing == kind || self.lists.get(kind).is_some_and(|list| list.contains(thing)));
        let crowds = &mut self.crowds;
        self.ways.iter().all(|way| {
            let Some(room) = way.iter().find(|room| room[1] == owner && room[2] == "0" && isOf(&room[4])) else { return false };
            let Ok(most) = room[3].strip_suffix("*<players>").unwrap_or(&room[3]).parse::<u64>() else { return false };
            let crowd = crowds.entry((owner.clone(), &room[4])).or_insert(0);
            *crowd = most.max(*crowd);
            most <= CROWD && crowds.values().sum::<u64>() <= CROWDS
        })
    }
    fn may(&mut self, line: &'a EventLine) -> bool {
        let words: Vec<&'a str> = line.words.iter().map(|word| &word[..]).collect();
        if !matches!(line.does, EventWord::If | EventWord::Or | EventWord::Do | EventWord::Else) {
            self.script = ""
        } else if self.script.is_empty() {
            return false;
        }
        let isName = |word: &str| (1..=60).contains(&word.encode_utf16().count());
        let upTo = |sum: &mut u64, more: u64, most: u64| {
            *sum += more;
            *sum <= most
        };
        match (line.does, &words[..]) {
            (EventWord::Event, [name]) => isName(name),
            (EventWord::Army, [name, color]) => isName(name) && color.len() == 6 && color.bytes().all(|c| c.is_ascii_hexdigit()),
            (EventWord::Beaten, [when]) => ["buildings", "units", "all", "events"].contains(when),
            (EventWord::Place, [name, place, count, distances @ ..]) => {
                let isPair = |it: &&str| it.split_once(',').is_some_and(|(x, y)| isNumber(x, -9999, 9999) && isNumber(y, -9999, 9999));
                let isOne = isOwn(name) && isWhere(place) && isNumber(count, 1, 100) && distances.iter().all(isPair);
                isOne && upTo(&mut self.points, count.parse().unwrap_or(0) * forEach(name), POINTS)
            }
            (EventWord::Area, [name, place, half]) => isOwn(name) && isWhere(place) && isNumber(half, 1, 5000) && upTo(&mut self.areas, forEach(name), AREAS),
            (EventWord::Way, [name, places @ ..]) => {
                isOwn(name) && places.iter().all(|it| isWhere(it)) && upTo(&mut self.points, words.len() as u64 * forEach(name), POINTS)
            }
            (EventWord::Team, [name, whose, owner, things, free, scripts @ ..]) => {
                isScript(name)
                    && (*whose == "player" || whose.is_empty() && *owner == PACK_ARMY)
                    && (*owner == PACK_ARMY || *owner == "player<me>")
                    && things.split(' ').count() <= 61
                    && things.split(' ').all(|it| isWord(it, ".-", 120))
                    && ["0", "1"].contains(free)
                    && scripts.iter().all(|it| it.is_empty() || isScript(it))
            }
            (EventWord::Script, [name, whose, how]) => {
                (self.script, self.ways) = (name, vec![Vec::new()]);
                let cost = self.scripts.get(name).map_or(0, |it| self.costOf(it));
                isScript(name)
                    && ["", "player", "human", "computer", "alone"].contains(whose)
                    && ["once", "again", "called"].contains(how)
                    // A name that is there twice would hide the first one from all that is counted here.
                    && self.seen.insert(name)
                    && upTo(&mut self.deeds, cost, DEEDS)
            }
            (EventWord::If, [deed, ..]) => {
                if let Some(way) = self.ways.last_mut().filter(|_| *deed == "PLAYER_HAS_OBJECT_COMPARISON" && words.len() == 5) {
                    way.push(&line.words)
                }
                others(&line.words) <= 1 && isDeed(CONDITIONS, &line.words)
            }
            (EventWord::Or, []) => {
                self.ways.push(Vec::new());
                true
            }
            (EventWord::Do | EventWord::Else, [deed, more @ ..]) => {
                if !isDeed(ACTIONS, &line.words) || others(&line.words) > 1 {
                    return false;
                }
                match (*deed, more) {
                    // Whoever is called calls nobody: so no script goes round and round, or calls ten that call ten.
                    ("CALL_SUBROUTINE", [name]) => {
                        !self.called.contains(self.script) && self.scripts.get(&anyones(name)[..]).is_some_and(|it| it.how == "called")
                    }
                    ("CREATE_REINFORCEMENT_TEAM", [team, ..]) => {
                        self.made += 1;
                        line.does == EventWord::Do && !self.born.contains(self.script) && self.made <= MAKERS && self.hasRoom(team)
                    }
                    _ => true,
                }
            }
            _ => false,
        }
    }
}
/// None when events could say all of these lines, or the first one that they could not. Their order counts: what belongs to a script stands behind it.
pub(crate) fn noEvents(lines: &[EventLine]) -> Option<&EventLine> {
    let mut look = Look::new(lines);
    let armies = lines.iter().filter(|line| line.does == EventWord::Army).count();
    lines.iter().find(|line| !look.may(line)).or_else(|| lines.first().filter(|_| armies != 1))
}
