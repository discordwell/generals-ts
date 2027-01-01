//! A war seen from above, as `src/warmap` in the page reads it: first the ground, by its height and where water is, then each second where everybody stands, who has what, who has fallen and to whom, who has hit whom, and where a superweapon strikes.
//!
//! It knows everything and asks nobody whether he may know it: whoever sends it on says to whom, and how late. It only looks, so a game with it is the same as one without.

use enums::{KindOfType, ObjectID, ObjectStatusTypes, PathfindLayerEnum};
use ground::TerrainLogic;
use object::*;
use players::VictoryConditions;
use small::AutoDepositUpdate;
use std::collections::BTreeMap;
use world::{Idx, W, World};

pub const MARK: &[u8] = b"WARMAP 2\n";
/// So it counts the time, in frames of a second: how many steps the engine makes in one may change in the middle of a match.
const FRAMES: u32 = 30;
/// So much of what somebody has destroyed still counts a second later for the question who has beaten whom: half of it after 45 seconds. It is the one who was there at the end, and not the one who had struck most an hour before.
const KEEPS: f32 = 0.9847;
/// Less than this destroyed of late (a building counts five, a unit one), and nobody has beaten him: he has given up.
const LITTLE: f32 = 3.0;

/// Somebody who takes part
pub struct Who {
    pub player: Idx<Player>,
    /// By this one people know him: 1 to 64.
    pub number: u8,
    /// Empty for a computer, who is called after his army
    pub name: String,
}
#[derive(Clone, Copy)]
struct Dot {
    player: u8,
    /// 0 a building, 1 on foot, 2 on wheels or treads, 3 in the air. Of a hit: whose thing was hit
    kind: u8,
    x: u16,
    y: u16,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Fall {
    /// In which second. None: before anybody looked
    pub at: Option<u32>,
    /// None: nobody has beaten him.
    pub by: Option<u8>,
}
/// What one player has, and what has become of him
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Row {
    pub player: u8,
    /// Who can fight
    pub units: u32,
    /// Those without which one is out
    pub buildings: u32,
    /// Superweapons that can be fired now
    pub ready: u32,
    /// What his units have cost
    pub value: u32,
    /// What brings money without supplies: oil derricks and the like, black markets, drop zones, hackers
    pub sources: [u32; 4],
    /// All money that has come in
    pub earned: u32,
    /// What he has destroyed of others, and what others have of his: units and buildings
    pub kills: u32,
    pub losses: u32,
    pub fall: Option<Fall>,
}
impl Row {
    /// As the page reads them: `rowOf` in src/warmap/row.ts
    pub fn words(&self) -> [u32; ROW] {
        let Fall { at, by } = self.fall.unwrap_or(Fall { at: None, by: None });
        let [oil, markets, zones, hackers] = self.sources;
        [
            self.fall.is_none() as u32,
            self.units,
            self.buildings,
            self.ready,
            self.value,
            self.earned,
            self.kills,
            self.losses,
            at.map_or(0, |at| at + 1),
            by.map_or(0, |by| u32::from(by) + 1),
            oil,
            markets,
            zones,
            hackers,
        ]
    }
}
pub const ROW: usize = 14;

pub struct Warmap {
    pub all: Vec<Who>,
    /// Who was there a second ago
    before: BTreeMap<ObjectID, Dot>,
    /// By who has done it and to whom: how much he has destroyed in all, and of late
    harm: BTreeMap<(u8, u8), (i32, f32)>,
    falls: BTreeMap<u8, Fall>,
    strikes: Vec<Dot>,
    /// How all of them stood when somebody looked last
    pub rows: Vec<Row>,
}
impl Warmap {
    pub fn new(w: &World, all: Vec<Who>) -> Warmap {
        let mut war = Warmap { all, before: BTreeMap::new(), harm: BTreeMap::new(), falls: BTreeMap::new(), strikes: Vec::new(), rows: Vec::new() };
        // In a match that has run for a while already nobody knows any more who had struck of late: all counts.
        war.count(w);
        war.fall(w, None);
        war
    }

