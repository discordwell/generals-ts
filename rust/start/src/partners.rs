//! Whoever plays a mission beside the map's own person (docs/own-armies.md): where he begins and with what, and what each of them can gather. src/engine/party.ts has the same, line by line. Not in the C++.

use crate::gameinfo::{Begins, Partner};
use crate::newgame::{getGroundHeight, placeBase, placeObjectAtPosition};
use economy::{SupplyCenterDockUpdate, SupplyWarehouseDockUpdate};
use enums::*;
use math::basetype::Coord3D;
use object::*;
use players::*;
use scripts::{ScriptEngine, peopleOf};
use teams::*;
use world::{Idx, World};

/// Where the map has no place for them: the points are ours, and what they begin with is what their side has.
pub(crate) fn placePartners(w: &mut World, partners: &[Partner]) {
    let members: Vec<_> = w.the::<ScriptEngine>().m_party.iter().map(|it| w.the::<PlayerList>().getNthPlayer(*it)).collect();
    for (partner, player) in partners.iter().zip(members.iter().skip(1)).filter(|(partner, _)| partner.m_begins != Begins::WithNothing) {
        placeBase(w, Coord3D { x: partner.m_x, y: partner.m_y, z: 0.0 }, None, *player, partner.m_begins == Begins::WithBase)
    }
    if let [first, _, ..] = members[..] {
        shareNear(w, partners, &members);
        placeHalls(w, partners, &members);
        fillStores(w, partners, first)
    }
}
/// What stands so near to another one's point is his from the start, with the whole of the teams that the map has given names.
fn shareNear(w: &mut World, partners: &[Partner], members: &[Idx<Player>]) {
    let (first, own) = (members[0], w[members[0]].m_defaultTeam);
    for (partner, member) in partners.iter().zip(&members[1..]).filter(|(partner, _)| partner.m_shares > 0.0) {
        w.now_nobody(|w| {
            for obj in peopleOf(w, first) {
                let (dx, dy) = (w[obj].getPosition().x - partner.m_x, w[obj].getPosition().y - partner.m_y);
                if Object::getControllingPlayer(w, obj) != Some(first) || dx * dx + dy * dy >= partner.m_shares * partner.m_shares {
                    continue;
                }
                if w[obj].m_team == own {
                    let his = w[*member].m_defaultTeam;
                    Object::setTeam(w, obj, his)
                } else if let Some(team) = w[obj].m_team {
                    Team::setControllingPlayer(w, team, *member)
                }
            }
        })
    }
}
fn placeHalls(w: &mut World, partners: &[Partner], members: &[Idx<Player>]) {
    let his = w.ask(|w| Player::objects(w, members[0]).filter(|it| SupplyCenterDockUpdate::of(w, *it).is_some()).min_by_key(|it| w.getID(*it)));
    let Some(his) = his else { return };
    for (partner, member) in partners.iter().zip(&members[1..]).filter(|(partner, _)| partner.m_hasHall) {
        w.now(*member, |w| {
            let name = Object::getTemplate(w, his).m_nameString.clone();
            let mut pos = Coord3D { x: partner.m_hallX, y: partner.m_hallY, z: getGroundHeight(w, partner.m_hallX, partner.m_hallY) };
            if let Some(building) = placeObjectAtPosition(w, &name, &mut pos, *member) {
                Player::onStructureConstructionComplete(w, *member, None, building, false)
            }
        })
    }
}
/// Each of several armies can earn as much as the one for which the map was made: what its stores hold is so many times as much. Where a store lies far from a second base he has one of his own beside it, and then the one beside the first
/// one's base holds no more for him.
fn fillStores(w: &mut World, partners: &[Partner], first: Idx<Player>) {
    let players = w.the::<PlayerList>().m_players.clone();
    let stores: Vec<Obj> =
        w.ask(|w| players.into_iter().flat_map(|player| Player::objects(w, player)).filter(|obj| SupplyWarehouseDockUpdate::of(w, *obj).is_some()).collect());
    let nearest = w.ask(|w| {
        let base = Player::objects(w, first)
            .filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_COMMANDCENTER))
            .min_by_key(|it| w.getID(*it))
            .map(|it| *w[it].getPosition())?;
        let far = |it: &Obj| {
            let at = w[*it].getPosition();
            let (x, y) = (at.x - base.x, at.y - base.y);
            (x * x + y * y, w.getID(*it))
        };
        stores.iter().copied().min_by(|a, b| far(a).partial_cmp(&far(b)).unwrap())
    });
    let holds = nearest.and_then(|it| w.ask(|w| SupplyWarehouseDockUpdate::of(w, it).map(|store| w[store].m_boxesStored))).unwrap_or(0);
    let own = if nearest.is_some() { partners.iter().filter(|it| it.m_hasStore).count() as i32 } else { 0 };
    w.now_nobody(|w| {
        for it in &stores {
            let store = SupplyWarehouseDockUpdate::of(w, *it).unwrap();
            w[store].m_boxesStored *= partners.len() as i32 + 1 - if Some(*it) == nearest { own } else { 0 }
        }
    });
    let Some(nearest) = nearest else { return };
    for partner in partners.iter().filter(|it| it.m_hasStore) {
        w.now_nobody(|w| {
            let (name, owner) = (Object::getTemplate(w, nearest).m_nameString.clone(), Object::getControllingPlayer(w, nearest).unwrap());
            let mut pos = Coord3D { x: partner.m_storeX, y: partner.m_storeY, z: getGroundHeight(w, partner.m_storeX, partner.m_storeY) };
            let store = placeObjectAtPosition(w, &name, &mut pos, owner).and_then(|it| SupplyWarehouseDockUpdate::of(w, it));
            if let Some(store) = store {
                w[store].m_boxesStored = holds
            }
        })
    }
}
