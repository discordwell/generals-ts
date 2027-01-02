//! What is seen of the game: nothing here changes it.

use crate::computers;
use crate::falls::Falls;
use computer::AISkirmishPlayerWar;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use players::VictoryConditions;
use std::collections::{BTreeMap, BTreeSet};
use std::fmt::Write as _;
use std::io::Write;
use world::{Idx, W, World};

/// So far from the middle of his base somebody is still at home.
const HOME: Real = 900.0;
/// So near to a gun something is guarded.
const GUARDED: Real = 250.0;

/// What of a player is counted
#[derive(Default)]
struct Has {
    infantry: usize,
    vehicles: usize,
    aircraft: usize,
    dozers: usize,
    trucks: usize,
    hackers: usize,
    /// Who can fight: of those above neither dozers nor trucks nor hackers
    army: usize,
    /// Of the army: at home, without an order, and who stands where he has stood a minute ago, at home and elsewhere
    home: usize,
    idle: usize,
    /// In a bunker, a transport, a tunnel, or the slave of a building or a mob
    inside: usize,
    /// In a team that is not complete yet
    making: usize,
    stillHome: usize,
    stillAway: usize,
    /// What the army has cost
    value: usize,
    buildings: usize,
    factories: usize,
    defences: usize,
    centers: usize,
    /// Oil, black markets, drop zones: what brings money by itself
    derricks: usize,
    markets: usize,
    zones: usize,
    superweapons: usize,
    unfinished: usize,
    /// Dollars a minute that come without supplies, and how much of it stands where no gun hits planes
    earns: usize,
    bare: usize,
}

pub struct Look<T: Write> {
    out: T,
    all: Vec<Idx<Player>>,
    /// Of whose teams everything is said
    whoseTeams: Option<u8>,
    pub isOver: bool,
    alive: Players,
    /// Who has hit whom since the last minute, in how many seconds
    hits: BTreeMap<(u8, u8), u32>,
    /// For who is out: who has hit him in his last two minutes
    lastHits: BTreeMap<(u8, u8), u32>,
    /// Each superweapon, and in which frame it is ready
    weapons: BTreeMap<ObjectID, u32>,
    /// Where everybody was a minute ago
    places: BTreeMap<ObjectID, (Real, Real)>,
    changes: BTreeMap<u8, (Option<u8>, u32)>,
    /// Which of his teams has been on which way of the map
    ways: BTreeSet<(u32, String)>,
}

