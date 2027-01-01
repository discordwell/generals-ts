//! A scene, step by step: what its lines do, and the frames between them.

use crate::say::{Said, bodyOf, owner};
use damage::*;
use enums::*;
use logic::Ground;
use math::basetype::{Coord3D, Region3D};
use object::*;
use orders::{Argument, Message, Selections};
use partition::PartitionManager;
use std::cell::Cell;
use std::collections::{BTreeMap, BTreeSet};
use std::sync::{Arc, Mutex};
use threads::Threads;
use world::{Order, World};

type Type = GameMessage_Type;
const FOREVER: u32 = 0x3fffffff;
/// The flat ground of judge/seconds/flat.ts
const LEVEL: Real = 20.0;
/// PartitionCellSize of the original's GameData.ini
const CELL: Real = 40.0;

pub struct How {
    pub rules: Arc<Rules>,
    pub templates: BTreeMap<String, ThingTemplateRef>,
    pub rate: u32,
    pub isOptimized: bool,
}

pub fn theRules(rate: u32, isOptimized: bool) -> How {
    let mut files = files::FileSystem::default();
    let first = b"C:\\Generals\\";
    for (path, disk) in [&b""[..], first].into_iter().zip(page::folders()) {
        files.mount(path, disk)
    }
    files.init(first);
    let rules = Rules::load(&Arc::new(files)).unwrap_or_else(|error| panic!("{error}")).finish(rate);
    let templates = rules.TheThingFactory.iter().map(|(at, template)| (text::shown(&template.m_nameString).to_string(), at)).collect();
    How { rules: Arc::new(rules), templates, rate, isOptimized }
}

thread_local! {
    /// Of the map of the scene that this thread plays
    static WIDTH: Cell<Real> = const { Cell::new(0.0) };
}
fn extent(_: &W) -> Region3D {
    Region3D { lo: Coord3D::default(), hi: Coord3D { x: WIDTH.get(), y: WIDTH.get(), z: 0.0 } }
}

pub struct Scene<'a> {
    pub w: World,
    pub rules: &'a Rules,
    templates: &'a BTreeMap<String, ThingTemplateRef>,
    /// By the numbers of the scene
    pub things: BTreeMap<u32, Obj>,
    pub numbers: BTreeMap<u32, u32>,
    pub watched: BTreeSet<u32>,
    followed: BTreeSet<u32>,
    teams: [Idx<Team>; 3],
    missing: &'a Mutex<BTreeSet<String>>,
    pub said: Said,
}

fn number(word: &str) -> Real {
    word.parse::<f64>().unwrap_or_else(|_| panic!("{word} is no number")) as Real
}

