//! Guests who mean ill, in a real match without lines: they name whoever they have ever seen, in any order that there is and with any number in it, often, and with bits turned in the bytes. What stops the match, or takes long, would do so on the evening.
//!
//!     host ill units=500 [chosen=20]     what each kind of order costs that one of them gives to all his units, or to so many of them, in every step
//!     host ill map=Meridian maps=maps people=4 computers=2 seeds=1-5 minutes=2 each=40     `each`: in so many of 100 steps each of them gives an order, or several. The last words say what took the longest

use crate::game::{self, Game};
use crate::hand::Hand;
use crate::{Words, made};
use door::{Door, Limit, Viewer, Who};
use enums::*;
use math::basetype::Coord3D;
use object::*;
use orders::Message;
use players::PlayerMembers;
use scripts::MSG_TAKE_OVER;
use seen::{F, M, PLACE};
use std::collections::BTreeMap;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::Path;
use std::sync::Arc;
use std::time::Instant;
use threads::Threads;
use world::{Idx, World};

type Type = GameMessage_Type;

pub struct Dice(pub u64);
impl Dice {
    pub fn next(&mut self, most: usize) -> usize {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        ((self.0 >> 33) % most.max(1) as u64) as usize
    }
    fn chance(&mut self, of100: usize) -> bool {
        self.next(100) < of100
    }
    pub fn one<T: Copy>(&mut self, all: &[T]) -> Option<T> {
        if all.is_empty() { None } else { Some(all[self.next(all.len())]) }
    }
    fn between(&mut self, lo: f32, hi: f32) -> f32 {
        lo + (hi - lo) * self.next(1 << 20) as f32 / (1 << 20) as f32
    }
}

/// Every order that the line lets through, with the letters of its arguments as networkorders.rs has them. A star: as many as one likes.
const KINDS: &[(Type, &str)] = &[
    (Type::MSG_DOZER_CANCEL_CONSTRUCT, ""),
    (Type::MSG_SELL, ""),
    (Type::MSG_EXECUTE_RAILED_TRANSPORT, ""),
    (Type::MSG_DO_STOP, ""),
    (Type::MSG_DO_SCATTER, ""),
    (Type::MSG_INTERNET_HACK, ""),
    (Type::MSG_DO_CHEER, ""),
    (Type::MSG_TOGGLE_OVERCHARGE, ""),
    (Type::MSG_REMOVE_BEACON, ""),
    (Type::MSG_CREATE_FORMATION, ""),
    (Type::MSG_SET_MINE_CLEARING_DETAIL, ""),
    (Type::MSG_CREATE_SELECTED_GROUP, "bo*"),
    (Type::MSG_CREATE_SELECTED_GROUP_NO_SOUND, "bo*"),
    (Type::MSG_REMOVE_FROM_SELECTED_GROUP, "o*"),
    (Type::MSG_DESTROY_SELECTED_GROUP, "b"),
    (Type::MSG_EXIT, "o"),
    (Type::MSG_COMBATDROP_AT_OBJECT, "o"),
    (Type::MSG_DO_ATTACK_OBJECT, "o"),
    (Type::MSG_DO_FORCE_ATTACK_OBJECT, "o"),
    (Type::MSG_GET_REPAIRED, "o"),
    (Type::MSG_GET_HEALED, "o"),
    (Type::MSG_DO_REPAIR, "o"),
    (Type::MSG_RESUME_CONSTRUCTION, "o"),
    (Type::MSG_DOCK, "o"),
    (Type::MSG_ENTER, "oo"),
    (Type::MSG_COMBATDROP_AT_LOCATION, "l"),
    (Type::MSG_DO_FORCE_ATTACK_GROUND, "l"),
    (Type::MSG_DO_MOVETO, "l"),
    (Type::MSG_DO_ATTACKMOVETO, "l"),
    (Type::MSG_DO_FORCEMOVETO, "l"),
    (Type::MSG_ADD_WAYPOINT, "l"),
    (Type::MSG_DO_SALVAGE, "l"),
    (Type::MSG_PLACE_BEACON, "l"),
    (Type::MSG_SET_BEACON_TEXT, "w*"),
    (Type::MSG_EVACUATE, ""),
    (Type::MSG_EVACUATE, "l"),
    (Type::MSG_CANCEL_UNIT_CREATE, "i"),
    (Type::MSG_SWITCH_WEAPONS, "i"),
    (Type::MSG_PURCHASE_SCIENCE, "S"),
    (Type::MSG_CANCEL_UPGRADE, "U"),
    (Type::MSG_DO_WEAPON, "ii"),
    (Type::MSG_QUEUE_UNIT_CREATE, "Ti"),
    (Type::MSG_ENABLE_RETALIATION_MODE, "ib"),
    (Type::MSG_SET_RALLY_POINT, "ol"),
    (Type::MSG_QUEUE_UPGRADE, "oU"),
    (Type::MSG_DO_GUARD_OBJECT, "oi"),
    (Type::MSG_DO_GUARD_POSITION, "li"),
    (Type::MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION, "lio"),
    (Type::MSG_DO_WEAPON_AT_LOCATION, "ili"),
    (Type::MSG_DO_WEAPON_AT_LOCATION, "ilio"),
    (Type::MSG_DO_WEAPON_AT_OBJECT, "ioi"),
    (Type::MSG_DO_SPECIAL_POWER, "Pio"),
    (Type::MSG_DO_SPECIAL_POWER_AT_OBJECT, "Poio"),
    (Type::MSG_DO_SPECIAL_POWER_AT_LOCATION, "Plroio"),
    (Type::MSG_DOZER_CONSTRUCT, "Tlr"),
    (Type::MSG_DOZER_CONSTRUCT_LINE, "Tlrl"),
    (Type::MSG_CREATE_TEAM0, "o*"),
    (Type::MSG_SELECT_TEAM0, ""),
    (Type::MSG_ADD_TEAM0, ""),
];
const NUMBERS: &[i32] = &[-1, 3, 4, 5, 8, 31, 32, 63, 64, 100, 255, 256, 65535, 65536, 77777, 1 << 24, i32::MAX, i32::MAX - 1, i32::MIN, i32::MIN + 1];
const FAR: &[f32] = &[0.0, -0.0, 1e-40, -1e-3, 99_999.9, 100_000.0, -100_000.0, 100_001.0, f32::NAN, f32::INFINITY, f32::MAX, -5000.0, 50_000.0];

