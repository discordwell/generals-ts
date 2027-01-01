//! A game under the client of the engine in TypeScript: that one starts the map, then this one has every frame, and says behind each what has become of whom (twins.rs).

use crate::handed::{Handed, HandedPlayer};
use crate::twins::Twins;
use enums::*;
use files::{Disk, FileSystem};
use logic::{Ground, MapExtent};
use math::basetype::{Coord3D, Region3D, fast_float_floor};
use math::real::toInt;
use object::*;
use orders::{Argument, Message, Selections};
use partition::PartitionManager;
use players::{Side, VictoryConditions};
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

const MAP_HEIGHT_SCALE: Real = 0.625;

pub struct Play {
    world: World,
    twins: Twins,
    /// For the page, until the next frame
    rows: Vec<u32>,
}

impl Play {
    pub fn begin(folders: &[Arc<dyn Disk>; 2], handed: &[u8], threads: usize) -> Play {
        let handed = Handed::read(handed);
        let mut files = FileSystem::default();
        files.mount(b"", folders[0].clone());
        files.mount(b"C:\\Generals\\", folders[1].clone());
        files.init(b"C:\\Generals\\");
        let mut rules = Rules::load(&Arc::new(files)).unwrap_or_else(|e| panic!("{e}"));
        for text in handed.rulesOfMap {
            rules.loadMapText(b"map.ini", text).unwrap_or_else(|e| panic!("{e}"))
        }
        let rules = rules.finish(30);
        let threads = Arc::new(Threads::new(threads));
        let mut w = saves::load(&handed.game, Arc::new(rules), Order::Fast(1), handed.seed, threads)
            .unwrap_or_else(|e| panic!("the game that the page hands over: {}", e.0));
        // The map without its border
        let [across, up] = [0, 1].map(|i| (handed.size[i] - 2 * handed.size[2]) as Real * 10.0);
        let z = |height: Option<&u8>| *height.unwrap_or(&0) as Real * MAP_HEIGHT_SCALE;
        let (lowest, highest) = (z(handed.heights.iter().min()), z(handed.heights.iter().max()));
        let map = Region3D { lo: Coord3D { z: lowest, ..Default::default() }, hi: Coord3D { x: across, y: up, z: highest } };
        w.put(PartitionManager::new(map, w.rules::<Rules>().TheGlobalData.m_partitionCellSize, false));
        // Who is inside of somebody stands nowhere.
        let objects: Vec<Obj> = w.all::<Object>().filter(|it| w[*it].m_containedBy.is_none()).collect();
        for object in objects {
            w.now(object, |w| PartitionManager_registerObject(w, object))
        }
        w.put(Ground(groundOf(handed.size, handed.heights)));
        w.put(MapExtent(map));
        w.put(Selections::new(handed.players.len()));
        putPlayers(&mut w, &handed.players, &handed.teams);
        let isPlaying = |(at, player): (usize, &HandedPlayer)| if player.takesPart { Players::of(at as u8) } else { Players::NONE };
        let victory = w.the_mut::<VictoryConditions>();
        victory.m_victoryConditions = handed.victoryConditions;
        victory.m_players = handed.players.iter().enumerate().map(isPlaying).fold(Players::NONE, |all, it| all | it);
        Pathfinder_newMap(&mut w);
        let mut twins = Twins::default();
        logic::settle(&mut w);
        twins.begin(&w);
        let mut play = Play { world: w, twins, rows: Vec::new() };
        play.rows = play.twins.names(&play.world);
        play
    }

    /// `orders`: for each its kind, its player, how many arguments it has, and these with four words each.
    pub fn frame(&mut self, orders: &[u8]) {
        let words: Vec<u32> = orders.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
        let mut rest = &words[..];
        while let [kind, player, count, behind @ ..] = rest {
            let (arguments, next) = behind.split_at(*count as usize * 4);
            let arguments = arguments.as_chunks::<4>().0.iter().map(|it| Argument(*it)).collect();
            orders::dispatch(&mut self.world, &Message { kind: GameMessage_Type(*kind as i32), player: *player as u8, arguments });
            rest = next
        }
        logic::update(&mut self.world);
        self.rows.clear();
        self.twins.write(&mut self.world, &mut self.rows)
    }

    /// What the page reads: see twins.rs.
    pub fn rows(&self) -> &[u32] {
        &self.rows
    }

    /// For a test, in the place of the rows: of all that is there the number, the template, the matrix and the health.
    pub fn look(&mut self) {
        self.rows.clear();
        self.twins.look(&self.world, &mut self.rows)
    }

    /// The whole state in one number, for whoever compares.
    pub fn sum(&self) -> u64 {
        self.world.sums().iter().fold(0, |sum: u64, (_, it)| sum.rotate_left(7) ^ it)
    }
}