    /// The match stands at another moment now. Who was out then still is, and nobody knows more of it than what was seen here.
    pub fn goesOn(&mut self, w: &World) {
        let isOut = |player: u8| w.the::<VictoryConditions>().m_isDefeated.has(player) || w[w.the::<PlayerList>().getNthPlayer(player)].m_isPlayerDead;
        self.falls.retain(|player, _| isOut(*player));
        // What has not been destroyed yet counts no more.
        let late: BTreeMap<(u8, u8), f32> = std::mem::take(&mut self.harm).into_iter().map(|(whom, (_, late))| (whom, late)).collect();
        self.count(w);
        self.harm.iter_mut().for_each(|(whom, it)| it.1 = late.get(whom).copied().unwrap_or(it.1));
        self.fall(w, None);
        self.before.clear();
        self.strikes.clear()
    }

    /// The ground, with so many points on a side, and who takes part. It comes first, and anew for whoever begins in the middle.
    pub fn head(&self, w: &mut World, points: usize) -> Vec<u8> {
        let (head, ground) = w.ask(|w| {
            let size = TerrainLogic_getExtent(w).hi;
            let who = |Who { player, number, name }: &Who| {
                let (row, base) = (&w[*player], baseOf(w, *player));
                format!(
                    "{{\"player\":{},\"number\":{number},\"name\":{},\"side\":{},\"colour\":{},\"x\":{:.0},\"y\":{:.0}}}",
                    row.m_playerIndex,
                    quoted(name),
                    quoted(&text::shown(&row.m_side)),
                    row.m_color & 0xff_ffff,
                    base.0,
                    base.1
                )
            };
            let players = self.all.iter().map(who).collect::<Vec<_>>().join(",");
            let places = placesOf(w).iter().map(|(what, x, y)| format!("{{\"what\":\"{what}\",\"x\":{x:.0},\"y\":{y:.0}}}")).collect::<Vec<_>>().join(",");
            let head = format!(
                "{{\"steps\":{FRAMES},\"ground\":{points},\"width\":{:.0},\"height\":{:.0},\"players\":[{players}],\"places\":[{places}]}}",
                size.x, size.y
            );
            let mut ground = Vec::with_capacity(points * points * 2);
            for (row, column) in (0..points).flat_map(|row| (0..points).map(move |column| (row, column))) {
                let (x, y) = ((column as f32 + 0.5) * size.x / points as f32, (row as f32 + 0.5) * size.y / points as f32);
                let (height, water) = (TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND), TerrainLogic_isUnderwater(w, x, y));
                ground.push(height as u8);
                ground.push(water.map_or(0, |water| (water - height) as u8).clamp(water.is_some() as u8, 255))
            }
            (head, ground)
        });
        let mut out = MARK.to_vec();
        out.extend((head.len() as u32).to_le_bytes());
        out.extend(head.as_bytes());
        out.extend(ground);
        out
    }

