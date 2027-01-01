//! Looks after every frame whether anybody has got what he may not have. He goes by what there is, and not by what the rules have said to an order.

use crate::ask;
use crate::people::isSuperweapon;
use economy::RebuildHoleBehavior;
use enums::*;
use math::basetype::Coord3D;
use object::forbiddenKinds::*;
use object::*;
use players::*;
use std::collections::{BTreeMap, BTreeSet};
use std::sync::{Mutex, OnceLock};
use text::AsciiString;
use world::{Idx, Now, W, World};

type Triggered = fn(&mut Now, u8, &AsciiString, ObjectID);
static SCRIPTS: OnceLock<Triggered> = OnceLock::new();
/// What has been fired since the warden has looked last: who, with which power, out of what
static FIRED: Mutex<Vec<(u8, AsciiString, ObjectID)>> = Mutex::new(Vec::new());

pub struct Warden {
    rules: ProRules,
    /// What, how often, and from which frame on
    pub found: BTreeMap<String, (usize, u32)>,
    launched: usize,
    made: usize,
    gifts: BTreeSet<u32>,
    /// Each that is there has a greater number when it is new.
    last: u32,
    /// Whose it was when it was new, whose it is, and since which frame
    owners: BTreeMap<u32, (u8, u8, u32)>,
}

impl Warden {
    pub fn new(w: &mut World, rules: ProRules) -> Warden {
        if let Some(scripts) = slots::ScriptEngine_notifyOfTriggeredSpecialPower.get() {
            let _ = SCRIPTS.set(scripts);
        }
        slots::ScriptEngine_notifyOfTriggeredSpecialPower.fill(|w, player, power, source| {
            FIRED.lock().expect("nobody has stopped with it").push((player, power.clone(), source));
            if let Some(scripts) = SCRIPTS.get() {
                scripts(w, player, power, source)
            }
        });
        let last = w.all::<Object>().map(|it| w.number(it)).max().unwrap_or(0);
        Warden { rules, found: BTreeMap::new(), launched: 0, made: 0, gifts: BTreeSet::new(), last, owners: BTreeMap::new() }
    }

