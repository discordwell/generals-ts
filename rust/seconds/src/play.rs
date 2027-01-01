//! A scene, step by step: what its lines do, and the frames between them.

use crate::say::{Said, bodyOf, owner};
use damage::*;
use enums::*;
use ground::{TerrainLogic, WorldHeightMap};
use math::basetype::{Coord3D, RTS};
use math::randomvalue::Seed;
use object::*;
use orders::{Argument, Message};
use partition::PartitionManager;
use players::*;
use std::collections::{BTreeMap, BTreeSet};
use std::sync::{Arc, Mutex};
use threads::Threads;
use weapons::DumbProjectileBehavior;
use world::{Order, World};

type Type = GameMessage_Type;
const FOREVER: u32 = 0x3fffffff;
/// The flat ground of judge/seconds/flat.ts: 20 high, and with so many cells around it that planes come from
const LEVEL: u8 = 32;
const BORDER: i32 = 10;
/// So many steps a second has at most, and all times here are counted in them
const MOST_STEPS: u32 = 60;
/// Numbers of those who came later
const NEW: u32 = 1_000_000;

pub struct How {
    pub rules: Arc<Rules>,
    pub templates: BTreeMap<String, ThingTemplateRef>,
    pub rate: u32,
    /// Each so many seconds the scene goes on with the other number of steps a second, as in a room one of whose machines is slow: the rules for both
    pub flips: Option<(u32, [Arc<Rules>; 2])>,
    /// How many of Optimized, 0 for the rules of the original
    pub repairs: i32,
    pub files: Arc<files::FileSystem>,
}

/// `balance`: a file with the list of a balance set. `known`: as in a match that a machine plays for all
pub fn theRules(rate: u32, flips: Option<u32>, repairs: i32, isGenerals: bool, balance: Option<&str>, known: bool) -> How {
    RTS::setGenerals(isGenerals);
    let mut files = files::FileSystem::default();
    // The first game stands alone.
    let first = if isGenerals { &b""[..] } else { b"C:\\Generals\\" };
    for (path, disk) in [&b""[..], first].into_iter().zip(page::folders()).take(2 - isGenerals as usize) {
        files.mount(path, disk)
    }
    files.init(first);
    let files = Arc::new(files);
    let of = |rate: u32| {
        let mut rules = Rules::load(&files).unwrap_or_else(|error| panic!("{error}"));
        rules.repairFiles(repairs);
        if let Some(file) = balance {
            let list = std::fs::read(file).unwrap_or_else(|error| panic!("{file}: {error}"));
            Changes::read(&list).and_then(|changes| rules.change(&changes.all)).unwrap_or_else(|error| panic!("{error}"))
        }
        rules.known = known;
        Arc::new(rules.finish(rate))
    };
    let rules = of(rate);
    let flips = flips.map(|each| (each * MOST_STEPS, [rules.clone(), of(if rate == MOST_STEPS { MOST_STEPS / 2 } else { MOST_STEPS })]));
    let templates = rules.TheThingFactory.iter().map(|(at, template)| (text::shown(&template.m_nameString).to_string(), at)).collect();
    How { rules, templates, rate, flips, repairs, files }
}

pub struct Scene<'a> {
    pub w: World,
    pub rules: &'a Rules,
    templates: &'a BTreeMap<String, ThingTemplateRef>,
    /// By the numbers of the scene
    pub things: BTreeMap<u32, Obj>,
    pub numbers: BTreeMap<u32, u32>,
    pub watched: BTreeSet<u32>,
    pub gone: BTreeSet<u32>,
    /// The random numbers' state, if the scene wants to hear of it
    pub chance: Option<u32>,
    followed: BTreeSet<u32>,
    /// What the AI of each was at, for those of whom the scene wants to hear it
    pub minds: BTreeMap<u32, Option<u32>>,
    /// Player 1 sees only what his things see.
    pub isDark: bool,
    pub players: [Idx<Player>; 3],
    missing: &'a Mutex<BTreeSet<String>>,
    orders: Vec<Message>,
    pub said: Said,
}

fn number(word: &str) -> Real {
    word.parse::<f64>().unwrap_or_else(|_| panic!("{word} is no number")) as Real
}

