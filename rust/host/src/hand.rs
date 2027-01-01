//! How much one player may have his units do. To send forty of them somewhere costs the machine 10 to 20 milliseconds, since the ground is searched for them, and three thousand not much more than twice as much (`host ill units=...`). Nobody sees that at the speed of a
//! hand, but sixty such orders in a second would stand still the clock of all others. So each of them costs something, and whoever has used up his part waits: of those that wait only the newest counts, as it is what he wants now.

use crate::people::Measure;
use enums::GameMessage_Type as T;
use orders::Message;
use std::collections::VecDeque;
use std::time::Instant;

/// So much at once, and in a second for long: 1,000 units sixteen times at once and then nearly three times a second, 15 units thirteen times a second
const MUCH: f64 = 120.0;
const EACH_SECOND: f64 = 20.0;
fn costOf(units: usize) -> f64 {
    1.0 + units.min(90) as f64 / 30.0 + units as f64 / 300.0
}
/// A site is looked at as a whole, and the way there, however few dozers there are.
const SITE: usize = 90;
/// Who has given so many that still wait does not play.
const MOST: usize = 200;

/// How many units somebody has chosen, and how many are in each of his groups
#[derive(Clone, Default)]
pub struct Chosen {
    pub units: usize,
    pub groups: [usize; 10],
}
/// What an order is for whoever counts
enum What {
    /// It sends the units that are chosen, and the next one that does counts in its place.
    Sends,
    /// The same, but each of them counts.
    Each(usize),
    Else,
}
impl Chosen {
    fn group(kind: T, first: T) -> Option<usize> {
        usize::try_from(kind.0 - first.0).ok().filter(|at| *at < 10)
    }
    /// Somebody gives this order: he may have other units in his hand behind it.
    fn hears(&mut self, order: &Message) -> What {
        let (kind, count) = (order.kind, order.arguments.len());
        match kind {
            T::MSG_CREATE_SELECTED_GROUP | T::MSG_CREATE_SELECTED_GROUP_NO_SOUND => {
                let isNew = order.arguments.first().is_some_and(|it| it.boolean());
                self.units = if isNew { 0 } else { self.units } + count.saturating_sub(1)
            }
            T::MSG_DESTROY_SELECTED_GROUP => self.units = 0,
            T::MSG_REMOVE_FROM_SELECTED_GROUP => self.units = self.units.saturating_sub(count),
            T::MSG_DOZER_CONSTRUCT | T::MSG_DOZER_CONSTRUCT_LINE => return What::Each(SITE),
            T::MSG_ADD_WAYPOINT
            | T::MSG_DO_SPECIAL_POWER
            | T::MSG_DO_SPECIAL_POWER_AT_LOCATION
            | T::MSG_DO_SPECIAL_POWER_AT_OBJECT
            | T::MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION => return What::Each(self.units),
            T::MSG_SET_RALLY_POINT
            | T::MSG_PURCHASE_SCIENCE
            | T::MSG_QUEUE_UPGRADE
            | T::MSG_CANCEL_UPGRADE
            | T::MSG_QUEUE_UNIT_CREATE
            | T::MSG_CANCEL_UNIT_CREATE
            | T::MSG_DOZER_CANCEL_CONSTRUCT
            | T::MSG_SELL
            | T::MSG_TOGGLE_OVERCHARGE
            | T::MSG_SWITCH_WEAPONS
            | T::MSG_PLACE_BEACON
            | T::MSG_REMOVE_BEACON
            | T::MSG_SET_BEACON_TEXT
            | T::MSG_SELF_DESTRUCT
            | T::MSG_ENABLE_RETALIATION_MODE => {}
            _ => {
                if let Some(at) = Chosen::group(kind, T::MSG_CREATE_TEAM0) {
                    self.groups[at] = count
                } else if let Some(at) = Chosen::group(kind, T::MSG_SELECT_TEAM0) {
                    self.units = self.groups[at]
                } else if let Some(at) = Chosen::group(kind, T::MSG_ADD_TEAM0) {
                    self.units += self.groups[at]
                } else {
                    return What::Sends;
                }
            }
        }
        What::Else
    }
}