    /// What was shown in a step: of all that only the superweapons count, whose, and where each will strike.
    pub fn heard<'a>(&mut self, shown: impl IntoIterator<Item = &'a (Audience, Seen)>) {
        let strike =
            |seen: &Seen| if let Seen::Launch { player, pos } = seen { Some(Dot { player: *player, kind: 0, x: pos.x as u16, y: pos.y as u16 }) } else { None };
        self.strikes.extend(shown.into_iter().filter_map(|(_, seen)| strike(seen)))
    }

    /// Call it once in a second of the match.
    pub fn second(&mut self, w: &mut World) -> Vec<u8> {
        let all: Vec<Idx<Player>> = self.all.iter().map(|it| it.player).collect();
        let since = w.frame.saturating_sub(w.steps());
        self.count(w);
        self.fall(w, Some(w.frame / w.steps()));
        // Nobody writes meanwhile, so the players can be counted side by side: with sixty-four armies it is some milliseconds of the match's own clock.
        let counted = w.ask_all(|w| w.ask_each(all.len(), |w, i| look(w, all[i], since)));
        let (now, rows, hits, gone) = w.ask(|w| {
            let (mut now, mut rows, mut hits) = (BTreeMap::new(), Vec::new(), Vec::new());
            for (own, row, by) in counted {
                now.extend(own);
                hits.extend(by);
                rows.push(Row { fall: self.falls.get(&row.player).copied(), ..row })
            }
            let isGone = |id: &ObjectID| w.findObjectByID(*id).is_none_or(|obj| w[obj].isEffectivelyDead());
            let gone: Vec<Dot> = self.before.iter().filter(|(id, _)| !now.contains_key(id) && isGone(id)).map(|(_, dot)| *dot).collect();
            (now, rows, hits, gone)
        });
        let frame = (u64::from(w.frame) * u64::from(FRAMES) / u64::from(w.steps())) as u32;
        let mut out = frame.to_le_bytes().to_vec();
        dots(&mut out, now.values());
        dots(&mut out, &gone);
        dots(&mut out, &hits);
        dots(&mut out, &std::mem::take(&mut self.strikes));
        out.extend((rows.len() as u32).to_le_bytes());
        for row in &rows {
            out.extend([u32::from(row.player)].into_iter().chain(row.words()).flat_map(u32::to_le_bytes))
        }
        (self.before, self.rows) = (now, rows);
        out
    }

    fn count(&mut self, w: &World) {
        let mut all = BTreeMap::<(u8, u8), i32>::new();
        for player in self.all.iter().map(|it| &w[it.player]) {
            let score = &player.m_scoreKeeper;
            for (destroyed, worth) in [(&score.m_totalBuildingsDestroyed, 5), (&score.m_totalUnitsDestroyed, 1)] {
                destroyed.iter().for_each(|(victim, many)| *all.entry((player.m_playerIndex, *victim)).or_default() += many * worth)
            }
        }
        for (whom, all) in all {
            let (before, late) = self.harm.get(&whom).copied().unwrap_or_default();
            self.harm.insert(whom, (all, late * KEEPS + (all - before) as f32));
        }
    }
    /// `now`: in which second. None: before anybody looked
    fn fall(&mut self, w: &World, now: Option<u32>) {
        let (victory, list) = (w.the::<VictoryConditions>(), w.the::<PlayerList>());
        for it in &self.all {
            let row = &w[it.player];
            let me = row.m_playerIndex;
            if !(victory.m_isDefeated.has(me) || row.m_isPlayerDead) || self.falls.contains_key(&me) {
                continue;
            }
            // Whoever has gone before him has not beaten him.
            let lives = |who: u8| !victory.m_isDefeated.has(who) && !self.falls.contains_key(&who);
            let by = self.harm.iter().filter(|((who, victim), (_, late))| *victim == me && *late >= LITTLE && list.isFoe(*who, me) && lives(*who));
            let most =
                by.fold(None, |most: Option<(u8, f32)>, ((who, _), (_, late))| if most.is_some_and(|it| it.1 >= *late) { most } else { Some((*who, *late)) });
            self.falls.insert(me, Fall { at: now, by: most.map(|it| it.0) });
        }
    }
}