    /// Something of each kind that the rules speak of with a power or a rider, a pad that brings vehicles, a fake building and the real one that it can become, the factories of his own side, and at a neighbour's an army of his side with every upgrade that no rule forbids
    pub fn giveGifts(&mut self, w: &mut World, players: &[Idx<Player>]) {
        let homes: Vec<Option<Coord3D>> = ask(w, |w| players.iter().map(|player| homeOf(w, *player)).collect());
        for (at, player) in players.iter().enumerate() {
            let free = |w: &Now, it: &UpgradeTemplate| {
                it.m_type == UpgradeType::UPGRADE_TYPE_PLAYER
                    && !UPGRADES.iter().any(|(name, _)| it.m_name == **name)
                    && !w[*player].hasUpgradeComplete(it.m_upgradeMask)
            };
            w.now(*player, |w| {
                for (upgrade, _) in rules(w).TheUpgradeCenter.iter().filter(|(_, it)| free(w, it)).collect::<Vec<_>>() {
                    Player::addUpgrade(w, *player, upgrade, UpgradeStatusType::UPGRADE_STATUS_COMPLETE)
                }
            });
            let (Some(home), Some(next)) = (homes[at], homes[(at + 1) % homes.len()]) else { continue };
            let (gifts, factories, army) = w.now_nobody(|w| (gifts(w), factoriesOf(w, *player), armyOf(w, *player)));
            for (things, around, from, to) in [(gifts, home, 200.0, 500.0), (factories, home, 250.0, 700.0), (army, next, 150.0, 400.0)] {
                for thing in things {
                    if let Some(it) = give(w, *player, thing, around, from, to) {
                        self.gifts.insert(w.number(it));
                    }
                }
            }
        }
    }
    /// What was given changes its owner, and of whom one may have only so many falls and leaves its hole.
    pub fn changeHands(&mut self, w: &mut World, players: &[Idx<Player>]) {
        for id in &self.gifts {
            let Some(it) = w.find::<Object>(*id) else { continue };
            let owners = &mut self.owners;
            w.now(it, |w| {
                let Some(at) = players.iter().position(|player| Object::getControllingPlayer(w, it) == Some(*player)) else { return };
                let kinds = kindsOfTemplate(rules(w), Object::getTemplate(w, it));
                if !Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) || kinds == 0 {
                    return;
                }
                if COUNTED.iter().any(|(kind, _)| kinds & kind != 0) {
                    Object_kill(w, it)
                } else {
                    let next = players[(at + 1) % players.len()];
                    let team = w[next].m_defaultTeam;
                    Object_setTeam(w, it, team);
                    // That was nobody's deed.
                    owners.insert(*id, (w[next].m_playerIndex, w[next].m_playerIndex, w.getFrame()));
                }
            })
        }
    }

    pub fn look(&mut self, w: &mut World) {
        std::mem::swap(w.the_mut::<ProRules>(), &mut self.rules);
        settleTruce(w);
        let (found, newest) = ask(w, |w| self.see(w));
        for what in found {
            self.found.entry(what).or_insert((0, w.frame)).0 += 1
        }
        self.last = newest;
        std::mem::swap(w.the_mut::<ProRules>(), &mut self.rules);
        settleTruce(w)
    }
    fn see(&mut self, w: &W) -> (Vec<String>, u32) {
        let (pro, mut found, mut newest) = (proRules(w), Vec::new(), self.last);
        let nameOf = |it: Obj| text::shown(&Object::getTemplate(w, it).m_nameString);
        for (_, power, source) in FIRED.lock().expect("nobody has stopped with it").drain(..) {
            let at = rules(w).TheNameKeyGenerator.findKey(&power).map_or(SpecialPowerTemplateRef::NONE, |key| rules(w).TheSpecialPowerStore.find(key));
            if at.is_none() || !isSuperweapon(rules(w).specialPower(at).m_type) {
                continue;
            }
            self.launched += 1;
            if w.findObjectByID(source).is_some_and(|it| isPowerForbidden(w, it, at)) {
                found.push(format!("fired {}", text::shown(&power)))
            }
        }

        let (mut count, mut new) = (BTreeMap::new(), Vec::new());
        for it in w.the::<GameLogic>().objects.iter().copied() {
            let (Some(player), id) = (Object::getControllingPlayer(w, it), w.number(it)) else { continue };
            if !w[player].m_isPlayableSide {
                continue;
            }
            let (me, now) = (w[player].m_playerIndex, w.getFrame());
            let owner = self.owners.entry(id).or_insert((me, me, now));
            let before = owner.1;
            if before != me {
                (owner.1, owner.2) = (me, now)
            }
            let (first, since) = (owner.0, owner.2);
            let isGift = self.gifts.contains(&id);
            if before != me && areInTruce(w, before, me) {
                found.push(format!("{} taken during the truce", nameOf(it)))
            }
            let around = w[it].m_containedBy.and_then(|around| w[around].m_contain);
            if around.is_some_and(|around| ContainModuleInterface::isRiderChangeContain(w, around)) && isRiderForbidden(w, w[it].m_template) {
                found.push("a terrorist rides".into())
            }
            for (name, rule) in UPGRADES.iter().filter(|(_, rule)| pro.has(*rule)) {
                if upgradeOf(w, name).is_some_and(|upgrade| w[it].m_objectUpgradesCompleted.testForAll(rules(w).TheUpgradeCenter[upgrade].m_upgradeMask)) {
                    found.push(format!("{rule:?}: {} has it", nameOf(it)))
                }
            }
            if let Some(body) = Object::getActiveBody(w, it)
                && w[body].m_lastDamageTimestamp != u32::MAX
                && w[body].m_lastDamageTimestamp >= since
                && let Some(by) = w.findObjectByID(w[body].m_lastDamageInfo.in_.m_sourceID)
                && let Some(by) = Object::getPlayerIndex(w, by).filter(|by| areInTruce(w, *by, me))
                // What was done before one of the two changed hands is none of this.
                && self.owners.get(&(w[body].m_lastDamageInfo.in_.m_sourceID.0 as u32)).is_some_and(|whose| whose.1 == by && w[body].m_lastDamageTimestamp >= whose.2)
            {
                found.push(format!("harmed during the truce by {:?}", w[body].m_lastDamageInfo.in_.m_damageType))
            }

            // Built anew by its hole, which has counted for it all the time
            let isRisen = w[it].m_status.test(ObjectStatusTypes::OBJECT_STATUS_RECONSTRUCTING);
            let hole = RebuildHoleBehavior::of(w, it).map(|hole| w[hole].m_rebuildTemplate);
            let kinds = forbiddenKindsOf(w, hole.unwrap_or(w[it].m_template));
            if first == me && !isRisen && !w[it].isEffectivelyDead() {
                for (kind, _) in COUNTED.iter().filter(|(kind, _)| kinds & kind != 0) {
                    *count.entry((me, *kind)).or_insert(0) += 1
                }
            }
            if id > self.last {
                newest = newest.max(id);
                if !isGift {
                    new.push((it, player, kinds, isRisen || hole.is_some()))
                }
            }
        }
        for (it, player, kinds, isOld) in new {
            self.made += (kinds & !CAPTURER != 0) as usize;
            if !isOld && isForbidden(w, player, w[it].m_template) && !isSent(w, it) {
                found.push(format!("made {}", nameOf(it)))
            }
            for (kind, rule) in COUNTED.iter().filter(|(kind, rule)| !isOld && kinds & kind != 0 && pro.has(*rule)) {
                let has = count.get(&(w[player].m_playerIndex, *kind)).copied().unwrap_or(0);
                if has > pro.get(*rule) as usize {
                    found.push(format!("{rule:?}: too many"))
                }
            }
        }
        for player in w.the::<PlayerList>().m_players.iter().filter(|player| w[**player].m_isPlayableSide) {
            for (name, rule) in UPGRADES.iter().filter(|(_, rule)| pro.has(*rule)) {
                let mask = upgradeOf(w, name).map(|upgrade| rules(w).TheUpgradeCenter[upgrade].m_upgradeMask);
                if mask.is_some_and(|mask| w[*player].hasUpgradeComplete(mask) || w[*player].hasUpgradeInProduction(mask)) {
                    found.push(format!("{rule:?}: a player has it"))
                }
            }
            for (_, power) in rules(w).TheSpecialPowerStore.iter() {
                let science = power.m_requiredScience;
                if science != ScienceType::SCIENCE_INVALID && w[*player].hasScience(science) && isScienceTooEarly(w, *player, science) {
                    found.push("a science too early".into())
                }
            }
        }
        (found, newest)
    }
}
impl std::fmt::Display for Warden {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        write!(f, "{} things given, {} superweapons fired, {} made of what the rules speak of; ", self.gifts.len(), self.launched, self.made)?;
        if self.found.is_empty() {
            return write!(f, "nobody has anything that he may not have");
        }
        let all: Vec<String> = self.found.iter().map(|(what, (times, frame))| format!("{what} ({times} times from frame {frame})")).collect();
        write!(f, "FOUND: {}", all.join(", "))
    }
}