/// The names that an order can have for templates, sciences, upgrades and powers
struct Names([Vec<String>; 4]);
impl Names {
    fn new(rules: &Rules) -> Names {
        let of = |key: NameKeyType| text::shown(rules.TheNameKeyGenerator.keyToName(key)).to_string();
        Names([
            rules.TheThingFactory.iter().filter(|(_, it)| it.m_buildCost > 0).map(|(_, it)| text::shown(&it.m_nameString).to_string()).collect(),
            rules.TheScienceStore.iter().map(|(_, it)| of(NameKeyType(it.m_science.0))).collect(),
            rules.TheUpgradeCenter.iter().map(|(_, it)| text::shown(&it.m_name).to_string()).collect(),
            rules.TheSpecialPowerStore.iter().map(|(_, it)| text::shown(&it.m_name).to_string()).collect(),
        ])
    }
}

/// The bytes of src/engine/networkorders.ts
#[derive(Default)]
struct Order(Vec<u8>, i32);
impl Order {
    fn int(&mut self, value: i32) {
        let mut n = (value << 1 ^ value >> 31) as u32;
        while n > 127 {
            self.0.push(n as u8 | 128);
            n >>= 7
        }
        self.0.push(n as u8)
    }
    fn things(&mut self, names: &[i32]) {
        if !names.is_empty() {
            self.0.push(b'o');
            self.int(names.len() as i32)
        }
        for name in names {
            self.int(name.wrapping_sub(self.1));
            self.1 = *name
        }
    }
}

/// The same bytes with bits turned, a piece missing or twice, or others in their place
pub fn spoil(mut bytes: Vec<u8>, dice: &mut Dice) -> Vec<u8> {
    match dice.next(4) {
        0 => bytes.truncate(dice.next(bytes.len())),
        1 => bytes = (0..dice.next(60)).map(|_| dice.next(256) as u8).collect(),
        2 => bytes.extend_from_within(dice.next(bytes.len())..),
        _ => {}
    }
    for _ in 0..1 + dice.next(3) {
        let at = dice.next(bytes.len());
        if let Some(byte) = bytes.get_mut(at) {
            *byte ^= 1 << dice.next(8)
        }
    }
    bytes
}

