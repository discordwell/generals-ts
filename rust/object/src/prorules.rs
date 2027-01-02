//! Ours and not translated: what a game forbids or limits beside its rules, as people who play against each other agree on it. docs/pro-rules.md says of each rule exactly what it does. A game carries them as a text
//! (`ProRules::read`), and has them from its start to its end. Without any nothing of this is asked. What a balance set bans and limits (`Rules::TheBans`, docs/balance.md) is asked at the same places.
//!
//! What a rule speaks of is recognised by its modules, kinds and powers, and only where they do not tell it by its name. The functions of the original ask here at the place where they decide, so an order that is forbidden does
//! nothing, whoever gives it and however. How many a player has of a kind is counted in the crate `economy`, which knows what his factories make.

use crate::*;
use enums::*;
use world::{Idx, One, W, World};
use xfer::State;

/// Of each rule its name, and the highest number that it can have: 1 is a rule that is there or not. Recordings hold these names, so they stay, in this order.
macro_rules! rules {
    ($($name:ident = $most:literal),* $(,)?) => {
        #[allow(non_camel_case_types)]
        #[derive(Clone, Copy, PartialEq, Eq, Debug)]
        pub enum ProRule { $($name),* }
        const RULES: &[(&str, ProRule, u16)] = &[$((stringify!($name), ProRule::$name, $most)),*];
    };
}
rules! {
    noSuperweapons = 1,
    silos = 2,
    oneCannon = 1,
    noAuroras = 1,
    noDemoBikes = 1,
    noDemolitions = 1,
    noNukeMigs = 1,
    noNeutron = 1,
    noStealthComanches = 1,
    combatChinooks = 99,
    humvees = 99,
    battleBuses = 99,
    nukeCannons = 99,
    hackers = 99,
    blackMarkets = 99,
    dropZones = 99,
    carpetBombing = 8,
    noAircraft = 1,
    truce = 60,
    startingMoney = 999,
    units = 2000,
    placedDefences = 1,
}
use ProRule as R;

/// Things that a rule speaks of, as bits: one thing can be several of them.
pub mod forbiddenKinds {
    pub const CANNON: u16 = 1;
    pub const SILO: u16 = 2;
    pub const OTHER_SUPERWEAPON: u16 = 4;
    pub const AURORA: u16 = 8;
    pub const TERRORIST: u16 = 0x10;
    pub const CAPTURER: u16 = 0x20;
    pub const COMBAT_CHINOOK: u16 = 0x40;
    pub const HUMVEE: u16 = 0x80;
    pub const BATTLE_BUS: u16 = 0x100;
    pub const NUKE_CANNON: u16 = 0x200;
    pub const HACKER: u16 = 0x400;
    pub const BLACK_MARKET: u16 = 0x800;
    pub const DROP_ZONE: u16 = 0x1000;
    pub const AIRCRAFT: u16 = 0x2000;
    /// A soldier, a vehicle or an aircraft, and nobody who builds or gathers
    pub const UNIT: u16 = 0x4000;
}
use forbiddenKinds::*;

/// Those of which a rule says how many a player may have.
pub const COUNTED: [(u16, ProRule); 8] = [
    (COMBAT_CHINOOK, R::combatChinooks),
    (HUMVEE, R::humvees),
    (BATTLE_BUS, R::battleBuses),
    (NUKE_CANNON, R::nukeCannons),
    (HACKER, R::hackers),
    (BLACK_MARKET, R::blackMarkets),
    (DROP_ZONE, R::dropZones),
    (UNIT, R::units),
];
/// Those that a rule forbids, by their names
pub const UPGRADES: [(&str, ProRule); 5] = [
    ("Demo_Upgrade_SuicideBomb", R::noDemolitions),
    ("Upgrade_ChinaTacticalNukeMig", R::noNukeMigs),
    ("Upgrade_ChinaNeutronShells", R::noNeutron),
    ("Upgrade_ChinaEMPMines", R::noNeutron),
    ("AirF_Upgrade_StealthComanche", R::noStealthComanches),
];

