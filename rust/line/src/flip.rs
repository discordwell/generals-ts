//! A room in which the memory of one machine after the other has a fault. The relay is a few lines here: it compares the words of each step when all are there, and says to all when they differ.

use crate::{Words, begin, orders, show};
use line::{Game, Healed, History};
use std::collections::{BTreeMap, BTreeSet};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::Mutex;

/// So many steps later a machine hears that the words differ.
const DELAY: u32 = 7;
/// Without a word about it for so long a flipped bit has changed nothing that is left.
const QUIET: u32 = 200;
/// And so many more when it has been noticed while that machine was healing from something else: then it hears of it again when this part of the state has its turn once more.
const AGAIN: u32 = 600;

#[derive(Default)]
struct Relay {
    words: BTreeMap<u32, Vec<Option<u32>>>,
    /// What it will say, and when
    says: Vec<(u32, u32, Vec<u32>)>,
    /// Who has tried in vain, for this step
    stuck: (u32, Vec<usize>),
    /// Each step is told once, however often somebody says his words anew.
    told: BTreeSet<u32>,
}
impl Relay {
    fn hear(&mut self, who: usize, of: usize, step: u32, word: u32, now: u32) {
        let words = self.words.entry(step).or_insert_with(|| vec![None; of]);
        words[who] = Some(word);
        if let Some(all) = words.iter().copied().collect::<Option<Vec<u32>>>()
            && all.iter().any(|it| *it != all[0])
            && self.told.insert(step)
        {
            self.says.push((now + DELAY, step, all))
        }
        self.words.retain(|step, _| step + 2000 > now)
    }
    /// When all have tried in vain the first is right.
    fn stuck(&mut self, who: usize, of: usize, step: u32, needs: &mut Vec<usize>) {
        if self.stuck.0 != step {
            self.stuck = (step, Vec::new())
        }
        self.stuck.1.push(who);
        if self.stuck.1.len() == of
            && let Some(words) = self.words.get(&step)
        {
            needs.extend((1..of).filter(|it| words[*it] != words[0]))
        }
    }
}

/// Numbers of our own, so that a test can be played again
struct Dice(u64);
impl Dice {
    fn next(&mut self, most: u64) -> u64 {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        (self.0 >> 33) % most.max(1)
    }
}

/// What does not come back does not tell everybody why.
fn quietly<T>(does: impl FnOnce() -> T) -> Result<T, String> {
    static WHY: Mutex<String> = Mutex::new(String::new());
    let hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(|info| *WHY.lock().unwrap() = info.to_string().replace('\n', " ")));
    let result = catch_unwind(AssertUnwindSafe(does));
    std::panic::set_hook(hook);
    result.map_err(|_| std::mem::take(&mut *WHY.lock().unwrap()))
}

