//! Whole matches without a picture: a world, and a seat behind the door for each who plays. As quickly as the machine can, and as many side by side as there are processors: one match is one thread's.

use crate::book::{bookOf, groundOf};
use crate::{Door, Limit, Viewer, Who};
use files::FileSystem;
use line::{History, Start};
use object::*;
use orders::Message;
use player::{Begin, Glance, Orders, Player as Plays};
use players::VictoryConditions;
use std::sync::Arc;
use threads::Threads;
use world::World;

/// What is played. The line of settings is that of a recording; whoever plays behind the door has a slot of a person there.
#[derive(Clone)]
pub struct Rule {
    pub settings: String,
    /// By the rules Optimized, or Original
    pub isOptimized: bool,
    /// 60 or 30 steps a second, and 15, 10, 6 or 5 in macro mode (docs/macro.md), which has no recordings
    pub steps: u32,
    pub limit: Limit,
}

/// Two that look the same are told apart by a lot, and the same match has the same lots. Whoever plays over a line has a host with a secret of its own.
const SECRET: u32 = 0x5bd1_e995;

/// How it has ended
#[derive(Clone, Debug, PartialEq)]
pub struct Outcome {
    /// Who is left, by their numbers in the list of players. Nobody, when the time was over
    pub winners: Vec<u8>,
    /// Seconds of the game
    pub seconds: u32,
    pub why: &'static str,
}

#[derive(Clone)]
struct Seat {
    player: u8,
    viewer: Viewer,
    glance: Glance,
    orders: Orders,
}
/// One match, from its beginning to its end
pub struct Match {
    pub world: World,
    pub rules: Arc<Rules>,
    door: Door,
    /// Somebody has looked since the last step.
    isSeen: bool,
    seats: Vec<Seat>,
    history: History,
    given: usize,
    /// Buildings that nobody may put there
    illegal: u32,
    /// What is given before the players' orders of the next step: `again`
    first: Vec<Message>,
}
/// A match as it stands at some moment, with all that its players know: others can go on from there, as often as somebody likes.
#[derive(Clone)]
pub struct Kept {
    state: Vec<u8>,
    door: Door,
    seats: Vec<Seat>,
    history: History,
}

/// An order in the form in which a recording keeps it: its kind, its player, how many arguments it has, and these with four words each.
pub fn bytesOf(message: &Message) -> Vec<u8> {
    let head = [message.kind.0 as u32, message.player as u32, message.arguments.len() as u32];
    head.into_iter().chain(message.arguments.iter().flat_map(|it| it.0)).flat_map(u32::to_le_bytes).collect()
}

impl Match {
    /// Everybody who has a person's slot sits behind the door, in the order of the slots.
    pub fn begin(files: &Arc<FileSystem>, rule: &Rule) -> std::result::Result<Match, String> {
        let began = Start::Settings { text: rule.settings.clone(), units: 0, steps: rule.steps, isOptimized: rule.isOptimized, isAmongOthers: true };
        let (mut world, rules) = began.settled(files, Arc::new(Threads::new(1)))?;
        let mut door = Door::new(&mut world);
        door.needsNotes = false;
        let mut matchOfIt = Match {
            door,
            isSeen: false,
            seats: Vec::new(),
            history: History { began, ..Default::default() },
            world,
            rules,
            given: 0,
            illegal: 0,
            first: Vec::new(),
        };
        let w = &matchOfIt.world;
        let people = w
            .the::<VictoryConditions>()
            .m_players
            .iter()
            .filter(|player| w[w.the::<PlayerList>().getNthPlayer(*player)].m_playerType == enums::PlayerType::PLAYER_HUMAN);
        matchOfIt.seats = people
            .map(|player| Seat { player, viewer: Viewer::new(Who::Player(player), SECRET, rule.limit), glance: Glance::default(), orders: Orders::default() })
            .collect();
        matchOfIt.see();
        // What everybody is told in the beginning he knows from now on, also when he looks for the first time some steps later.
        for seat in &mut matchOfIt.seats {
            seat.viewer.glance(&matchOfIt.door, &mut seat.glance)
        }
        Ok(matchOfIt)
    }
    /// The engine is read when somebody wants to see something, and not in each step.
    fn see(&mut self) {
        if std::mem::replace(&mut self.isSeen, true) {
            return;
        }
        self.door.look(&mut self.world);
        for seat in &mut self.seats {
            seat.viewer.look(&self.door)
        }
    }

