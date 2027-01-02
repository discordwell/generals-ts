//! A match written down second by second: who stands where, how whole, in what, who hurts whom and who falls by whom. The lines are those of judge/watch.ts, which writes them of a recording of people, so what is counted of people can be
//! counted of a computer player, by the same program. Here nobody sees shots and orders: a shot is one that has hurt somebody. Frames are 30 to a second, whatever number of steps the game has.

use computer::Manner;
use enums::*;
use ground::TerrainLogic;
use math::trig::Sqrt;
use object::*;
use players::VictoryConditions;
use std::collections::BTreeMap;
use std::fmt::Write;
use world::{W, World};

/// Whoever was hurt so many seconds ago and is not there any more has died of it.
const SINCE_THE_LAST_HIT: u32 = 5;
const KINDS: [(KindOfType, &str); 28] = {
    use KindOfType as K;
    [
        (K::KINDOF_STRUCTURE, "structure"),
        (K::KINDOF_INFANTRY, "infantry"),
        (K::KINDOF_VEHICLE, "vehicle"),
        (K::KINDOF_AIRCRAFT, "aircraft"),
        (K::KINDOF_DOZER, "dozer"),
        (K::KINDOF_HARVESTER, "harvester"),
        (K::KINDOF_TRANSPORT, "transport"),
        (K::KINDOF_HERO, "hero"),
        (K::KINDOF_DRONE, "drone"),
        (K::KINDOF_MONEY_HACKER, "hacker"),
        (K::KINDOF_COMMANDCENTER, "command"),
        (K::KINDOF_FS_SUPPLY_CENTER, "centre"),
        (K::KINDOF_FS_POWER, "power"),
        (K::KINDOF_FS_BARRACKS, "barracks"),
        (K::KINDOF_FS_WARFACTORY, "warfactory"),
        (K::KINDOF_FS_AIRFIELD, "airfield"),
        (K::KINDOF_FS_BASE_DEFENSE, "defence"),
        (K::KINDOF_FS_SUPERWEAPON, "super"),
        (K::KINDOF_FS_STRATEGY_CENTER, "strategy"),
        (K::KINDOF_FS_SUPPLY_DROPZONE, "drop"),
        (K::KINDOF_FS_BLACK_MARKET, "market"),
        (K::KINDOF_FS_INTERNET_CENTER, "net"),
        (K::KINDOF_FS_FAKE, "fake"),
        (K::KINDOF_REBUILD_HOLE, "hole"),
        (K::KINDOF_TECH_BUILDING, "tech"),
        (K::KINDOF_SUPPLY_SOURCE, "supply"),
        (K::KINDOF_SPAWNS_ARE_THE_WEAPONS, "spawns"),
        (K::KINDOF_MINE, "mine"),
    ]
};

#[derive(Clone, Copy, PartialEq)]
struct Seen {
    army: i32,
    x: i32,
    y: i32,
    health: i32,
    inside: i32,
    rank: i32,
    isHalf: bool,
}
/// When somebody was hurt last, by what, and by whose
type Hurt = (u32, ObjectID, i32);

