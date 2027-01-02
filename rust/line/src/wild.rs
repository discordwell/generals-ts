//! People who press whatever is there, what makes sense and what does not, in games that follow from a number, without a picture and as fast as they go. What stops such a game, or lets two machines go apart, would do so in a room.

use crate::{Words, rateOrder, show};
use economy::{BuildAssistant, buttonsOf};
use enums::*;
use files::FileSystem;
use ground::TerrainLogic;
use line::{Game, History, Start};
use math::basetype::Coord3D;
use object::*;
use orders::{Argument, Message};
use std::panic::{AssertUnwindSafe, catch_unwind};
use world::{Now, World};

type Type = GameMessage_Type;

struct Dice(u64);
impl Dice {
    fn next(&mut self, most: usize) -> usize {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        ((self.0 >> 33) % most.max(1) as u64) as usize
    }
    fn real(&mut self) -> Real {
        self.next(1 << 20) as Real / (1 << 20) as Real
    }
    fn between(&mut self, lo: Real, hi: Real) -> Real {
        lo + (hi - lo) * self.real()
    }
    /// So many times in a hundred
    fn chance(&mut self, of100: usize) -> bool {
        self.next(100) < of100
    }
    fn one<T: Copy>(&mut self, all: &[T]) -> Option<T> {
        if all.is_empty() { None } else { Some(all[self.next(all.len())]) }
    }
}

fn int(it: i32) -> Argument {
    Argument([it as u32, 0, 0, 0])
}
fn real(it: Real) -> Argument {
    Argument([it.to_bits(), 0, 0, 0])
}
fn at(it: Coord3D) -> Argument {
    Argument([it.x.to_bits(), it.y.to_bits(), it.z.to_bits(), 0])
}

/// Every kind of order that the line lets through, with the arguments that it has: o an object, l a place, i a number, b yes or no, r an angle, and T, S, U and P as in networkorders.rs. A star: as many as one likes.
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
/// What a click on something or somewhere does.
const ON_SOMEBODY: &[Type] = &[
    Type::MSG_DO_ATTACK_OBJECT,
    Type::MSG_DO_ATTACK_OBJECT,
    Type::MSG_DO_ATTACK_OBJECT,
    Type::MSG_DO_FORCE_ATTACK_OBJECT,
    Type::MSG_ENTER,
    Type::MSG_ENTER,
    Type::MSG_DOCK,
    Type::MSG_GET_REPAIRED,
    Type::MSG_GET_HEALED,
    Type::MSG_DO_REPAIR,
    Type::MSG_RESUME_CONSTRUCTION,
    Type::MSG_COMBATDROP_AT_OBJECT,
    Type::MSG_DO_GUARD_OBJECT,
];
const SOMEWHERE: &[Type] = &[
    Type::MSG_DO_MOVETO,
    Type::MSG_DO_MOVETO,
    Type::MSG_DO_ATTACKMOVETO,
    Type::MSG_DO_ATTACKMOVETO,
    Type::MSG_DO_FORCEMOVETO,
    Type::MSG_ADD_WAYPOINT,
    Type::MSG_DO_SALVAGE,
    Type::MSG_DO_FORCE_ATTACK_GROUND,
    Type::MSG_COMBATDROP_AT_LOCATION,
    Type::MSG_DO_GUARD_POSITION,
    Type::MSG_EVACUATE,
];
const BY_ITSELF: &[Type] = &[
    Type::MSG_DO_STOP,
    Type::MSG_DO_SCATTER,
    Type::MSG_CREATE_FORMATION,
    Type::MSG_DO_CHEER,
    Type::MSG_EVACUATE,
    Type::MSG_SET_MINE_CLEARING_DETAIL,
    Type::MSG_TOGGLE_OVERCHARGE,
    Type::MSG_INTERNET_HACK,
    Type::MSG_DOZER_CANCEL_CONSTRUCT,
    Type::MSG_EXECUTE_RAILED_TRANSPORT,
];