    /// How many sit behind the door
    pub fn seats(&self) -> usize {
        self.seats.len()
    }
    /// What the one in this seat has to know before he begins
    pub fn begins(&self, every: u32) -> Vec<Begin> {
        let (book, ground) = (Arc::new(bookOf(&self.world)), Arc::new(groundOf(&self.world)));
        let all = self.world.the::<VictoryConditions>().m_players;
        let list = self.world.the::<PlayerList>();
        let enemies = |player: u8| all.iter().filter(|other| *other != player && !list.m_allies[player as usize].has(*other)).collect();
        self.seats.iter().map(|seat| Begin { player: seat.player, enemies: enemies(seat.player), every, book: book.clone(), ground: ground.clone() }).collect()
    }
    /// What he sees now, as arrays
    pub fn glance(&mut self, seat: usize) -> &Glance {
        self.see();
        let seat = &mut self.seats[seat];
        seat.viewer.glance(&self.door, &mut seat.glance);
        &seat.glance
    }
    /// His orders. They count with the next step, or later where a limit says so.
    pub fn order(&mut self, seat: usize, orders: &Orders) {
        for bytes in orders.iter() {
            self.seats[seat].viewer.order(&self.door, &self.rules, i32::MAX, bytes)
        }
    }
    /// Somebody of this crate or from outside looks and orders.
    pub fn ask(&mut self, seat: usize, player: &mut dyn Plays) {
        self.see();
        let at = &mut self.seats[seat];
        at.viewer.glance(&self.door, &mut at.glance);
        at.orders.clear();
        player.look(&at.glance, &mut at.orders);
        for bytes in at.orders.iter() {
            at.viewer.order(&self.door, &self.rules, i32::MAX, bytes)
        }
    }

    /// A 30th of a second passes, or a whole step where it is longer. What all order counts in the order of their seats.
    pub fn step(&mut self) {
        let due: Vec<Message> = self.seats.iter_mut().flat_map(|seat| seat.viewer.due(&self.door)).collect();
        let (mut due, mut given) = (std::mem::take(&mut self.first).into_iter().chain(due), Vec::new());
        let steps = self.world.steps();
        for _ in 0..(steps / 30).max(1) {
            logic::updateWith(&mut self.world, |w| {
                for message in due.by_ref() {
                    // One that is refused is not in the recording either.
                    if crate::legal::isLegal(w, &message) {
                        given.extend(bytesOf(&message));
                        self.given += 1;
                        orders::dispatch(w, &message)
                    } else {
                        self.illegal += 1
                    }
                }
            });
        }
        if !given.is_empty() {
            self.history.orders.push((self.history.steps, given))
        }
        self.history.steps += (30 / steps).max(1);
        self.isSeen = false;
        self.door.listen(&mut self.world)
    }
    /// So many 30ths of a second have passed.
    pub fn frame(&self) -> u32 {
        self.history.steps
    }
    /// So many orders have been carried out, and so many were refused.
    pub fn orders(&self) -> usize {
        self.given
    }
    pub fn refused(&self) -> u32 {
        let all = self.seats.iter().map(|seat| seat.viewer.refused());
        all.map(|it| it.unknown + it.tooMany + it.tooLarge).sum::<u32>() + self.illegal
    }
    pub fn seconds(&self) -> u32 {
        self.history.steps / 30
    }