/// The rules of this game, 0 for each that it does not have
#[derive(Clone, Default)]
pub struct ProRules {
    /// It has any, or its balance set bans or limits something.
    on: bool,
    values: [u16; RULES.len()],
    /// Of each thing that the files have what the rules call it
    kinds: Vec<u16>,
}
impl One for ProRules {
    const NUMBER: usize = ones::PRO_RULES;
}
impl State for ProRules {
    fn put(&self, to: &mut Vec<u8>) {
        self.on.put(to);
        self.values.put(to);
        self.kinds.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.on.take(from)?;
        self.values.take(from)?;
        self.kinds.take(from)
    }
}
impl ProRules {
    /// From the text in which settings, recordings, saved games and rooms say them: names with a comma between them, and behind the name its number if it can be above 1. None when there is a rule or a number in it that this
    /// program does not know: such a game cannot be played here.
    pub fn read(text: &str, rules: &Rules) -> Option<ProRules> {
        let mut it = ProRules::default();
        for word in text.split(',').filter(|_| !text.is_empty()) {
            let digits = word.trim_start_matches(|c: char| c.is_ascii_alphabetic());
            let (_, rule, most) = RULES.iter().find(|(name, _, _)| *name == &word[..word.len() - digits.len()])?;
            let value =
                if *most == 1 { digits.is_empty().then_some(1)? } else { digits.parse().ok().filter(|_| digits.bytes().all(|c| c.is_ascii_digit()))? };
            if value < 1 || value > *most {
                return None;
            }
            it.values[*rule as usize] = value
        }
        it.on = it.values.iter().any(|value| *value != 0) || !rules.TheBans.isEmpty();
        if it.on {
            it.kinds = rules.TheThingFactory.iter().map(|(_, thing)| kindsOfTemplate(rules, thing)).collect()
        }
        Some(it)
    }
    pub fn write(&self) -> String {
        let all = RULES.iter().filter(|(_, rule, _)| self.has(*rule));
        all.map(|(name, rule, most)| if *most > 1 { format!("{name}{}", self.get(*rule)) } else { (*name).to_string() }).collect::<Vec<_>>().join(",")
    }
    pub fn get(&self, rule: ProRule) -> u16 {
        self.values[rule as usize]
    }
    /// The game has any rules at all.
    pub fn isOn(&self) -> bool {
        self.on
    }
    pub fn has(&self, rule: ProRule) -> bool {
        self.get(rule) != 0
    }
}
pub fn kindOfPower(kind: SpecialPowerType) -> u16 {
    use SpecialPowerType as T;
    match kind {
        T::SPECIAL_PARTICLE_UPLINK_CANNON | T::SUPW_SPECIAL_PARTICLE_UPLINK_CANNON | T::LAZR_SPECIAL_PARTICLE_UPLINK_CANNON => CANNON,
        T::SPECIAL_NEUTRON_MISSILE | T::NUKE_SPECIAL_NEUTRON_MISSILE | T::SUPW_SPECIAL_NEUTRON_MISSILE => SILO,
        T::SPECIAL_SCUD_STORM | T::SUPR_SPECIAL_CRUISE_MISSILE => OTHER_SUPERWEAPON,
        T::SPECIAL_INFANTRY_CAPTURE_BUILDING => CAPTURER,
        _ => 0,
    }
}
/// What the rules call a thing of the files
pub fn kindsOfTemplate(rules: &Rules, thing: &ThingTemplate) -> u16 {
    let modules = &thing.m_behaviorModuleInfo;
    let has = |class: u16| modules.iter().any(|it| it.class == class);
    let powers = modules.iter().filter_map(|it| rules.moduleDatas.find::<SpecialPowerModuleData>(it.data)).filter(|it| it.m_specialPowerTemplate.is_some());
    let mut kinds = powers.fold(0, |kinds, it| kinds | kindOfPower(rules.specialPower(it.m_specialPowerTemplate).m_type));
    let passengersFire = modules.iter().any(|it| rules.moduleDatas.find::<OpenContainModuleData>(it.data).is_some_and(|it| it.m_passengersAllowedToFire));
    let isSupersonic = |it: &JetAIUpdateModuleData| it.m_attackingLoco == LocomotorSetType::LOCOMOTORSET_SUPERSONIC;
    let is = |kind| thing.isKindOf(kind);
    let isCombatChinook = has(classes::CHINOOK_AI_UPDATE) && passengersFire && is(KindOfType::KINDOF_HARVESTER);
    let mut set = |kind: u16, holds: bool| kinds |= if holds { kind } else { 0 };
    set(AURORA, modules.iter().any(|it| rules.moduleDatas.find::<JetAIUpdateModuleData>(it.data).is_some_and(isSupersonic)));
    set(COMBAT_CHINOOK, isCombatChinook);
    set(TERRORIST, has(classes::CONVERT_TO_CAR_BOMB_CRATE_COLLIDE));
    set(HACKER, has(classes::HACK_INTERNET_AI_UPDATE));
    set(BATTLE_BUS, has(classes::UNDEAD_BODY) && passengersFire);
    set(NUKE_CANNON, has(classes::DEPLOY_STYLE_AI_UPDATE) && !is(KindOfType::KINDOF_DRONE));
    set(BLACK_MARKET, is(KindOfType::KINDOF_FS_TECHNOLOGY) && has(classes::AUTO_DEPOSIT_UPDATE));
    set(DROP_ZONE, is(KindOfType::KINDOF_FS_TECHNOLOGY) && has(classes::OCL_UPDATE));
    set(HUMVEE, thing.m_nameString.ends_with(b"AmericaVehicleHumvee"));
    // Those that only gather supplies are no aircraft here: without them there would be no money.
    set(AIRCRAFT, is(KindOfType::KINDOF_AIRCRAFT) && (isCombatChinook || !is(KindOfType::KINDOF_HARVESTER)));
    use KindOfType as K;
    let isAny = |kinds: &[KindOfType]| kinds.iter().any(|kind| is(*kind));
    let isServant = isAny(&[K::KINDOF_DOZER, K::KINDOF_HARVESTER, K::KINDOF_DRONE, K::KINDOF_IGNORED_IN_GUI]);
    set(UNIT, isAny(&[K::KINDOF_INFANTRY, K::KINDOF_VEHICLE, K::KINDOF_AIRCRAFT]) && (isCombatChinook || !isServant));
    kinds
}

