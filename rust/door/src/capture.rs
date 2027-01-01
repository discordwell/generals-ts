//! The running engine as a `seen::World`: what there is in this frame, as whoever sees it sees it. It reads the rows, and no rule knows of it.

use crate::deeds::{Kind, kindOf};
use crate::heard::Heard;
use crate::notes;
use enums::*;
use math::basetype::Coord2D;
use object::*;
use partition::PartitionManager;
use seen::{M, MOST_PLAYERS, NOBODY, Thing};
use std::collections::BTreeMap;
use world::{W, World};

/// The number of whoever only watches: he is on every side and sees every cell.
pub const WATCHER: u8 = MOST_PLAYERS as u8 - 1;
const WATCHES: u128 = 1 << WATCHER;

/// What a thing is as long as it is there, and where it was a moment ago
#[derive(Clone, Default)]
pub(crate) struct Twin {
    pub id: u32,
    pub kind: Kind,
    pub look: u16,
    seemsLook: u16,
    marks: u16,
    flies: bool,
    /// Its row in this frame
    pub row: u32,
    /// The look in which it was there last
    round: u32,
    last: Option<Last>,
}
#[derive(Clone, Copy)]
struct Last {
    at: [f32; 3],
    /// How far it went in each of the last two frames
    went: [[f32; 2]; 2],
}

/// Reads one game, from its beginning or from wherever it stands.
#[derive(Default)]
pub struct Door {
    pub world: seen::World,
    /// Whether somebody reads notes. Whoever asks for arrays alone does not, and they cost the most.
    pub needsNotes: bool,
    /// By the places of the engine's rows
    pub(crate) twins: Vec<Twin>,
    /// By the numbers of things: 1 + the place of its row, or 0
    places: Vec<u32>,
    round: u32,
    /// A building that is only a front, and what it pretends to be
    fronts: BTreeMap<u16, u16>,
    pub(crate) heard: Heard,
    /// The houses of the map as they stood when this began, for whoever comes later
    houses: seen::World,
    /// Of each of them who has not seen its place since then
    unseen: Vec<u128>,
    isBegun: bool,
}

/// A frame of this game in 30ths of a second
fn frameOf(w: &World) -> i32 {
    (w.frame / (w.steps() / 30)) as i32
}
fn middle(a: f32, b: f32, c: f32) -> f32 {
    let (lo, hi) = if a < b { (a, b) } else { (b, a) };
    if c < lo {
        lo
    } else if c > hi {
        hi
    } else {
        c
    }
}

impl Door {
    /// Call it before the first frame that somebody is to see. In the first one everybody is told the houses of the map, which are in its file.
    pub fn new(w: &mut World) -> Door {
        let mut door = Door { fronts: frontsOf(w.rules::<Rules>()), needsNotes: true, ..Door::default() };
        // What has been seen until now nobody has asked for.
        w.the_mut::<Shown>().0.clear();
        door.world.frame = frameOf(w) - 1;
        door
    }

    /// Reads the engine behind a step: for each 30th of a second for which somebody gets a letter, in order. What is heard gathers in the engine until then.
    pub fn look(&mut self, w: &mut World) {
        let shown = std::mem::take(&mut w.the_mut::<Shown>().0);
        let passed = (frameOf(w) - self.world.frame).max(1);
        self.world.frame = frameOf(w);
        self.sides(w);
        self.sight(w.the_mut::<PartitionManager>());
        w.ask(|w| self.things(w, passed));
        self.turrets(w);
        self.hear(w, shown);
        if self.needsNotes {
            notes::read(w, self)
        }
        self.world.see();
        if !self.isBegun {
            self.isBegun = true;
            self.houses = self.only(|it| it.marks & M::ALWAYS != 0 && it.marks & M::BUILDING != 0);
            self.unseen = vec![u128::MAX; self.houses.things.len()]
        }
        if !self.world.turned.is_empty() {
            for (it, unseen) in self.houses.things.iter().zip(&mut self.unseen).filter(|(_, unseen)| **unseen != 0) {
                *unseen &= !self.houses.cellsOf(it).iter().fold(0, |all, cell| all | self.world.clear[*cell as usize])
            }
        }
    }
    fn only(&self, which: impl Fn(&Thing) -> bool) -> seen::World {
        let mut some = seen::World { allies: self.world.allies.clone(), ..Default::default() };
        for it in self.world.things.iter().filter(|it| which(it)) {
            some.add(it.clone(), self.world.cellsOf(it))
        }
        some
    }

