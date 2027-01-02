//! What becomes of somebody who is gone: how long he has to come back, each time and in the whole match, and whose his army is then. All three the host of the room has set. The rules are those of a room in which each page works the match
//! out (`Game.look`, `count` and `vote` in src/net/game.ts): gone.txt has cases, and both are held to them. docs/multiplayer.md says them in words.
//!
//! Where no more than eight play the clock stands still for him, as there. Where more play nobody waits for anybody: his time runs all the same, and what becomes of him then is the same.

use crate::form::Is;
use crate::setup::{Then, Waiting};
use std::collections::BTreeSet;
use std::time::Duration;

/// After so long without a letter that he sees he is gone.
pub const GONE: Duration = Duration::from_secs(1);
/// From the moment in which his time is up to the one in which everybody sees that the clock goes on. Nobody shall stand for longer than the room says.
const PROMPT: Duration = Duration::from_millis(300);
/// Nobody else has his army sooner than after so long: mostly he is back before, and a computer that leads it for two seconds only gets in its way.
const FAR_GONE: Duration = Duration::from_secs(5);
/// Who was gone when this machine went on with the match, or together with more than half of the others, has so long at least to come back, and it costs him nothing: that was the line of the machine and not his.
const RETURNS: Duration = Duration::from_secs(60);
/// Who has used up all of his time does not have his army back sooner than after so long.
const LET_GO: Duration = Duration::from_secs(10);
/// The others can go on without him before his time is up: after a half of one time, or a third of the whole.
const SOONER: (u32, u32) = (2, 3);
/// When he has been here for so long what they have said against him is forgotten.
const FORGIVEN: Duration = Duration::from_secs(10);
/// From so many players on the others have a time for each standstill and not for each person: whatever comes straight behind it has only what is left.
const CROWD: usize = 5;