struct Guest {
    player: u8,
    viewer: Viewer,
    /// What his page has. None: it asks for everything anew.
    page: Option<seen::Guest>,
    last: Vec<u8>,
    given: usize,
    hand: Hand,
}
impl Guest {
    fn names(&self, is: impl Fn(&seen::Row) -> bool) -> Vec<i32> {
        self.page.iter().flat_map(|it| &it.shown).filter(|(_, it)| is(&it.row)).map(|(name, _)| 1 + i32::from(*name)).collect()
    }
    fn place(&self, dice: &mut Dice, across: f32) -> [f32; 3] {
        let beside = dice.one(&self.names(|_| true)).and_then(|name| self.page.as_ref()?.shown.get(&(name as u16 - 1)));
        match (dice.next(10), beside) {
            (0, _) => [0; 3].map(|_| dice.one(FAR).unwrap_or(0.0)),
            (1..3, _) | (_, None) => [dice.between(-200.0, across + 200.0), dice.between(-200.0, across + 200.0), 0.0],
            (_, Some(it)) => [F::X, F::Y, F::HIGH].map(|at| it.row[at] as f32 / if at == F::HIGH { 1.0 } else { PLACE as f32 } + dice.between(-60.0, 60.0)),
        }
    }
    /// Any order, with anything that can stand in it
    fn any(&self, dice: &mut Dice, names: &Names, across: f32) -> Vec<u8> {
        let pattern = dice.one(KINDS).unwrap_or_default();
        self.order(dice, names, across, pattern)
    }
    fn order(&self, dice: &mut Dice, names: &Names, across: f32, (kind, pattern): (Type, &str)) -> Vec<u8> {
        let ten = [Type::MSG_CREATE_TEAM0, Type::MSG_SELECT_TEAM0, Type::MSG_ADD_TEAM0].contains(&kind);
        let mut order = Order::default();
        order.int(kind.0 + if ten { dice.next(10) as i32 } else { 0 });
        let mut letters: Vec<u8> = pattern.bytes().collect();
        if letters.pop_if(|it| *it == b'*').is_some() {
            let last = letters[letters.len() - 1];
            letters.extend(std::iter::repeat_n(last, dice.next(30)))
        }
        // Soon nothing would be left to play with.
        if [Type::MSG_SELL, Type::MSG_DOZER_CANCEL_CONSTRUCT].contains(&kind) && dice.chance(90) {
            return order.0;
        }
        let me = i32::from(self.player);
        let (all, mine, others) = (self.names(|_| true), self.names(|it| it[F::OWNER] == me), self.names(|it| it[F::OWNER] != me));
        for letter in letters {
            match letter {
                b'o' => {
                    let name = match dice.next(20) {
                        0 => dice.one(NUMBERS),
                        1 => Some(0),
                        2..10 => dice.one(&mine),
                        10..18 => dice.one(&others),
                        _ => dice.one(&all),
                    };
                    order.things(&[name.unwrap_or(0)])
                }
                b'A'..=b'Z' => {
                    let all = &names.0["TSUP".bytes().position(|it| it == letter).unwrap_or(0)];
                    let name = all[dice.next(all.len())].as_bytes();
                    order.0.push(letter);
                    order.int(1);
                    order.int(name.len() as i32);
                    order.0.extend(name)
                }
                _ => {
                    order.0.push(letter);
                    order.int(1);
                    match letter {
                        b'l' => self.place(dice, across).into_iter().for_each(|it| order.0.extend(it.to_le_bytes())),
                        b'r' => order.0.extend(if dice.chance(80) { dice.between(-7.0, 7.0) } else { dice.one(FAR).unwrap_or(0.0) }.to_le_bytes()),
                        b'b' => order.int(dice.next(2) as i32),
                        _ => order.int(if dice.chance(60) { dice.next(6) as i32 } else { dice.one(NUMBERS).unwrap_or(0) }),
                    }
                }
            }
        }
        order.0
    }
    fn choose(&self, dice: &mut Dice) -> Vec<u8> {
        let me = i32::from(self.player);
        let mut who = match dice.next(20) {
            0 => self.names(|_| true),
            1 | 2 => self.names(|it| it[F::OWNER] == me),
            3..6 => self.names(|it| it[F::OWNER] == me && it[F::MARKS] & i32::from(M::BUILDING) == 0),
            _ => {
                let mine = self.names(|it| it[F::OWNER] == me);
                (0..1 + dice.next(6)).filter_map(|_| dice.one(&mine)).collect()
            }
        };
        if dice.chance(3) {
            who = who.repeat(1 + 3000 / who.len().max(1))
        }
        let mut order = Order::default();
        order.int(if dice.chance(10) { Type::MSG_CREATE_TEAM0.0 + dice.next(10) as i32 } else { Type::MSG_CREATE_SELECTED_GROUP.0 });
        if order.0.len() == 2 && dice.chance(95) {
            order.0.clear();
            order.int(Type::MSG_CREATE_SELECTED_GROUP.0);
            order.0.push(b'b');
            order.int(1);
            order.int(i32::from(dice.chance(85)))
        }
        order.things(&who);
        order.0
    }
    fn spoilt(&self, dice: &mut Dice) -> Vec<u8> {
        spoil(self.last.clone(), dice)
    }
    fn gives(&mut self, dice: &mut Dice, names: &Names, door: &Door, rules: &Rules) {
        let Some(page) = &self.page else { return };
        let newest = if dice.chance(5) { dice.one(NUMBERS).unwrap_or(0) } else { page.newest };
        let mut all = Vec::new();
        for _ in 0..if dice.chance(5) { 40 } else { 1 } {
            if dice.chance(60) {
                all.push(self.choose(dice))
            }
            all.push(if dice.chance(12) { self.spoilt(dice) } else { self.any(dice, names, door.world.across) })
        }
        for bytes in all {
            self.viewer.order(door, rules, newest, &bytes);
            self.given += 1;
            self.last = bytes
        }
    }
    /// His next letter, and whether his page could read it. One of 30 is lost.
    fn reads(&mut self, dice: &mut Dice, door: &Door) -> bool {
        self.viewer.look(door);
        if self.page.is_none() {
            self.viewer.again();
            let world = &door.world;
            self.page = Some(seen::Guest::new(world.across, (world.cellsWide * world.cellsHigh) as usize, self.player))
        }
        let letter = self.viewer.letter(door, &seen::View { x: 1000.0, y: 1000.0, across: 300.0, up: 200.0 }, 2400);
        if dice.chance(3) {
            return true;
        }
        let Some(page) = &mut self.page else { return false };
        let isRead = page.read(&letter).is_ok();
        let (newest, before) = page.confirmation();
        self.viewer.confirm(newest, before);
        if !isRead {
            self.page = None
        }
        isRead
    }
}

