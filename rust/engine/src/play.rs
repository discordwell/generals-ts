//! A game under the client of the engine in TypeScript: that one starts the map, then this one has every frame, and says behind each what has become of whom (twins.rs).

use crate::handed::{Handed, HandedPlayer};
use crate::twins::Twins;
use enums::*;
use files::{Disk, FileSystem};
use ground::TerrainLogic;
use object::*;
use orders::{Argument, Message, Selections};
use players::{Side, VictoryConditions};
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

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
        let prepare = |w: &mut World| {
            w.the_mut::<TerrainLogic>().m_map.m_data = handed.heights;
            // The newest stands first in the list.
            handed.bridges.into_iter().rev().for_each(|bridge| ground::addBridge(w, bridge))
        };
        let mut w = saves::loadOn(&handed.game, Arc::new(rules), Order::Fast(1), handed.seed, threads, prepare)
            .unwrap_or_else(|e| panic!("the game that the page hands over: {}", e.0));
        w.put(Selections::new(handed.players.len()));
        putPlayers(&mut w, &handed.players, &handed.teams);
        let isPlaying = |(at, player): (usize, &HandedPlayer)| if player.takesPart { Players::of(at as u8) } else { Players::NONE };
        let victory = w.the_mut::<VictoryConditions>();
        victory.m_victoryConditions = handed.victoryConditions;
        victory.m_players = handed.players.iter().enumerate().map(isPlaying).fold(Players::NONE, |all, it| all | it);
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