    /// From now on the engine keeps what each player has seen of a building as it last was, so that somebody can begin in the middle of the game (`memories`). Call it before the first frame, on each machine of the game alike.
    pub fn keepMemories(w: &mut World) {
        w.the_mut::<PartitionManager>().sight.asksWhoSees = true
    }
    /// What this player remembers and does not see: for `Viewer::remember`, when his viewer begins later than the game. Behind a `look`
    pub fn memories(&self, w: &World, player: u8) -> seen::World {
        let (rules, partition, ground) = (w.rules::<Rules>(), w.the::<PartitionManager>(), w.the::<ground::TerrainLogic>());
        let mut past = seen::World { allies: self.world.allies.clone(), ..Default::default() };
        for it in partition.rememberedBy(player) {
            let template = rules.thing(it.template);
            let look = template.m_templateID;
            let high = it.place.z - ground.getGroundHeight(it.place.x, it.place.y);
            let isBuilt = it.constructionPercent == object::CONSTRUCTION_COMPLETE;
            let row = Thing {
                id: it.thing.0 as u32,
                marks: M::BUILDING | if it.health <= 0.0 { M::DEAD } else { 0 },
                owner: it.owner,
                seemsOwner: it.owner,
                look,
                seemsLook: self.frontOf(look),
                x: it.place.x,
                y: it.place.y,
                high: heightOf(high, false),
                angle: it.angle,
                health: it.health,
                built: if isBuilt { 101 } else { (it.constructionPercent as i32).clamp(0, 100) as u8 },
                conditions: halves(it.condition.0),
                seemsConditions: halves(it.condition.0),
                ..Thing::default()
            };
            past.add(row, &it.cells)
        }
        // A house where he has never been stands for him as it stood at the start.
        for (it, _) in self.houses.things.iter().zip(&self.unseen).filter(|(_, unseen)| seen::has(**unseen, player)) {
            past.add(it.clone(), self.houses.cellsOf(it))
        }
        past
    }

    fn sides(&mut self, w: &World) {
        let (list, world) = (w.the::<PlayerList>(), &mut self.world);
        world.allies.clear();
        world.allies.resize(MOST_PLAYERS, 0);
        world.allies[WATCHER as usize] = u128::MAX;
        world.facts.clear();
        for (i, player) in list.m_players.iter().map(|player| &w[*player]).enumerate() {
            world.allies[i] = if player.isPlayerObserver() { u128::MAX } else { list.m_allies[i].0 | 1 << i };
            let energy = &player.m_energy;
            let money = player.m_money.countMoney() as i32;
            world.facts.push(vec![
                money,
                energy.getProduction(w.frame),
                energy.getConsumption(),
                player.m_skillPoints,
                player.m_sciencePurchasePoints,
                player.m_rankLevel,
            ])
        }
    }

    fn sight(&mut self, partition: &mut PartitionManager) {
        let (world, cells) = (&mut self.world, &partition.cells);
        (world.cellsWide, world.cellsHigh) = (cells.m_cellCountX as u32, cells.m_cellCountY as u32);
        world.across = world.cellsWide.max(world.cellsHigh) as f32 * cells.m_cellSize;
        world.clear.resize(partition.sight.clear.len(), 0);
        world.explored.resize(partition.sight.clear.len(), 0);
        world.turned.clear();
        partition.sight.takeChanged(|cell, clear, explored| {
            let now = (clear.0 | WATCHES, explored.0 | WATCHES);
            if (world.clear[cell], world.explored[cell]) != now {
                (world.clear[cell], world.explored[cell]) = now;
                world.turned.push(cell as u32)
            }
        })
    }