/// Somebody of each kind that his side can make, near his headquarters, and the houses that make them: so the orders find all modules that there are. For more than that: units alone, one kind after the other
fn give(w: &mut World, player: Idx<Player>, count: usize) {
    let all: Vec<ThingTemplateRef> = {
        let (rules, side) = (w.rules::<Rules>(), &w[player].m_side);
        let is = |it: &ThingTemplate| {
            it.m_defaultOwningSide == *side
                && it.m_buildCost > 0
                && !it.isKindOf(KindOfType::KINDOF_AIRCRAFT)
                && !it.isKindOf(KindOfType::KINDOF_DRONE)
                && !it.isKindOf(KindOfType::KINDOF_LINEBUILD)
                && (count == 1 || !it.isKindOf(KindOfType::KINDOF_STRUCTURE))
        };
        rules.TheThingFactory.iter().filter(|(at, it)| !rules.TheThingFactory.isOverride(*at) && is(it)).map(|(at, _)| at).collect()
    };
    let Some(home) = w.ask(|w| Player::objects(w, player).next().map(|it| *w[it].getPosition())) else { return };
    let times = if count == 1 { all.len() } else { count };
    for thing in all.into_iter().cycle().take(times) {
        PartitionManager_update(w);
        w.now(player, |w| {
            let options = FindPositionOptions { minRadius: 100.0, maxRadius: 2000.0, ..Default::default() };
            let Some(at) = PartitionManager_findPositionAround(w, &home, &options) else { return };
            let team = w[player].m_defaultTeam;
            let it = TheThingFactory_newObject(w, thing, team);
            setPosition(&mut w.be(it), &Coord3D { ..at });
            if Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) {
                Pathfinder_addObjectToPathfindMap(w, it);
                Player::onStructureConstructionComplete(w, player, None, it, false)
            }
        })
    }
}