pub fn proRules<'w>(w: &'w W) -> &'w ProRules {
    w.the::<ProRules>()
}
/// 0 for a thing that no rule speaks of
pub fn forbiddenKindsOf(w: &W, thing: ThingTemplateRef) -> u16 {
    if thing.is_none() { 0 } else { proRules(w).kinds.get(rules(w).TheThingFactory.getFinalOverride(thing).index()).copied().unwrap_or(0) }
}
fn mayHaveCannon(w: &W, player: Idx<Player>) -> bool {
    proRules(w).has(R::oneCannon) && w[player].m_side[..] == *b"AmericaSuperWeaponGeneral"
}
fn mayHaveSilo(w: &W, player: Idx<Player>) -> bool {
    let (side, base) = (&w[player].m_side[..], &w[player].m_baseSide[..]);
    match proRules(w).get(R::silos) {
        0 => false,
        2 => base == b"China",
        _ => side == b"China" || side == b"ChinaTankGeneral",
    }
}
/// Whether it is one of these, whose last overrides they are
fn isAmong(w: &W, thing: ThingTemplateRef, these: &[ThingTemplateRef]) -> bool {
    thing.is_some() && !these.is_empty() && these.contains(&rules(w).TheThingFactory.getFinalOverride(thing))
}
/// What a player may never build
pub fn isForbidden(w: &W, player: Idx<Player>, thing: ThingTemplateRef) -> bool {
    let pro = proRules(w);
    if !pro.on {
        return false;
    }
    if isAmong(w, thing, &rules(w).TheBans.things) {
        return true;
    }
    let kinds = forbiddenKindsOf(w, thing);
    let has = |kind: u16| kinds & kind != 0;
    pro.has(R::noSuperweapons) && (has(OTHER_SUPERWEAPON) || has(CANNON) && !mayHaveCannon(w, player) || has(SILO) && !mayHaveSilo(w, player))
        || pro.has(R::noAuroras) && has(AURORA)
        || pro.has(R::noAircraft) && has(AIRCRAFT)
}
/// Whether a player has as many of such a thing as he may have
pub fn hasEnough(w: &W, player: Idx<Player>, thing: ThingTemplateRef) -> bool {
    let pro = proRules(w);
    if !pro.on {
        return false;
    }
    let kinds = forbiddenKindsOf(w, thing);
    let one = if pro.has(R::noSuperweapons) { kinds & (CANNON | SILO) } else { 0 };
    let countOf = |kind: u16| Player_countForbidden(w, player, &|it| forbiddenKindsOf(w, it) & kind != 0);
    let isLimited =
        |(most, things): &(i32, Vec<ThingTemplateRef>)| isAmong(w, thing, things) && Player_countForbidden(w, player, &|it| isAmong(w, it, things)) >= *most;
    one != 0 && countOf(one) >= 1
        || COUNTED.iter().any(|(kind, rule)| kinds & kind != 0 && pro.has(*rule) && countOf(*kind) >= pro.get(*rule) as i32)
        || rules(w).TheBans.limits.iter().any(isLimited)
}
/// For computer players, who leave out what they cannot get, and for whatever comes without being built
pub fn isOutOfReach(w: &W, player: Idx<Player>, thing: ThingTemplateRef) -> bool {
    isForbidden(w, player, thing) || hasEnough(w, player, thing)
}
/// What an upgrade makes of a building: of a fake one the real one
pub fn replacementOf(w: &W, object: Obj, upgrade: UpgradeTemplateRef) -> ThingTemplateRef {
    let name = &rules(w).TheUpgradeCenter[upgrade].m_name;
    let replaces = w[object]
        .m_behaviors
        .iter()
        .filter(|module| module.class() == classes::REPLACE_OBJECT_UPGRADE)
        .map(|module| data::<ReplaceObjectUpgradeModuleData>(w, *module));
    let mut names = replaces.filter(|it| it.m_upgradeMuxData.m_activationUpgradeNames.contains(name)).map(|it| &it.m_replaceObjectName);
    let key = names.next().and_then(|name| rules(w).TheNameKeyGenerator.findKey(name));
    key.map_or(ThingTemplateRef::NONE, |key| rules(w).TheThingFactory.find(key))
}
/// An upgrade that nobody may buy, or that would give a real building where no more may be had
pub fn isUpgradeForbidden(w: &W, object: Obj, upgrade: UpgradeTemplateRef) -> bool {
    if !proRules(w).on {
        return false;
    }
    let name = &rules(w).TheUpgradeCenter[upgrade].m_name[..];
    rules(w).TheBans.upgrades.contains(&upgrade)
        || UPGRADES.iter().any(|(it, rule)| it.as_bytes() == name && proRules(w).has(*rule))
        || Object::getControllingPlayer(w, object).is_some_and(|player| isOutOfReach(w, player, replacementOf(w, object, upgrade)))
}
/// A superweapon that its owner may not fire, wherever he has it from. Of several cannons that one may have been captured only the oldest fires.
pub fn isPowerForbidden(w: &W, object: Obj, power: SpecialPowerTemplateRef) -> bool {
    if power.is_none() {
        return false;
    }
    let banned = &rules(w).TheBans.powers;
    if !banned.is_empty() && banned.contains(&rules(w).TheSpecialPowerStore.getFinalOverride(power)) {
        return true;
    }
    if !proRules(w).has(R::noSuperweapons) {
        return false;
    }
    let kind = kindOfPower(rules(w).specialPower(power).m_type);
    if kind & (CANNON | SILO | OTHER_SUPERWEAPON) == 0 {
        return false;
    }
    let Some(player) = Object::getControllingPlayer(w, object).filter(|player| kind == CANNON && mayHaveCannon(w, *player)) else { return true };
    let isOlder = |it: Obj| w.getID(it).0 < w.getID(object).0 && forbiddenKindsOf(w, w[it].m_template) & CANNON != 0 && !w[it].isEffectivelyDead();
    Player::objects(w, player).any(isOlder)
}
/// A science that nobody may have, or that the player's rank does not allow yet
pub fn isScienceTooEarly(w: &W, player: Idx<Player>, science: ScienceType) -> bool {
    if rules(w).TheBans.sciences.contains(&science) {
        return true;
    }
    let rank = proRules(w).get(R::carpetBombing) as i32;
    let mut powers = rules(w).TheSpecialPowerStore.iter();
    w[player].m_rankLevel < rank && powers.any(|(_, it)| it.m_type == SpecialPowerType::AIRF_SPECIAL_CARPET_BOMB && it.m_requiredScience == science)
}
/// Who may not get onto a Combat Cycle
pub fn isRiderForbidden(w: &W, rider: ThingTemplateRef) -> bool {
    proRules(w).has(R::noDemoBikes) && forbiddenKindsOf(w, rider) & TERRORIST != 0
}
/// Who comes with a cycle instead: the one of its riders who can capture buildings, or else the first who may
pub fn findRiderInstead(w: &W, riders: &[ThingTemplateRef]) -> Option<ThingTemplateRef> {
    let mut all = riders.iter().copied().filter(|rider| rider.is_some() && !isRiderForbidden(w, *rider));
    let first = all.clone().next();
    all.find(|rider| forbiddenKindsOf(w, *rider) & CAPTURER != 0).or(first)
}