    fn things(&mut self, w: &W, passed: i32) {
        let objects = &w.the::<GameLogic>().objects;
        let (rules, partition) = (rules(w), w.the::<PartitionManager>());
        self.world.things.clear();
        self.world.cells.clear();
        self.heard.gone.clear();
        self.round += 1;
        for it in objects {
            if let Some(twin) = self.twins.get_mut(it.place()).filter(|twin| twin.id == w.number(*it)) {
                twin.round = self.round
            }
        }
        for twin in self.twins.iter_mut().filter(|twin| twin.id != 0 && twin.round != self.round) {
            if let Some(last) = twin.last {
                self.heard.gone.insert(twin.id, last.at);
            }
            self.places[twin.id as usize] = 0;
            *twin = Twin::default()
        }
        for it in objects {
            let (me, place, id) = (&w[*it], it.place(), w.number(*it));
            if self.twins.len() <= place {
                self.twins.resize(place + 1, Twin::default())
            }
            if self.twins[place].id != id {
                self.twins[place] = Twin { id, round: self.round, ..self.meet(w, *it) };
                if self.places.len() <= id as usize {
                    self.places.resize(2 * id as usize + 1, 0)
                }
                self.places[id as usize] = 1 + place as u32
            }
            let twin = &mut self.twins[place];
            twin.row = u32::MAX;
            if me.isDestroyed() || rules.thing(me.m_template).m_drawModuleInfo.is_empty() {
                continue;
            }
            twin.row = self.world.things.len() as u32;
            let mut row = rowOf(w, *it, twin, passed);
            if self.heard.hidden.contains(&id) {
                row.marks |= M::INSIDE
            }
            // In the first frame all see the houses of the map, as in the original, which shows them beneath the fog from the start. From then on each remembers them.
            if !self.isBegun && row.marks & M::BUILDING != 0 && isOfTheMap(w, *it) {
                row.marks |= M::ALWAYS
            }
            let first = self.world.cells.len() as u32;
            partition.cellsTouched(*it, me, &mut self.world.cells);
            row.cells = [first, self.world.cells.len() as u32];
            self.world.things.push(row)
        }
        // Whoever carries somebody may come behind him.
        for it in objects {
            let twin = &self.twins[it.place()];
            if twin.row != u32::MAX
                && let Some(holder) = w[*it].m_containedBy
            {
                let holder = self.twins[holder.place()].row;
                self.world.things[twin.row as usize].holder = (holder != u32::MAX).then_some(holder)
            }
        }
    }
    /// Where a turret looks is its own affair in the middle of a frame, so this is read behind it.
    fn turrets(&mut self, w: &World) {
        for it in &w.the::<GameLogic>().objects {
            let twin = &self.twins[it.place()];
            if twin.row != u32::MAX
                && let Some(turret) = w[*it].m_ai.and_then(|ai| w[ai].m_turretAI[0]).map(|turret| &w[turret])
            {
                let row = &mut self.world.things[twin.row as usize];
                (row.turret, row.pitch) = (turret.m_angle, turret.m_pitch)
            }
        }
    }
    fn meet(&self, w: &W, it: Obj) -> Twin {
        let template = Object::getTemplate(w, it);
        let is = |kind: KindOfType| template.m_kindof.test(kind);
        let mark = |kind: KindOfType, mark: u16| if is(kind) { mark } else { 0 };
        let look = template.m_templateID;
        // A mine in the fog is not remembered.
        let fixed = if is(KindOfType::KINDOF_MINE) { 0 } else { mark(KindOfType::KINDOF_IMMOBILE, M::BUILDING) };
        Twin {
            kind: kindOf(w, it),
            look,
            seemsLook: self.frontOf(look),
            marks: fixed | mark(KindOfType::KINDOF_PROJECTILE, M::SHOT) | mark(KindOfType::KINDOF_ALWAYS_VISIBLE, M::ALWAYS),
            flies: is(KindOfType::KINDOF_PROJECTILE) || is(KindOfType::KINDOF_AIRCRAFT),
            row: u32::MAX,
            ..Twin::default()
        }
    }
    fn frontOf(&self, look: u16) -> u16 {
        self.fronts.get(&look).copied().unwrap_or(look)
    }