pub struct Hand {
    waiting: VecDeque<Message>,
    may: Measure,
}
impl Hand {
    pub fn new(now: Instant) -> Hand {
        Hand { waiting: VecDeque::new(), may: Measure::new(MUCH, EACH_SECOND, now) }
    }
    /// What he orders now, and of that and what has waited what counts in this step, in its order. `chosen`: as it is in the engine before this step
    pub fn gives(&mut self, orders: impl IntoIterator<Item = Message>, mut chosen: Chosen, now: Instant) -> Vec<Message> {
        self.waiting.extend(orders);
        let much = self.waiting.len().saturating_sub(MOST);
        self.waiting.drain(..much);
        let mut all = Vec::new();
        while let Some(order) = self.waiting.front() {
            let cost = match chosen.hears(order) {
                What::Else => 0.0,
                What::Sends => costOf(chosen.units),
                What::Each(units) => costOf(units),
            };
            if cost > 0.0 && !self.may.takes(cost, now) {
                let isSent = |order: &Message| matches!(Chosen::default().hears(order), What::Sends);
                if isSent(order) && self.waiting.iter().skip(1).any(isSent) {
                    self.waiting.pop_front();
                    continue;
                }
                break;
            }
            all.extend(self.waiting.pop_front())
        }
        all
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use orders::Argument;
    use std::time::Duration;

    fn order(kind: T, arguments: usize) -> Message {
        Message { kind, player: 1, arguments: vec![Argument([1, 0, 0, 0]); arguments] }
    }
    fn chosen(units: usize) -> Chosen {
        Chosen { units, ..Chosen::default() }
    }
    /// So many a second for so many seconds, of a game with 60 steps: how many count, and the longest time that the last one has waited
    fn sends(units: usize, each: usize, seconds: u32) -> usize {
        let began = Instant::now();
        let mut hand = Hand::new(began);
        let step = |hand: &mut Hand, step: u32, all: Vec<Message>| hand.gives(all, chosen(units), began + Duration::from_secs(1) / 60 * step).len();
        let steps = seconds * 60;
        let count: usize = (0..steps)
            .map(|at| step(&mut hand, at, (0..if at as usize % (60 / each) == 0 { 1 } else { 0 }).map(|_| order(T::MSG_DO_MOVETO, 1)).collect()))
            .sum();
        // The newest counts in the end, and soon.
        count + (steps..steps + 60).map(|at| step(&mut hand, at, Vec::new())).sum::<usize>()
    }
    #[test]
    fn the_speed_of_a_hand_is_free_and_that_of_a_machine_is_not() {
        assert_eq!(sends(12, 10, 60), 600);
        assert_eq!(sends(100, 3, 60), 180);
        assert_eq!(sends(1000, 2, 60), 120);
        let count = sends(1000, 60, 60);
        assert!((150..200).contains(&count), "{count}")
    }
    #[test]
    fn who_waits_keeps_his_order_and_the_newest_way_counts() {
        let now = Instant::now();
        let mut hand = Hand::new(now);
        let much = (0..200).map(|_| order(T::MSG_DO_ATTACKMOVETO, 1));
        assert!(hand.gives(much, chosen(3000), now).len() < 10);
        assert_eq!(hand.waiting.len(), 1);
        // He has one unit in his hand now and tells it to stop: the way of the three thousand is no longer what he wants.
        let all = [order(T::MSG_CREATE_SELECTED_GROUP, 2), order(T::MSG_QUEUE_UNIT_CREATE, 2), order(T::MSG_DOZER_CONSTRUCT, 3), order(T::MSG_DO_STOP, 0)];
        assert_eq!(hand.gives(all.clone(), chosen(3000), now), all);
        // Of houses each counts, only later.
        let houses = |hand: &mut Hand, count: usize, second: u64| {
            hand.gives((0..count).map(|_| order(T::MSG_DOZER_CONSTRUCT, 3)), chosen(1), now + Duration::from_secs(second)).len()
        };
        let first = houses(&mut hand, 40, 1);
        assert!(first < 10, "{first}");
        assert_eq!(houses(&mut hand, 0, 3) + houses(&mut hand, 0, 6) + houses(&mut hand, 0, 12), 40 - first)
    }
    #[test]
    fn a_group_is_as_many_as_it_has() {
        let mut his = Chosen { units: 5, groups: [7; 10] };
        for (kind, arguments, units) in [
            (T::MSG_CREATE_SELECTED_GROUP, 4, 3),
            (T::MSG_ADD_TEAM1, 0, 10),
            (T::MSG_CREATE_TEAM2, 20, 10),
            (T::MSG_SELECT_TEAM2, 0, 20),
            (T::MSG_REMOVE_FROM_SELECTED_GROUP, 5, 15),
            (T::MSG_DESTROY_SELECTED_GROUP, 1, 0),
        ] {
            his.hears(&order(kind, arguments));
            assert_eq!(his.units, units, "{}", kind.0)
        }
    }
}