    /// All of it, to go on from here more than once
    pub fn keep(&mut self) -> Kept {
        self.see();
        let mut state = Vec::new();
        self.world.put_state(&mut state);
        Kept { state, door: self.door.clone(), seats: self.seats.clone(), history: self.history.clone() }
    }
    /// It stands again as it stood then. It has to be one of this match, or of another one with the same settings. `chance`: from here on chance decides otherwise, by this number; 0 for the same again.
    pub fn goBack(&mut self, to: &Kept, chance: u32) -> std::result::Result<(), String> {
        self.world.take_state(&mut &to.state[..]).map_err(|error| error.0.to_string())?;
        (self.door, self.seats, self.history) = (to.door.clone(), to.seats.clone(), to.history.clone());
        self.first.clear();
        (self.given, self.illegal, self.isSeen) = (0, 0, true);
        if chance != 0 {
            self.first.push(Message { kind: enums::GameMessage_Type(orders::NEW_CHANCE), player: 0, arguments: vec![orders::Argument([chance, 0, 0, 0])] })
        }
        Ok(())
    }

    /// None as long as it goes on. Whoever has lost all his buildings is out.
    pub fn outcome(&self) -> Option<Outcome> {
        let victory = self.world.the::<VictoryConditions>();
        let winners = || victory.m_players.iter().filter(|player| !victory.m_isDefeated.has(*player)).collect();
        victory.m_singleAllianceRemaining.then(|| Outcome { winners: winners(), seconds: self.seconds(), why: "the others have nothing left" })
    }
    /// What is his is worth so much, in dollars: for a match that nobody has won in time.
    pub fn worth(&self, player: u8) -> i64 {
        let w = &self.world;
        let his =
            w.the::<GameLogic>().objects.iter().filter(|it| w[**it].m_team.is_some_and(|team| w[team].m_player == player) && !w[**it].isEffectivelyDead());
        his.map(|it| self.rules.thing(w[*it].m_template).m_buildCost as i64).sum()
    }
    /// Units that he has lost
    pub fn lost(&self, player: u8) -> i32 {
        self.world[self.world.the::<PlayerList>().getNthPlayer(player)].m_scoreKeeper.m_totalUnitsLost
    }
    pub fn money(&self, player: u8) -> i64 {
        self.world[self.world.the::<PlayerList>().getNthPlayer(player)].m_money.countMoney() as i64
    }
    /// In words: his money, what he has earned, his buildings by name, and how many of each of his units there are
    pub fn standing(&self, player: u8) -> String {
        let w = &self.world;
        let mut all = std::collections::BTreeMap::new();
        for it in w.the::<GameLogic>().objects.iter().filter(|it| w[**it].m_team.is_some_and(|team| w[team].m_player == player) && !w[**it].isEffectivelyDead())
        {
            let isBuilt = !w[*it].testStatus(enums::ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
            *all.entry((text::shown(&self.rules.thing(w[*it].m_template).m_nameString), isBuilt)).or_insert(0) += 1
        }
        let all: Vec<String> =
            all.into_iter().map(|((name, isBuilt), count)| format!("{count} {name}{}", if isBuilt { "" } else { " (not finished)" })).collect();
        let him = &w[w.the::<PlayerList>().getNthPlayer(player)];
        let score = &him.m_scoreKeeper;
        let (earned, made, lost) = (score.m_totalMoneyEarned, score.m_totalUnitsBuilt, score.m_totalUnitsLost);
        format!("{} dollars, {earned} earned, {made} units made, {lost} lost, {}", him.m_money.countMoney(), all.join(", "))
    }
    pub fn players(&self) -> Vec<u8> {
        self.world.the::<VictoryConditions>().m_players.iter().collect()
    }
    /// The whole match, to be played again: `rust/x run line again FILE`
    pub fn recording(&self) -> Vec<u8> {
        let mut bytes = Vec::new();
        xfer::State::put(&self.history, &mut bytes);
        bytes
    }
    /// The whole state in one number
    pub fn sum(&self) -> u32 {
        line::sumOf(&self.world)
    }
}