    /// For a test: nobody sees it, though it is there.
    pub fn isHidden(&self, id: u32) -> bool {
        self.heard.hidden.contains(&id)
    }
    /// The row of a thing by its number, if it is there and has something to draw
    pub(crate) fn rowOfID(&self, id: ObjectID) -> Option<u32> {
        let place = self.places.get(usize::try_from(id.0).ok()?)?.checked_sub(1)?;
        Some(self.twins[place as usize].row).filter(|row| *row != u32::MAX)
    }
}

/// A front has the name on the screen of what it pretends to be, and is of the same side. All that have these two get one number for others, or the rarer one of two real ones would tell.
fn frontsOf(rules: &Rules) -> BTreeMap<u16, u16> {
    let seems = |it: &ThingTemplate| (it.m_defaultOwningSide.clone(), it.m_displayName.clone());
    let buildings = || rules.TheThingFactory.iter().map(|(_, it)| it).filter(|it| it.m_kindof.test(KindOfType::KINDOF_STRUCTURE));
    let isFront = |it: &ThingTemplate| it.m_kindof.test(KindOfType::KINDOF_FS_FAKE);
    let mut real: BTreeMap<_, Option<u16>> = buildings().filter(|it| isFront(it)).map(|it| (seems(it), None)).collect();
    for it in buildings().filter(|it| !isFront(it)) {
        if let Some(first) = real.get_mut(&seems(it)) {
            *first = Some(first.map_or(it.m_templateID, |first| first.min(it.m_templateID)))
        }
    }
    buildings().filter_map(|it| Some((it.m_templateID, (*real.get(&seems(it))?)?))).collect()
}
fn isOfTheMap(w: &W, it: Obj) -> bool {
    let list = w.the::<PlayerList>();
    let all =
        (0..list.getPlayerCount() as u8).filter(|player| w[list.getNthPlayer(*player)].m_isPlayableSide && !w[list.getNthPlayer(*player)].isPlayerObserver());
    Object::getPlayerIndex(w, it).is_none_or(|owner| all.into_iter().all(|player| list.getRelationship(player, owner) == Relationship::NEUTRAL))
}
/// What stands or drives on the ground has the ground for its height, though it hops on a slope.
fn heightOf(high: f32, flies: bool) -> f32 {
    if high.abs() < 2.0 || high < 15.0 && !flies { 0.0 } else { high }
}
pub(crate) fn halves(bits: u128) -> [u32; 4] {
    [0, 32, 64, 96].map(|shift| (bits >> shift) as u32)
}