/// What somebody sees of the world, and the orders that he gives now.
struct Person<'a, 'w> {
    w: &'a Now<'w>,
    dice: &'a mut Dice,
    player: u8,
    all: &'a [Obj],
    mine: Vec<Obj>,
    enemies: Vec<Obj>,
    home: Coord3D,
    orders: Vec<Message>,
}
impl Person<'_, '_> {
    fn give(&mut self, kind: Type, arguments: Vec<Argument>) {
        self.orders.push(Message { kind, player: self.player, arguments })
    }
    fn id(&self, who: Obj) -> Argument {
        int(self.w.getID(who).0)
    }
    fn select(&mut self, who: &[Obj]) {
        let ids = std::iter::once(int(1)).chain(who.iter().map(|it| self.id(*it))).collect();
        self.give(Type::MSG_CREATE_SELECTED_GROUP, ids)
    }
    fn near(&mut self, middle: Coord3D, radius: Real) -> Coord3D {
        let (x, y) = (middle.x + self.dice.between(-radius, radius), middle.y + self.dice.between(-radius, radius));
        Coord3D { x, y, z: self.w.the::<TerrainLogic>().getGroundHeight(x, y) }
    }
    /// Where somebody might click: at home, among the enemies, at anything, anywhere.
    fn place(&mut self) -> Coord3D {
        let what = self.dice.next(100);
        let beside = if what < 25 {
            Some(self.home)
        } else if what < 65 {
            self.dice.one(&self.enemies).map(|it| *self.w[it].getPosition())
        } else if what < 80 {
            self.dice.one(self.all).map(|it| *self.w[it].getPosition())
        } else {
            None
        };
        let extent = self.w.the::<TerrainLogic>().getExtent();
        match beside {
            Some(middle) => {
                let far = if self.dice.chance(50) { 20.0 } else { 300.0 };
                self.near(middle, far)
            }
            None => {
                let (x, y) = (self.dice.between(extent.lo.x, extent.hi.x), self.dice.between(extent.lo.y, extent.hi.y));
                self.near(Coord3D { x, y, z: 0.0 }, 10.0)
            }
        }
    }
    fn somebody(&mut self) -> Option<Obj> {
        let what = self.dice.next(100);
        let all = if what < 50 {
            &self.enemies[..]
        } else if what < 80 {
            &self.mine[..]
        } else {
            self.all
        };
        self.dice.one(all)
    }

    fn think(&mut self) {
        let what = self.dice.next(100);
        if what < 2 {
            let all: Vec<ScienceType> =
                rules(self.w).TheScienceStore.iter().filter(|(_, it)| it.m_sciencePurchasePointCost > 0).map(|(_, it)| it.m_science).collect();
            (0..10).for_each(|_| {
                if let Some(science) = self.dice.one(&all) {
                    self.give(Type::MSG_PURCHASE_SCIENCE, vec![int(science.0)])
                }
            })
        } else if what < 9 {
            self.nonsense()
        } else {
            self.act()
        }
    }