impl<T: Write> Look<T> {
    pub fn new(w: &mut World, out: T, whoseTeams: Option<u8>) -> Self {
        let all = computers(w);
        let taking = all.iter().fold(Players::NONE, |sum, player| sum | Players::of(w[*player].m_playerIndex));
        w.the_mut::<VictoryConditions>().m_players = taking;
        // In a war that goes on from a state some are out already.
        let alive = Players(taking.0 & !w.the::<VictoryConditions>().m_isDefeated.0);
        let mut look = Look {
            out,
            all,
            whoseTeams,
            isOver: false,
            alive,
            hits: BTreeMap::new(),
            lastHits: BTreeMap::new(),
            weapons: BTreeMap::new(),
            places: BTreeMap::new(),
            changes: BTreeMap::new(),
            ways: BTreeSet::new(),
        };
        let mut text = format!("{{\"what\":\"game\",\"steps\":{},\"players\":[", w.steps());
        for (at, player) in look.all.clone().into_iter().enumerate() {
            let base = look.ask(w, |w| baseOf(w, player));
            let row = &w[player];
            let level = row.m_ai.map_or(0, |ai| w[ai].m_difficulty.0);
            let _ = write!(
                text,
                "{}{{\"player\":{},\"side\":\"{}\",\"level\":{level},\"place\":{},\"x\":{:.0},\"y\":{:.0}}}",
                if at > 0 { "," } else { "" },
                row.m_playerIndex,
                text::shown(&row.m_side),
                row.m_mpStartIndex + 1,
                base.x,
                base.y
            );
        }
        let oil = look.ask(w, |w| {
            let pays = |obj: &Obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_TECH_BUILDING) && computer::earns(w, w[*obj].m_template) > 0.0;
            allObjects(w).filter(pays).map(|obj| w[obj].getPosition()).map(|at| format!("{:.0},{:.0}", at.x, at.y)).collect::<Vec<_>>().join(",")
        });
        look.say(&format!("{text}],\"pays\":[{oil}]}}"));
        if let Some(player) = look.whoseTeams {
            let player = w.the::<PlayerList>().getNthPlayer(player);
            let lines = look.ask(w, |w| kindsOfTeams(w, player));
            look.say(&format!("{{\"what\":\"kinds\",\"teams\":[{}]}}", lines.join(",")))
        }
        look
    }
    pub fn say(&mut self, line: &str) {
        writeln!(self.out, "{line}").expect("the file can be written")
    }
    fn ask<R>(&self, w: &mut World, question: impl FnOnce(&W) -> R) -> R {
        w.ask(|w| question(w))
    }

    pub fn fell(&mut self, w: &mut World, falls: &mut Falls) {
        if let Some(line) = falls.frame(w, self.alive) {
            self.say(&line)
        }
    }
    /// After each frame
    pub fn frame(&mut self, w: &mut World) {
        let conditions = w.the::<VictoryConditions>();
        let (alive, isOver) = (Players(conditions.m_players.0 & !conditions.m_isDefeated.0), conditions.m_singleAllianceRemaining);
        for player in self.alive.iter().filter(|player| !alive.has(*player)) {
            let (frame, left) = (w.frame, alive.iter().count());
            let by = said(self.hits.iter().chain(&self.lastHits).filter(|((_, victim), _)| *victim == player).map(|((who, _), times)| (*who, *times)));
            self.say(&format!("{{\"what\":\"out\",\"frame\":{frame},\"player\":{player},\"left\":{left},\"by\":{by}}}"))
        }
        (self.alive, self.isOver) = (alive, isOver);
        if w.frame % w.steps() == 0 {
            self.second(w)
        }
    }
    fn second(&mut self, w: &mut World) {
        let (now, second) = (w.frame, w.steps());
        let mut lines = Vec::new();
        for player in self.all.clone() {
            let me = w[player].m_playerIndex;
            // Whom he is after
            let enemy = enemyOf(w, player);
            let before = self.changes.entry(me).or_insert((None, now));
            if before.0 != enemy {
                let since = (now - before.1) / second;
                let text = |enemy: Option<u8>| enemy.map_or("null".into(), |enemy| enemy.to_string());
                lines.push(format!("{{\"what\":\"enemy\",\"frame\":{now},\"player\":{me},\"is\":{},\"was\":{},\"for\":{since}}}", text(enemy), text(before.0)));
                *before = (enemy, now)
            }
            let (hits, weapons, ways) = self.ask(w, |w| (hittersOf(w, player, now - second), superweaponsOf(w, player), waysOf(w, player)));
            for (team, way, many) in ways {
                if self.ways.insert((team, way.clone())) {
                    lines.push(format!("{{\"what\":\"way\",\"frame\":{now},\"player\":{me},\"team\":{team},\"many\":{many},\"way\":\"{way}\"}}"))
                }
            }
            for who in hits.into_iter().filter(|who| *who != me) {
                *self.hits.entry((who, me)).or_default() += 1;
            }
            for (id, ready, reload, name) in weapons {
                let Some(before) = self.weapons.insert(id, ready) else {
                    lines.push(format!("{{\"what\":\"superweapon\",\"frame\":{now},\"player\":{me},\"name\":\"{name}\",\"ready\":{ready}}}"));
                    continue;
                };
                if before <= now && ready > before && ready + 2 * second >= now + reload {
                    let waited = (ready - reload).saturating_sub(before) / second;
                    let struck = warOf(w, player).filter(|war| war.m_struckFrame + 2 * second >= now && war.m_struckFrame > 0);
                    let enemy = struck.map(|war| war.m_struckWhom).or(enemy);
                    let on = enemy.map_or("null".into(), |enemy| enemy.to_string());
                    lines.push(format!("{{\"what\":\"strike\",\"frame\":{now},\"player\":{me},\"name\":\"{name}\",\"on\":{on},\"waited\":{waited}}}"))
                }
            }
        }
        lines.iter().for_each(|line| self.say(line))
    }

    fn living(&self, w: &World) -> Vec<Idx<Player>> {
        self.all.iter().copied().filter(|player| self.alive.has(w[*player].m_playerIndex)).collect()
    }
    /// How all of them stand, and where everything is
    pub fn minute(&mut self, w: &mut World, took: f64) {
        let (now, steps) = (w.frame, w.steps());
        let bases: Vec<(u8, Coord3D)> = self.all.clone().into_iter().map(|player| (w[player].m_playerIndex, self.ask(w, |w| baseOf(w, player)))).collect();
        let mut text = format!(
            "{{\"what\":\"minute\",\"frame\":{now},\"minute\":{:.2},\"took\":{took:.1},\"boxes\":{},\"players\":[",
            now as f64 / steps as f64 / 60.0,
            self.ask(w, suppliesOf)
        );
        let (mut isFirst, mut places) = (true, BTreeMap::new());
        for player in self.living(w) {
            let (me, enemy) = (w[player].m_playerIndex, enemyOf(w, player));
            let base = bases.iter().find(|it| it.0 == me).unwrap().1;
            let far = |other: u8| bases.iter().find(|it| it.0 == other).map_or(0.0, |it| distance(&it.1, &base));
            // How many live nearer than the one he is after
            let nearer = enemy.map_or(0, |enemy| self.alive.iter().filter(|other| *other != me && *other != enemy && far(*other) < far(enemy)).count());
            let (has, supplies, things, armies, centers) =
                self.ask(w, |w| (self.count(w, player, &base), suppliesNear(w, &base), thingsOf(w, player), armiesOf(w, player), centersOf(w, player)));
            things.iter().for_each(|it| {
                places.insert(it.id, (it.x, it.y));
            });
            // Who waits at home for an army to set out, what those are worth who stand there against him, of how many he does not know where they are, and how many squads look for them
            let (ready, danger, hidden, squads) = self.ask(w, |w| {
                let ai = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai));
                let ofAI = |ai: Idx<AISkirmishPlayer>| {
                    let squads = w[ai].m_war.m_search.len();
                    (AISkirmishPlayer::atHome(w, ai).len(), AISkirmishPlayer::dangerAtHome(w, ai), computer::hiddenFrom(w, player).len(), squads)
                };
                ai.map_or((0, 0.0, 0, 0), ofAI)
            });
            let hitBy = said(self.hits.iter().filter(|((_, victim), _)| *victim == me).map(|((who, _), times)| (*who, *times)));
            let row = &w[player];
            let score = &row.m_scoreKeeper;
            let sum = |of: &BTreeMap<u8, i32>| said(of.iter().filter(|(who, _)| **who != me).map(|(who, number)| (*who, *number as u32)));
            let _ = write!(
                text,
                "{}{{\"player\":{me},\"enemy\":{},\"far\":{:.0},\"nearer\":{nearer},\"money\":{},\"earned\":{},\"spent\":{},\"supplies\":{supplies},\"power\":[{},{}],\
                 \"infantry\":{},\"vehicles\":{},\"aircraft\":{},\"dozers\":{},\"trucks\":{},\"hackers\":{},\"army\":{},\"value\":{},\"home\":{},\"idle\":{},\"inside\":{},\"making\":{},\"stillHome\":{},\"stillAway\":{},\"ready\":{},\"danger\":{:.0},\"hidden\":{},\"squads\":{},\
                 \"buildings\":{},\"factories\":{},\"defences\":{},\"centers\":{},\"derricks\":{},\"markets\":{},\"zones\":{},\"superweapons\":{},\"unfinished\":{},\"earns\":{},\"bare\":{},\
                 \"built\":[{},{}],\"lost\":[{},{}],\"hitBy\":{hitBy},\"killedUnits\":{},\"killedBuildings\":{},\"armies\":[{}],\"centersAt\":[{}],\"things\":[{}]}}",
                if isFirst { "" } else { "," },
                enemy.map_or("null".into(), |enemy| enemy.to_string()),
                enemy.map_or(0.0, far),
                row.m_money.countMoney(),
                score.m_totalMoneyEarned,
                score.m_totalMoneySpent,
                row.m_energy.m_energyProduction,
                row.m_energy.m_energyConsumption,
                has.infantry,
                has.vehicles,
                has.aircraft,
                has.dozers,
                has.trucks,
                has.hackers,
                has.army,
                has.value,
                has.home,
                has.idle,
                has.inside,
                has.making,
                has.stillHome,
                has.stillAway,
                ready,
                danger,
                hidden,
                squads,
                has.buildings,
                has.factories,
                has.defences,
                has.centers,
                has.derricks,
                has.markets,
                has.zones,
                has.superweapons,
                has.unfinished,
                has.earns,
                has.bare,
                score.m_totalUnitsBuilt,
                score.m_totalBuildingsBuilt,
                score.m_totalUnitsLost,
                score.m_totalBuildingsLost,
                sum(&score.m_totalUnitsDestroyed),
                sum(&score.m_totalBuildingsDestroyed),
                armies.join(","),
                centers,
                things.iter().map(|it| format!("{},{:.0},{:.0}", it.isBuilding as u8, it.x, it.y)).collect::<Vec<_>>().join(",")
            );
            isFirst = false
        }
        self.say(&(text + "]}"));
        if let Some(player) = self.whoseTeams.filter(|player| self.alive.has(*player)) {
            let player = w.the::<PlayerList>().getNthPlayer(player);
            let lines = self.ask(w, |w| teamsOf(w, player));
            self.say(&format!("{{\"what\":\"teams\",\"frame\":{now},\"teams\":[{}]}}", lines.join(",")))
        }
        self.places = places;
        self.lastHits = std::mem::take(&mut self.hits);
        self.out.flush().expect("the file can be written")
    }
    /// By class, so that one sees which of them differ: a field more in one is no other game.
    pub fn sum(&mut self, w: &World) {
        let sums = w.sums().iter().map(|(class, sum)| format!("\"{class}\":\"{sum:016x}\"")).collect::<Vec<_>>().join(",");
        self.say(&format!("{{\"what\":\"sum\",\"frame\":{},\"sums\":{{{sums}}}}}", w.frame))
    }
    fn count(&self, w: &W, player: Idx<Player>, base: &Coord3D) -> Has {
        let mut has = Has::default();
        let guns: Vec<Coord3D> = Player::objects(w, player).filter(|obj| computer::isGunAgainstPlanes(w, *obj)).map(|obj| *w[obj].getPosition()).collect();
        for obj in Player::objects(w, player).filter(|obj| !w[*obj].isEffectivelyDead()) {
            let is = |kind: KindOfType| Object::isKindOf(w, obj, kind);
            let earns = computer::earns(w, w[obj].m_template) as usize;
            has.earns += earns;
            has.bare += if guns.iter().any(|gun| distance(gun, w[obj].getPosition()) < GUARDED) { 0 } else { earns };
            if is(KindOfType::KINDOF_STRUCTURE) {
                has.buildings += 1;
                has.factories += is(KindOfType::KINDOF_FS_FACTORY) as usize;
                has.defences += is(KindOfType::KINDOF_FS_BASE_DEFENSE) as usize;
                has.centers += is(KindOfType::KINDOF_FS_SUPPLY_CENTER) as usize;
                has.derricks += is(KindOfType::KINDOF_TECH_BUILDING) as usize;
                has.markets += is(KindOfType::KINDOF_FS_BLACK_MARKET) as usize;
                has.zones += is(KindOfType::KINDOF_FS_SUPPLY_DROPZONE) as usize;
                has.superweapons += is(KindOfType::KINDOF_FS_SUPERWEAPON) as usize;
                has.unfinished += w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) as usize;
                continue;
            }
            let Some(ai) = w[obj].m_ai else { continue };
            if is(KindOfType::KINDOF_PROJECTILE) || !(is(KindOfType::KINDOF_INFANTRY) || is(KindOfType::KINDOF_VEHICLE)) {
                continue;
            }
            let isDozer = is(KindOfType::KINDOF_DOZER);
            let isTruck = is(KindOfType::KINDOF_HARVESTER)
                && (!isDozer || (SupplyTruckInterface::isCurrentlyFerryingSupplies(w, ai) || SupplyTruckInterface::isForcedIntoWantingState(w, ai)));
            if is(KindOfType::KINDOF_MONEY_HACKER) {
                has.hackers += 1;
                continue;
            }
            if isDozer || isTruck {
                has.dozers += !isTruck as usize;
                has.trucks += isTruck as usize;
                continue;
            }
            has.infantry += is(KindOfType::KINDOF_INFANTRY) as usize;
            has.vehicles += (is(KindOfType::KINDOF_VEHICLE) && !is(KindOfType::KINDOF_AIRCRAFT)) as usize;
            has.aircraft += is(KindOfType::KINDOF_AIRCRAFT) as usize;
            has.army += 1;
            has.value += Object::getTemplate(w, obj).m_buildCost as usize;
            let pos = w[obj].getPosition();
            let isHome = distance(pos, base) < HOME;
            has.home += isHome as usize;
            if w[obj].m_containedBy.is_some() || SlavedUpdate_getSlaverID(w, obj) != ObjectID::INVALID_ID {
                has.inside += 1;
                continue;
            }
            has.making += w[obj].m_team.is_some_and(|team| !w[team].m_active) as usize;
            has.idle += AIInterface::isIdle(w, ai) as usize;
            let isStill = self.places.get(&w.getID(obj)).is_some_and(|(x, y)| (pos.x - x).abs() + (pos.y - y).abs() < 30.0);
            has.stillHome += (isStill && isHome) as usize;
            has.stillAway += (isStill && !isHome) as usize
        }
        has
    }
    pub fn end(&mut self, w: &mut World) -> String {
        let left: Vec<String> =
            self.alive.iter().map(|player| format!("{player} ({})", text::shown(&w[w.the::<PlayerList>().getNthPlayer(player)].m_side))).collect();
        let line = format!("{:.1} minutes: {} left: {}", w.frame as f64 / w.steps() as f64 / 60.0, left.len(), left.join(", "));
        self.say(&format!(
            "{{\"what\":\"end\",\"frame\":{},\"left\":[{}]}}",
            w.frame,
            self.alive.iter().map(|it| it.to_string()).collect::<Vec<_>>().join(",")
        ));
        self.out.flush().expect("the file can be written");
        line
    }
}