/// Somebody who plays, as he is in this round
#[derive(Clone, Copy, Debug)]
pub struct One {
    pub is: Is,
    /// He sees the match,
    pub isReady: bool,
    /// or has not for so long.
    pub away: Duration,
}
impl One {
    fn isLetGo(&self) -> bool {
        matches!(self.is, Is::Computer | Is::Stands)
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Verdict {
    /// He has his army again.
    Back,
    /// Somebody else has it, or nobody, until he is back.
    LetGo(Then),
    /// His time is up, for good.
    Lost(Then),
}
#[derive(Clone, Copy, Debug, Default)]
pub struct Round {
    /// Since the one before it
    pub passed: Duration,
    pub isPaused: bool,
    /// More than half of very many are gone at once.
    pub isMost: bool,
    /// Somebody is here who only watches.
    pub isWatched: bool,
}
#[derive(Clone, Debug, Default)]
struct Toll {
    /// So much of his time is used up since he went, and in the whole match.
    once: Duration,
    inAll: Duration,
    left: Duration,
    /// His time runs.
    isMissed: bool,
    /// It has run out, or the others did not want to wait, and nobody else has his army yet.
    isLeftBehind: bool,
    isReturning: bool,
    letGoAt: Option<Duration>,
    missedAt: Duration,
    /// Who wants to go on without him
    votes: BTreeSet<usize>,
}
pub struct Gone {
    wait: Waiting,
    /// The clock stands still for whoever is gone.
    isFew: bool,
    isCrowd: bool,
    clock: Duration,
    /// So long it has stood, less the time since then
    stood: Duration,
    tolls: Vec<Toll>,
}
impl Gone {
    /// `players`: so many people play. `inAll`: how many seconds of everybody's time are used up already. `isOn`: another machine has had the match until now, or this one before it ended.
    pub fn new(wait: Waiting, players: usize, most: usize, inAll: impl Iterator<Item = u32>, isOn: bool) -> Gone {
        let toll = |seconds| Toll { inAll: Duration::from_secs(u64::from(seconds)), isReturning: isOn, ..Default::default() };
        Gone { wait, isFew: players <= most, isCrowd: players >= CROWD, clock: Duration::ZERO, stood: Duration::ZERO, tolls: inAll.map(toll).collect() }
    }
    /// Somebody else sits there now, or one more.
    pub fn sits(&mut self, who: usize) {
        self.tolls.resize(self.tolls.len().max(who + 1), Toll::default());
        self.tolls[who] = Toll::default()
    }
    /// Seconds of his time that are used up
    pub fn usedUp(&self, who: usize) -> u32 {
        self.tolls[who].inAll.as_secs() as u32
    }
    /// `who` wants to go on without this one.
    pub fn votes(&mut self, who: usize, against: usize) {
        if let Some(toll) = self.tolls.get_mut(against).filter(|it| it.isMissed && self.isFew && who != against) {
            toll.votes.insert(who);
        }
    }
    /// For whom the clock stands still, how many seconds he still has, and how many want to go on without him
    pub fn waited(&self) -> Vec<(usize, u32, u32)> {
        let all = self.tolls.iter().enumerate().filter(|(_, it)| self.isFew && it.isMissed);
        all.map(|(who, it)| (who, it.left.as_secs_f64().ceil() as u32, it.votes.len() as u32)).collect()
    }
    fn isMissed(&self, who: usize) -> bool {
        self.tolls[who].isMissed
    }

    /// Of everybody who plays, and None for who does not, or not any more. Says of whom something changes.
    pub fn round(&mut self, Round { passed, isPaused, isMost, isWatched }: Round, all: &[Option<One>]) -> Vec<(usize, Verdict)> {
        let mut all = all.to_vec();
        let mut changes = Vec::new();
        self.clock += passed;
        let (now, Waiting { each, inAll, then }) = (self.clock, self.wait);
        let (each, inAll) = (Duration::from_secs(u64::from(each)).saturating_sub(PROMPT), Duration::from_secs(u64::from(inAll)));
        let hasStood = self.isFew && !isPaused && self.tolls.iter().any(|it| it.isMissed);
        for (who, one) in all.iter_mut().enumerate() {
            let toll = &mut self.tolls[who];
            let Some(one) = one else {
                *toll = Toll { inAll: toll.inAll, ..Default::default() };
                continue;
            };
            if one.isReady {
                toll.isReturning = false
            }
            if one.isLetGo() || toll.isLeftBehind {
                toll.isMissed = false;
                if one.isReady && toll.letGoAt.is_none_or(|at| now - at > LET_GO) {
                    if one.isLetGo() {
                        changes.push((who, Verdict::Back));
                        one.is = Is::Here
                    }
                    toll.isLeftBehind = false
                }
            } else if one.isReady {
                toll.isMissed = false
            } else if one.away > GONE {
                toll.isMissed = true
            }
        }
        // That the line of the machine was gone is another thing.
        self.stood = match hasStood {
            _ if self.tolls.iter().any(|it| it.isReturning) => Duration::ZERO,
            true => self.stood + passed,
            false => self.stood.saturating_sub(passed),
        };
        // One after the other: when the time of several runs out at once, the last of them may be needed.
        for who in 0..all.len() {
            let Some(one) = all[who] else { continue };
            let others: Vec<usize> =
                (0..all.len()).filter(|other| *other != who && all[*other].is_some_and(|it| it.isReady) && !self.isMissed(*other)).collect();
            // Nobody's time runs while nobody is held up by him. Who watches sees it go on all the same.
            let isAlone = isPaused || others.is_empty() && !isWatched;
            let isFull = |other: &usize| all[*other].is_some_and(|it| !it.isLetGo()) && !self.tolls[*other].isLeftBehind;
            let full: Vec<usize> = others.iter().copied().filter(isFull).collect();
            let (isFew, isCrowd, stood) = (self.isFew, self.isCrowd, self.stood);
            let toll = &mut self.tolls[who];
            // The others have gone on without him, and his time runs until he is back.
            let isLosing = then.isFinal() && one.is == Is::Stands && !one.isReady;
            if toll.isMissed && (isMost || others.is_empty() && isWatched) {
                toll.isReturning = true
            }
            if !toll.isMissed && !one.isLetGo() {
                toll.once = Duration::ZERO
            }
            if (toll.isMissed || isLosing) && !isAlone {
                toll.once += passed;
                if !toll.isReturning {
                    toll.inAll += passed
                }
            }
            toll.left = if toll.isReturning {
                each.max(RETURNS).saturating_sub(toll.once)
            } else {
                each.saturating_sub(toll.once).min(inAll.saturating_sub(toll.inAll))
            };
            if isFew && isCrowd && !then.isFinal() && !toll.isReturning {
                toll.left = toll.left.min(each.saturating_sub(stood))
            }
            let isUp = toll.left.is_zero() && !isAlone;
            if one.isLetGo() {
                if isLosing && isUp {
                    changes.push((who, Verdict::Lost(then)));
                    all[who] = None
                }
                continue;
            }
            if toll.isMissed {
                toll.missedAt = now;
                let isSoon = toll.once < each / SOONER.0 && toll.inAll < inAll / SOONER.1;
                if !isUp && (isSoon || full.iter().filter(|it| toll.votes.contains(it)).count() * 2 <= full.len()) {
                    continue;
                }
                toll.votes.clear();
                toll.isMissed = false;
                if isUp && then.isFinal() {
                    changes.push((who, Verdict::Lost(then)));
                    all[who] = None;
                    continue;
                }
                toll.letGoAt = (toll.inAll >= inAll).then_some(now);
                toll.isLeftBehind = true
            } else if now - toll.missedAt > FORGIVEN {
                toll.votes.clear()
            }
            if toll.isLeftBehind && (then.isFinal() || one.away > GONE + FAR_GONE) {
                toll.isLeftBehind = false;
                let hands = if then.isFinal() { Then::Stands } else { then };
                changes.push((who, Verdict::LetGo(hands)));
                all[who] = Some(One { is: if hands == Then::Stands { Is::Stands } else { Is::Computer }, ..one })
            }
        }
        changes
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The frames in a second of test/gone.test.ts
    const RATE: u32 = 30;

    fn waiting(text: &str) -> Waiting {
        let parts: Vec<&str> = text.split('/').collect();
        let then = [("computer", Then::Computer), ("lost", Then::Lost), ("allies", Then::Allies), ("stands", Then::Stands)];
        let then = then.into_iter().find(|(name, _)| *name == parts[2]).expect("one that there is").1;
        Waiting { each: parts[0].parse().expect("seconds"), inAll: parts[1].parse().expect("seconds"), then }
    }
    /// So many people, of whom some are gone and come again. What becomes of them, and when the clock stands still, in the words of gone.txt
    fn played(people: usize, most: usize, wait: Waiting, words: &str, end: u32, watchers: bool) -> String {
        let number = |text: &str| text.parse::<u32>().expect("a number");
        let (mut gone, mut votes) = (Vec::new(), Vec::new());
        for word in words.split(' ') {
            if let Some((who, span)) = word.split_once(':') {
                let (from, to) = span.split_once('-').expect("from and to");
                gone.push((number(who) as usize, number(from) * RATE, if to.is_empty() { u32::MAX } else { number(to) * RATE }))
            } else {
                let (who, rest) = word.split_once('>').expect("a vote");
                let (against, at) = rest.split_once('@').expect("when");
                votes.push((number(who) as usize, number(against) as usize, number(at) * RATE))
            }
        }
        let mut rules = Gone::new(wait, people, most, (0..people).map(|_| 0), false);
        let mut is = vec![Is::Here; people];
        let mut lastReady = vec![0; people];
        let (mut says, mut stood, mut since) = (Vec::new(), Vec::new(), None);
        let time = |frame: u32| format!("{:.1}", f64::from(frame) / f64::from(RATE));
        for frame in 0..=end * RATE {
            for (who, against, _) in votes.iter().filter(|it| it.2 == frame) {
                rules.votes(*who, *against)
            }
            let all: Vec<Option<One>> = (0..people)
                .map(|who| {
                    let isReady = !gone.iter().any(|(it, from, to)| *it == who && (*from..*to).contains(&frame));
                    if isReady {
                        lastReady[who] = frame
                    }
                    // He was it until the frame in which he went.
                    let away = Duration::from_secs_f64(f64::from((frame - lastReady[who]).saturating_sub(1)) / f64::from(RATE));
                    (is[who] != Is::Out).then_some(One { is: is[who], isReady, away })
                })
                .collect();
            // Never less than the frames say
            let passed = Duration::from_nanos(1_000_000_000_u64.div_ceil(u64::from(RATE)));
            let ready = all.iter().flatten().filter(|it| it.isReady).count();
            let counted = all.iter().flatten().filter(|it| !it.isLetGo()).count();
            for (who, verdict) in rules.round(Round { passed, isPaused: false, isMost: people > most && ready * 2 < counted, isWatched: watchers }, &all) {
                let word = |then: Then| ["computer", "lost", "allies", "stands"][then as usize];
                let (now, what) = match verdict {
                    Verdict::Back => (Is::Here, "back"),
                    Verdict::LetGo(then) => (if then == Then::Stands { Is::Stands } else { Is::Computer }, word(then)),
                    Verdict::Lost(then) => (Is::Out, word(then)),
                };
                is[who] = now;
                says.push(format!("{who} {what} {}", time(frame)))
            }
            match (since, rules.waited().is_empty()) {
                (None, false) => since = Some(frame),
                (Some(from), true) => {
                    stood.push(format!("{}-{}", time(from), time(frame)));
                    since = None
                }
                _ => {}
            }
        }
        if let Some(from) = since {
            stood.push(format!("{}-", time(from)))
        }
        let or = |all: Vec<String>, between: &str, none: &str| if all.is_empty() { none.to_string() } else { all.join(between) };
        format!("{} | {}", or(says, ", ", "nothing"), or(stood, " ", "never"))
    }
    #[test]
    fn whoever_is_gone_has_the_time_that_he_has_where_each_page_works_the_match_out() {
        for line in include_str!("gone.txt").lines().filter(|it| !it.starts_with('#')) {
            let parts: Vec<&str> = line.splitn(3, " | ").collect();
            let (people, wait) = parts[0].split_once(' ').expect("how many, and what the host has set");
            assert_eq!(format!("{} | {} | {}", parts[0], parts[1], played(people.parse().expect("a number"), 8, waiting(wait), parts[1], 140, false)), line)
        }
    }
    #[test]
    fn where_many_play_the_clock_goes_on_and_the_same_times_count() {
        for (wait, gone, says) in [
            ("20/1800/computer", "1:5-45 2:5-15", "1 computer 25.7, 1 back 45.0 | never"),
            ("10/60/lost", "1:5- 2:5-", "1 lost 15.7, 2 lost 15.7 | never"),
            ("10/60/allies", "1:5- 2:8-15", "1 allies 15.7 | never"),
            ("10/30/stands", "1:5-14 1:20-29 1:35-44 1:50-90", "1 stands 57.1, 1 back 90.0 | never"),
            // A computer comes no sooner than in a smaller room, and nobody can make it come.
            ("2/30/computer", "1:5-20 0>1@6 2>1@6 3>1@6", "1 computer 11.0, 1 back 20.0 | never"),
        ] {
            assert_eq!(played(16, 8, waiting(wait), gone, 100, false), says, "{wait} {gone}")
        }
    }
    #[test]
    fn when_the_line_of_the_machine_is_gone_nobody_loses_by_it() {
        let gone = (1..12).map(|who| format!("{who}:5-50")).collect::<Vec<_>>().join(" ");
        assert_eq!(played(16, 8, waiting("10/60/lost"), &gone, 100, false), "nothing | never");
        // Nobody at all is here any more: then nobody's time runs, and whoever comes back finds the match as it was.
        let gone = (0..16).map(|who| format!("{who}:5-300")).collect::<Vec<_>>().join(" ");
        assert_eq!(played(16, 8, waiting("10/60/lost"), &gone, 310, false), "nothing | never");
        // Those who watch shall not look at a match for ever that stands still.
        assert!(played(3, 8, waiting("10/60/computer"), "0:5- 1:5- 2:5-", 100, true).starts_with("0 computer 66.0"))
    }
    #[test]
    fn another_machine_knows_how_much_of_his_time_is_used_up_and_gives_everybody_time_to_come() {
        let mut rules = Gone::new(waiting("10/30/lost"), 3, 8, [0, 25, 0].into_iter(), true);
        let second = |rules: &mut Gone, away: u64| {
            let one = |isReady| Some(One { is: Is::Here, isReady, away: Duration::from_secs(if isReady { 0 } else { away }) });
            rules.round(Round { passed: Duration::from_secs(1), ..Default::default() }, &[one(true), one(away == 0), one(true)])
        };
        assert!((1..50).all(|away| second(&mut rules, away).is_empty()));
        assert_eq!((second(&mut rules, 0), rules.usedUp(1)), (Vec::new(), 25));
        // And then he has those five seconds that were left.
        let lost = (1..20).find(|away| !second(&mut rules, *away).is_empty());
        assert_eq!((lost, rules.usedUp(1)), (Some(6), 30))
    }
}