    /// Any order with anything that may stand in it
    fn nonsense(&mut self) {
        let (kind, pattern) = self.dice.one(KINDS).unwrap();
        // Soon nothing would be left.
        if kind == Type::MSG_SELL && !self.dice.chance(5) {
            return;
        }
        let ten = [Type::MSG_CREATE_TEAM0, Type::MSG_SELECT_TEAM0, Type::MSG_ADD_TEAM0].contains(&kind);
        let kind = if ten { GameMessage_Type(kind.0 + self.dice.next(10) as i32) } else { kind };
        let mut letters: Vec<u8> = pattern.bytes().collect();
        if letters.last() == Some(&b'*') {
            letters.pop();
            let (last, more) = (letters[letters.len() - 1], self.dice.next(6));
            letters.extend(std::iter::repeat_n(last, more))
        }
        let rules = rules(self.w);
        let arguments = letters.iter().map(|letter| match letter {
            b'o' => match self.dice.next(10) {
                0 => int([0, -1, 1, i32::MAX, i32::MIN][self.dice.next(5)]),
                _ => self.somebody().map_or(int(0), |it| self.id(it)),
            },
            b'l' => {
                let far = [0.0, 0.0, 0.0, 1500.0, 90000.0][self.dice.next(5)];
                let place = self.place();
                let z = if self.dice.chance(50) { place.z } else { self.dice.between(-far, far + 100.0) };
                at(Coord3D { x: place.x + self.dice.between(-far, far), y: place.y + self.dice.between(-far, far), z })
            }
            b'r' => real(self.dice.between(-100.0, 100.0)),
            b'b' => int(self.dice.next(2) as i32),
            b'T' => int(rules.TheThingFactory.iter().nth(self.dice.next(rules.TheThingFactory.iter().count())).unwrap().1.m_templateID as i32),
            b'S' => int(rules.TheScienceStore.iter().nth(self.dice.next(rules.TheScienceStore.iter().count())).unwrap().1.m_science.0),
            b'U' => int(rules.TheUpgradeCenter.iter().nth(self.dice.next(rules.TheUpgradeCenter.iter().count())).unwrap().1.m_nameKey.0),
            b'P' => int(rules.TheSpecialPowerStore.iter().nth(self.dice.next(rules.TheSpecialPowerStore.iter().count())).unwrap().1.m_id as i32),
            _ if self.dice.chance(60) => int(self.dice.next(8) as i32),
            _ => int([-1, 100, i32::MAX, i32::MIN, 77777][self.dice.next(5)]),
        });
        let arguments = arguments.collect();
        if self.dice.chance(70) {
            let who: Vec<Obj> = (0..1 + self.dice.next(4)).filter_map(|_| self.dice.one(&self.mine)).collect();
            self.select(&who)
        }
        self.give(kind, arguments)
    }

    /// Chooses first a kind and then one of them, so that what is rare gets as many orders as what is common.
    fn act(&mut self) {
        let mut kinds: Vec<ThingTemplateRef> = self.mine.iter().map(|it| self.w[*it].m_template).collect();
        kinds.sort_by_key(|it| it.index());
        kinds.dedup();
        let Some(kind) = self.dice.one(&kinds) else { return };
        let same: Vec<Obj> = self.mine.iter().copied().filter(|it| self.w[*it].m_template == kind).collect();
        let Some(one) = self.dice.one(&same) else { return };
        let mut who = vec![one];
        let is = |kind| Object::isKindOf(self.w, one, kind);
        let isBuilding = is(KindOfType::KINDOF_STRUCTURE);
        if !isBuilding && !is(KindOfType::KINDOF_DOZER) {
            if self.dice.chance(40) {
                who.extend((0..self.dice.next(10)).filter_map(|_| self.dice.one(&same)))
            } else if self.dice.chance(15) {
                who.extend((0..self.dice.next(20)).filter_map(|_| self.dice.one(&self.mine)))
            }
            let mut seen = Vec::new();
            who.retain(|it| {
                !seen.contains(it) && {
                    seen.push(*it);
                    true
                }
            })
        }
        let buttons: Vec<&CommandButton> = buttonsOf(self.w, one).collect();
        if !buttons.is_empty() && self.dice.chance(if isBuilding || is(KindOfType::KINDOF_DOZER) { 90 } else { 45 }) {
            let button = buttons[self.dice.next(buttons.len())];
            self.press(button, &who)
        } else {
            self.click(&who)
        }
    }