fn kindsOf(orders: &[Message]) -> String {
    let mut all = BTreeMap::<i32, (usize, usize)>::new();
    for it in orders {
        let (count, arguments) = all.entry(it.kind.0).or_default();
        *count += 1;
        *arguments += it.arguments.len()
    }
    all.into_iter().map(|(kind, (count, arguments))| format!("{count} of {kind} ({arguments})")).collect::<Vec<_>>().join(", ")
}

fn play(words: &Words, files: &Arc<files::FileSystem>, seed: u32) -> std::result::Result<bool, String> {
    let setup = made(&Words([words.0.clone(), vec![format!("seed={seed}")]].concat()))?;
    let (seconds, each) = (words.number("minutes", 2)? * 60, words.number("each", 40)? as usize);
    let mut game = Game::begin(files, &setup, Arc::new(Threads::from_environment()))?;
    game.step(&[]);
    for player in game.players.iter().flatten().copied().collect::<Vec<_>>() {
        let player = game.world.the::<PlayerList>().getNthPlayer(player);
        give(&mut game.world, player, 1)
    }
    let (names, dice) = (Names::new(&game.rules), &mut Dice(seed.into()));
    let mut door = Door::new(&mut game.world);
    door.look(&mut game.world);
    let people = setup.seats.iter().filter_map(|it| game.players.get(usize::from(it.slot)).copied().flatten());
    let mut guests: Vec<Guest> = people
        .map(|player| Guest {
            player,
            viewer: Viewer::new(Who::Player(player), seed, Limit::default()),
            page: None,
            last: vec![0],
            given: 0,
            hand: Hand::new(Instant::now()),
        })
        .collect();
    let (mut slowest, mut times, mut unread, mut carried) = (Vec::<(f64, u32, String)>::new(), Vec::new(), 0, 0);
    let first = game.state().len();
    for step in 0..seconds * setup.steps {
        let mut orders = Vec::new();
        for guest in &mut guests {
            if dice.chance(each) {
                guest.gives(dice, &names, &door, &game.rules)
            }
            let his = guest.viewer.due(&door).into_iter().filter(|it| it.player == guest.player && it.kind.0 < MSG_TAKE_OVER.0);
            orders.extend(guest.hand.gives(his, game.chosen(guest.player), Instant::now()))
        }
        carried += orders.len();
        let began = Instant::now();
        if catch_unwind(AssertUnwindSafe(|| game.step(&orders))).is_err() {
            println!("{seed}: STOPPED in step {step}, with these orders in it or before: {orders:?}");
            return Ok(false);
        }
        let took = began.elapsed().as_secs_f64() * 1000.0;
        times.push(took);
        if slowest.len() < 5 || slowest.last().is_some_and(|(least, ..)| took > *least) {
            slowest.push((took, step, kindsOf(&orders)));
            slowest.sort_by(|a, b| b.0.total_cmp(&a.0));
            slowest.truncate(5)
        }
        if step % (setup.steps / 30) == 0 {
            door.look(&mut game.world);
            unread += guests.iter_mut().filter_map(|it| (!it.reads(dice, &door)).then_some(())).count()
        }
    }
    times.sort_by(f64::total_cmp);
    let hand = game.world.the::<PlayerList>().m_players.iter().map(|it| game.world[*it].m_currentSelection.len()).max().unwrap_or(0);
    println!(
        "{seed}: good, {} given, {carried} carried out, {} things, {hand} in a hand, {unread} letters unread, the state had {first} bytes and has {}; a step took {:.1} ms in the middle, {:.1} in 99 of 100",
        guests.iter().map(|it| it.given).sum::<usize>(),
        game.world.the::<GameLogic>().objects.len(),
        game.state().len(),
        times[times.len() / 2],
        times[times.len() * 99 / 100]
    );
    for (took, step, orders) in slowest {
        println!("    {took:.1} ms in step {step}: {orders}")
    }
    Ok(unread == 0)
}

