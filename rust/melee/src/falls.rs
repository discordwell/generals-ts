//! How somebody falls: every ten seconds what each has, who is after him with how much, who stands before his base and how much of that he sees, and each thing that has fallen, by whose shot. `falls=yes` says it, and `node judge/melee.ts --falls 20` tells it.

use computer::{AISkirmishPlayerWar, isFighter, knows, skirmishAI};
use enums::*;
use math::basetype::Coord3D;
use object::*;
use std::collections::BTreeMap;
use std::fmt::Write as _;
use world::{Idx, W, World};

const SECONDS: u32 = 10;
/// So far from the middle of his base somebody is at home, or before its doors.
const HOME: Real = 1200.0;

struct There {
    owner: u8,
    name: String,
    kind: char,
    cost: Real,
    isHome: bool,
    /// Who has hurt him last: his player and his name
    by: (u8, String),
}
#[derive(Default)]
pub struct Falls {
    all: BTreeMap<ObjectID, There>,
    /// By victim, who he was, by whom, and where: how many and what they had cost
    fallen: BTreeMap<(u8, char, String, u8, String, bool), (u32, Real)>,
}
impl Falls {
    /// After each frame. Every ten seconds it gives a line of JSON.
    pub fn frame(&mut self, w: &mut World, alive: Players) -> Option<String> {
        let (now, second) = (w.frame, w.steps());
        let (all, fallen) = (&mut self.all, &mut self.fallen);
        w.ask(|w| {
            all.retain(|id, it| {
                let found = w.findObjectByID(*id);
                if let Some(obj) = found {
                    if let Some(by) = hurtBy(w, obj) {
                        it.by = by
                    }
                    if !w[obj].isEffectivelyDead() {
                        return true;
                    }
                }
                let sum = fallen.entry((it.owner, it.kind, it.name.clone(), it.by.0, it.by.1.clone(), it.isHome)).or_default();
                (sum.0, sum.1) = (sum.0 + 1, sum.1 + it.cost);
                false
            })
        });
        if !now.is_multiple_of(second) {
            return None;
        }
        w.ask(|w| alive.iter().for_each(|player| note(w, player, all)));
        now.is_multiple_of(SECONDS * second).then(|| {
            let fallen = std::mem::take(fallen);
            let players = w.ask(|w| alive.iter().map(|player| pulseOf(w, player, alive, &fallen)).collect::<Vec<_>>());
            format!("{{\"what\":\"pulse\",\"frame\":{now},\"players\":[{}]}}", players.join(","))
        })
    }
}
fn playerOf(w: &W, index: u8) -> Idx<Player> {
    w.the::<PlayerList>().getNthPlayer(index)
}
fn nameOf(w: &W, obj: Obj) -> String {
    text::shown(&Object::getTemplate(w, obj).m_nameString)
}
fn costOf(w: &W, obj: Obj) -> Real {
    Object::getTemplate(w, obj).m_buildCost as Real
}
fn baseOf(w: &W, player: Idx<Player>) -> Coord3D {
    w[player].m_ai.map_or(Coord3D::default(), |ai| w[ai].m_baseCenter)
}
fn isNear(a: &Coord3D, b: &Coord3D, far: Real) -> bool {
    (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) < far * far
}
fn hurtBy(w: &W, obj: Obj) -> Option<(u8, String)> {
    let by = &w[Object::getActiveBody(w, obj)?].m_lastDamageInfo.in_;
    let source = w.findObjectByID(by.m_sourceID)?;
    Some((Object::getPlayerIndex(w, source)?, nameOf(w, source)))
}
/// b: a building, g: a gun, w: who works, p: a plane, s: a soldier
fn kindOf(w: &W, obj: Obj) -> Option<char> {
    use KindOfType as K;
    let is = |kind: K| Object::isKindOf(w, obj, kind);
    Some(if is(K::KINDOF_FS_BASE_DEFENSE) {
        'g'
    } else if is(K::KINDOF_STRUCTURE) {
        'b'
    } else if is(K::KINDOF_DOZER) || is(K::KINDOF_HARVESTER) || is(K::KINDOF_MONEY_HACKER) {
        'w'
    } else if isFighter(w, obj) && SlavedUpdate_getSlaverID(w, obj) == ObjectID::INVALID_ID {
        if is(K::KINDOF_AIRCRAFT) { 'p' } else { 's' }
    } else {
        return None;
    })
}
fn note(w: &W, index: u8, all: &mut BTreeMap<ObjectID, There>) {
    let player = playerOf(w, index);
    let base = baseOf(w, player);
    for obj in Player::objects(w, player).filter(|obj| !w[*obj].isEffectivelyDead()) {
        let isHome = isNear(w[obj].getPosition(), &base, HOME);
        if let Some(it) = all.get_mut(&w.getID(obj)) {
            (it.owner, it.isHome) = (index, isHome)
        } else if let Some(kind) = kindOf(w, obj) {
            all.insert(w.getID(obj), There { owner: index, name: nameOf(w, obj), kind, cost: costOf(w, obj), isHome, by: (0, String::new()) });
        }
    }
}
/// Of each thing that he has how many, once a minute
fn hasOf(w: &W, player: Idx<Player>) -> String {
    let mut all = BTreeMap::<String, u32>::new();
    if w.getFrame().is_multiple_of(60 * w.steps()) {
        let isOne = |obj: &Obj| !w[*obj].isEffectivelyDead() && kindOf(w, *obj).is_some();
        Player::objects(w, player).filter(isOne).for_each(|obj| *all.entry(nameOf(w, obj)).or_default() += 1)
    }
    format!("{{{}}}", all.iter().map(|(name, many)| format!("\"{name}\":{many}")).collect::<Vec<_>>().join(","))
}
fn pulseOf(w: &W, index: u8, alive: Players, fallen: &BTreeMap<(u8, char, String, u8, String, bool), (u32, Real)>) -> String {
    let player = playerOf(w, index);
    let base = baseOf(w, player);
    let (mut home, mut away, mut guns, mut planes, mut works, mut buildings) = (0.0, 0.0, 0.0, 0.0, 0, 0);
    for obj in Player::objects(w, player).filter(|obj| !w[*obj].isEffectivelyDead()) {
        let (cost, isHome) = (costOf(w, obj), isNear(w[obj].getPosition(), &base, HOME));
        match kindOf(w, obj) {
            Some('s') => *if isHome { &mut home } else { &mut away } += cost,
            Some('g') => guns += cost,
            Some('p') => planes += cost,
            Some('w') => works += 1,
            Some(_) => buildings += 1,
            None => {}
        }
    }
    // Who stands before his doors, and how much of it he sees
    let (mut danger, mut seen) = (0.0, 0.0);
    for other in alive.iter().filter(|other| *other != index) {
        for obj in Player::objects(w, playerOf(w, other)).filter(|obj| isFighter(w, *obj) && isNear(w[*obj].getPosition(), &base, HOME)) {
            danger += costOf(w, obj);
            seen += if knows(w, player, obj) { costOf(w, obj) } else { 0.0 }
        }
    }
    let worthOf = |army: &Army| army.m_soldiers.iter().filter_map(|id| w.findObjectByID(*id)).map(|obj| costOf(w, obj)).sum::<Real>();
    let others = alive.iter().filter(|other| *other != index).filter_map(|other| Some((other, skirmishAI(w, playerOf(w, other))?)));
    let (mut hunters, mut against) = (Vec::new(), Vec::new());
    for (other, ai) in others {
        if w[ai].m_currentEnemy == Some(player) {
            hunters.push(other.to_string())
        }
        let sum: Real = w[ai].m_war.m_armies.iter().filter(|army| !army.m_isHome && army.m_whom == index).map(worthOf).sum();
        if sum > 0.0 {
            against.push(format!("[{other},{sum:.0}]"))
        }
    }
    let armies: Vec<String> = skirmishAI(w, player)
        .into_iter()
        .flat_map(|ai| &w[ai].m_war.m_armies)
        .map(|army| format!("[{},{:.0},{}]", if army.m_isHome { 0 } else { army.m_whom }, worthOf(army), army.m_soldiers.len()))
        .collect();
    let ready = skirmishAI(w, player).map_or(0.0, |ai| AISkirmishPlayer::atHome(w, ai).iter().map(|obj| costOf(w, *obj)).sum());
    let (money, earned) = (w[player].m_money.countMoney(), w[player].m_scoreKeeper.m_totalMoneyEarned);
    let mut text = format!(
        "{{\"player\":{index},\"money\":{money},\"earned\":{earned},\"home\":{home:.0},\"ready\":{ready:.0},\"away\":{away:.0},\"guns\":{guns:.0},\"planes\":{planes:.0},\"works\":{works},\"buildings\":{buildings},\"danger\":{danger:.0},\"seen\":{seen:.0},\"hunters\":[{}],\"against\":[{}],\"armies\":[{}],\"has\":{},\"fell\":[",
        hunters.join(","),
        against.join(","),
        armies.join(","),
        hasOf(w, player)
    );
    let mut isFirst = true;
    for ((owner, kind, name, by, with, isHome), (many, cost)) in fallen.iter().filter(|(key, _)| key.0 == index) {
        let _ = owner;
        let _ = write!(text, "{}[\"{kind}\",\"{name}\",{many},{cost:.0},{by},\"{with}\",{}]", if isFirst { "" } else { "," }, *isHome as u8);
        isFirst = false
    }
    text + "]}"
}