    fn click(&mut self, who: &[Obj]) {
        self.select(who);
        let what = self.dice.next(100);
        if what < 45 {
            let (kind, Some(other)) = (self.dice.one(ON_SOMEBODY).unwrap(), self.somebody()) else { return };
            let it = self.id(other);
            let arguments = match kind {
                Type::MSG_ENTER => vec![int(0), it],
                Type::MSG_DO_GUARD_OBJECT => vec![it, int(self.dice.next(3) as i32)],
                _ => vec![it],
            };
            self.give(kind, arguments)
        } else if what < 90 {
            let (kind, place) = (self.dice.one(SOMEWHERE).unwrap(), self.place());
            let more = (kind == Type::MSG_DO_GUARD_POSITION).then(|| int(self.dice.next(3) as i32));
            self.give(kind, std::iter::once(at(place)).chain(more).collect());
            // A way with several points, as with the key for it
            while kind == Type::MSG_ADD_WAYPOINT && self.dice.chance(60) {
                let place = self.place();
                self.give(kind, vec![at(place)])
            }
        } else {
            let kind = self.dice.one(BY_ITSELF).unwrap();
            self.give(kind, Vec::new())
        }
    }

    /// A button of the control bar, and the click on the ground or on somebody that it asks for
    fn press(&mut self, button: &CommandButton, who: &[Obj]) {
        type C = GUICommandType;
        let (one, rules) = (who[0], rules(self.w));
        let what = button.m_thingTemplate;
        let has = |option: CommandOption| button.m_options & option.0 as u32 != 0;
        let needsPlace = has(CommandOption::NEED_TARGET_POS);
        let needsSomebody =
            has(CommandOption::NEED_TARGET_ENEMY_OBJECT) || has(CommandOption::NEED_TARGET_NEUTRAL_OBJECT) || has(CommandOption::NEED_TARGET_ALLY_OBJECT);
        match button.m_command {
            C::GUI_COMMAND_DOZER_CONSTRUCT if what.is_some() => {
                let template = &rules.TheThingFactory[what];
                let angle = if self.dice.chance(50) { template.m_placementViewAngle } else { self.dice.between(-3.0, 3.0) };
                type Options = BuildAssistant_LocalLegalToBuildOptions;
                let options = Options::TERRAIN_RESTRICTIONS.0 | Options::CLEAR_PATH.0 | Options::NO_OBJECT_OVERLAP.0 | Options::SHROUD_REVEALED.0;
                let owner = self.w.the::<PlayerList>().getNthPlayer(self.player);
                let place = (0..8).find_map(|tries| {
                    let place = self.near(self.home, 150.0 + 50.0 * tries as Real);
                    let is = BuildAssistant::isLocationLegalToBuild(self.w, &place, what, angle, options, Some(one), Some(owner));
                    (is == LegalBuildCode::LBC_OK).then_some(place)
                });
                let Some(place) = place else { return };
                self.select(&[one]);
                let id = int(template.m_templateID as i32);
                if template.isKindOf(KindOfType::KINDOF_LINEBUILD) {
                    let end = self.near(place, 200.0);
                    self.give(Type::MSG_DOZER_CONSTRUCT_LINE, vec![id, at(place), real(angle), at(end)])
                } else {
                    self.give(Type::MSG_DOZER_CONSTRUCT, vec![id, at(place), real(angle)])
                }
            }
            C::GUI_COMMAND_UNIT_BUILD if what.is_some() => {
                self.select(&[one]);
                let id = int(rules.TheThingFactory[what].m_templateID as i32);
                for _ in 0..1 + 2 * self.dice.next(2) {
                    let number = int(self.dice.next(1 << 20) as i32);
                    self.give(Type::MSG_QUEUE_UNIT_CREATE, vec![id, number])
                }
            }
            C::GUI_COMMAND_PLAYER_UPGRADE | C::GUI_COMMAND_OBJECT_UPGRADE if button.m_upgradeTemplate.is_some() => {
                self.select(who);
                let key = int(rules.TheUpgradeCenter[button.m_upgradeTemplate].m_nameKey.0);
                self.give(Type::MSG_QUEUE_UPGRADE, vec![self.id(one), key]);
                if self.dice.chance(5) {
                    self.give(Type::MSG_CANCEL_UPGRADE, vec![key])
                }
            }
            C::GUI_COMMAND_SELL => {
                if self.dice.chance(4) {
                    self.select(&[one]);
                    self.give(Type::MSG_SELL, Vec::new())
                }
            }
            C::GUI_COMMAND_SET_RALLY_POINT => {
                let place = self.place();
                self.give(Type::MSG_SET_RALLY_POINT, vec![self.id(one), at(place)])
            }
            C::GUI_COMMAND_EXIT_CONTAINER => {
                let inside: Vec<Obj> = self.mine.iter().copied().filter(|it| self.w[*it].m_containedBy == Some(one)).collect();
                if let Some(rider) = self.dice.one(&inside) {
                    self.select(&[one]);
                    self.give(Type::MSG_EXIT, vec![self.id(rider)])
                }
            }
            C::GUI_COMMAND_SWITCH_WEAPON => {
                self.select(who);
                self.give(Type::MSG_SWITCH_WEAPONS, vec![int(button.m_weaponSlot.0)])
            }
            C::GUI_COMMAND_FIRE_WEAPON => {
                let (slot, shots) = (int(button.m_weaponSlot.0), int(button.m_maxShotsToFire));
                self.select(who);
                if needsPlace {
                    let place = self.place();
                    self.give(Type::MSG_DO_WEAPON_AT_LOCATION, vec![slot, at(place), shots])
                } else if !needsSomebody {
                    self.give(Type::MSG_DO_WEAPON, vec![slot, shots])
                } else if let Some(other) = self.somebody() {
                    self.give(Type::MSG_DO_WEAPON_AT_OBJECT, vec![slot, self.id(other), shots])
                }
            }
            C::GUI_COMMAND_SPECIAL_POWER
            | C::GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT
            | C::GUI_COMMAND_SPECIAL_POWER_CONSTRUCT
            | C::GUI_COMMAND_SPECIAL_POWER_CONSTRUCT_FROM_SHORTCUT
                if button.m_specialPower.is_some() =>
            {
                let (power, options) = (int(rules.TheSpecialPowerStore[button.m_specialPower].m_id as i32), int(button.m_options as i32));
                self.select(who);
                let source = if self.dice.chance(50) { self.id(one) } else { int(0) };
                if needsPlace {
                    let (place, angle) = (self.place(), self.dice.between(-3.0, 3.0));
                    let order = vec![power, at(place), real(angle), int(0), options, source];
                    self.give(Type::MSG_DO_SPECIAL_POWER_AT_LOCATION, order)
                } else if !needsSomebody {
                    self.give(Type::MSG_DO_SPECIAL_POWER, vec![power, options, source])
                } else if let Some(other) = self.somebody() {
                    self.give(Type::MSG_DO_SPECIAL_POWER_AT_OBJECT, vec![power, self.id(other), options, source])
                }
            }
            C::GUI_COMMAND_COMBATDROP => {
                let place = self.place();
                self.select(who);
                self.give(Type::MSG_COMBATDROP_AT_LOCATION, vec![at(place)])
            }
            // The rest are those of a click, and what has a key of its own.
            _ => self.click(who),
        }
    }
}