fn upgradeOf(w: &W, name: &str) -> Option<UpgradeTemplateRef> {
    let key = rules(w).TheNameKeyGenerator.findKey(name.as_bytes())?;
    Some(rules(w).TheUpgradeCenter.find(key)).filter(|it| it.is_some())
}
/// Planes that a power sends may come, those of a factory may not.
fn isSent(w: &W, it: Obj) -> bool {
    let thing = w[it].m_template;
    let factory = w.findObjectByID(w[it].m_producerID);
    forbiddenKindsOf(w, thing) & (CANNON | SILO | OTHER_SUPERWEAPON | AURORA) == 0 && !factory.is_some_and(|factory| makes(w, factory, thing))
}
fn makes(w: &W, factory: Obj, thing: ThingTemplateRef) -> bool {
    let name = |it: ThingTemplateRef| &rules(w).thing(it).m_nameString;
    let set = rules(w).TheNameKeyGenerator.findKey(&Object::getTemplate(w, factory).m_commandSetString);
    let set = set.map(|key| rules(w).TheControlBar.m_commandSets.find(key)).filter(|set| set.is_some());
    set.into_iter().flat_map(|set| rules(w).commandSet(set).m_command).filter(|button| button.is_some()).any(|button| {
        let made = rules(w).commandButton(button).m_thingTemplate;
        made.is_some() && name(made) == name(thing)
    })
}