pub fn play(text: &str, how: &How, missing: &Mutex<BTreeSet<String>>) -> String {
    let mut lines = text.lines().filter(|line| !line.trim().is_empty());
    let head: Vec<&str> = lines.next().expect("a scene has a head").split(' ').collect();
    let (width, seed) = (number(head[1]), head.last().unwrap().parse().expect("the seed is a number"));
    let order = if how.repairs != 0 { Order::Fast(1) } else { Order::Exact };
    let mut w = logic::begin(order, seed, how.rules.clone(), 3, Arc::new(Threads::new(1)));
    // The other engine begins the scene in its tenth frame of 30 in a second: what goes by the clock of the game has to begin at the same time of it. Whoever is there in the first is put into the middle of his cell.
    w.frame = how.rules.steps() / 3;
    let cells = width as i32 / 10 + 2 * BORDER;
    logic::newMap(&mut w, TerrainLogic::new(WorldHeightMap::of(cells, cells, BORDER, vec![LEVEL; (cells * cells) as usize])));
    paths::newMap(&mut w);
    orders::fill();
    // 0 is nobody, and nobody's enemy.
    let side = |i: usize| match i {
        0 => Side::default(),
        _ => Side {
            name: format!("player{}", i - 1)[..].into(),
            template: how.faction(head[i + 1]),
            money: Some(if RTS::GENERALS() { 10000 } else { 50000 }),
            ..Side::default()
        },
    };
    players::newGame(&mut w, &[0, 1, 2].map(side));
    let players = [0, 1, 2].map(|i| w.the::<PlayerList>().m_players[i]);
    logic::settle(&mut w);
    // Both see the whole map, until a scene says `dark`.
    for player in [1, 2] {
        w.the_mut::<PartitionManager>().revealMapForPlayerPermanently(player)
    }
    // The first one sits at the screen in the other engine, whose options say so.
    w[players[1]].m_logicalRetaliationModeEnabled = !RTS::GENERALS();
    w.random = Seed::new(seed);

    let mut scene = Scene {
        w,
        rules: &how.rules,
        templates: &how.templates,
        things: BTreeMap::new(),
        numbers: BTreeMap::new(),
        watched: BTreeSet::new(),
        gone: BTreeSet::new(),
        chance: None,
        followed: BTreeSet::new(),
        minds: BTreeMap::new(),
        isDark: false,
        players,
        missing,
        orders: Vec::new(),
        said: Said::default(),
    };
    let mut lines: Vec<(f64, Vec<&str>)> = lines
        .map(|line| {
            let mut words = line.split(' ');
            let first = words.next().unwrap();
            if first == "end" {
                (f64::INFINITY, words.collect())
            } else {
                (first.parse().unwrap_or_else(|_| panic!("{line}: a line begins with its second")), words.collect())
            }
        })
        .collect();
    let (_, end) = lines.pop().expect("a scene has an end");
    let (mut at, mut rate) = (0, how.rate);
    let isReached = |second: f64, at: u32, rate: u32| (second * rate as f64).round() as u32 * (MOST_STEPS / rate) <= at;
    let last: f64 = end[0].parse().expect("the end is a second");
    lines.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut waiting = lines.into_iter().peekable();
    loop {
        if let Some((each, both)) = &how.flips
            && at > 0
            && at % each == 0
        {
            let to = &both[(at / each) as usize % 2];
            rate = to.steps();
            scene.w.goOnWith(rate, to.clone());
            DumbProjectileBehavior::goOnWith(&mut scene.w, rate)
        }
        scene.said.now = at as f64 / MOST_STEPS as f64;
        while let Some((_, words)) = waiting.next_if(|(second, _)| isReached(*second, at, rate)) {
            scene.act(&words);
        }
        let orders = std::mem::take(&mut scene.orders);
        logic::updateWith(&mut scene.w, |w| orders.iter().for_each(|order| orders::dispatch(w, order)));
        scene.look();
        if isReached(last, at, rate) {
            break;
        }
        at += MOST_STEPS / rate
    }
    scene.said.out
}