pub fn play(text: &str, how: &How, missing: &Mutex<BTreeSet<String>>) -> String {
    let mut lines = text.lines().filter(|line| !line.trim().is_empty());
    let head: Vec<&str> = lines.next().expect("a scene has a head").split(' ').collect();
    let (width, seed) = (number(head[1]), head.last().unwrap().parse().expect("the seed is a number"));
    let order = if how.isOptimized { Order::Fast(1) } else { Order::Exact };
    let mut w = logic::begin(order, seed, how.rules.clone(), 3, Arc::new(Threads::new(1)));
    // The other engine begins the scene in its tenth frame. Whoever is there in the first is put into the middle of his cell.
    w.frame = 10;
    let corner = |x: Real, z: Real| Coord3D { x, y: x, z };
    w.put(Ground(Box::new(|_, _| LEVEL)));
    w.put(PartitionManager::new(Region3D { lo: corner(0.0, 0.0), hi: corner(width, 1.0) }, CELL, !how.isOptimized));
    WIDTH.set(width);
    slots::TerrainLogic_getExtent.fill(extent);
    slots::TerrainLogic_getMaximumPathfindExtent.fill(extent);
    paths::newMap(&mut w);
    w.put(Selections::new(3));
    // 0 is nobody, and nobody's enemy.
    let relation = |a: usize, b: usize| {
        if a == b {
            Relationship::ALLIES
        } else if a * b == 0 {
            Relationship::NEUTRAL
        } else {
            Relationship::ENEMIES
        }
    };
    for (a, b) in (0..3).flat_map(|a| (0..3).map(move |b| (a, b))) {
        w.the_mut::<PlayerList>().setPlayerRelationship(a as u8, b as u8, relation(a, b))
    }
    let teams = [0, 1, 2].map(|player| w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam.expect("each player has his team"));
    logic::settle(&mut w);

    let mut scene = Scene {
        w,
        rules: &how.rules,
        templates: &how.templates,
        things: BTreeMap::new(),
        numbers: BTreeMap::new(),
        watched: BTreeSet::new(),
        followed: BTreeSet::new(),
        teams,
        missing,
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
    let steps = |second: f64| (second * how.rate as f64).round() as u32;
    let last = steps(end[0].parse().expect("the end is a second"));
    lines.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut waiting = lines.into_iter().peekable();
    for step in 0..=last {
        scene.said.now = step as f64 / how.rate as f64;
        while let Some((_, words)) = waiting.next_if(|(second, _)| steps(*second) <= step) {
            scene.act(&words)
        }
        logic::update(&mut scene.w);
        scene.look()
    }
    scene.said.out
}

impl Scene<'_> {
    fn lacks(&self, what: String) {
        self.missing.lock().unwrap().insert(what);
    }
    fn thing(&self, word: &str) -> Obj {
        let number: u32 = word.parse().unwrap_or_else(|_| panic!("{word} is no thing"));
        *self.things.get(&number).unwrap_or_else(|| panic!("there is no thing {word}"))
    }
    /// An order to somebody who may have gone already does nothing.
    fn alive(&self, word: &str) -> Option<Obj> {
        self.things.get(&word.parse().ok()?).copied().filter(|it| self.w.isThere(*it))
    }
    fn template(&self, name: &str) -> ThingTemplateRef {
        *self.templates.get(name).unwrap_or_else(|| panic!("there is no {name}"))
    }
    fn spot(&self, x: &str, y: &str) -> Coord3D {
        Coord3D { x: number(x), y: number(y), z: LEVEL }
    }
    /// What a click sends
    fn order(&mut self, kind: Type, who: &str, arguments: &[Argument]) {
        let Some(it) = self.alive(who) else { return };
        let player = owner(&self.w, it);
        let me = Argument([self.w.number(it), 0, 0, 0]);
        for (kind, arguments) in [(Type::MSG_CREATE_SELECTED_GROUP, vec![flag(true), me]), (kind, arguments.to_vec())] {
            orders::dispatch(&mut self.w, &Message { kind, player, arguments })
        }
    }
    fn enter(&mut self, number: u32, it: Obj) {
        self.things.insert(number, it);
        self.numbers.insert(self.w.number(it), number);
        self.said.meet(&self.w, number, it)
    }

    fn act(&mut self, words: &[&str]) {
        let id = |scene: &Self, word: &str| Argument([scene.w.number(scene.thing(word)), 0, 0, 0]);
        let at = |scene: &Self, x: &str, y: &str| {
            let Coord3D { x, y, z } = scene.spot(x, y);
            Argument([x.to_bits(), y.to_bits(), z.to_bits(), 0])
        };
        let int = |n: i32| Argument([n as u32, 0, 0, 0]);
        match *words {
            ["put", number, kind, player, x, y, angle, ref above @ ..] => {
                let (template, team) = (self.template(kind), self.teams[player.parse::<usize>().unwrap()]);
                let mut pos = self.spot(x, y);
                pos.z += above.first().map_or(0.0, |above| self::number(above));
                let it = self.w.now_nobody(|w| {
                    let it = TheThingFactory_newObject(w, template, Some(team));
                    setPosition(&mut w.be(it), &pos);
                    setOrientation(&mut w.be(it), self::number(angle));
                    if Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) {
                        Pathfinder_addObjectToPathfindMap(w, it)
                    }
                    it
                });
                self.enter(number.parse().unwrap(), it)
            }
            ["rank", who, rank] => {
                let (it, rank) = (self.thing(who), VeterancyLevel(rank.parse().unwrap()));
                self.w.now(it, |w| ExperienceTracker::setVeterancyLevel(w, it, rank));
                self.whole(who)
            }
            ["health", who, health] => {
                let it = self.thing(who);
                if let Some(body) = bodyOf(&self.w, it) {
                    self.w.now(it, |w| ActiveBody::setMaxHealth(w, it, body, self::number(health), MaxHealthChangeType::FULLY_HEAL))
                }
                self.whole(who)
            }
            ["hurt", who, part] => {
                let it = self.thing(who);
                if let Some(body) = bodyOf(&self.w, it) {
                    let delta = self.w[body].m_maxHealth * self::number(part) - self.w[body].m_currentHealth;
                    self.w.now(it, |w| ActiveBody::internalChangeHealth(w, it, body, delta))
                }
                self.whole(who)
            }
            ["still", who] => {
                let it = self.thing(who);
                self.w.now(it, |w| Object_setDisabledUntil(w, it, DisabledType::DISABLED_PARALYZED, FOREVER))
            }
            ["salvage", who, count] => {
                let it = self.thing(who);
                let flag = if count == "1" { WeaponSetType::WEAPONSET_CRATEUPGRADE_ONE } else { WeaponSetType::WEAPONSET_CRATEUPGRADE_TWO };
                self.w.now(it, |w| Object_setWeaponSetFlag(w, it, flag, true))
            }
            ["bonus", who, name] => {
                let it = self.thing(who);
                let bit = TheWeaponBonusNames.iter().position(|other| *other == name).unwrap_or_else(|| panic!("there is no bonus {name}"));
                self.w.now(it, |w| Object_setWeaponBonusCondition(w, it, WeaponBonusConditionType(bit as i32), true))
            }
            ["watch", who] => drop(self.watched.insert(who.parse().unwrap())),
            ["follow", who] => drop(self.followed.insert(who.parse().unwrap())),
            ["remove", who] => {
                if let Some(it) = self.alive(who) {
                    self.w.now(it, |w| TheGameLogic_destroyObject(w, it))
                }
            }
            ["kill", who] => {
                let it = self.thing(who);
                self.w.now(it, |w| Object_kill(w, it))
            }
            ["attack", who, target] => self.order(Type::MSG_DO_ATTACK_OBJECT, who, &[id(self, target)]),
            ["force", who, target] => self.order(Type::MSG_DO_FORCE_ATTACK_OBJECT, who, &[id(self, target)]),
            ["ground", who, x, y] => self.order(Type::MSG_DO_FORCE_ATTACK_GROUND, who, &[at(self, x, y)]),
            ["move", who, x, y] => self.order(Type::MSG_DO_MOVETO, who, &[at(self, x, y)]),
            ["march", who, x, y] => self.order(Type::MSG_DO_ATTACKMOVETO, who, &[at(self, x, y)]),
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
            ["repair", who, target] => self.order(Type::MSG_DO_REPAIR, who, &[id(self, target)]),
            ["mend", who, target] => self.order(Type::MSG_GET_REPAIRED, who, &[id(self, target)]),
            ["heal", who, target] => self.order(Type::MSG_GET_HEALED, who, &[id(self, target)]),
            ["dock", who, target] => self.order(Type::MSG_DOCK, who, &[id(self, target)]),
            ["enter", who, target] => self.order(Type::MSG_ENTER, who, &[int(0), id(self, target)]),
            ["leave", who] => self.order(Type::MSG_EVACUATE, who, &[]),
            ["overcharge", who] => self.order(Type::MSG_TOGGLE_OVERCHARGE, who, &[]),
            ["hackmoney", who] => self.order(Type::MSG_INTERNET_HACK, who, &[]),
            ["energy", ..] => {}
            [verb, ..] => self.lacks(format!("the word {verb} of a scene")),
            [] => {}
        }
    }
    fn templateID(&self, kind: &str) -> Argument {
        Argument([self.rules.TheThingFactory[self.template(kind)].m_templateID as u32, 0, 0, 0])
    }
    fn whole(&mut self, who: &str) {
        self.said.whole(&self.w, who.parse().unwrap(), self.thing(who))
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
            let number = 1_000_000 + own;
            if self.followed.contains(&maker) {
                self.watched.insert(number);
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