/// What the relay says of a player: a computer plays on for him, he is back, or he has left (src/engine/network.ts, messageOfChange).
const TAKE_OVER: Type = GameMessage_Type(1800);
const HAND_BACK: Type = GameMessage_Type(1801);
/// Each player here is gone once in so many steps, and leaves for good once in so many; and so many go by until he is back.
const GOES: usize = 4000;
const LEAVES: usize = 40000;
const COMES_BACK: usize = 1500;
/// Once in so many somebody comes who was not there before, and takes the army of a computer.
const COMES_LATE: usize = 2500;
fn change(dice: &mut Dice, player: u8, away: &mut Vec<u8>) -> Option<Message> {
    let is_away = away.contains(&player);
    if dice.next(LEAVES) == 0 {
        // His allies get what he has, or it goes with him.
        return Some(Message { kind: Type::MSG_SELF_DESTRUCT, player, arguments: vec![int(dice.next(2) as i32)] });
    }
    if dice.next(if is_away { COMES_BACK } else { GOES }) != 0 {
        return None;
    }
    if is_away {
        away.retain(|it| *it != player);
        return Some(Message { kind: HAND_BACK, player, arguments: Vec::new() });
    }
    away.push(player);
    Some(Message { kind: TAKE_OVER, player, arguments: vec![int(dice.next(3) as i32)] })
}

