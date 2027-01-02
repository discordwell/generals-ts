//! Not in the original: what a thing is worth against others, out of its template: its weapons, its armor, its health and its price. A computer player of the level Brutal chooses by it what it trains, and whether it can win a fight.
//! No kind of thing is known here by its name, so it holds for those of a pack too.

use crate::brutal::within;
use crate::*;
use bitflags::{ArmorSetFlags, KindOfMaskType, WeaponSetFlags};
use math::trig::Sqrt;
use math::wwmath::WWMath;

/// One weapon against one kind of thing
#[derive(Clone, Copy, Default)]
struct Gun {
    kind: DamageType,
    /// What it deals in a second, before armor
    damage: Real,
    radius: Real,
    range: Real,
    antiMask: u32,
    /// It goes off where its owner stands, and he dies of it: what it does once
    once: Option<Real>,
    /// Only a power fires it, and for that one has to stand outside: who locks on to a vehicle.
    isByPower: bool,
}
/// What counts of a template in a fight
#[derive(Clone)]
pub struct Fighter {
    guns: Vec<Gun>,
    armor: ArmorTemplateRef,
    health: Real,
    pub cost: Real,
    isInfantry: bool,
    flies: bool,
    crusher: u8,
    crushable: u8,
    /// How far it gets in a second, 0 for what stands
    pub speed: Real,
}

/// A weapon that needs its home to reload fires once in so many seconds.
const SECONDS_TO_FLY_HOME: Real = 25.0;

/// What upgrades have changed of a kind of soldiers
#[derive(Clone, Copy, Default, PartialEq)]
pub(crate) struct Upgraded {
    /// Another weapon
    weapons: bool,
    /// More out of the same weapon
    bonus: bool,
    armor: bool,
    health: Real,
}
impl Upgraded {
    pub(crate) fn armorOf(&self, thing: &ThingTemplate) -> ArmorTemplateRef {
        let mut plates = ArmorSetFlags::default();
        plates.set(ArmorSetType::ARMORSET_PLAYER_UPGRADE, self.armor);
        thing.findArmorTemplateSet(plates).map_or(ArmorTemplateRef::NONE, |i| thing.m_armorTemplateSets[i as usize].m_template)
    }
}
/// What this kind is with those upgrades that `has` says yes to
pub(crate) fn upgradedBy(w: &W, thing: ThingTemplateRef, has: impl Fn(&AsciiString) -> bool) -> Upgraded {
    let mut it = Upgraded::default();
    for module in &rules(w).thing(thing).m_behaviorModuleInfo {
        let datas = &rules(w).moduleDatas;
        if let Some(data) = datas.find::<MaxHealthUpgradeModuleData>(module.data) {
            if data.m_upgradeMuxData.m_activationUpgradeNames.iter().any(&has) {
                it.health += data.m_addMaxHealth
            }
            continue;
        }
        let what = match &module.first {
            name if *name == "WeaponSetUpgrade" => &mut it.weapons,
            name if *name == "WeaponBonusUpgrade" => &mut it.bonus,
            name if *name == "ArmorUpgrade" => &mut it.armor,
            _ => continue,
        };
        if let Some(data) = datas.find::<UpgradeModuleData>(module.data) {
            *what |= data.m_upgradeMuxData.m_activationUpgradeNames.iter().any(&has)
        }
    }
    it
}

