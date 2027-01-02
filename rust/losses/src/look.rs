//! What `Count` has to be told of a running game

use crate::{By, Count, KINDS, Kind, Stand, Tally};
use enums::*;
use object::*;
use std::collections::BTreeMap;
use world::{W, World};

/// So far from the middle of his base somebody is still at home.
const HOME: Real = 900.0;
/// Seconds. Whoever was hit so lately and is not there any more has died of it.
const SINCE_THE_LAST_HIT: u32 = 5;

pub struct Losses {
    players: Players,
    pub count: Count,
    /// Everybody who was there when the last second was over, and by whom he was hurt last, and when
    all: BTreeMap<ObjectID, (u32, By)>,
    falls: Vec<(u32, By)>,
}
impl Losses {
    pub fn new(players: Players, count: Count) -> Self {
        Losses { players, count, all: BTreeMap::new(), falls: Vec::new() }
    }
    /// After each frame
    pub fn frame(&mut self, w: &mut World) {
        let (now, second) = (w.frame, w.steps());
        let (all, falls) = (&mut self.all, &mut self.falls);
        w.ask(|w| {
            all.retain(|id, last| {
                let Some(obj) = w.findObjectByID(*id) else {
                    // Most go in the very frame in which they die, so the last shot is not seen here. Whom nobody has hurt was sold, or has become something else.
                    if last.0 != 0 && last.0 + SINCE_THE_LAST_HIT * second >= now {
                        falls.push((id.0 as u32, last.1))
                    }
                    return false;
                };
                if let Some(hurt) = lastHurt(w, obj) {
                    *last = hurt
                }
                let isDead = w[obj].isEffectivelyDead();
                if isDead && !w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD) {
                    falls.push((id.0 as u32, last.1))
                }
                !isDead
            })
        });
        if now.is_multiple_of(second) {
            let players = self.players;
            let stands = w.ask(|w| standsOf(w, players));
            self.count.second((now / second) as f32, &std::mem::take(&mut self.falls), stands.iter().copied());
            let before = std::mem::take(&mut self.all);
            self.all = stands.iter().map(|it| ObjectID(it.id as i32)).map(|id| (id, before.get(&id).copied().unwrap_or((0, By::Nobody)))).collect()
        }
    }
    /// A line of JSON for each player: what it was in the whole match, and in `late` the part from the tenth minute on
    pub fn lines(&self) -> Vec<String> {
        let line = |player: u8| {
            let late = self.count.tallies.get(&(player, true)).cloned().unwrap_or_default();
            format!("{{\"player\":{player},{},\"late\":{{{}}}}}", said(&self.count.total(player)), said(&late))
        };
        self.players.iter().map(line).collect()
    }
}
fn said(it: &Tally) -> String {
    let all = |of: &[f32]| KINDS.iter().zip(of).map(|((_, name), sum)| format!("\"{name}\":{sum:.0}")).collect::<Vec<_>>().join(",");
    let sums = [
        ("spent", it.spent),
        ("alone", it.alone),
        ("leftOver", it.leftOver),
        ("outmatched", it.outmatched),
        ("few", it.few),
        ("atHome", it.atHome),
        ("strayAtHome", it.strayAtHome),
    ];
    let sums: String = sums.iter().map(|(name, sum)| format!(",\"{name}\":{sum:.0}")).collect();
    format!("\"lost\":{{{}}},\"taken\":{{{}}}{sums}", all(&it.lost), all(&it.taken))
}
/// When somebody was hurt last, and by whom
fn lastHurt(w: &W, obj: Obj) -> Option<(u32, By)> {
    let body = Object::getActiveBody(w, obj)?;
    let (when, by) = (w[body].m_lastDamageTimestamp, &w[body].m_lastDamageInfo.in_);
    if when == u32::MAX || when == 0 {
        return None;
    }
    if by.m_sourceID == w.getID(obj) {
        return Some((when, By::Himself));
    }
    let owner = w.findObjectByID(by.m_sourceID).and_then(|source| Object::getPlayerIndex(w, source)).or_else(|| by.m_sourcePlayerMask.iter().next());
    Some((when, owner.map_or(By::Nobody, By::Player)))
}
fn standsOf(w: &W, players: Players) -> Vec<Stand> {
    let mut stands = Vec::new();
    for index in players.iter() {
        let player = w.the::<PlayerList>().getNthPlayer(index);
        let base = w[player].m_ai.map(|ai| w[ai].m_baseCenter);
        for obj in Player::objects(w, player).filter(|obj| !w[*obj].isEffectivelyDead()) {
            let Some(kind) = kindOf(w, obj) else { continue };
            let at = w[obj].getPosition();
            let isHome = base.is_some_and(|base| (at.x - base.x) * (at.x - base.x) + (at.y - base.y) * (at.y - base.y) < HOME * HOME);
            let cost = Object::getTemplate(w, obj).m_buildCost as f32;
            stands.push(Stand {
                id: w.getID(obj).0 as u32,
                owner: index,
                kind,
                cost,
                x: at.x,
                y: at.y,
                range: rangeOf(w, obj),
                isHome,
                shoots: hasFired(w, obj),
            })
        }
    }
    stands
}
/// In the last two seconds
fn hasFired(w: &W, obj: Obj) -> bool {
    w[obj].m_weaponSet.m_weapons.iter().flatten().any(|weapon| w[*weapon].m_lastFireFrame > 0 && w[*weapon].m_lastFireFrame + 2 * w.steps() > w.getFrame())
}
/// Of what he has in hand or could take into it
fn rangeOf(w: &W, obj: Obj) -> f32 {
    let weapons = [WeaponSlotType::PRIMARY_WEAPON, WeaponSlotType::SECONDARY_WEAPON, WeaponSlotType::TERTIARY_WEAPON].into_iter();
    let ranges =
        weapons.filter_map(|slot| w[obj].m_weaponSet.getWeaponInWeaponSlot(slot)).map(|weapon| rules(w).TheWeaponStore[w[weapon].m_template].m_attackRange);
    let own = ranges.fold(0.0, |most: f32, it| if it > most { it } else { most });
    if own > 0.0 || !Object::isKindOf(w, obj, KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS) {
        return own;
    }
    // A site that shoots by the men who stand on it
    let men = Object::getTemplate(w, obj).m_behaviorModuleInfo.iter().find_map(|module| rules(w).moduleDatas.find::<SpawnBehaviorModuleData>(module.data));
    let man = men.and_then(|men| rules(w).TheThingFactory.find(rules(w).TheNameKeyGenerator.findKey(men.m_spawnTemplateNameData.first()?)?).into());
    let weapons = man
        .filter(|man: &ThingTemplateRef| man.is_some())
        .into_iter()
        .flat_map(|man| rules(w).thing(man).m_weaponTemplateSets.iter().flat_map(|set| set.m_template));
    weapons
        .filter(|weapon| weapon.is_some())
        .map(|weapon| rules(w).TheWeaponStore[weapon].m_attackRange)
        .fold(0.0, |most: f32, it| if it > most { it } else { most })
}
/// None: what costs nobody anything, as shells, mines, and those who belong to a building or a mob
fn kindOf(w: &W, obj: Obj) -> Option<Kind> {
    use KindOfType as K;
    let is = |kind: K| Object::isKindOf(w, obj, kind);
    if is(K::KINDOF_STRUCTURE) {
        return Some(if is(K::KINDOF_FS_BASE_DEFENSE) { Kind::Gun } else { Kind::Building });
    }
    if is(K::KINDOF_MOB_NEXUS) {
        return Some(Kind::Soldier);
    }
    if is(K::KINDOF_PROJECTILE)
        || is(K::KINDOF_DRONE)
        || is(K::KINDOF_MINE)
        || w[obj].m_ai.is_none()
        || SlavedUpdate_getSlaverID(w, obj) != ObjectID::INVALID_ID
    {
        return None;
    }
    if is(K::KINDOF_DOZER) || is(K::KINDOF_HARVESTER) || is(K::KINDOF_MONEY_HACKER) {
        return Some(Kind::Worker);
    }
    if is(K::KINDOF_AIRCRAFT) {
        return Some(Kind::Plane);
    }
    let sits = w[obj].m_containedBy.is_some_and(|container| Object::isKindOf(w, container, K::KINDOF_STRUCTURE));
    if sits {
        return Some(Kind::Gun);
    }
    (is(K::KINDOF_CAN_ATTACK) && !is(K::KINDOF_IMMOBILE)).then_some(Kind::Soldier)
}
