//! What is done in a war beside driving and shooting: powers, captured houses, soldiers in houses, planes, bridges that fall, crates, tunnels. `deeds=yes` says it every ten minutes and at the end, each time since the beginning. Nothing here
//! changes the game.

use enums::*;
use object::*;
use std::collections::BTreeMap;
use world::{Idx, W, World};

const MINUTES: u32 = 10;

/// What planes have done and how many have fallen, by player: soldiers and vehicles, buildings, planes
#[derive(Default)]
pub struct Deeds {
    byPlanes: BTreeMap<u8, [u32; 2]>,
    planesLost: BTreeMap<u8, u32>,
}
impl Deeds {
    /// After each frame, with what there was to see in it
    pub fn frame(&mut self, w: &mut World, shown: &[(Audience, Seen)]) -> Option<String> {
        let now = w.frame;
        w.ask(|w| {
            for (_, seen) in shown {
                let Seen::Died { who, killer, .. } = seen else { continue };
                let Some(victim) = w.findObjectByID(*who) else { continue };
                let is = |obj: Obj, kind: KindOfType| Object::isKindOf(w, obj, kind);
                let isBuilding = is(victim, KindOfType::KINDOF_STRUCTURE);
                if !isBuilding && !is(victim, KindOfType::KINDOF_INFANTRY) && !is(victim, KindOfType::KINDOF_VEHICLE) {
                    continue;
                }
                if let (true, Some(owner)) = (is(victim, KindOfType::KINDOF_AIRCRAFT), Object::getPlayerIndex(w, victim)) {
                    *self.planesLost.entry(owner).or_default() += 1
                }
                let killer = w.findObjectByID(*killer).filter(|killer| is(*killer, KindOfType::KINDOF_AIRCRAFT));
                if let Some(player) = killer.and_then(|killer| Object::getPlayerIndex(w, killer)) {
                    self.byPlanes.entry(player).or_default()[isBuilding as usize] += 1
                }
            }
        });
        now.is_multiple_of(MINUTES * 60 * w.steps()).then(|| self.say(w))
    }
    pub fn say(&self, w: &mut World) -> String {
        let (now, all) = (w.frame, crate::computers(w));
        let (players, bridges, crates, nobody) = w.ask(|w| {
            let bridges = &w.the::<ground::TerrainLogic>().m_bridges;
            let crates = allObjects(w).filter(|obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_CRATE)).count();
            let nobody = &w[w.the::<PlayerList>().getNthPlayer(0)].m_academyStats;
            let players = all.iter().map(|player| self.of(w, *player)).collect::<Vec<_>>().join(",");
            (players, (bridges.len(), bridges.iter().filter(|bridge| bridge.isBroken()).count()), crates, (nobody.m_mines, nobody.m_vehiclesSniped))
        });
        format!(
            "{{\"what\":\"deeds\",\"frame\":{now},\"bridges\":{},\"broken\":{},\"cratesThere\":{crates},\"mines\":{},\"sniped\":{},\"players\":[{players}]}}",
            bridges.0, bridges.1, nobody.0, nobody.1
        )
    }
    fn of(&self, w: &W, player: Idx<Player>) -> String {
        let (row, me) = (&w[player], w[player].m_playerIndex);
        let (did, score) = (&row.m_academyStats, &row.m_scoreKeeper);
        let inHouse = |obj: &Obj| w[*obj].m_containedBy.is_some_and(|house| Object::isKindOf(w, house, KindOfType::KINDOF_STRUCTURE));
        let isFlying = |obj: &Obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_AIRCRAFT) && Object::isSignificantlyAboveTerrain(w, *obj);
        let [units, buildings] = self.byPlanes.get(&me).copied().unwrap_or_default();
        let all = [
            ("player", me as u32),
            ("rank", row.m_rankLevel as u32),
            ("points", did.m_generalsPointsSpent),
            ("powers", did.m_specialPowersUsed),
            ("captured", did.m_structuresCaptured),
            ("tech", score.m_totalTechBuildingsCaptured as u32),
            ("bases", score.m_totalFactionBuildingsCaptured as u32),
            ("houses", did.m_structuresGarrisoned),
            ("inHouses", Player::objects(w, player).filter(inHouse).count() as u32),
            ("cleared", did.m_clearedGarrisonedBuildings),
            ("tunnels", did.m_unitsEnteredTunnelNetwork),
            ("salvage", did.m_salvageCollected),
            ("minesCleared", did.m_minesCleared),
            ("disguised", did.m_vehiclesDisguised),
            ("upgrades", did.m_upgradesPurchased),
            ("flying", Player::objects(w, player).filter(isFlying).count() as u32),
            ("planesLost", self.planesLost.get(&me).copied().unwrap_or_default()),
            ("unitsByPlanes", units),
            ("buildingsByPlanes", buildings),
        ];
        format!("{{{}}}", all.iter().map(|(name, number)| format!("\"{name}\":{number}")).collect::<Vec<_>>().join(","))
    }
}