/// Milliseconds for which this thread has been at work: other programs on the machine do not count.
fn worked() -> f64 {
    let text = std::fs::read_to_string("/proc/thread-self/schedstat").unwrap_or_default();
    text.split(' ').next().and_then(|it| it.parse::<f64>().ok()).unwrap_or(0.0) / 1e6
}
/// What an order costs that somebody gives in every step to as many units as `units` says: of each kind a second, and then a second without orders, in which what has come of it goes on.
fn weigh(words: &Words, files: &Arc<files::FileSystem>) -> std::result::Result<(), String> {
    let setup = made(words)?;
    let mut game = Game::begin(files, &setup, Arc::new(Threads::from_environment()))?;
    game.step(&[]);
    let player = game.players.first().copied().flatten().ok_or("nobody plays")?;
    let him = game.world.the::<PlayerList>().getNthPlayer(player);
    for it in game.players.iter().flatten().copied().collect::<Vec<_>>() {
        let it = game.world.the::<PlayerList>().getNthPlayer(it);
        give(&mut game.world, it, 1)
    }
    give(&mut game.world, him, words.number("units", 500)? as usize);
    let chosen = words.number("chosen", u32::MAX)? as usize;
    let (names, dice) = (Names::new(&game.rules), &mut Dice(1));
    let mut door = Door::new(&mut game.world);
    let mut guest =
        Guest { player, viewer: Viewer::new(Who::Player(player), 1, Limit::default()), page: None, last: vec![0], given: 0, hand: Hand::new(Instant::now()) };
    let mut second = |game: &mut Game, guest: &mut Guest, dice: &mut Dice, pattern: Option<(Type, &str)>| {
        let (mut all, mut most) = (0.0, 0.0);
        for step in 0..setup.steps {
            let mut orders = Vec::new();
            if let Some(pattern) = pattern {
                let bytes = guest.order(dice, &names, door.world.across, pattern);
                guest.viewer.order(&door, &game.rules, i32::MAX, &bytes);
                orders = guest.viewer.due(&door)
            }
            let from = worked();
            game.step(&orders);
            let took = worked() - from;
            all += took;
            most = if took > most { took } else { most };
            if step % 2 == 0 {
                door.look(&mut game.world);
                guest.reads(dice, &door);
            }
        }
        (all / f64::from(setup.steps), most)
    };
    for _ in 0..5 {
        second(&mut game, &mut guest, dice, None);
    }
    for (kind, pattern) in KINDS.iter().filter(|(kind, _)| ![Type::MSG_SELL, Type::MSG_DOZER_CANCEL_CONSTRUCT].contains(kind)) {
        // All that is his and moves
        let all: Vec<u32> = game.world.ask(|w| {
            let moves = |it: &Obj| w[*it].m_ai.is_some() && !Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE);
            Player::objects(w, him).filter(moves).map(|it| w.number(it)).take(chosen).collect()
        });
        game.world.now(him, |w| w[him].m_currentSelection = all.iter().map(|it| ObjectID(*it as i32)).collect());
        let (mean, most) = second(&mut game, &mut guest, dice, Some((*kind, pattern)));
        let (behind, _) = second(&mut game, &mut guest, dice, None);
        println!("{:>4} {pattern:<7} to {} units: {mean:.1} ms a step, {most:.1} at most; without orders behind it {behind:.1}", kind.0, all.len())
    }
    Ok(())
}

pub fn ill(words: &Words) -> std::result::Result<(), String> {
    let files = game::files(words.text("maps").map(Path::new));
    if words.text("units").is_some() {
        return weigh(words, &files);
    }
    let (from, to) = words.text("seeds").unwrap_or("1-3").split_once('-').ok_or("seeds=FROM-TO")?;
    let [from, to] = [from, to].map(|it| it.parse::<u32>().map_err(|_| format!("{it} is no number")));
    let mut bad = 0;
    for seed in from?..=to? {
        bad += usize::from(!play(words, &files, seed)?)
    }
    if bad == 0 { Ok(()) } else { Err(format!("{bad} matches were not good")) }
}
