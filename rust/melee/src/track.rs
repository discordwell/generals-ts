//! A war for a picture that moves (`tools/warmap.ts`): the ground once, by its height and where water is, and each second where everybody stands, who has died, who has hit whom, and where a superweapon strikes.

use enums::{KindOfType, ObjectID, PathfindLayerEnum};
use object::*;
use std::collections::BTreeMap;
use std::io::{BufWriter, Write};
use world::{Idx, World};

/// The picture of the ground has so many points on a side.
const GROUND: usize = 1080;

#[derive(Clone, Copy)]
struct Dot {
    player: u8,
    kind: u8,
    x: u16,
    y: u16,
}
pub struct Track {
    out: BufWriter<std::fs::File>,
    all: Vec<Idx<Player>>,
    /// Who was there a second ago
    before: BTreeMap<ObjectID, Dot>,
}
impl Track {
    pub fn new(w: &mut World, path: &str, all: Vec<Idx<Player>>) -> std::io::Result<Track> {
        let mut out = BufWriter::new(std::fs::File::create(path)?);
        let (head, ground) = w.ask(|w| {
            let size = TerrainLogic_getExtent(w).hi;
            let players = all.iter().enumerate().map(|(i, player)| {
                let (row, base) = (&w[*player], w[*player].m_ai.map_or(Default::default(), |ai| w[ai].m_baseCenter));
                format!(
                    "{{\"player\":{},\"number\":{},\"side\":\"{}\",\"x\":{:.0},\"y\":{:.0}}}",
                    row.m_playerIndex,
                    i + 1,
                    text::shown(&row.m_side),
                    base.x,
                    base.y
                )
            });
            let players = players.collect::<Vec<_>>().join(",");
            let head = format!("{{\"steps\":{},\"ground\":{GROUND},\"width\":{:.0},\"height\":{:.0},\"players\":[{players}]}}", w.steps(), size.x, size.y);
            let mut ground = Vec::with_capacity(GROUND * GROUND * 2);
            for (row, column) in (0..GROUND).flat_map(|row| (0..GROUND).map(move |column| (row, column))) {
                let (x, y) = ((column as f32 + 0.5) * size.x / GROUND as f32, (row as f32 + 0.5) * size.y / GROUND as f32);
                let (height, water) = (TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND), TerrainLogic_isUnderwater(w, x, y));
                ground.push(height as u8);
                ground.push(water.map_or(0, |water| (water - height) as u8).clamp(water.is_some() as u8, 255))
            }
            (head, ground)
        });
        out.write_all(b"WARMAP 1\n")?;
        out.write_all(&(head.len() as u32).to_le_bytes())?;
        out.write_all(head.as_bytes())?;
        out.write_all(&ground)?;
        Ok(Track { out, all, before: BTreeMap::new() })
    }
    /// `hits`: who has hit whom in this second. `strikes`: whose superweapon, and where it will strike
    pub fn second(&mut self, w: &mut World, hits: &[(u8, u8)], strikes: &[(u8, Real, Real)]) -> std::io::Result<()> {
        let all = &self.all;
        let (now, gone) = w.ask(|w| {
            let mut now = BTreeMap::new();
            for (player, obj) in all.iter().flat_map(|player| Player::objects(w, *player).map(move |obj| (*player, obj))) {
                let is = |kind: KindOfType| Object::isKindOf(w, obj, kind);
                let kind = match () {
                    _ if w[obj].isEffectivelyDead() || is(KindOfType::KINDOF_PROJECTILE) => continue,
                    _ if is(KindOfType::KINDOF_STRUCTURE) => 0,
                    _ if is(KindOfType::KINDOF_INFANTRY) => 1,
                    _ if is(KindOfType::KINDOF_AIRCRAFT) => 3,
                    _ if is(KindOfType::KINDOF_VEHICLE) => 2,
                    _ => continue,
                };
                let pos = w[obj].getPosition();
                now.insert(w.getID(obj), Dot { player: w[player].m_playerIndex, kind, x: pos.x as u16, y: pos.y as u16 });
            }
            let isGone = |id: &ObjectID| w.findObjectByID(*id).is_none_or(|obj| w[obj].isEffectivelyDead());
            let gone: Vec<Dot> = self.before.iter().filter(|(id, _)| !now.contains_key(id) && isGone(id)).map(|(_, dot)| *dot).collect();
            (now, gone)
        });
        self.out.write_all(&w.frame.to_le_bytes())?;
        self.dots(&now.values().copied().collect::<Vec<_>>())?;
        self.dots(&gone)?;
        self.out.write_all(&(hits.len() as u32).to_le_bytes())?;
        hits.iter().try_for_each(|(who, whom)| self.out.write_all(&[*who, *whom]))?;
        self.dots(&strikes.iter().map(|(player, x, y)| Dot { player: *player, kind: 0, x: *x as u16, y: *y as u16 }).collect::<Vec<_>>())?;
        self.before = now;
        Ok(())
    }
    fn dots(&mut self, all: &[Dot]) -> std::io::Result<()> {
        self.out.write_all(&(all.len() as u32).to_le_bytes())?;
        all.iter().try_for_each(|it| {
            let ([x, a], [y, b]) = (it.x.to_le_bytes(), it.y.to_le_bytes());
            self.out.write_all(&[it.player, it.kind, x, a, y, b])
        })
    }
    pub fn end(&mut self) -> std::io::Result<()> {
        self.out.flush()
    }
}
