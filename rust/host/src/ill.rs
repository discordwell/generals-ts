//! Guests who mean ill, in a real match without lines: they name whoever they have ever seen, in any order that there is and with any number in it, often, and with bits turned in the bytes. What stops the match, or takes long, would do so on the evening. And what their letters tell them is held against what the engine lets each of them see.
//!
//!     host ill units=500 [chosen=20]     what each kind of order costs that one of them gives to all his units, or to so many of them, in every step
//!     host ill map=Meridian maps=maps people=4 computers=2 seeds=1-5 minutes=2 each=40     `each`: in so many of 100 steps each of them gives an order, or several. The last words say what took the longest
//!         open=yes     everybody has the whole map before him, and is told of all things of all others that are not hidden

use crate::game::{self, Game};
use crate::hand::Hand;
use crate::{Words, made};
use door::{Door, Limit, Viewer, Who, witness};
use enums::*;
use math::basetype::Coord3D;
use object::*;
use orders::Message;
use players::{MoneyMembers, PlayerMembers};
use scripts::MSG_TAKE_OVER;
use seen::{F, M, PLACE};
use std::collections::BTreeMap;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::Path;
use std::sync::Arc;
use std::time::{Duration, Instant};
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
    fn name(&mut self, letter: u8, name: &str) {
        self.0.push(letter);
        self.int(1);
        self.int(name.len() as i32);
        self.0.extend(name.as_bytes())
    }
    fn places(&mut self, places: &[[f32; 3]]) {
        self.0.push(b'l');
        self.int(places.len() as i32);
        places.iter().flatten().for_each(|it| self.0.extend(it.to_le_bytes()))
    }
    fn numbers(&mut self, numbers: &[i32]) {
        self.0.push(b'i');
        self.int(numbers.len() as i32);
        numbers.iter().for_each(|it| self.int(*it))
    }
    fn angle(&mut self, angle: f32) {
        self.0.push(b'r');
        self.int(1);
        self.0.extend(angle.to_le_bytes())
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
                    order.name(letter, &all[dice.next(all.len())])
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
    /// One of his, and a button that it has: so what is rare has its turn too, and with a target that may be anything.
    fn press(&self, dice: &mut Dice, rules: &Rules, across: f32) -> Vec<Vec<u8>> {
        type C = GUICommandType;
        let me = i32::from(self.player);
        let mut looks: Vec<i32> = self.page.iter().flat_map(|it| it.shown.values()).filter(|it| it.row[F::OWNER] == me).map(|it| it.row[F::LOOK]).collect();
        looks.sort();
        looks.dedup();
        let Some(look) = dice.one(&looks) else { return Vec::new() };
        let one = dice.one(&self.names(|it| it[F::OWNER] == me && it[F::LOOK] == look)).unwrap_or(0);
        let Some((_, template)) = rules.TheThingFactory.iter().find(|(_, it)| i32::from(it.m_templateID) == look) else { return Vec::new() };
        let set = rules.TheControlBar.m_commandSets.iter().find(|(_, set)| set.m_name == template.m_commandSetString);
        let buttons: Vec<CommandButtonRef> = set.into_iter().flat_map(|(_, set)| set.m_command).filter(|button| button.is_some()).collect();
        let Some(button) = dice.one(&buttons).map(|button| rules.commandButton(button)) else { return Vec::new() };
        let mut choose = Order::default();
        choose.int(Type::MSG_CREATE_SELECTED_GROUP.0);
        choose.0.extend([b'b', 2, 2]);
        choose.things(&[one]);
        let (mut order, target) = (Order::default(), dice.one(&self.names(|_| true)).unwrap_or(0));
        let (place, what) = (self.place(dice, across), dice.next(3));
        let thing = button.m_thingTemplate.is_some().then(|| text::shown(&rules.thing(button.m_thingTemplate).m_nameString).to_string());
        let upgrade = button.m_upgradeTemplate.is_some().then(|| text::shown(&rules.TheUpgradeCenter[button.m_upgradeTemplate].m_name).to_string());
        let power = button.m_specialPower.is_some().then(|| text::shown(&rules.specialPower(button.m_specialPower).m_name).to_string());
        match (button.m_command, thing, upgrade, power) {
            (C::GUI_COMMAND_DOZER_CONSTRUCT, Some(thing), ..) => {
                order.int(Type::MSG_DOZER_CONSTRUCT.0);
                order.name(b'T', &thing);
                order.places(&[place]);
                order.angle(dice.between(-3.0, 3.0))
            }
            (C::GUI_COMMAND_UNIT_BUILD, Some(thing), ..) => {
                order.int(Type::MSG_QUEUE_UNIT_CREATE.0);
                order.name(b'T', &thing);
                order.numbers(&[dice.next(4) as i32])
            }
            (C::GUI_COMMAND_PLAYER_UPGRADE | C::GUI_COMMAND_OBJECT_UPGRADE, _, Some(upgrade), _) => {
                order.int(Type::MSG_QUEUE_UPGRADE.0);
                order.things(&[one]);
                order.name(b'U', &upgrade)
            }
            (C::GUI_COMMAND_FIRE_WEAPON, ..) => match what {
                0 => {
                    order.int(Type::MSG_DO_WEAPON.0);
                    order.numbers(&[button.m_weaponSlot.0, button.m_maxShotsToFire])
                }
                1 => {
                    order.int(Type::MSG_DO_WEAPON_AT_LOCATION.0);
                    order.numbers(&[button.m_weaponSlot.0]);
                    order.places(&[place]);
                    order.numbers(&[button.m_maxShotsToFire])
                }
                _ => {
                    order.int(Type::MSG_DO_WEAPON_AT_OBJECT.0);
                    order.numbers(&[button.m_weaponSlot.0]);
                    order.things(&[target]);
                    order.numbers(&[button.m_maxShotsToFire])
                }
            },
            (_, _, _, Some(power)) => {
                let (kind, source) =
                    ([Type::MSG_DO_SPECIAL_POWER, Type::MSG_DO_SPECIAL_POWER_AT_LOCATION, Type::MSG_DO_SPECIAL_POWER_AT_OBJECT][what], [0, one][dice.next(2)]);
                order.int(kind.0);
                order.name(b'P', &power);
                match what {
                    0 => order.numbers(&[button.m_options as i32]),
                    1 => {
                        order.places(&[place]);
                        order.angle(dice.between(-3.0, 3.0));
                        order.things(&[target]);
                        order.numbers(&[button.m_options as i32])
                    }
                    _ => {
                        order.things(&[target]);
                        order.numbers(&[button.m_options as i32])
                    }
                }
                order.things(&[source])
            }
            _ => return Vec::new(),
        }
        vec![choose.0, order.0]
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
            if dice.chance(30) {
                all.extend(self.press(dice, rules, door.world.across));
                continue;
            }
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
    fn reads(&mut self, dice: &mut Dice, w: &mut World, door: &Door, told: &mut Told) -> bool {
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
        let came = page.read(&letter);
        let isRead = came.is_ok();
        if !isRead {
            println!("    {}: a letter of {} bytes cannot be read, behind {}, it goes on from {} before", self.player, letter.len(), page.newest, letter[2])
        }
        let (newest, before) = page.confirmation();
        self.viewer.confirm(newest, before);
        if let Ok(Some(letter)) = &came
            && self.player != door::WATCHER
        {
            told.hold(w, door, self.player, letter)
        }
        if !isRead {
            self.page = None
        }
        isRead
    }
}

/// What the letters have told of others, held against what the engine lets each of them see
#[derive(Default)]
struct Told {
    /// What no page would draw, and what is otherwise than it is told: how often, and where first
    wrong: BTreeMap<(u16, &'static str), (usize, String)>,
    /// Who stands on whose page, by his name there, and since which look
    since: BTreeMap<(u8, u16), (u16, i32)>,
    /// Who was there for no longer than a person needs to see him: a program would know of him all the same.
    short: BTreeMap<u16, usize>,
    /// What was heard from places that the reader does not see, by the kind of the event, and where first
    dark: BTreeMap<u8, (usize, String)>,
}
impl Told {
    fn hold(&mut self, w: &mut World, door: &Door, player: u8, letter: &seen::Letter) {
        const SHORT: i32 = 3;
        let (shown, frame) = (witness::shownTo(w, door, player), door.world.frame);
        let place = |row: &seen::Row| [F::X, F::Y, F::LOOK, F::OWNER, F::ANGLE].map(|field| row[field]);
        let mut rows = BTreeMap::<[i32; 5], Vec<usize>>::new();
        for i in (0..shown.len()).filter(|i| shown[*i]) {
            rows.entry(place(&seen::rowOf(&door.world, i, player, 0))).or_default().push(i)
        }
        // What has a number is told until it has come, also when he has gone from there meanwhile.
        for event in letter.events.iter().filter(|it| it.serial.is_none() && it.at[..2] != [0, 0]) {
            // A letter has whole units, and at the edge of a cell they may lie in the next one.
            let sees = |[x, y]: [i32; 2]| {
                let cell = door.world.cellOf(f64::from(event.at[0] + x), f64::from(event.at[1] + y), door.world.cellSize());
                cell.is_some_and(|cell| seen::has(door.world.clear[cell as usize], player))
            };
            if ![[0, 0], [-1, 0], [0, -1], [-1, -1], [1, 1]].into_iter().any(sees) {
                self.dark.entry(event.kind).or_insert_with(|| (0, format!("player {player}, frame {frame}, {event:?}"))).0 += 1
            }
        }
        for (name, listed) in &letter.listed {
            let Some(row) = listed.row() else {
                if let Some((look, _)) = self.since.remove(&(player, *name)).filter(|(_, since)| frame - since <= SHORT) {
                    *self.short.entry(look).or_default() += 1
                }
                continue;
            };
            let look = row[F::LOOK] as u16;
            if matches!(listed, seen::Listed::New(_)) && row[F::OWNER] != i32::from(player) {
                self.since.entry((player, *name)).or_insert((look, frame));
            }
            // Of what is his own he may know all.
            if row[F::OWNER] == i32::from(player) {
                continue;
            }
            // A house stays on his page as he saw it last.
            let isHouse = row[F::MARKS] & i32::from(M::BUILDING) != 0;
            let fault = match rows.get(&place(row)) {
                // Several may stand in one place.
                Some(all) => all.iter().map(|i| witness::lie(w, door, *i, player, row)).min().flatten(),
                None => (!isHouse).then_some("no page would draw it"),
            };
            if let Some(fault) = fault {
                let first = || format!("player {player}, frame {frame}, {row:?}");
                self.wrong.entry((look, fault)).or_insert_with(|| (0, first())).0 += 1
            }
        }
    }
    /// Whether nothing was wrong
    fn say(&self, w: &World) -> bool {
        let rules = w.rules::<Rules>();
        let name = |look: u16| {
            let it = rules.TheThingFactory.iter().map(|(_, it)| it).find(|it| it.m_templateID == look);
            it.map_or(String::new(), |it| String::from_utf8_lossy(&it.m_nameString).into_owned())
        };
        for ((look, fault), (count, first)) in &self.wrong {
            println!("    {count} times {fault}: {} (first {first})", name(*look))
        }
        for (kind, (count, first)) in &self.dark {
            println!("    {count} times an event of the kind {kind} at a place that he does not see (first {first})")
        }
        let mut short: Vec<(usize, String)> = self.short.iter().map(|(look, count)| (*count, name(*look))).collect();
        short.sort_by(|a, b| b.cmp(a));
        println!(
            "    told and gone within a tenth of a second: {}",
            short.iter().take(24).map(|(count, name)| format!("{count} {name}")).collect::<Vec<_>>().join(", ")
        );
        self.wrong.is_empty()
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

/// Each of them knows all that his side can learn, has money, and his powers are ready.
fn makeReady(w: &mut World, people: &[u8]) {
    for player in people {
        let player = w.the::<PlayerList>().getNthPlayer(*player);
        w.now(player, |w| {
            for science in rules(w).TheScienceStore.iter().map(|(_, it)| it.m_science).collect::<Vec<_>>() {
                if !w[player].m_sciences.contains(&science) {
                    Player::addScience(w, player, science);
                }
            }
            Money::deposit(w, player, 50_000)
        });
        let modules: Vec<Idx<SpecialPowerModule>> = {
            let his: Vec<Obj> =
                w.all::<Object>().filter(|it| w[*it].m_team.is_some_and(|team| w.the::<PlayerList>().getNthPlayer(w[team].m_player) == player)).collect();
            his.iter().flat_map(|it| w[*it].m_behaviors.iter()).filter_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module)).collect()
        };
        for module in modules {
            w[module].m_availableOnFrame = 0
        }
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
        give(&mut game.world, player, 1);
        if words.text("open").is_some() {
            let player = game.world[player].m_playerIndex;
            game.world.now_nobody(|w| PartitionManager_revealMapForPlayerPermanently(w, player))
        }
    }
    let began = Instant::now();
    let (names, dice) = (Names::new(&game.rules), &mut Dice(seed.into()));
    let mut door = Door::new(&mut game.world);
    door.look(&mut game.world);
    let people: Vec<u8> = setup.seats.iter().filter_map(|it| game.players.get(usize::from(it.slot)).copied().flatten()).collect();
    let mut guests: Vec<Guest> = people
        .iter()
        .copied()
        .map(|player| Guest {
            player,
            viewer: Viewer::new(Who::Player(player), seed, Limit::default()),
            page: None,
            last: vec![0],
            given: 0,
            hand: Hand::new(began),
        })
        .collect();
    // Somebody who sees everything reads too, and orders nothing.
    let mut watcher =
        Guest { player: door::WATCHER, viewer: Viewer::new(Who::Watcher, seed, Limit::default()), page: None, last: vec![0], given: 0, hand: Hand::new(began) };
    let (mut slowest, mut times, mut unread, mut carried) = (Vec::<(f64, u32, String)>::new(), Vec::new(), 0, 0);
    let (first, mut told) = (game.state().len(), Told::default());
    for step in 0..seconds * setup.steps {
        let mut orders = Vec::new();
        // By the clock of the match, and so the same each time
        let clock = began + Duration::from_secs_f64(f64::from(step) / f64::from(setup.steps));
        if step % (20 * setup.steps) == 0 {
            makeReady(&mut game.world, &people)
        }
        for guest in &mut guests {
            if dice.chance(each) {
                guest.gives(dice, &names, &door, &game.rules)
            }
            let his = guest.viewer.due(&door).into_iter().filter(|it| it.player == guest.player && it.kind.0 < MSG_TAKE_OVER.0);
            orders.extend(guest.hand.gives(his, game.chosen(guest.player), clock))
        }
        carried += orders.len();
        let from = Instant::now();
        if catch_unwind(AssertUnwindSafe(|| game.step(&orders))).is_err() {
            println!("{seed}: STOPPED in step {step}, with these orders in it or before: {orders:?}");
            return Ok(false);
        }
        let took = from.elapsed().as_secs_f64() * 1000.0;
        times.push(took);
        if slowest.len() < 5 || slowest.last().is_some_and(|(least, ..)| took > *least) {
            slowest.push((took, step, kindsOf(&orders)));
            slowest.sort_by(|a, b| b.0.total_cmp(&a.0));
            slowest.truncate(5)
        }
        if step % (setup.steps / 30) == 0 {
            door.look(&mut game.world);
            unread += guests.iter_mut().chain([&mut watcher]).filter_map(|it| (!it.reads(dice, &mut game.world, &door, &mut told)).then_some(())).count()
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
    Ok(told.say(&game.world) && unread == 0)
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
                guest.reads(dice, &mut game.world, &door, &mut Told::default());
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