fn rowOf(w: &W, it: Obj, twin: &mut Twin, passed: i32) -> Thing {
    let me = &w[it];
    let is = |status: ObjectStatusTypes| me.testStatus(status);
    let owner = Object::getPlayerIndex(w, it).unwrap_or(NOBODY);
    let disguise = me.m_stealth.map(|stealth| &w[stealth]).filter(|stealth| stealth.m_disguised);
    let isDead = me.isEffectivelyDead();
    let mark = |is: bool, mark: u16| if is { mark } else { 0 };
    let hides = is(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && !isDead && disguise.is_none();
    let isFound = is(ObjectStatusTypes::OBJECT_STATUS_DETECTED);
    let carried = me
        .m_containedBy
        .and_then(|holder| w[holder].m_contain)
        .map_or(0, |contain| if ContainModuleInterface::isEnclosingContainerFor(w, contain, it) { M::INSIDE } else { M::RIDES });
    let marks = twin.marks | mark(hides, if isFound { M::FOUND } else { M::HIDDEN }) | mark(isDead, M::DEAD) | mark(me.isDisabled(), M::OFF) | carried;

    let at = me.getPosition();
    let high = Object::getHeightAboveTerrain(w, it);
    let high = heightOf(high, twin.flies);
    let angle = me.getOrientation();
    let (mut speed, mut drift, mut climb) = (0.0, 0.0, 0.0);
    let mut went = [[0.0; 2]; 2];
    if let Some(last) = twin.last {
        let now = [(at.x - last.at[0]) / passed as f32, (at.y - last.at[1]) / passed as f32];
        // The middle one of three frames each way, or one push would send it off.
        let goes = [0, 1].map(|axis| middle(now[axis], last.went[0][axis], last.went[1][axis]));
        went = [now, last.went[0]];
        speed = (goes[0] * goes[0] + goes[1] * goes[1]).sqrt();
        drift = Coord2D { x: goes[0], y: goes[1] }.toAngle() - angle;
        climb = if high != 0.0 { (high - last.at[2]) / passed as f32 } else { 0.0 }
    }
    twin.last = Some(Last { at: [at.x, at.y, high], went });
    if speed < 1.0 / 64.0 {
        speed = 0.0
    }

    let body = Object::getActiveBody(w, it).map(|body| &w[body]).filter(|body| body.m_maxHealth > 0.0);
    let health = body.map_or(0.0, |body| {
        let part = body.m_currentHealth / body.m_maxHealth;
        if part < 0.0 {
            0.0
        } else if part > 1.0 {
            1.0
        } else {
            part
        }
    });
    let seems = me.m_modelCondition.0;
    let garrison = me.m_contain.filter(|contain| disguise.is_none() && ContainModuleInterface::isGarrisonable(w, *contain));
    let inside = me.m_contain.map_or(0, |contain| ContainModuleInterface::getContainCount(w, contain));
    // A house in which only hidden soldiers sit is nobody's for whoever does not know of them, and the condition of its model says that it is empty.
    let garrison = garrison.filter(|_| inside > 0);
    let apparent = garrison.and_then(|contain| {
        let players = &w.the::<PlayerList>().m_allies;
        let stranger = (0..players.len() as u8).find(|player| owner != NOBODY && !players[*player as usize].has(owner) && *player != owner)?;
        ContainModuleInterface::getApparentControllingPlayer(w, contain, stranger)
    });
    let knows = if garrison.is_some() { seems | 1 << ModelConditionFlagType::MODELCONDITION_GARRISONED.0 } else { seems };
    let weapon = me.getCurrentWeapon().map_or(0, |weapon| w[weapon].m_ammoInClip & 0xff);
    let percent = if is(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) { me.m_constructionPercent as i32 } else { 101 };
    let queue = twin.kind.production.and_then(|production| w[production].m_productionQueue.first());
    Thing {
        id: twin.id,
        marks,
        owner,
        look: twin.look,
        seemsLook: disguise.map_or(twin.seemsLook, |it| rules(w).thing(it.m_disguiseAsTemplate).m_templateID),
        seemsOwner: disguise.map(|it| u8::try_from(it.m_disguiseAsPlayerIndex).unwrap_or(NOBODY)).or(apparent).unwrap_or(owner),
        x: at.x,
        y: at.y,
        high,
        angle,
        turret: 0.0,
        pitch: 0.0,
        speed,
        drift,
        climb,
        health,
        built: percent.clamp(0, 101) as u8,
        level: me.m_experienceTracker.m_currentLevel.0 as u8,
        conditions: halves(knows),
        seemsConditions: halves(seems),
        task: me.m_ai.map_or(0, |ai| w[ai].m_stateMachine.m_currentState as u16),
        load: weapon as u16 | (inside as u16) << 8,
        progress: queue.map_or(0, |entry| 1 + entry.m_percentComplete as u16),
        holder: None,
        cells: [0; 2],
    }
}