/// What all people who play here order now, as the page writes it
fn orders(w: &mut World, dice: &mut Dice, people: &[u8], away: &mut Vec<u8>, pace: usize) -> Vec<u8> {
    let given = w.ask_all(|w| {
        let all: Vec<Obj> = w.the::<GameLogic>().objects.iter().copied().filter(|it| !Object::isKindOf(w, *it, KindOfType::KINDOF_PROJECTILE)).collect();
        let ownerOf = |it: Obj| w[it].m_team.map(|team| w[team].m_player);
        let players = w.the::<PlayerList>();
        let mut given = Vec::new();
        for player in people {
            given.extend(change(dice, *player, away));
            if !dice.chance(pace) {
                continue;
            }
            let mine: Vec<Obj> = all.iter().copied().filter(|it| ownerOf(*it) == Some(*player)).collect();
            let enemies = all
                .iter()
                .copied()
                .filter(|it| ownerOf(*it).is_some_and(|it| it != *player && players.getRelationship(*player, it) == Relationship::ENEMIES))
                .collect();
            let center = mine.iter().find(|it| Object::isKindOf(w, **it, KindOfType::KINDOF_COMMANDCENTER)).or(mine.first()).copied();
            let Some(center) = center else { continue };
            let home = *w[center].getPosition();
            let mut person = Person { w, dice: &mut *dice, player: *player, all: &all, mine, enemies, home, orders: Vec::new() };
            person.think();
            given.append(&mut person.orders)
        }
        given
    });
    let words = given.iter().flat_map(|it| {
        let head = [it.kind.0 as u32, it.player as u32, it.arguments.len() as u32];
        head.into_iter().chain(it.arguments.iter().flat_map(|argument| argument.0))
    });
    words.flat_map(u32::to_le_bytes).collect()
}

/// The maps of the game on which several can play, as its list of maps has them: the name, and for how many
fn maps() -> Vec<(String, usize)> {
    let [game, generals] = page::folders();
    let mut files = FileSystem::default();
    files.mount(b"", game);
    files.mount(b"C:\\Generals\\", generals);
    files.init(b"C:\\Generals\\");
    let text = files.readFile(b"Maps\\MapCache.ini").expect("the game has a list of its maps");
    let (mut all, mut name, mut count, mut isForMany) = (Vec::new(), String::new(), 0, false);
    for line in String::from_utf8_lossy(&text).lines().map(str::trim) {
        let word = |of: &str| line.strip_prefix(of).map(|rest| rest.trim_start_matches([' ', '=']).to_string());
        if let Some(path) = word("MapCache ") {
            // maps_5Cname_20of_20it_5Cname_20of_20it_2Emap
            let path = path
                .replace("_5C", "\\")
                .replace("_2E", ".")
                .replace("_20", " ")
                .replace("_27", "'")
                .replace("_28", "(")
                .replace("_29", ")")
                .replace("_2D", "-");
            (name, count, isForMany) = (path.split('\\').nth(1).unwrap_or_default().to_string(), 0, false)
        } else if let Some(number) = word("numPlayers") {
            count = number.parse().unwrap_or(0)
        } else if let Some(is) = word("isMultiplayer") {
            isForMany = is == "yes"
        } else if line == "END" && isForMany && count > 1 {
            all.push((name.clone(), count))
        }
    }
    all
}