pub struct Played {
    out: String,
    armies: Players,
    kinds: BTreeMap<String, usize>,
    known: BTreeMap<ObjectID, (Seen, Hurt)>,
    earned: Vec<i32>,
    isOut: Players,
    lines: String,
}
/// Of each list in square brackets
fn listed(all: &[String]) -> String {
    format!("[{}]", all.join(","))
}
impl Played {
    pub fn new(out: &str, w: &mut World) -> Played {
        let armies = w.the::<VictoryConditions>().m_players;
        let mut played = Played {
            out: out.into(),
            armies,
            kinds: BTreeMap::new(),
            known: BTreeMap::new(),
            earned: vec![0; armies.iter().count()],
            isOut: Players::default(),
            lines: String::new(),
        };
        let land = w.the::<TerrainLogic>().getExtent();
        let all: Vec<String> = w.ask(|w| {
            let rows = w.the::<PlayerList>();
            let row = |(i, index): (usize, u8)| {
                let player = &w[rows.getNthPlayer(index)];
                let friends: Vec<String> = armies
                    .iter()
                    .enumerate()
                    .filter(|(j, it)| *j != i && rows.getRelationship(index, *it) == Relationship::ALLIES)
                    .map(|(j, _)| j.to_string())
                    .collect();
                // Brutal stands where a person stands in a recording: it is the one about whom one asks.
                let level = player.m_ai.map_or(-1, |ai| w[ai].m_difficulty.0);
                let ai = player.m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai));
                let isBrutal = level == GameDifficulty::DIFFICULTY_BRUTAL.0 && ai.is_some_and(|ai| w[ai].m_brutal.m_manner == Manner::Brutal as u8);
                format!(
                    "{{\"army\":{i},\"side\":\"{}\",\"person\":{},\"cash\":{},\"level\":{level},\"allies\":{}}}",
                    text::shown(&player.m_side),
                    isBrutal,
                    player.m_money.countMoney(),
                    listed(&friends)
                )
            };
            armies.iter().enumerate().map(row).collect()
        });
        let _ = writeln!(
            played.lines,
            "{{\"e\":\"start\",\"armies\":{},\"land\":[{:.0},{:.0},{:.0},{:.0}]}}",
            listed(&all),
            land.lo.x,
            land.lo.y,
            land.hi.x,
            land.hi.y
        );
        played
    }
    /// After each frame
    pub fn frame(&mut self, w: &mut World) {
        let (now, second) = (w.frame, w.steps());
        let armies = self.armies;
        let known = &mut self.known;
        w.ask(|w| {
            for (id, (_, hurt)) in known.iter_mut() {
                let Some(body) = w.findObjectByID(*id).and_then(|obj| Object::getActiveBody(w, obj)) else { continue };
                let (when, by) = (w[body].m_lastDamageTimestamp, &w[body].m_lastDamageInfo.in_);
                if when != u32::MAX && when > hurt.0 {
                    let owner =
                        w.findObjectByID(by.m_sourceID).and_then(|source| Object::getPlayerIndex(w, source)).or_else(|| by.m_sourcePlayerMask.iter().next());
                    *hurt = (when, by.m_sourceID, owner.map_or(-1, |owner| numberOf(armies, owner)))
                }
            }
        });
        if now.is_multiple_of(second) || now == 1 {
            self.look(w)
        }
    }
    fn look(&mut self, w: &mut World) {
        let (now, second) = (w.frame, w.steps());
        let f = (now * 30 / second).max(1);
        let (armies, kinds, known, lines) = (self.armies, &mut self.kinds, &mut self.known, &mut self.lines);
        let (mut moved, mut fires, mut hits) = (Vec::new(), Vec::new(), Vec::new());
        w.ask(|w| {
            let mut there = BTreeMap::new();
            for obj in allObjects(w) {
                let (id, army) = (w.getID(obj), Object::getPlayerIndex(w, obj).map_or(-1, |index| numberOf(armies, index)));
                let is = |kind: KindOfType| Object::isKindOf(w, obj, kind);
                let before = known.get(&id).copied();
                if before.is_none()
                    && (is(KindOfType::KINDOF_PROJECTILE) || army < 0 && !is(KindOfType::KINDOF_TECH_BUILDING) && !is(KindOfType::KINDOF_SUPPLY_SOURCE))
                    || w[obj].isEffectivelyDead()
                {
                    continue;
                }
                let (at, body) = (w[obj].getPosition(), Object::getActiveBody(w, obj));
                let health = body.map_or(100, |body| (w[body].m_currentHealth / w[body].m_maxHealth * 100.0).ceil() as i32);
                let seen = Seen {
                    army,
                    x: at.x as i32,
                    y: at.y as i32,
                    health,
                    inside: w[obj].m_containedBy.map_or(0, |it| w.getID(it).0),
                    rank: w[obj].m_experienceTracker.m_currentLevel.0,
                    isHalf: w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION),
                };
                let (mut told, hurt) = match before {
                    Some((before, hurt)) => {
                        if before.army != army {
                            let _ = writeln!(lines, "{{\"e\":\"own\",\"f\":{f},\"id\":{},\"was\":{},\"army\":{army}}}", id.0, before.army);
                        }
                        if before.isHalf && !seen.isHalf {
                            let _ = writeln!(lines, "{{\"e\":\"done\",\"f\":{f},\"id\":{}}}", id.0);
                        }
                        if before.health > health && hurt.1 != ObjectID::INVALID_ID && hurt.0 + 2 * second > now {
                            hits.push(format!("[{},{},{}]", hurt.1.0, id.0, (before.health - health) * 10));
                            if let Some(source) = w.findObjectByID(hurt.1) {
                                let from = w[source].getPosition();
                                fires.push(format!(
                                    "[{},{},1,{:.0}]",
                                    hurt.1.0,
                                    id.0,
                                    Sqrt((from.x - at.x) * (from.x - at.x) + (from.y - at.y) * (from.y - at.y))
                                ))
                            }
                        }
                        (before, hurt)
                    }
                    None => {
                        let kind = kindOf(w, obj, f, kinds, lines);
                        let half = if seen.isHalf { ",\"half\":1" } else { "" };
                        let _ =
                            writeln!(lines, "{{\"e\":\"new\",\"f\":{f},\"id\":{},\"k\":{kind},\"army\":{army},\"by\":{}{half}}}", id.0, w[obj].m_producerID.0);
                        (Seen { x: i32::MIN / 2, ..seen }, (0, ObjectID::INVALID_ID, -1))
                    }
                };
                let isNear = (told.x - seen.x).abs() < 4 && (told.y - seen.y).abs() < 4;
                if !isNear || (told.health, told.inside, told.rank) != (health, seen.inside, seen.rank) {
                    moved.push(format!("[{},{},{},{health},{},0,{}]", id.0, seen.x, seen.y, seen.inside, seen.rank));
                    told = seen
                }
                there.insert(id, (Seen { x: told.x, y: told.y, ..seen }, hurt));
            }
            let gone: Vec<String> = known
                .iter()
                .filter(|(id, _)| !there.contains_key(id))
                .map(|(id, (_, hurt))| (id, hurt))
                .map(|(id, hurt)| {
                    let isSold = w.findObjectByID(*id).is_some_and(|obj| w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD));
                    if hurt.0 != 0 && hurt.0 + SINCE_THE_LAST_HIT * second >= now && !isSold {
                        let _ = writeln!(lines, "{{\"e\":\"kill\",\"f\":{f},\"id\":{},\"by\":{},\"army\":{}}}", id.0, hurt.1.0, hurt.2);
                    }
                    id.0.to_string()
                })
                .collect();
            *known = there;
            for (word, all) in [("s", &moved), ("fire", &fires), ("hit", &hits)] {
                if !all.is_empty() {
                    let _ = writeln!(lines, "{{\"e\":\"{word}\",\"f\":{f},\"d\":{}}}", listed(all));
                }
            }
            if !gone.is_empty() {
                let _ = writeln!(lines, "{{\"e\":\"gone\",\"f\":{f},\"n\":{}}}", listed(&gone));
            }
        });
        let isMinute = now.is_multiple_of(60 * second);
        if now.is_multiple_of(5 * second) {
            let earned = &mut self.earned;
            let (mut cash, mut rows) = (Vec::new(), Vec::new());
            for (i, index) in armies.iter().enumerate() {
                let player = &w[w.the::<PlayerList>().getNthPlayer(index)];
                cash.push(format!("[{},{},{}]", player.m_money.countMoney(), player.m_energy.getProduction(now), player.m_energy.getConsumption()));
                if isMinute {
                    let all = player.m_scoreKeeper.m_totalMoneyEarned;
                    rows.push(format!("{{\"from\":{{\"all\":{}}}}}", all - std::mem::replace(&mut earned[i], all)))
                }
            }
            let _ = writeln!(self.lines, "{{\"e\":\"cash\",\"f\":{f},\"rows\":{}}}", listed(&cash));
            if isMinute {
                let _ = writeln!(self.lines, "{{\"e\":\"min\",\"f\":{f},\"minute\":{},\"rows\":{}}}", now / second / 60, listed(&rows));
            }
        }
        let beaten = w.the::<VictoryConditions>().m_isDefeated;
        for (i, _) in armies.iter().enumerate().filter(|(_, index)| beaten.has(*index) && !self.isOut.has(*index)) {
            let _ = writeln!(self.lines, "{{\"e\":\"out\",\"f\":{f},\"army\":{i}}}");
        }
        self.isOut = beaten
    }
    pub fn end(&self) -> std::result::Result<(), String> {
        std::fs::write(&self.out, &self.lines).map_err(|error| error.to_string())
    }
}
/// Which of those who play, from 0
fn numberOf(armies: Players, index: u8) -> i32 {
    if armies.has(index) { armies.iter().take_while(|it| *it != index).count() as i32 } else { -1 }
}
/// The number of this sort of thing in the file. The first time it says what it is.
fn kindOf(w: &W, obj: Obj, f: u32, kinds: &mut BTreeMap<String, usize>, lines: &mut String) -> usize {
    let template = Object::getTemplate(w, obj);
    let name = text::shown(&template.m_nameString).to_string();
    if let Some(number) = kinds.get(&name) {
        return *number;
    }
    let number = kinds.len();
    let slots = [WeaponSlotType::PRIMARY_WEAPON, WeaponSlotType::SECONDARY_WEAPON, WeaponSlotType::TERTIARY_WEAPON].into_iter();
    let ranges =
        slots.filter_map(|slot| w[obj].m_weaponSet.getWeaponInWeaponSlot(slot)).map(|weapon| rules(w).TheWeaponStore[w[weapon].m_template].m_attackRange);
    let reach = ranges.fold(0.0, |most: f32, it| if it > most { it } else { most });
    let seats =
        w[obj].m_contain.filter(|_| !Object::isKindOf(w, obj, KindOfType::KINDOF_STRUCTURE)).map_or(0, |it| ContainModuleInterface::getContainMax(w, it));
    let is: Vec<String> = KINDS.iter().filter(|(kind, _)| Object::isKindOf(w, obj, *kind)).map(|(_, word)| format!("\"{word}\"")).collect();
    let _ = writeln!(
        lines,
        "{{\"e\":\"kind\",\"f\":{f},\"n\":{number},\"name\":\"{name}\",\"price\":{},\"seats\":{seats},\"reach\":{reach:.0},\"air\":0,\"is\":{}}}",
        template.m_buildCost,
        listed(&is)
    );
    kinds.insert(name, number);
    number
}