// ---- the truce

/// Frames until the truce is over
pub fn truceLeft(w: &W) -> u32 {
    (proRules(w).get(R::truce) as u32 * 60 * w.steps()).saturating_sub(w.getFrame())
}
/// `PlayerList::m_truce` for the frame that begins, so that whoever asks for a relation has only that to look at
pub fn settleTruce(w: &mut World) {
    let holds = w.frame < w.the::<ProRules>().get(R::truce) as u32 * 60 * w.steps();
    let players = &w.the::<PlayerList>().m_players;
    let keep = if holds {
        players.iter().filter(|player| w[**player].m_isPlayableSide).fold(Players::NONE, |all, it| all | Players::of(w[*it].m_playerIndex))
    } else {
        Players::NONE
    };
    w.the_mut::<PlayerList>().m_truce = keep
}
/// This game has these rules from now on.
pub fn enforceProRules(w: &mut World, rules: ProRules) {
    w.put(rules);
    settleTruce(w)
}
/// Whether two players have to leave each other alone
pub fn areInTruce(w: &W, one: u8, other: u8) -> bool {
    let list = w.the::<PlayerList>();
    one != other && list.m_truce.has(one) && list.m_truce.has(other) && list.getRelationship(one, other) != Relationship::ALLIES
}
fn isTruceNow(w: &W) -> bool {
    !w.the::<PlayerList>().m_truce.isEmpty()
}
/// The same for the owners of two things
pub fn isTruce(w: &W, one: Obj, other: Obj) -> bool {
    isTruceNow(w) && Object::getPlayerIndex(w, one).zip(Object::getPlayerIndex(w, other)).is_some_and(|(one, other)| areInTruce(w, one, other))
}
/// Harm that somebody does to somebody during the truce, also when he is no more himself
pub fn isHarmForbidden(w: &W, victim: Obj, info: &DamageInfo) -> bool {
    if !isTruceNow(w) {
        return false;
    }
    if let Some(source) = w.findObjectByID(info.in_.m_sourceID) {
        return isTruce(w, source, victim);
    }
    let mask = info.in_.m_sourcePlayerMask;
    let Some(his) = Object::getPlayerIndex(w, victim).filter(|_| !mask.isEmpty()) else { return false };
    let mine = mask.0.trailing_zeros() as u8;
    areInTruce(w, mine, his)
}