/// `{"3":12,"5":1}`
fn said(all: impl Iterator<Item = (u8, u32)>) -> String {
    let mut sums = BTreeMap::<u8, u32>::new();
    all.for_each(|(who, number)| *sums.entry(who).or_default() += number);
    format!("{{{}}}", sums.iter().map(|(who, number)| format!("\"{who}\":{number}")).collect::<Vec<_>>().join(","))
}
#[allow(clippy::disallowed_methods, reason = "only for the eye")]
fn distance(a: &Coord3D, b: &Coord3D) -> Real {
    let (dx, dy) = (a.x - b.x, a.y - b.y);
    (dx * dx + dy * dy).sqrt()
}
fn baseOf(w: &W, player: Idx<Player>) -> Coord3D {
    w[player].m_ai.map_or(Coord3D::default(), |ai| w[ai].m_baseCenter)
}
fn enemyOf(w: &World, player: Idx<Player>) -> Option<u8> {
    let ai = w.down::<AIPlayer, AISkirmishPlayer>(w[player].m_ai?)?;
    w[ai].m_currentEnemy.map(|enemy| w[enemy].m_playerIndex)
}
fn warOf(w: &World, player: Idx<Player>) -> Option<&War> {
    Some(&w[w.down::<AIPlayer, AISkirmishPlayer>(w[player].m_ai?)?].m_war)
}
/// Who looks for somebody of whom nobody knows where he is, as a line of JSON: of each squad whose it is, where it is and where it goes. Nothing when there are none.
pub fn squadsOf(w: &mut World) -> Option<String> {
    let (players, frame) = (computers(w), w.frame);
    let all: Vec<String> = w.ask(|w| {
        let squad = |player: Idx<Player>, squad: &Seekers| {
            let at = squad.m_soldiers.iter().find_map(|id| w.findObjectByID(*id)).map(|obj| *w[obj].getPosition())?;
            Some(format!("[{},{:.0},{:.0},{:.0},{:.0}]", w[player].m_playerIndex, at.x, at.y, squad.m_goal.x, squad.m_goal.y))
        };
        let ofPlayer = |player: &Idx<Player>| {
            computer::skirmishAI(w, *player).into_iter().flat_map(|ai| &w[ai].m_war.m_search).filter_map(|it| squad(*player, it)).collect::<Vec<_>>()
        };
        players.iter().flat_map(ofPlayer).collect()
    });
    (!all.is_empty()).then(|| format!("{{\"frame\":{frame},\"squads\":[{}]}}\n", all.join(",")))
}
/// His armies that are out: how many, against whom, and where the first of them is
fn armiesOf(w: &W, player: Idx<Player>) -> Vec<String> {
    let army = |army: &Army| {
        let all: Vec<Obj> = army.m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).collect();
        let at = all.first().map_or(Coord3D::default(), |obj| *w[*obj].getPosition());
        format!("[{},{},{:.0},{:.0}]", all.len(), if army.m_isHome { 0 } else { army.m_whom }, at.x, at.y)
    };
    let ai = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai));
    ai.map(|ai| w[ai].m_war.m_armies.iter().map(army).collect()).unwrap_or_default()
}
/// Whose things have hurt one of his since then
fn hittersOf(w: &W, player: Idx<Player>, since: u32) -> BTreeSet<u8> {
    let hitter = |obj: Obj| {
        let body = Object::getActiveBody(w, obj)?;
        let isNew = w[body].m_lastDamageTimestamp != u32::MAX && w[body].m_lastDamageTimestamp > since;
        let source = w.findObjectByID(w[body].m_lastDamageInfo.in_.m_sourceID).filter(|_| isNew)?;
        Object::getControllingPlayer(w, source).filter(|player| w[*player].m_isSkirmishAI).map(|player| w[player].m_playerIndex)
    };
    Player::objects(w, player).filter_map(hitter).collect()
}
/// His finished superweapons: which, when it is ready, how long it takes to be so again, and its name
fn superweaponsOf(w: &W, player: Idx<Player>) -> Vec<(ObjectID, u32, u32, String)> {
    let isOne =
        |obj: &Obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_FS_SUPERWEAPON) && !w[*obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
    let all = Player::objects(w, player).filter(isOne).filter_map(|obj| {
        let module = w[obj].m_behaviors.iter().find_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module))?;
        let reload = SpecialPowerModule::getSpecialPowerTemplate(w, module)?.m_reloadTime;
        Some((w.getID(obj), w[module].m_availableOnFrame, reload, text::shown(&Object::getTemplate(w, obj).m_nameString)))
    });
    all.collect()
}
/// What lies in the warehouses near his base, in boxes
fn suppliesNear(w: &W, base: &Coord3D) -> i32 {
    let boxes = |obj: Obj| economy::SupplyWarehouseDockUpdate::of(w, obj).map(|it| w[it].m_boxesStored);
    allObjects(w).filter(|obj| distance(w[*obj].getPosition(), base) < 1.5 * HOME).filter_map(boxes).sum()
}
/// Where he has places for supplies
fn centersOf(w: &W, player: Idx<Player>) -> String {
    let isOne = |obj: &Obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_FS_SUPPLY_CENTER) && !w[*obj].isEffectivelyDead();
    let at = |obj: Obj| format!("{:.0},{:.0}", w[obj].getPosition().x, w[obj].getPosition().y);
    Player::objects(w, player).filter(isOne).map(at).collect::<Vec<_>>().join(",")
}
/// What lies in all warehouses of the map
fn suppliesOf(w: &W) -> i32 {
    allObjects(w).filter_map(|obj| economy::SupplyWarehouseDockUpdate::of(w, obj)).map(|it| w[it].m_boxesStored).sum()
}
/// His teams who are on a way that the map has a name for, or go to where it begins: each by its number, the name and how many they are
fn waysOf(w: &W, player: Idx<Player>) -> Vec<(u32, String, usize)> {
    use AIStateType as S;
    let ways = &w.the::<ground::TerrainLogic>().m_waypoints;
    let own = format!("{}", w[player].m_mpStartIndex + 1);
    let mut all = BTreeMap::<(u32, String), usize>::new();
    for (obj, ai) in Player::objects(w, player).filter_map(|obj| Some((obj, w[obj].m_ai?))) {
        let Some(team) = w[obj].m_team else { continue };
        let state = w[ai].getCurrentStateID() as i32;
        let goal = &w[ai].m_requestedDestination;
        let isNamed = |way: &&ground::Waypoint| {
            let label = text::shown(&way.m_pathLabels[0]);
            !label.is_empty() && label.trim_start_matches(|c: char| !c.is_ascii_digit()) != own
        };
        let way = if [S::AI_FOLLOW_WAYPOINT_PATH_AS_TEAM.0, S::AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS.0].contains(&state) {
            ways.getWaypointByID(w[ai].m_currentWaypointID as i32).map(|at| (&ways.0[at], ""))
        } else if state == S::AI_MOVE_TO.0 {
            ways.0.iter().filter(isNamed).find(|way| distance(&way.m_location, goal) < 60.0).map(|way| (way, "to "))
        } else {
            None
        };
        if let Some((way, how)) = way {
            *all.entry((w[team].m_id, format!("{how}{}", text::shown(&way.m_pathLabels[0])))).or_default() += 1
        }
    }
    all.into_iter().map(|((team, way), many)| (team, way, many)).collect()
}
struct Thing {
    id: ObjectID,
    isBuilding: bool,
    x: Real,
    y: Real,
}
fn thingsOf(w: &W, player: Idx<Player>) -> Vec<Thing> {
    let isOne = |obj: &Obj| {
        let is = |kind: KindOfType| Object::isKindOf(w, *obj, kind);
        !w[*obj].isEffectivelyDead()
            && (is(KindOfType::KINDOF_STRUCTURE) || is(KindOfType::KINDOF_INFANTRY) || is(KindOfType::KINDOF_VEHICLE))
            && !is(KindOfType::KINDOF_PROJECTILE)
    };
    let thing = |obj: Obj| {
        let pos = w[obj].getPosition();
        Thing { id: w.getID(obj), isBuilding: Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE), x: pos.x, y: pos.y }
    };
    Player::objects(w, player).filter(isOne).map(thing).collect()
}
/// What his scripts can make: how many of which units, how urgent, how many such teams at a time, and by which scripts they live
fn kindsOfTeams(w: &W, player: Idx<Player>) -> Vec<String> {
    let kind = |proto: &Idx<TeamPrototype>| {
        let (name, info) = (text::shown(&w[*proto].m_name), &w[*proto].m_teamTemplate);
        let units =
            info.m_unitsInfo.iter().map(|it| format!("{}-{} {}", it.minUnits, it.maxUnits, text::shown(&it.unitThingName))).collect::<Vec<_>>().join(", ");
        let scripts = [
            &info.m_productionCondition,
            &info.m_scriptOnCreate,
            &info.m_scriptOnIdle,
            &info.m_scriptOnEnemySighted,
            &info.m_scriptOnUnitDestroyed,
            &info.m_scriptOnDestroyed,
        ];
        let scripts = scripts.into_iter().chain(&info.m_teamGenericScripts).map(|it| format!("\"{}\"", text::shown(it))).collect::<Vec<_>>().join(",");
        format!(
            "{{\"name\":\"{name}\",\"units\":\"{units}\",\"urgent\":{},\"most\":{},\"recruits\":{},\"reinforces\":{},\"scripts\":[{scripts}]}}",
            info.m_productionPriority, info.m_maxInstances, info.m_isAIRecruitable, info.m_automaticallyReinforce
        )
    };
    w[player].m_playerTeamPrototypes.iter().map(kind).collect()
}
/// A team with somebody in it: its name, how many, where the first of them stands, and in which states they are
fn teamsOf(w: &W, player: Idx<Player>) -> Vec<String> {
    let all = Player::teams(w, player).filter_map(|team| {
        let members: Vec<Obj> = Team::members(w, team).filter(|obj| w[*obj].m_ai.is_some() && !w[*obj].isEffectivelyDead()).collect();
        let pos = w[*members.first()?].getPosition();
        let states = said(members.iter().map(|obj| (w[w[*obj].m_ai.unwrap()].getCurrentStateID() as u8, 1)));
        let name = text::shown(&w[w[team].m_proto].m_name);
        let mut kinds = BTreeMap::<String, u32>::new();
        members.iter().for_each(|obj| *kinds.entry(text::shown(&Object::getTemplate(w, *obj).m_nameString)).or_default() += 1);
        let kinds = kinds.iter().map(|(kind, many)| format!("\"{kind}\":{many}")).collect::<Vec<_>>().join(",");
        let (active, many) = (w[team].m_active, members.len());
        Some(format!(
            "{{\"name\":\"{name}\",\"active\":{active},\"many\":{many},\"x\":{:.0},\"y\":{:.0},\"states\":{states},\"kinds\":{{{kinds}}}}}",
            pos.x, pos.y
        ))
    });
    // His buildings stand with them, as teams of nobody: all, those that are not finished, and the factories that make nothing.
    let isBuilding = |obj: &Obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_STRUCTURE) && !w[*obj].isEffectivelyDead();
    let isSite = |obj: &Obj| w[*obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
    let isIdle = |obj: &Obj| !isSite(obj) && economy::ProductionUpdate::of(w, *obj).is_some_and(|it| w[it].m_productionCount == 0);
    let group = |name: &str, is: &dyn Fn(&Obj) -> bool| {
        let mut kinds = BTreeMap::<String, u32>::new();
        let found: Vec<Obj> = Player::objects(w, player).filter(isBuilding).filter(|obj| is(obj)).collect();
        found.iter().for_each(|obj| *kinds.entry(text::shown(&Object::getTemplate(w, *obj).m_nameString)).or_default() += 1);
        let kinds = kinds.iter().map(|(kind, many)| format!("\"{kind}\":{many}")).collect::<Vec<_>>().join(",");
        format!("{{\"name\":\"({name})\",\"active\":true,\"many\":{},\"x\":0,\"y\":0,\"states\":{{}},\"kinds\":{{{kinds}}}}}", found.len())
    };
    let said = |name: &str, all: BTreeMap<String, u32>| {
        let kinds = all.iter().map(|(kind, many)| format!("\"{kind}\":{many}")).collect::<Vec<_>>().join(",");
        format!("{{\"name\":\"({name})\",\"active\":true,\"many\":{},\"x\":0,\"y\":0,\"states\":{{}},\"kinds\":{{{kinds}}}}}", all.values().sum::<u32>())
    };
    // What he has decided to build and does not have: who has money and builds nothing may wait for that. And where those sit who are inside of something.
    let (mut wanted, mut inside) = (BTreeMap::<String, u32>::new(), BTreeMap::<String, u32>::new());
    let list = w[player].m_pBuildList.iter().filter(|info| info.m_priorityBuild && info.isBuildable() && w.findObjectByID(info.m_objectID).is_none());
    list.for_each(|info| *wanted.entry(text::shown(&info.m_templateName)).or_default() += 1);
    let holders = Player::objects(w, player).filter(|obj| computer::isFighter(w, *obj)).filter_map(|obj| w[obj].m_containedBy);
    holders.for_each(|holder| *inside.entry(text::shown(&Object::getTemplate(w, holder).m_nameString)).or_default() += 1);
    let more =
        [group("buildings", &|_| true), group("not finished", &isSite), group("makes nothing", &isIdle), said("wanted", wanted), said("inside of", inside)];
    all.chain(more).collect()
}