impl How {
    fn faction(&self, name: &str) -> PlayerTemplateRef {
        let found = self.rules.ThePlayerTemplateStore.iter().find(|(_, it)| self.rules.TheNameKeyGenerator.keyToName(it.m_nameKey)[..] == *name.as_bytes());
        found.unwrap_or_else(|| panic!("there is no side {name}")).0
    }
}

impl Scene<'_> {
    fn player(&self, word: &str) -> Idx<Player> {
        self.players[word.parse::<usize>().unwrap()]
    }
    fn upgrade(&self, name: &str) -> UpgradeTemplateRef {
        let found = self.rules.TheUpgradeCenter.iter().find(|(_, it)| it.m_name[..] == *name.as_bytes());
        found.unwrap_or_else(|| panic!("there is no upgrade {name}")).0
    }
    pub fn powersOf(w: &W, it: Obj) -> Vec<Idx<SpecialPowerModule>> {
        w[it].m_behaviors.iter().filter_map(|module| w.down(*module)).collect()
    }
    fn lacks(&self, what: String) {
        self.missing.lock().unwrap().insert(what);
    }
    /// Nobody, if it has gone in the meantime: then the line does nothing.
    fn thing(&self, word: &str) -> Option<Obj> {
        let number: u32 = word.parse().unwrap_or_else(|_| panic!("{word} is no thing"));
        assert!(self.things.contains_key(&number) || self.gone.contains(&number), "there is no thing {word}");
        self.things.get(&number).copied()
    }
    /// An order to somebody who may have gone already does nothing.
    fn alive(&self, word: &str) -> Option<Obj> {
        self.things.get(&word.parse().ok()?).copied().filter(|it| self.w.isThere(*it))
    }
    fn template(&self, name: &str) -> ThingTemplateRef {
        *self.templates.get(name).unwrap_or_else(|| panic!("there is no {name}"))
    }
    fn spot(&self, x: &str, y: &str) -> Coord3D {
        Coord3D { x: number(x), y: number(y), z: LEVEL as Real * ground::MAP_HEIGHT_SCALE }
    }
    /// What a click sends. The next step takes it up, behind the scripts, when all others of this second have come too.
    fn order(&mut self, kind: Type, who: &str, arguments: &[Argument]) {
        // One, or several together: 5+6+7
        let all: Vec<Obj> = who.split('+').filter_map(|who| self.alive(who)).collect();
        let Some(it) = all.first() else { return };
        let player = owner(&self.w, *it);
        let group = std::iter::once(flag(true)).chain(all.iter().map(|it| Argument([self.w.number(*it), 0, 0, 0]))).collect();
        for (kind, arguments) in [(Type::MSG_CREATE_SELECTED_GROUP, group), (kind, arguments.to_vec())] {
            self.orders.push(Message { kind, player, arguments })
        }
    }
    fn enter(&mut self, number: u32, it: Obj) {
        self.things.insert(number, it);
        self.numbers.insert(self.w.number(it), number);
        self.said.meet(&self.w, number, it)
    }

    fn act(&mut self, words: &[&str]) -> Option<()> {
        let id = |scene: &Self, word: &str| Some(Argument([scene.w.number(scene.thing(word)?), 0, 0, 0]));
        let at = |scene: &Self, x: &str, y: &str| {
            let Coord3D { x, y, z } = scene.spot(x, y);
            Argument([x.to_bits(), y.to_bits(), z.to_bits(), 0])
        };
        let int = |n: i32| Argument([n as u32, 0, 0, 0]);
        match *words {
            ["put", number, kind, player, x, y, angle, ref above @ ..] => {
                let owner = self.player(player);
                let (template, team) = (self.template(kind), self.w[self.players[player.parse::<usize>().unwrap()]].m_defaultTeam);
                let mut pos = self.spot(x, y);
                pos.z += above.first().map_or(0.0, |above| self::number(above));
                let it = self.w.now_nobody(|w| {
                    let it = TheThingFactory_newObject(w, template, team);
                    setPosition(&mut w.be(it), &pos);
                    setOrientation(&mut w.be(it), self::number(angle));
                    if Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) {
                        Pathfinder_addObjectToPathfindMap(w, it);
                        economy::onBuildComplete(w, it);
                        if player != "0" {
                            Player::onStructureConstructionComplete(w, owner, None, it, false)
                        }
                    }
                    it
                });
                self.enter(number.parse().unwrap(), it)
            }
            ["rank", who, rank] => {
                let (it, rank) = (self.thing(who)?, VeterancyLevel(rank.parse().unwrap()));
                self.w.now(it, |w| ExperienceTracker::setVeterancyLevel(w, it, rank));
                self.whole(who)
            }
            ["health", who, health] => {
                let it = self.thing(who)?;
                if let Some(body) = bodyOf(&self.w, it) {
                    self.w.now(it, |w| ActiveBody::setMaxHealth(w, it, body, self::number(health), MaxHealthChangeType::FULLY_HEAL))
                }
                self.whole(who)
            }
            ["hurt", who, part] => {
                let it = self.thing(who)?;
                if let Some(body) = bodyOf(&self.w, it) {
                    let delta = self.w[body].m_maxHealth * self::number(part) - self.w[body].m_currentHealth;
                    self.w.now(it, |w| ActiveBody::internalChangeHealth(w, it, body, delta))
                }
                self.whole(who)
            }
            ["still", who] => {
                let it = self.thing(who)?;
                self.w.now(it, |w| Object_setDisabledUntil(w, it, DisabledType::DISABLED_PARALYZED, FOREVER))
            }
            ["salvage", who, count] => {
                let it = self.thing(who)?;
                let (weapon, armor) = match count {
                    "1" => (WeaponSetType::WEAPONSET_CRATEUPGRADE_ONE, ArmorSetType::ARMORSET_CRATE_UPGRADE_ONE),
                    _ => (WeaponSetType::WEAPONSET_CRATEUPGRADE_TWO, ArmorSetType::ARMORSET_CRATE_UPGRADE_TWO),
                };
                let body = bodyOf(&self.w, it);
                self.w.now(it, |w| {
                    Object_setWeaponSetFlag(w, it, weapon, true);
                    if let Some(body) = body {
                        ActiveBody::setArmorSetFlag(w, it, body, armor, true)
                    }
                })
            }
            ["bonus", who, name] => {
                let it = self.thing(who)?;
                let bit = TheWeaponBonusNames.iter().position(|other| *other == name).unwrap_or_else(|| panic!("there is no bonus {name}"));
                self.w.now(it, |w| Object_setWeaponBonusCondition(w, it, WeaponBonusConditionType(bit as i32), true))
            }
            ["chance"] => self.chance = Some(self.w.random.words[0]),
            ["dark", player] => {
                self.w.the_mut::<PartitionManager>().undoRevealMapForPlayerPermanently(player.parse().unwrap());
                self.isDark = true
            }
            ["watch", who] => drop(self.watched.insert(who.parse().unwrap())),
            ["follow", who] => drop(self.followed.insert(who.parse().unwrap())),
            ["mind", who] => drop(self.minds.insert(who.parse().unwrap(), None)),
            // Nothing stands there that the scene has not put there.
            ["clear"] => {}
            ["remove", who] => {
                if let Some(it) = self.alive(who) {
                    self.w.now(it, |w| TheGameLogic_destroyObject(w, it))
                }
            }
            ["kill", who] => {
                let it = self.thing(who)?;
                self.w.now(it, |w| Object_kill(w, it))
            }
            ["attack", who, target] => self.order(Type::MSG_DO_ATTACK_OBJECT, who, &[id(self, target)?]),
            ["force", who, target] => self.order(Type::MSG_DO_FORCE_ATTACK_OBJECT, who, &[id(self, target)?]),
            ["ground", who, x, y] => self.order(Type::MSG_DO_FORCE_ATTACK_GROUND, who, &[at(self, x, y)]),
            ["move", who, x, y] => self.order(Type::MSG_DO_MOVETO, who, &[at(self, x, y)]),
            ["then", who, x, y] => self.order(Type::MSG_ADD_WAYPOINT, who, &[at(self, x, y)]),
            ["scatter", who] => self.order(Type::MSG_DO_SCATTER, who, &[]),
            ["form", who] => self.order(Type::MSG_CREATE_FORMATION, who, &[]),
            ["march", who, x, y] => self.order(Type::MSG_DO_ATTACKMOVETO, who, &[at(self, x, y)]),
            ["disarm", who, x, y] => {
                self.order(Type::MSG_SET_MINE_CLEARING_DETAIL, who, &[]);
                self.order(Type::MSG_DO_WEAPON_AT_LOCATION, who, &[int(0), at(self, x, y), int(i32::MAX)])
            }
            ["guard", who, x, y] => self.order(Type::MSG_DO_GUARD_POSITION, who, &[at(self, x, y), int(0)]),
            ["stop", who] => self.order(Type::MSG_DO_STOP, who, &[]),
            ["weapon", who, slot] => self.order(Type::MSG_SWITCH_WEAPONS, who, &[int(slot.parse().unwrap())]),
            ["build", who, kind, x, y, angle] => {
                let template = self.templateID(kind);
                self.order(Type::MSG_DOZER_CONSTRUCT, who, &[template, at(self, x, y), Argument([self::number(angle).to_bits(), 0, 0, 0])])
            }
            ["make", who, kind] => {
                let template = self.templateID(kind);
                self.order(Type::MSG_QUEUE_UNIT_CREATE, who, &[template, int(1)])
            }
            ["sell", who] => self.order(Type::MSG_SELL, who, &[]),
            ["repair", who, target] => self.order(Type::MSG_DO_REPAIR, who, &[id(self, target)?]),
            ["mend", who, target] => self.order(Type::MSG_GET_REPAIRED, who, &[id(self, target)?]),
            ["heal", who, target] => self.order(Type::MSG_GET_HEALED, who, &[id(self, target)?]),
            ["dock", who, target] => self.order(Type::MSG_DOCK, who, &[id(self, target)?]),
            ["enter", who, target] => self.order(Type::MSG_ENTER, who, &[int(0), id(self, target)?]),
            ["drop", who, target] => self.order(Type::MSG_COMBATDROP_AT_OBJECT, who, &[id(self, target)?]),
            ["drop", who, x, y] => self.order(Type::MSG_COMBATDROP_AT_LOCATION, who, &[at(self, x, y)]),
            ["leave", who] => self.order(Type::MSG_EVACUATE, who, &[]),
            ["out", who, from] => self.order(Type::MSG_EXIT, from, &[id(self, who)?]),
            ["fire", who, slot, ref target @ ..] => {
                let (slot, shots) = (int(slot.parse().unwrap()), int(i32::MAX));
                match *target {
                    [] => self.order(Type::MSG_DO_WEAPON, who, &[slot, shots]),
                    [target] => self.order(Type::MSG_DO_WEAPON_AT_OBJECT, who, &[slot, id(self, target)?, shots]),
                    [x, y, ..] => self.order(Type::MSG_DO_WEAPON_AT_LOCATION, who, &[slot, at(self, x, y), shots]),
                }
            }
            ["overcharge", who] => self.order(Type::MSG_TOGGLE_OVERCHARGE, who, &[]),
            ["hackmoney", who] => self.order(Type::MSG_INTERNET_HACK, who, &[]),
            ["energy", player, amount] => {
                let (player, amount) = (self.player(player), self::number(amount) as i32);
                self.w.now(player, |w| Energy::adjustPower(w, player, amount, true))
            }
            ["money", player, amount] => {
                let (player, amount) = (self.player(player), self::number(amount) as u32);
                self.w[player].m_money.m_money = amount
            }
            ["upgrade", player, name] => {
                let (player, upgrade) = (self.player(player), self.upgrade(name));
                self.w.now(player, |w| Player::addUpgrade(w, player, upgrade, UpgradeStatusType::UPGRADE_STATUS_COMPLETE))
            }
            ["science", player, name] => {
                let player = self.player(player);
                let named = |it: &ScienceInfo| self.rules.TheNameKeyGenerator.keyToName(NameKeyType(it.m_science.0))[..] == *name.as_bytes();
                let science = self.rules.TheScienceStore.iter().find(|(_, it)| named(it)).map(|(_, it)| it.m_science);
                let science = science.unwrap_or_else(|| panic!("there is no science {name}"));
                self.w.now(player, |w| Player::addScience(w, player, science));
            }
            ["give", who, name] => {
                let (it, upgrade) = (self.thing(who)?, self.upgrade(name));
                self.w.now(it, |w| Object::giveUpgrade(w, it, upgrade))
            }
            ["ready", who] => {
                let it = self.thing(who)?;
                self.w.now(it, |w| {
                    let now = w.getFrame();
                    for power in Self::powersOf(w, it) {
                        w[power].m_availableOnFrame = now
                    }
                })
            }
            ["research", who, name] => {
                let key = self.rules.TheUpgradeCenter[self.upgrade(name)].m_nameKey;
                let me = id(self, who)?;
                self.order(Type::MSG_QUEUE_UPGRADE, who, &[me, int(key.0)])
            }
            ["gather", who, x, y] => {
                let me = id(self, who)?;
                self.order(Type::MSG_SET_RALLY_POINT, who, &[me, at(self, x, y)])
            }
            ["power", who, name, ref target @ ..] => {
                let found = self.rules.TheSpecialPowerStore.iter().find(|(_, it)| it.m_name[..] == *name.as_bytes());
                let power = int(found.unwrap_or_else(|| panic!("there is no power {name}")).1.m_id as i32);
                let me = id(self, who)?;
                let option = |word: &str| int(word.parse().unwrap());
                match *target {
                    [] => self.order(Type::MSG_DO_SPECIAL_POWER, who, &[power, int(0), me]),
                    ["option", word] => self.order(Type::MSG_DO_SPECIAL_POWER, who, &[power, option(word), me]),
                    [target] => self.order(Type::MSG_DO_SPECIAL_POWER_AT_OBJECT, who, &[power, id(self, target)?, int(0), me]),
                    [x, y, ref rest @ ..] => {
                        let (place, option) = (at(self, x, y), rest.first().map_or(int(0), |word| option(word)));
                        // The first game sends no angle behind the place.
                        let all = [power, place, int(0), int(0), option, me];
                        let arguments = if RTS::GENERALS() { [&all[..2], &all[3..]].concat() } else { all.to_vec() };
                        self.order(Type::MSG_DO_SPECIAL_POWER_AT_LOCATION, who, &arguments)
                    }
                }
            }
            ["take", number, kind, maker] => {
                let (kind, maker) = (self.template(kind), self.w.number(self.thing(maker)?));
                let found = self
                    .things
                    .iter()
                    .find(|(old, it)| **old >= NEW && self.w[**it].m_template == kind && self.w[**it].m_producerID.0 as u32 == maker)
                    .map(|(old, it)| (*old, *it));
                if let Some((old, it)) = found {
                    let number = number.parse().unwrap();
                    self.things.remove(&old);
                    self.things.insert(number, it);
                    self.numbers.insert(self.w.number(it), number);
                    self.said.taken(number, old)
                }
            }
            [verb, ..] => self.lacks(format!("the word {verb} of a scene")),
            [] => {}
        }
        Some(())
    }
    fn templateID(&self, kind: &str) -> Argument {
        Argument([self.rules.TheThingFactory[self.template(kind)].m_templateID as u32, 0, 0, 0])
    }
    fn whole(&mut self, who: &str) {
        if let Some(it) = self.thing(who) {
            self.said.whole(&self.w, who.parse().unwrap(), it)
        }
    }

    /// Who is new, and what has changed.
    fn look(&mut self) {
        let all = self.w.the::<logic::GameLogic>().objects.clone();
        for it in all {
            let (own, producer) = (self.w.number(it), self.w[it].m_producerID.0 as u32);
            if self.numbers.contains_key(&own) {
                continue;
            }
            let maker = self.numbers.get(&producer).copied().unwrap_or(0);
            let number = NEW + own;
            if self.followed.contains(&maker) {
                self.watched.insert(number);
            }
            if self.minds.contains_key(&maker) {
                self.minds.insert(number, None);
            }
            self.said.born(&self.w, number, it, maker);
            self.enter(number, it)
        }
        crate::say::changes(self)
    }
}

fn flag(set: bool) -> Argument {
    Argument([set as u32, 0, 0, 0])
}