pub fn flip(history: &History, words: &Words) -> bool {
    let count = words.number("players", 2) as usize;
    let (flips, verbose) = (words.number("flips", 100), words.get("verbose").is_some());
    let mut dice = Dice(words.number("seed", 1) as u64);
    let mut games: Vec<Game> = (0..count).map(|_| begin(history, words)).collect();
    // Nothing ever flips in this one.
    let mut truth = begin(history, words);
    let (mut relay, mut done) = (Relay::default(), 0);
    let (mut noticed, mut without, mut stopped, mut given, mut wrong) = (Vec::new(), 0, 0, 0, 0);
    let (mut healing, mut needs, mut lost) = (Vec::new(), Vec::<usize>::new(), Vec::<usize>::new());
    /// A bit that has flipped: in which machine, when, what it was, and when somebody has noticed it
    struct Flipped {
        who: usize,
        step: u32,
        what: String,
        noticed: Option<u32>,
    }
    let mut flipped: Option<Flipped> = None;
    let mut next = 60 + dice.next(100) as u32;
    for (step, orders) in orders(history) {
        if step == next && flipped.is_none() && done < flips {
            let who = dice.next(count as u64) as usize;
            let what = (0..100).find_map(|_| games[who].world.spoil(dice.next(u64::MAX)));
            flipped = what.map(|what| Flipped { who, step, what, noticed: None });
            done += 1
        }
        truth.frame(orders);
        truth.said();
        for (who, game) in games.iter_mut().enumerate() {
            if let Err(what) = quietly(|| game.frame(orders)) {
                if verbose {
                    println!("step {step}, machine {who} has stopped: {what}")
                }
                lost.push(who);
                continue;
            }
            for (at, word) in game.said() {
                relay.hear(who, count, at, word, step)
            }
            match game.healed() {
                Some((Healed::NeedsState, _)) => needs.push(who),
                Some((Healed::AsBefore, at)) => relay.stuck(who, count, at, &mut needs),
                Some((Healed::Back, _)) if flipped.as_ref().is_some_and(|it| it.who == who) => {
                    let it = flipped.take().expect("it is there");
                    healing.push(step - it.noticed.unwrap_or(step));
                    if verbose {
                        println!(
                            "step {}, machine {who}: {}. Noticed {} steps later, back after {} more. Then differed:",
                            it.step,
                            it.what,
                            it.noticed.unwrap_or(step) - it.step,
                            step - it.noticed.unwrap_or(step)
                        );
                        game.differences.iter().take(5).for_each(|it| println!("    {} {}: {}: {} | {}", it.part, it.whose, it.field, it.mine, it.its))
                    }
                    next = step + 1 + dice.next(200) as u32
                }
                _ => {}
            }
        }
        // Its page is loaded anew, and gets the state of somebody else as soon as all have run this step.
        for &who in &lost {
            stopped += 1;
            let giver = (0..count).find(|it| !lost.contains(it) && !games[*it].is_healing());
            let state = giver.map_or(&truth, |giver| &games[giver]).state();
            games[who] = begin(history, words);
            games[who].take(&state).unwrap_or_else(|error| panic!("{}", error.0));
            flipped = None;
            next = step + 1 + dice.next(200) as u32
        }
        lost.clear();
        needs.retain(|who| {
            let Some(giver) = (0..count).find(|it| it != who && !games[*it].is_healing()) else { return true };
            given += 1;
            if verbose {
                println!("step {step}, machine {who} gets the state of {giver}")
            }
            let state = games[giver].state();
            games[*who].take(&state).unwrap_or_else(|error| panic!("{}", error.0));
            if flipped.as_ref().is_some_and(|it| it.who == *who) {
                flipped = None;
                next = step + 1 + dice.next(200) as u32
            }
            false
        });
        let due: Vec<_> = relay.says.extract_if(.., |(at, ..)| *at <= step).collect();
        for (_, at, all) in due {
            if let Some(it) = flipped.as_mut().filter(|it| it.noticed.is_none()) {
                it.noticed = Some(step);
                noticed.push(step - it.step)
            }
            games.iter_mut().for_each(|game| game.differs(at, &all))
        }
        // Of two both play their last seconds again, also the one without a fault: what has flipped in it meanwhile is gone with that, and it says nothing of it.
        if flipped.as_ref().is_some_and(|it| step > it.step + if it.noticed.is_some() { AGAIN } else { QUIET }) && games.iter().all(|game| !game.is_healing()) {
            let it = flipped.take().expect("it is there");
            // Nobody has noticed it, or nobody has healed: then it has to be gone.
            let isSame = games[it.who].sum() == truth.sum();
            without += isSame as u32;
            if !isSame {
                wrong += 1;
                println!(
                    "step {}, machine {}: {}: NOT {} after {} steps:",
                    it.step,
                    it.who,
                    it.what,
                    if it.noticed.is_some() { "HEALED" } else { "NOTICED" },
                    step - it.step
                );
                show(&truth, &games[it.who].state());
                let state = truth.state();
                games[it.who].take(&state).unwrap_or_else(|error| panic!("{}", error.0))
            }
            next = step + 1 + dice.next(200) as u32
        }
        if done == flips && flipped.is_none() && games.iter().all(|game| !game.is_healing()) {
            break;
        }
    }
    let sum = truth.sum();
    let same = games.iter().filter(|game| game.sum() == sum).count();
    let middle = |list: &mut Vec<u32>| {
        list.sort_unstable();
        (list.get(list.len() / 2).copied().unwrap_or(0), list.last().copied().unwrap_or(0))
    };
    let (noticed_after, back_after) = (middle(&mut noticed), middle(&mut healing));
    println!(
        "{done} bits have flipped among {count} machines in {} steps: {} were noticed, after {} steps in the middle and {} at most; {without} were written over before they did anything; {stopped} stopped their machine, which came back with the state of another one; {given} needed a state; {wrong} went unnoticed or were not healed. A healed machine was back after {} steps in the middle and {} at most. At the end {same} of {count} machines have the state of one in which nothing flipped",
        truth.world.frame,
        noticed.len(),
        noticed_after.0,
        noticed_after.1,
        back_after.0,
        back_after.1
    );
    same == count && wrong == 0
}