/// What one of them has now: where each of it stands, how much it is, and who has hit some of it since then
fn look(w: &W, player: Idx<Player>, since: u32) -> (BTreeMap<ObjectID, Dot>, Row, Vec<Dot>) {
    let (me, score) = (w[player].m_playerIndex, &w[player].m_scoreKeeper);
    let others = |all: &BTreeMap<u8, i32>| all.iter().filter(|(whose, _)| **whose != me).map(|(_, many)| *many as u32).sum::<u32>();
    let mut row = Row {
        player: me,
        earned: score.m_totalMoneyEarned.max(0) as u32,
        kills: others(&score.m_totalUnitsDestroyed) + others(&score.m_totalBuildingsDestroyed),
        losses: (score.m_totalUnitsLost + score.m_totalBuildingsLost).max(0) as u32,
        ..Row::default()
    };
    let (mut dots, mut hits) = (BTreeMap::new(), Vec::new());
    for obj in Player::objects(w, player).filter(|obj| !w[*obj].isEffectivelyDead()) {
        let is = |kind: KindOfType| Object::isKindOf(w, obj, kind);
        let isBuilding = is(KindOfType::KINDOF_STRUCTURE);
        let kind = match () {
            _ if is(KindOfType::KINDOF_PROJECTILE) => continue,
            _ if isBuilding => 0,
            _ if is(KindOfType::KINDOF_INFANTRY) => 1,
            _ if is(KindOfType::KINDOF_AIRCRAFT) => 3,
            _ if is(KindOfType::KINDOF_VEHICLE) => 2,
            _ => continue,
        };
        let pos = w[obj].getPosition();
        let dot = Dot { player: me, kind, x: pos.x as u16, y: pos.y as u16 };
        dots.insert(w.getID(obj), dot);
        // As the list beside a match counts: who fights, and the buildings without which one is out (src/rust/match/tally.ts).
        row.buildings += u32::from(isBuilding && is(KindOfType::KINDOF_MP_COUNT_FOR_VICTORY));
        if !isBuilding && !is(KindOfType::KINDOF_DOZER) && !is(KindOfType::KINDOF_HARVESTER) {
            row.units += 1;
            row.value += Object::getTemplate(w, obj).m_buildCost as u32
        }
        row.ready += u32::from(is(KindOfType::KINDOF_FS_SUPERWEAPON) && isLoaded(w, obj));
        if !w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            let pays = [
                is(KindOfType::KINDOF_TECH_BUILDING) && w[obj].m_behaviors.iter().any(|module| w.down::<BehaviorModule, AutoDepositUpdate>(*module).is_some()),
                is(KindOfType::KINDOF_FS_BLACK_MARKET),
                is(KindOfType::KINDOF_FS_SUPPLY_DROPZONE),
                is(KindOfType::KINDOF_MONEY_HACKER),
            ];
            row.sources.iter_mut().zip(pays).for_each(|(many, pays)| *many += u32::from(pays))
        }
        hits.extend(hitterOf(w, obj, since).filter(|who| *who != me).map(|who| Dot { player: who, kind: me, ..dot }))
    }
    (dots, row, hits)
}
/// Whose thing has hurt this one since then
fn hitterOf(w: &W, obj: Obj, since: u32) -> Option<u8> {
    let body = Object::getActiveBody(w, obj)?;
    let isNew = w[body].m_lastDamageTimestamp != u32::MAX && w[body].m_lastDamageTimestamp > since;
    let source = w.findObjectByID(w[body].m_lastDamageInfo.in_.m_sourceID).filter(|_| isNew)?;
    Object::getControllingPlayer(w, source).map(|player| w[player].m_playerIndex)
}
fn isLoaded(w: &W, obj: Obj) -> bool {
    let module = w[obj].m_behaviors.iter().find_map(|module| w.down::<BehaviorModule, SpecialPowerModule>(*module));
    !w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && module.is_some_and(|module| SpecialPowerModule::isReady(w, module))
}
/// Where he has begun
fn baseOf(w: &W, player: Idx<Player>) -> (f32, f32) {
    let ways = &w.the::<TerrainLogic>().m_waypoints;
    let at = ways.getWaypointByName(format!("Player_{}_Start", w[player].m_mpStartIndex + 1).as_bytes());
    at.map_or((0.0, 0.0), |at| (ways.0[at].m_location.x, ways.0[at].m_location.y))
}
/// What people fight for and have a word for: bridges, and buildings of the map that help whoever has them
fn placesOf(w: &W) -> Vec<(&'static str, f32, f32)> {
    let bridges = w.the::<TerrainLogic>().m_bridges.iter().map(|it| ("bridge", (it.from.x + it.to.x) / 2.0, (it.from.y + it.to.y) / 2.0));
    let objects = &w.the::<GameLogic>().objects;
    let tech = objects.iter().filter(|obj| Object::isKindOf(w, **obj, KindOfType::KINDOF_TECH_BUILDING)).map(|obj| {
        let pos = w[*obj].getPosition();
        ("tech", pos.x, pos.y)
    });
    bridges.chain(tech).collect()
}
/// As JSON
fn quoted(text: &str) -> String {
    let sign = |it: char| match it {
        '"' | '\\' => format!("\\{it}"),
        it if it.is_control() => String::new(),
        it => it.into(),
    };
    format!("\"{}\"", text.chars().map(sign).collect::<String>())
}
fn dots<'a>(out: &mut Vec<u8>, all: impl IntoIterator<Item = &'a Dot, IntoIter: ExactSizeIterator>) {
    let all = all.into_iter();
    out.extend((all.len() as u32).to_le_bytes());
    all.for_each(|it| {
        out.extend([it.player, it.kind]);
        out.extend([it.x, it.y].into_iter().flat_map(u16::to_le_bytes))
    })
}
