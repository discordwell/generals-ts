//! What a player behind the door wants: the orders of a room (`orders::fromBytes`), with his own names in the place of the numbers of things, and how many of them he may give.

use enums::GameMessage_Type;
use orders::Message;
use std::collections::VecDeque;

/// How much a player may do, kept here and not by his good will. 0 is no limit, and so it is as long as nobody asks for one.
///
/// **What counts as an order:** each message. To choose a group is one and to send it somewhere is another, however many are in it. To add more to those who are chosen is one more. To call up a group by its number is one, and to bind one to a
/// number is one for each `group` units in it or part of them.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Limit {
    /// So many orders a minute
    pub minute: u32,
    /// So many in one go, when he has given few for a while. At least one
    pub burst: u32,
    /// An order counts so many 30ths of a second after it has come. The door cannot know what it answers, so this holds for each: nobody answers earlier what has happened.
    pub delay: u32,
    /// So many units can be chosen with one order when they were not bound to a number before.
    pub group: u32,
}

/// Why an order has not been carried out. The player's own doing, so he may know it.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Refused {
    /// No order of a player's, or nothing that anybody can do
    pub unknown: u32,
    /// Too many in this time
    pub tooMany: u32,
    /// Too many units at once
    pub tooLarge: u32,
}

/// The orders of one player on their way
#[derive(Clone, Default)]
pub(crate) struct Desk {
    pub limit: Limit,
    pub refused: Refused,
    /// What he may still give, in 1,800ths of an order
    left: u64,
    /// Until when that is reckoned
    until: i32,
    waiting: VecDeque<(i32, Message)>,
}
/// 30ths of a second in a minute
const MINUTE: u64 = 1800;

impl Desk {
    pub fn new(limit: Limit, frame: i32) -> Desk {
        Desk { limit, left: limit.burst.max(1) as u64 * MINUTE, until: frame, ..Desk::default() }
    }
    fn cost(&mut self, message: &Message) -> Option<u64> {
        type Type = GameMessage_Type;
        let (limit, kind) = (self.limit.group as usize, message.kind);
        if limit == 0 {
            return Some(1);
        }
        let units = message.arguments.iter().filter(|it| it.0[0] != 0).count();
        if matches!(kind, Type::MSG_CREATE_SELECTED_GROUP | Type::MSG_CREATE_SELECTED_GROUP_NO_SOUND) && message.arguments.len() - 1 > limit {
            self.refused.tooLarge += 1;
            return None;
        }
        let binds = (Type::MSG_CREATE_TEAM0.0..=Type::MSG_CREATE_TEAM9.0).contains(&kind.0);
        Some(if binds { units.div_ceil(limit).max(1) as u64 } else { 1 })
    }
    /// An order has come in this frame.
    pub fn take(&mut self, frame: i32, message: Option<Message>) {
        let Some(message) = message else {
            self.refused.unknown += 1;
            return;
        };
        let Some(cost) = self.cost(&message) else { return };
        if self.limit.minute > 0 {
            let most = self.limit.burst.max(1) as u64 * MINUTE;
            self.left = most.min(self.left + (frame - self.until).max(0) as u64 * self.limit.minute as u64);
            self.until = frame;
            if self.left < cost * MINUTE {
                self.refused.tooMany += 1;
                return;
            }
            self.left -= cost * MINUTE
        }
        self.waiting.push_back((frame + self.limit.delay as i32, message))
    }
    /// Those that count now
    pub fn due(&mut self, frame: i32) -> Vec<Message> {
        let count = self.waiting.iter().take_while(|(at, _)| *at <= frame).count();
        self.waiting.drain(..count).map(|(_, message)| message).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use orders::Argument;

    fn order(kind: GameMessage_Type, units: usize) -> Option<Message> {
        Some(Message { kind, player: 1, arguments: vec![Argument([1, 0, 0, 0]); units] })
    }
    const STOP: GameMessage_Type = GameMessage_Type::MSG_DO_STOP;
    const CHOOSE: GameMessage_Type = GameMessage_Type::MSG_CREATE_SELECTED_GROUP;

    #[test]
    fn so_many_a_minute_and_so_many_in_one_go() {
        let mut desk = Desk::new(Limit { minute: 60, burst: 5, ..Limit::default() }, 0);
        (0..9).for_each(|_| desk.take(0, order(STOP, 0)));
        assert_eq!((desk.due(0).len(), desk.refused.tooMany), (5, 4));
        // One comes back with each second.
        for second in 1..=60 {
            (0..3).for_each(|_| desk.take(second * 30, order(STOP, 0)));
            assert_eq!(desk.due(second * 30).len(), 1)
        }
        // Whoever has been quiet has no more than the burst.
        (0..9).for_each(|_| desk.take(90_000, order(STOP, 0)));
        assert_eq!(desk.due(90_000).len(), 5)
    }
    #[test]
    fn nobody_answers_at_once() {
        let mut desk = Desk::new(Limit { delay: 6, ..Limit::default() }, 0);
        desk.take(10, order(STOP, 0));
        desk.take(12, order(STOP, 0));
        assert_eq!([15, 16, 17, 18].map(|frame| desk.due(frame).len()), [0, 1, 0, 1])
    }
    #[test]
    fn a_large_group_has_to_have_a_number() {
        let mut desk = Desk::new(Limit { group: 10, minute: 60, burst: 4, ..Limit::default() }, 0);
        // The first argument says whether it is a new group.
        desk.take(0, order(CHOOSE, 11));
        desk.take(0, order(CHOOSE, 12));
        assert_eq!((desk.due(0).len(), desk.refused.tooLarge), (1, 1));
        // To bind 25 is three orders.
        desk.take(0, order(GameMessage_Type::MSG_CREATE_TEAM1, 25));
        desk.take(0, order(STOP, 0));
        assert_eq!((desk.due(0).len(), desk.refused.tooMany), (1, 1))
    }
    #[test]
    fn without_a_limit_all_counts_at_once() {
        let mut desk = Desk::new(Limit::default(), 0);
        (0..1000).for_each(|_| desk.take(3, order(CHOOSE, 500)));
        desk.take(3, None);
        assert_eq!((desk.due(3).len(), desk.refused), (1000, Refused { unknown: 1, ..Refused::default() }))
    }
}