/// A game that follows from the number
fn settingsOf(seed: u32, maps: &[(String, usize)], words: &Words) -> (String, Vec<u8>) {
    let dice = &mut Dice(math::unitrandom::mix(seed) as u64);
    let total = words.get("many").map_or_else(|| [2, 2, 3, 4, 4, 6, 8][dice.next(7)], |_| words.number("many", 0) as usize);
    // Among many most are computers, and some people are there to go and to come back.
    let people = if total > FEW_PLAYERS { total / 3 } else { total - dice.next(3).min(total - 1) };
    let fitting: Vec<&(String, usize)> = maps.iter().filter(|(_, count)| *count >= total).collect();
    let map = words.get("map").map_or_else(|| fitting[dice.next(fitting.len())].0.clone(), str::to_string);
    let teams = dice.chance(40) && total > 2;
    let slots = (0..total.max(8)).map(|at| {
        let team = if teams { (at % 2) as i32 } else { -1 };
        if at < people {
            format!("Hrobot{at},0,0,TT,-1,-1,-1,{team},1")
        } else if at < total {
            format!("C{},-1,-1,-1,{team}", ["E", "M", "H"][dice.next(3)])
        } else {
            "X".into()
        }
    });
    let slots = slots.collect::<Vec<_>>().join(":");
    let cash = [10000, 50000, 200000][dice.next(3)];
    let pro = words.get("pro").map_or(String::new(), |rules| format!(":P{rules}"));
    let text = format!("US=1;M=07maps/{map};MC=0;MS=0;SD={seed};C=100;SR=0;SC={cash};O=N;S={slots}{pro}:;");
    (start::withBalance(&text, words.get("balance")).unwrap_or_else(|error| panic!("{error}")), (0..people as u8).collect())
}