/// The players and teams that `saves::load` has made go, all but the teams in which somebody is.
fn putPlayers(w: &mut World, all: &[HandedPlayer], teams: &[(u32, u32)]) {
    for player in w.the::<PlayerList>().m_players.clone() {
        w[player].m_defaultTeam.into_iter().for_each(|team| w.give_back(team));
        w.give_back(player)
    }
    let loaded: Vec<Idx<Team>> = w.all().collect();
    let rules = w.rules::<Rules>();
    let key = |name: &AsciiString| rules.TheNameKeyGenerator.findKey(name);
    let side = |it: &HandedPlayer| Side {
        name: it.name.clone(),
        template: key(&it.template).map_or(PlayerTemplateRef::NONE, |key| rules.ThePlayerTemplateStore.find(key)),
        playerType: PlayerType(it.playerType),
        isSkirmishAI: it.isSkirmishAI,
        color: it.color,
        nightColor: it.nightColor,
        mpStartIndex: it.mpStartIndex,
        ..Default::default()
    };
    let sides: Vec<Side> = all.iter().map(side).collect();
    let sciences = |names: &[AsciiString]| names.iter().filter_map(key).map(|key| ScienceType(key.0)).collect::<Vec<_>>();
    let sciences: Vec<[Vec<ScienceType>; 3]> =
        all.iter().map(|it| [&it.sciences, &it.sciencesDisabled, &it.sciencesHidden].map(|names| sciences(names))).collect();
    players::newGame(w, &sides);

    for (at, (it, sciences)) in all.iter().zip(sciences).enumerate() {
        for (that, relationship) in it.relationships.iter().enumerate() {
            w.the_mut::<PlayerList>().setPlayerRelationship(at as u8, that as u8, Relationship(*relationship))
        }
        let player = w.the::<PlayerList>().getNthPlayer(at as u8);
        let own = w[player].m_defaultTeam.expect("newGame gives him one");
        match loaded.iter().find(|team| w[**team].m_id == it.team) {
            Some(team) => {
                w.give_back(own);
                w[player].m_defaultTeam = Some(*team)
            }
            None => w[own].m_id = it.team,
        }
        let player = &mut w[player];
        player.m_money.m_money = it.money;
        player.m_isPlayerDead = it.isDead;
        [player.m_sciences, player.m_sciencesDisabled, player.m_sciencesHidden] = sciences;
        [player.m_rankLevel, player.m_skillPoints, player.m_sciencePurchasePoints, player.m_levelUp, player.m_levelDown] = it.rank;
        player.m_upgradesCompleted = it.upgradesCompleted;
        (player.m_radarCount, player.m_disableProofRadarCount, player.m_radarDisabled) = (it.radar[0], it.radar[1], it.radar[2] != 0)
    }
    for team in loaded {
        if let Some((_, player)) = teams.iter().find(|(id, _)| *id == w[team].m_id) {
            w[team].m_player = *player as u8
        }
    }
    players::settleTeams(w)
}

/// BaseHeightMapRenderObjClass::getHeightMapHeight, until there is a crate for the ground: no bridges yet.
pub fn groundOf([width, height, border]: [i32; 3], data: Vec<u8>) -> Box<dyn Fn(Real, Real) -> Real + Send + Sync> {
    const MAP_XY_FACTOR_INV: Real = 0.1;
    Box::new(move |x, y| {
        let (xdiv, ydiv) = (x * MAP_XY_FACTOR_INV, y * MAP_XY_FACTOR_INV);
        let (ixf, iyf) = (fast_float_floor(xdiv), fast_float_floor(ydiv));
        let (fx, fy) = (xdiv - ixf, ydiv - iyf);
        let (ix, iy) = (toInt(ixf) + border, toInt(iyf) + border);
        let at = |x: i32, y: i32| data[(x + y * width) as usize] as Real;
        if ix > width - 3 || iy > height - 3 || iy < 1 || ix < 1 {
            // getClipHeight
            return at(ix.clamp(0, width - 1), iy.clamp(0, height - 1)) * MAP_HEIGHT_SCALE;
        }
        let (p0, p2) = (at(ix, iy), at(ix + 1, iy + 1));
        if fy > fx {
            let p3 = at(ix, iy + 1);
            (p3 + (1.0 - fy) * (p0 - p3) + fx * (p2 - p3)) * MAP_HEIGHT_SCALE
        } else {
            let p1 = at(ix + 1, iy);
            (p1 + fy * (p2 - p1) + (1.0 - fx) * (p0 - p1)) * MAP_HEIGHT_SCALE
        }
    })
}