fn gunOf(w: &W, weapon: WeaponTemplateRef, hasBonus: bool) -> Gun {
    let t = &rules(w).TheWeaponStore[weapon];
    let perSecond = stepsPerSecond(w) as Real;
    let (shots, pause) = (t.m_clipSize.max(1) as Real, t.m_minDelayBetweenShots.max(1) as Real / perSecond);
    let reload = if t.getAutoReloadsClip() { t.m_clipReloadTime as Real / perSecond } else { SECONDS_TO_FLY_HOME };
    // Some fire faster the longer they fire.
    let mut bonus = WeaponBonus::default();
    if let Some(own) = t.m_extraBonus.as_ref().filter(|_| t.m_continuousFireTwoShotsNeeded < i32::MAX) {
        own.appendBonuses(1 << WeaponBonusConditionType::WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST.0, &mut bonus)
    }
    if let Some(own) = t.m_extraBonus.as_ref().filter(|_| hasBonus) {
        own.appendBonuses(1 << WeaponBonusConditionType::WEAPONBONUSCONDITION_PLAYER_UPGRADE.0, &mut bonus)
    }
    let pause = pause / bonus.getField(WeaponBonus_Field::RATE_OF_FIRE);
    let time = if t.m_clipSize > 0 { shots * pause + reload } else { pause };
    // What does no harm by itself: orders in the form of a weapon
    const NO_HARM: [DamageType; 9] = [
        DamageType::DAMAGE_DEPLOY,
        DamageType::DAMAGE_DISARM,
        DamageType::DAMAGE_HACK,
        DamageType::DAMAGE_STATUS,
        DamageType::DAMAGE_HEALING,
        DamageType::DAMAGE_SUBDUAL_MISSILE,
        DamageType::DAMAGE_SUBDUAL_VEHICLE,
        DamageType::DAMAGE_SUBDUAL_BUILDING,
        DamageType::DAMAGE_SUBDUAL_UNRESISTABLE,
    ];
    let isHarm = !NO_HARM.contains(&t.m_damageType);
    let damage = if isHarm { t.m_primaryDamage * bonus.getField(WeaponBonus_Field::DAMAGE) * shots / time } else { 0.0 };
    Gun {
        kind: t.m_damageType,
        damage,
        radius: t.m_primaryDamageRadius,
        range: t.m_attackRange * bonus.getField(WeaponBonus_Field::RANGE),
        antiMask: t.m_antiMask,
        once: (isHarm && t.m_damageDealtAtSelfPosition).then_some(t.m_primaryDamage),
        isByPower: false,
    }
}
/// How far he comes in a second
pub(crate) fn speedOf(w: &W, thing: &ThingTemplate) -> Real {
    let ai = thing.m_behaviorModuleInfo.iter().find_map(|module| rules(w).moduleDatas.find::<AIUpdateModuleData>(module.data));
    let way = ai.and_then(|ai| ai.getLocomotorSet(LocomotorSetType::LOCOMOTORSET_NORMAL)?.first().copied()).filter(|way| way.is_some());
    way.map_or(0.0, |way| rules(w).TheLocomotorStore[way].m_maxSpeed * stepsPerSecond(w) as Real)
}
/// As it is for everybody, without upgrades
pub(crate) fn fighter(w: &W, thing: ThingTemplateRef) -> Fighter {
    fighterWith(w, thing, Upgraded::default())
}
pub(crate) fn hasLearned(w: &W, player: Idx<Player>, name: &AsciiString) -> bool {
    findUpgrade(w, name).is_some_and(|(_, upgrade)| w[player].hasUpgradeComplete(upgrade.m_upgradeMask))
}
pub(crate) fn fighterWith(w: &W, thing: ThingTemplateRef, upgraded: Upgraded) -> Fighter {
    let template = rules(w).thing(thing);
    let mut set = WeaponSetFlags::default();
    set.set(WeaponSetType::WEAPONSET_PLAYER_UPGRADE, upgraded.weapons);
    let weapons = template.findWeaponTemplateSet(set).map(|i| template.m_weaponTemplateSets[i as usize].m_template);
    let locks = crate::aiming::canLock(w, thing);
    let isByPower = |slot: usize| locks && slot == WeaponSlotType::SECONDARY_WEAPON.0 as usize;
    let weapons = weapons.into_iter().flatten().enumerate().filter(|(_, weapon)| weapon.is_some());
    let mut guns: Vec<Gun> = weapons.map(|(slot, weapon)| Gun { isByPower: isByPower(slot), ..gunOf(w, weapon, upgraded.bonus) }).collect();
    // Some shoot by those who stand on them.
    if template.isKindOf(KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS) {
        let spawn = template.m_behaviorModuleInfo.iter().find_map(|module| rules(w).moduleDatas.find::<SpawnBehaviorModuleData>(module.data));
        let whom = spawn.and_then(|spawn| Some((findTemplate(w, spawn.m_spawnTemplateNameData.first()?)?, spawn.m_spawnNumberData)));
        if let Some((thing, many)) = whom {
            guns = fighter(w, thing).guns;
            guns.iter_mut().for_each(|gun| gun.damage *= many as Real)
        }
    }
    let armor = upgraded.armorOf(template);
    let body = template.m_behaviorModuleInfo.iter().find_map(|module| rules(w).moduleDatas.find::<ActiveBodyModuleData>(module.data));
    Fighter {
        guns,
        armor,
        health: body.map_or(1.0, |body| body.m_maxHealth) + upgraded.health,
        cost: if template.m_buildCost == 0 { 100.0 } else { template.m_buildCost as Real },
        isInfantry: template.isKindOf(KindOfType::KINDOF_INFANTRY),
        flies: template.isKindOf(KindOfType::KINDOF_AIRCRAFT),
        crusher: template.m_crusherLevel,
        crushable: template.m_crushableLevel,
        speed: speedOf(w, template),
    }
}
impl Fighter {
    /// One who can come back as often
    pub fn repaired(self, times: Real) -> Fighter {
        Fighter { health: self.health * times, ..self }
    }
    /// As he fights out of a vehicle
    pub fn riding(mut self) -> Fighter {
        self.guns.retain(|gun| !gun.isByPower);
        self
    }
    pub fn flies(&self) -> bool {
        self.flies
    }
    pub fn isArmed(&self) -> bool {
        self.guns.iter().any(|gun| gun.damage > 0.0)
    }
    /// He has a weapon of which he does not die. Who can blow himself up beside that is no bomb.
    fn shoots(&self) -> bool {
        self.guns.iter().any(|gun| gun.once.is_none() && gun.damage > 0.0)
    }
    /// The share of this one's health that the best of my weapons takes away in a second, and how far that one reaches
    fn bite(&self, w: &W, other: &Fighter) -> (Real, Real) {
        let mask = match (other.flies, other.isInfantry) {
            (false, _) => WeaponAntiMaskType::WEAPON_ANTI_GROUND,
            (true, false) => WeaponAntiMaskType::WEAPON_ANTI_AIRBORNE_VEHICLE,
            (true, true) => WeaponAntiMaskType::WEAPON_ANTI_AIRBORNE_INFANTRY,
        };
        let mut best: (Real, Real) = (0.0, 0.0);
        let shoots = self.shoots();
        for gun in self.guns.iter().filter(|gun| gun.antiMask & mask.0 as u32 != 0 && !(shoots && gun.once.is_some())) {
            let damage = if other.armor.is_some() { rules(w).TheArmorStore[other.armor].adjustDamage(gun.kind, gun.damage) } else { gun.damage };
            // Soldiers stand close together.
            let several = 1.0 + within(gun.radius, 0.0, 50.0) / if other.isInfantry { 80.0 } else { 20.0 };
            let bite = damage * several / other.health;
            if bite > best.0 {
                best = (bite, gun.range)
            }
        }
        best
    }
    /// How far its farthest weapon that does harm reaches
    pub fn reach(&self) -> Real {
        self.guns.iter().filter(|gun| gun.damage > 0.0).fold(0.0, |most: Real, gun| if gun.range > most { gun.range } else { most })
    }
    pub fn biteAndReach(&self, w: &W, other: &Fighter) -> (Real, Real) {
        self.bite(w, other)
    }
    pub fn biteOf(&self, w: &W, other: &Fighter) -> Real {
        self.bite(w, other).0
    }
    /// What I take from the other one for what he takes from me, in money, when both have spent the same: 1 is even. Its form is Lanchester's law, and its numbers are those that come nearest to what every kind has taken from every other one in
    /// 480 battles of computers with all twelve armies.
    pub fn exchange(&self, w: &W, other: &Fighter) -> Real {
        if let Some((gun, once)) = self.guns.iter().find_map(|gun| Some((gun, gun.once?))).filter(|_| !self.shoots()) {
            if other.flies {
                return 0.0;
            }
            // So much of one that stands beside him, and of some around that one. Most do not get there.
            let damage = if other.armor.is_some() { rules(w).TheArmorStore[other.armor].adjustDamage(gun.kind, once) } else { once };
            let several = 1.0 + within(gun.radius, 0.0, 60.0) / if other.isInfantry { 20.0 } else { 40.0 };
            return ways::ONCE() * within(damage / other.health, 0.0, 1.0) * several * other.cost / self.cost;
        }
        let ((mut mine, myRange), (mut his, hisRange)) = (self.bite(w, other), other.bite(w, self));
        if mine <= 0.0 {
            return 0.0;
        }
        // Who reaches farther shoots longer, and who drives over soldiers needs no gun for those who have to come near him.
        let farther = within(1.0 + (myRange - hisRange) / 60.0, 0.45, 2.0);
        let under = |reach: Real| 0.09 * within(1.0 - reach / 200.0, 0.15, 1.0);
        if self.crushes(other) {
            mine += under(hisRange)
        }
        if other.crushes(self) {
            his += under(myRange)
        }
        let price = |it: &Fighter| WWMath::Powf(it.cost / 1000.0, 2.2);
        let (me, he) = (mine * farther / price(self), his / price(other));
        if me > he * 2500.0 { 50.0 } else { Sqrt(me / he) }
    }
    fn crushes(&self, other: &Fighter) -> bool {
        self.crusher > other.crushable && !other.flies
    }
    /// The same from 0 to 1, 0.5 is even.
    pub fn against(&self, w: &W, other: &Fighter) -> Real {
        let exchange = self.exchange(w, other);
        exchange / (1.0 + exchange)
    }
    /// How much more or less one of this sort achieves in the hands of this player than its numbers say. Out of some hundred battles each: a vehicle that fires fast lives long among soldiers on foot, and a flame thrower does not get near.
    pub fn experience(&self) -> Real {
        if self.isInfantry || self.flies {
            return 1.0;
        }
        let first = self.guns.iter().fold(None::<&Gun>, |best, gun| if best.is_none_or(|best| gun.damage > best.damage) { Some(gun) } else { best });
        match first.map(|gun| gun.kind) {
            Some(DamageType::DAMAGE_GATTLING | DamageType::DAMAGE_SMALL_ARMS | DamageType::DAMAGE_COMANCHE_VULCAN) => ways::RAPID(),
            Some(DamageType::DAMAGE_FLAME) => ways::FLAMES(),
            _ => 1.0,
        }
    }
    pub fn isOnFoot(&self) -> bool {
        self.isInfantry
    }
    /// On foot, and his best weapon is one against men
    pub fn isRifleman(&self) -> bool {
        let first = self.guns.iter().fold(None::<&Gun>, |best, gun| if best.is_none_or(|best| gun.damage > best.damage) { Some(gun) } else { best });
        self.isInfantry
            && first.is_some_and(|gun| [DamageType::DAMAGE_SMALL_ARMS, DamageType::DAMAGE_GATTLING, DamageType::DAMAGE_COMANCHE_VULCAN].contains(&gun.kind))
    }
    /// How fast it takes down a building, for its price
    pub fn siege(&self, w: &W, building: &Fighter) -> Real {
        self.bite(w, building).0 / self.cost
    }
}

/// What one of these takes from one of those for what he loses, when both have cost the same: for whoever asks from outside
pub fn exchangeOf(w: &W, one: ThingTemplateRef, other: ThingTemplateRef) -> Real {
    fighter(w, one).exchange(w, &fighter(w, other))
}
/// It fights, goes where it is told, and is neither a building nor somebody who only works.
pub(crate) fn isSoldierKind(thing: &ThingTemplate) -> bool {
    let works = KindOfMaskType::of([
        KindOfType::KINDOF_STRUCTURE,
        KindOfType::KINDOF_IMMOBILE,
        KindOfType::KINDOF_DOZER,
        KindOfType::KINDOF_HARVESTER,
        KindOfType::KINDOF_MONEY_HACKER,
        KindOfType::KINDOF_PROJECTILE,
        KindOfType::KINDOF_DRONE,
        KindOfType::KINDOF_MOB_NEXUS,
    ]);
    thing.isKindOf(KindOfType::KINDOF_CAN_ATTACK) && !thing.isAnyKindOf(works)
}