/// Each game is played by three machines: one thread, several from the end of every batch, and one that again and again goes on from the state of the first, every eighth time as somebody who comes late and has nothing of the game yet. By Optimized on a fourth nobody dozes.
fn one(seed: u32, maps: &[(String, usize)], words: &Words) -> bool {
    let (text, slots) = settingsOf(seed, maps, words);
    let isOptimized = words.get("rules") != Some("original");
    let rate = if isOptimized { words.number("rate", if seed % 4 == 3 { 30 } else { 60 }) } else { 30 };
    let (steps, every, pace) = (words.number("steps", 9000), words.number("every", 97), words.number("pace", 15) as usize);
    let rates = if isOptimized { words.number("rates", if seed % 4 == 2 { 701 } else { u32::MAX }) } else { u32::MAX };
    let began =
        Start::Settings { text: text.clone(), units: words.number("units", [0, 0, 300][seed as usize % 3]), steps: rate, isOptimized, isAmongOthers: true };
    let begin = |threads: usize| Game::begin(&page::folders(), began.clone(), threads).unwrap_or_else(|error| panic!("{text}: {error}"));
    let history = std::cell::RefCell::new(History { began: began.clone(), ..Default::default() });
    let keep = || {
        let file = format!("{}/{seed}.game", words.get("keep").unwrap_or("."));
        let mut bytes = Vec::new();
        xfer::State::put(&*history.borrow(), &mut bytes);
        std::fs::write(&file, bytes).unwrap_or_else(|error| println!("{file}: {error}"));
        file
    };
    let played = catch_unwind(AssertUnwindSafe(|| {
        let (mut first, mut second, mut third) = (begin(1), begin(4), begin(1));
        second.world.backwards = true;
        // Who counts his turns and who asks for the frame come to other halves when a second has another number of steps.
        let mut fourth = (isOptimized && rates == u32::MAX).then(|| begin(1));
        fourth.iter_mut().for_each(|it| it.world.isThorough = true);
        let mut people: Vec<u8> = first.seats().iter().filter_map(|it| it.number).collect();
        let mut computers = people.split_off(slots.len());
        let (dice, late) = (&mut Dice(seed as u64), &mut Dice(seed as u64 ^ 0x6c61_7465));
        let (mut wrong, mut came, mut away) = (0, 0, Vec::new());
        let (mut known, mut owners) = (std::collections::BTreeSet::new(), crate::whole::Owners::new());
        for step in 0..steps {
            if step % every == 0 {
                if step > 0 && step % (every * 8) == 0 {
                    third = begin(1)
                }
                third.take(&first.state()).unwrap_or_else(|error| panic!("the state: {}", error.0))
            }
            let mut orders = orders(&mut first.world, dice, &people, &mut away, pace);
            // The machine of somebody is too slow, and then it is not.
            if step % rates == rates - 1 {
                orders.splice(0..0, rateOrder(90 - first.world.steps()));
            }
            if !computers.is_empty() && late.next(COMES_LATE) == 0 {
                let player = computers.swap_remove(late.next(computers.len()));
                orders.extend(line::bytesOf(&Message { kind: HAND_BACK, player, arguments: Vec::new() }));
                people.push(player);
                came += 1
            }
            {
                let mut history = history.borrow_mut();
                history.steps = step + 1;
                if !orders.is_empty() {
                    history.orders.push((step, orders.clone()))
                }
            }
            first.frame(&orders);
            history.borrow_mut().words.append(&mut first.said());
            second.frame(&orders);
            third.frame(&orders);
            if let Some(fourth) = &mut fourth {
                fourth.frame(&orders);
            }
            // All of the state takes longer to sum up than a step.
            if step % every > 2 && step % 10 != 0 {
                continue;
            }
            if words.get("whole").is_some() {
                for fault in crate::whole::faults(&mut first.world, &mut owners) {
                    // Each only once, whoever it is
                    let kind: String = fault.chars().filter(|it| !it.is_ascii_digit()).collect();
                    if known.insert(kind) {
                        println!("{seed}: step {step}: {fault}")
                    }
                }
            }
            if let Some(fourth) = &mut fourth {
                // To hold all of it against the other one takes as long as many steps.
                let isAnother = logic::seen(&mut fourth.world) != logic::seen(&mut first.world);
                let parted = if isAnother || step % 300 == 0 { logic::partedFrom(&first.world, &fourth.world) } else { Vec::new() };
                if isAnother || !parted.is_empty() {
                    println!("{seed}: step {step}, another one when nobody dozes:");
                    parted.iter().take(12).for_each(|it| println!("  {} {}: {}: {} and {}", it.part, it.whose, it.field, it.mine, it.its));
                    return Err("PARTED");
                }
            }
            let sum = first.sum();
            for (other, what) in [(&second, "with four threads, from the end"), (&third, "from the state of the first")] {
                if other.sum() != sum {
                    println!(
                        "{seed}: step {step}, another one {what}{}:",
                        if what.starts_with("from") { format!(", {} steps behind it", step % every + 1) } else { String::new() }
                    );
                    show(&first, &other.state());
                    wrong += 1
                }
            }
            if wrong > 0 {
                return Err("PARTED");
            }
        }
        if !known.is_empty() {
            return Err("NOT WHOLE");
        }
        let w = &first.world;
        println!("{seed}: good, {} things, {:08x}, rate {rate}, {came} came late, {text}", w.the::<GameLogic>().objects.len(), first.sum());
        if words.get("all").is_some() {
            keep();
        }
        Ok(())
    }));
    match played {
        Ok(Ok(())) => true,
        Ok(Err(how)) => {
            println!("{seed}: {how}, {}, {text}", keep());
            false
        }
        Err(_) => {
            println!("{seed}: STOPPED in step {}, {}, {text}", history.borrow().steps, keep());
            false
        }
    }
}

pub fn wild(words: &Words) -> bool {
    let (from, to) = words.0[1].split_once('-').unwrap_or((&words.0[1], &words.0[1]));
    let number = |text: &str| text.parse::<u32>().unwrap_or_else(|_| panic!("{text} is no number"));
    let maps = maps();
    let good = (number(from)..=number(to)).filter(|seed| one(*seed, &maps, words)).count();
    println!("{good} good; not there yet: {}", world::missing().join(", "));
    good as u32 == number(to) + 1 - number(from)
}
