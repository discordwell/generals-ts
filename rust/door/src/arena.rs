//! A small flat field with the real engine on it: what comes of a fight by all its rules. It is what `player::Trial` is held against, and for whoever has the time for it: some milliseconds for twenty a side. It is made of what a player
//! says of the fighters, and of no world that is played.

use enums::GameMessage_Type as Type;
use files::FileSystem;
use ground::{TerrainLogic, WorldHeightMap};
use math::basetype::Coord3D;
use object::*;
use orders::{Argument, Message};
use partition::PartitionManager;
use player::Fighter;
use players::Side;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

/// Cells of the field each way, of 10 units, and its height
const CELLS: i32 = 120;
const LEVEL: u8 = 32;

pub struct Arena {
    pub world: World,
    empty: Vec<u8>,
    /// Of each look the template
    templates: Vec<ThingTemplateRef>,
}
impl Arena {
    pub fn new(files: &Arc<FileSystem>, steps: u32) -> std::result::Result<Arena, String> {
        let mut rules = Rules::load(files).map_err(|error| error.to_string())?;
        rules.repairFiles(REPAIRS);
        let rules = Arc::new(rules.finish(steps));
        let mut w = logic::begin(Order::Fast(1), 1, rules.clone(), 3, Arc::new(Threads::new(1)));
        logic::newMap(&mut w, TerrainLogic::new(WorldHeightMap::of(CELLS, CELLS, 0, vec![LEVEL; (CELLS * CELLS) as usize])));
        paths::newMap(&mut w);
        orders::fill();
        // 0 is nobody, and nobody's enemy.
        let faction = rules.ThePlayerTemplateStore.iter().find(|(_, it)| it.m_playableSide).map_or(PlayerTemplateRef::NONE, |it| it.0);
        let side = |i: usize| if i == 0 { Side::default() } else { Side { name: format!("player{i}")[..].into(), template: faction, ..Side::default() } };
        players::newGame(&mut w, &[0, 1, 2].map(side));
        logic::settle(&mut w);
        for player in [1, 2] {
            w.the_mut::<PartitionManager>().revealMapForPlayerPermanently(player)
        }
        logic::update(&mut w);
        let mut templates = Vec::new();
        for (at, it) in rules.TheThingFactory.iter() {
            let look = it.m_templateID as usize;
            if templates.len() <= look {
                templates.resize(look + 1, ThingTemplateRef::NONE)
            }
            templates[look] = at
        }
        let mut empty = Vec::new();
        w.put_state(&mut empty);
        Ok(Arena { world: w, empty, templates })
    }

    /// As `player::Trial::fight`: both sides, 0 and 1, go for each other, in the middle of the field. Places count from there.
    pub fn fight(&mut self, all: &mut [Fighter], seconds: f32) {
        let w = &mut self.world;
        w.take_state(&mut &self.empty[..]).expect("its own state");
        let middle = CELLS as f32 * 5.0;
        let ids: Vec<Option<u32>> = all
            .iter()
            .map(|it| {
                let template = self.templates.get(it.look as usize).copied().filter(|template| template.is_some())?;
                let player = w.the::<PlayerList>().getNthPlayer(1 + it.side);
                let team = w[player].m_defaultTeam;
                let at = Coord3D { x: middle + it.at[0], y: middle + it.at[1], z: LEVEL as f32 * 0.625 };
                Some(w.now_nobody(|w| {
                    let new = TheThingFactory_newObject(w, template, team);
                    setPosition(&mut w.be(new), &at);
                    w.number(new)
                }))
            })
            .collect();
        logic::update(w);
        for side in [0, 1] {
            let his = |it: &(&Fighter, &Option<u32>)| it.0.side == side;
            let chosen: Vec<Argument> = all.iter().zip(&ids).filter(his).filter_map(|(_, id)| *id).map(|id| Argument([id, 0, 0, 0])).collect();
            let others: Vec<[f32; 2]> = all.iter().filter(|it| it.side != side).map(|it| it.at).collect();
            let goal = [0, 1].map(|axis| middle + others.iter().map(|at| at[axis]).sum::<f32>() / others.len().max(1) as f32);
            let place = Argument([goal[0].to_bits(), goal[1].to_bits(), 0, 0]);
            let choose = [&[Argument([1, 0, 0, 0])], &chosen[..]].concat();
            for (kind, arguments) in [(Type::MSG_CREATE_SELECTED_GROUP, choose), (Type::MSG_DO_ATTACKMOVETO, vec![place])] {
                orders::dispatch(w, &Message { kind, player: 1 + side, arguments })
            }
        }
        for _ in 0..(seconds * w.steps() as f32) as u32 {
            logic::update(w)
        }
        w.the_mut::<Shown>().0.clear();
        for (it, id) in all.iter_mut().zip(&ids) {
            let there = id.and_then(|id| w.find::<Object>(id)).filter(|there| !w[*there].isEffectivelyDead());
            let body = there.and_then(|there| w[there].m_body).and_then(|body| w.down::<BodyModule, ActiveBody>(body)).map(|body| &w[body]);
            it.health = body.map_or(0.0, |body| body.m_currentHealth / body.m_maxHealth);
            if let Some(there) = there {
                let at = w[there].getPosition();
                it.at = [at.x - middle, at.y - middle]
            }
        }
    }
}