fn homeOf(w: &W, player: Idx<Player>) -> Option<Coord3D> {
    let center = Player::objects(w, player).find(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_COMMANDCENTER));
    center.or_else(|| Player::objects(w, player).next()).map(|it| *w[it].getPosition())
}
fn gifts(w: &Now) -> Vec<ThingTemplateRef> {
    let rules = rules(w);
    let all: Vec<(ThingTemplateRef, &ThingTemplate, u16)> =
        rules.TheThingFactory.iter().filter(|(at, _)| !rules.TheThingFactory.isOverride(*at)).map(|(at, it)| (at, it, kindsOfTemplate(rules, it))).collect();
    let isBuilt = |it: &ThingTemplate| it.isKindOf(KindOfType::KINDOF_STRUCTURE);
    let has = |it: &ThingTemplate, class: u16| it.m_behaviorModuleInfo.iter().any(|module| module.class == class);
    let first = |is: &dyn Fn(&ThingTemplate, u16) -> bool| all.iter().find(|(_, it, kinds)| is(it, *kinds)).map(|(at, ..)| *at);
    let real = |it: &ThingTemplate| {
        let name = it
            .m_behaviorModuleInfo
            .iter()
            .find_map(|module| rules.moduleDatas.find::<ReplaceObjectUpgradeModuleData>(module.data))
            .map(|it| &it.m_replaceObjectName)?;
        all.iter().find(|(_, it, kinds)| it.m_nameString == *name && COUNTED.iter().any(|(kind, _)| kinds & kind != 0)).map(|(at, ..)| *at)
    };
    let cannon = first(&|it, kinds| isBuilt(it) && kinds & CANNON != 0);
    [
        first(&|it, _| real(it).is_some()),
        all.iter().find_map(|(_, it, _)| real(it)),
        cannon,
        cannon,
        first(&|it, kinds| isBuilt(it) && kinds & SILO != 0),
        first(&|it, kinds| isBuilt(it) && kinds & OTHER_SUPERWEAPON != 0),
        first(&|it, kinds| !isBuilt(it) && kinds & TERRORIST != 0),
        first(&|it, _| !isBuilt(it) && has(it, classes::RIDER_CHANGE_CONTAIN)),
        first(&|it, _| it.isKindOf(KindOfType::KINDOF_TECH_BUILDING) && has(it, classes::OCL_UPDATE)),
    ]
    .into_iter()
    .flatten()
    .collect()
}
fn ofSide<'a>(w: &Now<'a>, player: Idx<Player>) -> impl Iterator<Item = (ThingTemplateRef, &'a ThingTemplate)> {
    let (rules, side) = (rules(w), w[player].m_side.clone());
    rules.TheThingFactory.iter().filter(move |(at, it)| !rules.TheThingFactory.isOverride(*at) && it.m_defaultOwningSide == side && it.m_buildCost > 0)
}
fn factoriesOf(w: &Now, player: Idx<Player>) -> Vec<ThingTemplateRef> {
    let makes = |it: &ThingTemplate| {
        let set =
            rules(w).TheNameKeyGenerator.findKey(&it.m_commandSetString).map(|key| rules(w).TheControlBar.m_commandSets.find(key)).filter(|set| set.is_some());
        let mut buttons = set
            .into_iter()
            .flat_map(|set| rules(w).commandSet(set).m_command)
            .filter(|button| button.is_some())
            .map(|button| rules(w).commandButton(button).m_command);
        buttons.any(|it| [GUICommandType::GUI_COMMAND_UNIT_BUILD, GUICommandType::GUI_COMMAND_PLAYER_UPGRADE].contains(&it))
    };
    ofSide(w, player)
        .filter(|(_, it)| it.isKindOf(KindOfType::KINDOF_STRUCTURE) && !it.isKindOf(KindOfType::KINDOF_COMMANDCENTER) && makes(it))
        .map(|(at, _)| at)
        .collect()
}
fn armyOf(w: &Now, player: Idx<Player>) -> Vec<ThingTemplateRef> {
    let is = |it: &ThingTemplate| {
        (it.isKindOf(KindOfType::KINDOF_INFANTRY) || it.isKindOf(KindOfType::KINDOF_VEHICLE))
            && !it.isKindOf(KindOfType::KINDOF_AIRCRAFT)
            && !it.isKindOf(KindOfType::KINDOF_DRONE)
    };
    ofSide(w, player).filter(|(_, it)| is(it) && !COUNTED.iter().any(|(kind, _)| kindsOfTemplate(rules(w), it) & kind != 0)).map(|(at, _)| at).collect()
}
fn give(w: &mut World, player: Idx<Player>, thing: ThingTemplateRef, around: Coord3D, minRadius: f32, maxRadius: f32) -> Option<Obj> {
    PartitionManager_update(w);
    w.now(player, |w| {
        let at = PartitionManager_findPositionAround(w, &around, &FindPositionOptions { minRadius, maxRadius, ..Default::default() })?;
        let team = w[player].m_defaultTeam;
        let it = TheThingFactory_newObject(w, thing, team);
        setPosition(&mut w.be(it), &at);
        if Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) {
            Pathfinder_addObjectToPathfindMap(w, it);
            economy::onBuildComplete(w, it);
            Player::onStructureConstructionComplete(w, player, None, it, false)
        }
        Some(it)
    })
}
