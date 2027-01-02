//! Ours and not translated: src/engine/filerepairs.ts in Rust: the repairs of the original's known faults that lie in the player's own files. Each is a rule over all that is loaded and asks what a thing is and not its name.
//! docs/repairs.md says what each fault is.

use crate::*;
use enums::*;
use math::basetype::PI;

type Thing = ThingTemplateRef;

/// The newest number of the repairs, as `REPAIRS` in src/engine/prorules.ts says it
pub const REPAIRS: i32 = 11;

impl Rules {
    /// For a game with so many of the repairs, one by the rules Optimized: behind the files and before the map, so that the numbers of a map hold as ever. 0: the original, in which nothing is changed.
    pub fn repairFiles(&mut self, repairs: i32) {
        self.repairs = repairs;
        if repairs == 0 {
            return;
        }
        for weapon in self.TheWeaponStore.iter_mut() {
            // Some have a weapon that hits nothing, so that whoever sits in them or on them shoots at aircraft. For that nobody has to turn, or to stop.
            if weapon.m_antiMask & WeaponAntiMaskType::WEAPON_ANTI_GROUND.0 as u32 == 0 && weapon.m_projectileName.is_empty() && weapon.m_primaryDamage < 0.01 {
                weapon.m_aimDelta = PI
            }
        }
        // The newest first, as the other engine goes over them: two things can have the same buttons.
        let mut things: Vec<Thing> = self.TheThingFactory.iter().map(|(at, _)| at).collect();
        things.reverse();
        // How everybody else runs in panic: some members of a mob in the files run as civilians do, and a hurt civilian stays slow.
        let others = things
            .iter()
            .filter(|thing| !self.TheThingFactory[**thing].m_behaviorModuleInfo.iter().any(|info| info.class == classes::MOB_MEMBER_SLAVED_UPDATE));
        let ways = others.filter_map(|thing| self.TheThingFactory[*thing].friend_getAIModuleInfo(self));
        let ways = ways.flat_map(|data| {
            self.moduleDatas.get::<AIUpdateModuleData>(data).getLocomotorSet(LocomotorSetType::LOCOMOTORSET_PANIC).cloned().unwrap_or_default()
        });
        let waysOfOthers: Vec<LocomotorTemplateRef> = ways.collect();
        for thing in &things {
            self.repairThing(*thing);
            self.repairAI(*thing, &waysOfOthers)
        }
        if repairs >= 4 {
            self.repairThingsOf4(&things)
        }
        // The shells of a barrage do not shoot each other down.
        let nuggets = self.TheObjectCreationListStore.iter().flat_map(|(_, list)| &list.m_nuggets);
        let shells = nuggets.filter_map(|nugget| match nugget {
            ObjectCreationNugget::DeliverPayload(it) => Some(it.m_data.m_visiblePayloadWeaponTemplate).filter(|it| it.is_some()),
            _ => None,
        });
        for weapon in shells.collect::<Vec<_>>() {
            self.TheWeaponStore[weapon].m_affectsMask |= WeaponAffectsMaskType::WEAPON_DOESNT_AFFECT_SIMILAR.0 as u32
        }
        // Whoever can be driven over by all is driven over by whoever touches him.
        let of = |rules: &Rules, thing: Thing| rules.TheThingFactory[thing].m_behaviorModuleInfo.iter().find(|it| it.class == classes::SQUISH_COLLIDE).cloned();
        let Some(squish) = things.iter().find_map(|thing| of(self, *thing)) else { return };
        let squish = self.forSomebodyElse(&squish);
        for thing in things {
            let it = &self.TheThingFactory[thing];
            let isSoldier = it.m_kindof.test(KindOfType::KINDOF_INFANTRY) && it.m_kindof.test(KindOfType::KINDOF_SELECTABLE);
            if isSoldier && it.m_crushableLevel == 0 && of(self, thing).is_none() {
                self.TheThingFactory[thing].m_behaviorModuleInfo.push(squish.clone())
            }
        }
    }

    /// A module that somebody gets from another one, with a name of its own: a saved game finds each module by it, and he may have that of the other one already.
    fn forSomebodyElse(&mut self, module: &ModuleInfo) -> ModuleInfo {
        let m_moduleTag = AsciiString::from(&format!("ModuleTag_{}", module.first)[..]);
        let mut data = self.moduleDatas.whole(module.data).copy();
        data.setModuleTagNameKey(self.TheNameKeyGenerator.nameToKey(&m_moduleTag));
        ModuleInfo { m_moduleTag, data: self.moduleDatas.push(data), ..module.clone() }
    }
    /// The numbers of the data of all its modules of this class
    fn dataOf(&self, thing: Thing, class: u16) -> Vec<u32> {
        self.TheThingFactory[thing].m_behaviorModuleInfo.iter().filter(|it| it.class == class).map(|it| it.data).collect()
    }
    fn repairThing(&mut self, thing: Thing) {
        let it = &mut self.TheThingFactory[thing];
        let has = |class: u16| it.m_behaviorModuleInfo.iter().any(|info| info.class == class);
        let (fades, sticks, plans) = (has(classes::LIFETIME_UPDATE), has(classes::STICKY_BOMB_UPDATE), has(classes::BATTLE_PLAN_UPDATE));
        let sabotages = it.m_behaviorModuleInfo.iter().any(|info| info.first.starts_with("Sabotage"));
        // What burns to death, and what flies off a wreck, is no target.
        if fades && !it.m_kindof.test(KindOfType::KINDOF_SELECTABLE) && (it.m_kindof.test(KindOfType::KINDOF_INFANTRY) || !it.m_kindof.any()) {
            it.m_kindof.set(KindOfType::KINDOF_UNATTACKABLE, true)
        }
        // A building without any weapon draws no fire as one that has some.
        if it.m_kindof.test(KindOfType::KINDOF_STRUCTURE) && !it.m_weaponTemplateSets.iter().any(WeaponTemplateSet::hasAnyWeapons) {
            it.m_kindof.set(KindOfType::KINDOF_CAN_ATTACK, false)
        }
        // Whoever goes into buildings to sabotage them has no use for a rank.
        it.m_isTrainable &= !sabotages;
        // What sticks to somebody is not thrown off him.
        if sticks {
            it.m_behaviorModuleInfo.retain(|info| info.class != classes::PHYSICS_BEHAVIOR)
        }
        // The cannon of a battle plan goes on looking for enemies after an order to attack.
        if plans {
            for mask in it.m_weaponTemplateSets.iter_mut().flat_map(|set| &mut set.m_autoChooseMask) {
                *mask = if *mask == 0 { u32::MAX } else { *mask }
            }
        }
        let buttons = it.m_commandSetString.clone();
        for data in self.dataOf(thing, classes::DEMO_TRAP_UPDATE) {
            let ignored = &mut self.moduleDatas.get_mut::<DemoTrapUpdateModuleData>(data).m_ignoreKindOf;
            ignored.set(KindOfType::KINDOF_STRUCTURE, true);
            ignored.set(KindOfType::KINDOF_CLEANUP_HAZARD, true)
        }
        // Nobody gets out of a vehicle that is crushed.
        for data in self.dataOf(thing, classes::EJECT_PILOT_DIE) {
            let crushed = [DeathType::DEATH_CRUSHED, DeathType::DEATH_SPLATTED].map(|death| 1u32.wrapping_shl(death.0.wrapping_sub(1) as u32));
            self.moduleDatas.get_mut::<EjectPilotDieModuleData>(data).m_dieMuxData.m_deathTypes &= !(crushed[0] | crushed[1])
        }
        for data in self.dataOf(thing, classes::STEALTH_UPDATE) {
            let stealth = self.moduleDatas.get_mut::<StealthUpdateModuleData>(data);
            // Whoever shoots is seen, also when he does it out of a building that is hidden.
            if stealth.m_stealthLevel & STEALTH_NOT_WHILE_ATTACKING as u32 != 0 {
                stealth.m_stealthLevel |= STEALTH_NOT_WHILE_RIDERS_ATTACKING as u32
            }
            // Hidden by a power of the player he is seen while he captures or hacks, as he is while he shoots.
            if stealth.m_grantedBySpecialPower {
                stealth.m_stealthLevel |= STEALTH_NOT_WHILE_USING_ABILITY as u32
            }
        }
        for data in self.dataOf(thing, classes::COMMAND_SET_UPGRADE) {
            let data = self.moduleDatas.get::<CommandSetUpgradeModuleData>(data);
            for after in [data.m_newCommandSet.clone(), data.m_newCommandSetAlt.clone()] {
                self.keepPowers(&buttons, &after)
            }
        }
    }
    fn repairAI(&mut self, thing: Thing, waysOfOthers: &[LocomotorTemplateRef]) {
        let it = &self.TheThingFactory[thing];
        let Some(data) = it.friend_getAIModuleInfo(self) else { return };
        let has = |class: u16| it.m_behaviorModuleInfo.iter().any(|info| info.class == class);
        let (deploys, isOfMob) = (has(classes::DEPLOY_STYLE_AI_UPDATE), has(classes::MOB_MEMBER_SLAVED_UPDATE));
        let isGuard = it.m_kindof.test(KindOfType::KINDOF_INFANTRY) && it.m_kindof.test(KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS);
        // Whoever blows himself up where he stands does not turn his gun to the front for it.
        let weapons = it.m_weaponTemplateSets.iter().flat_map(|set| set.m_template.iter().enumerate()).filter(|(_, weapon)| weapon.is_some());
        let (own, others) =
            weapons.fold(
                (0, 0),
                |(own, others), (slot, weapon)| {
                    if self.TheWeaponStore[*weapon].m_damageDealtAtSelfPosition { (own | 1 << slot, others) } else { (own, others | 1 << slot) }
                },
            );
        let ownSlots: u32 = own & !others;
        let ai = self.moduleDatas.get_mut::<AIUpdateModuleData>(data);
        for turret in ai.m_turretData.iter_mut().flatten().filter(|turret| turret.m_turretWeaponSlots & !ownSlots != 0) {
            turret.m_turretWeaponSlots &= !ownSlots
        }
        // A gun that deploys shoots at whom it is told to, and not first at whoever comes near while it deploys.
        if deploys {
            ai.m_autoAcquireEnemiesWhenIdle |= AutoAcquireStates::AAS_Idle_Not_While_Attacking.0 as u32
        }
        // The soldiers of a defence shoot at buildings by themselves as little as other defences do.
        if isGuard {
            ai.m_autoAcquireEnemiesWhenIdle &= !(AutoAcquireStates::AAS_Idle_Attack_Buildings.0 as u32)
        }
        // Members of a mob who are hurt and have been left behind run as fast as the others, or they never catch up, and die of it.
        for way in ai
            .getLocomotorSet(LocomotorSetType::LOCOMOTORSET_PANIC)
            .filter(|_| isOfMob)
            .into_iter()
            .flatten()
            .filter(|way| way.is_some() && !waysOfOthers.contains(way))
        {
            let way = &mut self.TheLocomotorStore[*way];
            way.m_maxSpeedDamaged = way.m_maxSpeed
        }
        // An upgrade makes nobody slower.
        let usual = ai.getLocomotorSet(LocomotorSetType::LOCOMOTORSET_NORMAL).cloned().unwrap_or_default();
        let upgraded = ai.m_locomotorTemplates.iter_mut().find(|(set, _)| *set == LocomotorSetType::LOCOMOTORSET_NORMAL_UPGRADED);
        if let Some((_, upgraded)) = upgraded
            && let (Some(before), Some(after)) = (usual.first().filter(|it| it.is_some()), upgraded.first().filter(|it| it.is_some()))
            && self.TheLocomotorStore[*after].m_maxSpeed < self.TheLocomotorStore[*before].m_maxSpeed
        {
            *upgraded = usual
        }
    }

    /// What came with the repairs of number 4
    fn repairThingsOf4(&mut self, all: &[Thing]) {
        for thing in all {
            // A gun that somebody carries does not turn itself. What its turret does not have it could fire only at whoever comes before it by chance.
            let ai = self.TheThingFactory[*thing].friend_getAIModuleInfo(self).map(|data| self.moduleDatas.get::<AIUpdateModuleData>(data));
            let slots = ai.iter().flat_map(|ai| ai.m_turretData.iter().flatten()).fold(0, |slots, turret| slots | turret.m_turretWeaponSlots);
            let it = &mut self.TheThingFactory[*thing];
            if slots != 0 && it.m_kindof.test(KindOfType::KINDOF_PORTABLE_STRUCTURE) {
                for set in &mut it.m_weaponTemplateSets {
                    set.m_template.iter_mut().enumerate().filter(|(slot, _)| slots >> slot & 1 == 0).for_each(|(_, weapon)| *weapon = WeaponTemplateRef::NONE)
                }
            }
            // Of several fields that somebody leaves behind when he dies, each by another upgrade, one does no harm of its own: then none does.
            let deaths = self.dataOf(*thing, classes::FIRE_WEAPON_WHEN_DEAD_BEHAVIOR).into_iter();
            let deaths = deaths.map(|data| self.moduleDatas.get::<FireWeaponWhenDeadBehaviorModuleData>(data).m_deathWeapon).filter(|weapon| weapon.is_some());
            let fields: Vec<_> = deaths.filter(|weapon| self.TheWeaponStore[*weapon].m_fireOCLs.iter().any(|list| list.is_some())).collect();
            if fields.iter().any(|field| self.TheWeaponStore[*field].m_primaryDamage == 0.0) {
                fields.iter().for_each(|field| self.TheWeaponStore[*field].m_primaryDamage = 0.0)
            }
        }
        // Who only disables vehicles does so by order only, when somebody with the same weapon does.
        let orders = AutoAcquireStates::AAS_Idle_No.0 as u32;
        let jammers: Vec<(Vec<WeaponTemplateRef>, u32)> = all.iter().filter_map(|thing| self.jammer(*thing)).collect();
        for (weapons, data) in &jammers {
            let isLikeMe = |(his, other): &&(Vec<WeaponTemplateRef>, u32)| {
                self.moduleDatas.get::<AIUpdateModuleData>(*other).m_autoAcquireEnemiesWhenIdle & orders != 0
                    && his.iter().any(|weapon| weapons.contains(weapon))
            };
            if jammers.iter().any(|it| isLikeMe(&it)) {
                self.moduleDatas.get_mut::<AIUpdateModuleData>(*data).m_autoAcquireEnemiesWhenIdle = orders
            }
        }
        // Who sabotages can do so to all that another one with the same picture can.
        let sabotages = |it: &ThingTemplate| it.m_behaviorModuleInfo.iter().filter(|info| info.first.starts_with("Sabotage")).cloned().collect::<Vec<_>>();
        let skills = all.iter().map(|thing| (*thing, self.TheThingFactory[*thing].m_buttonImageName.clone(), sabotages(&self.TheThingFactory[*thing])));
        let saboteurs: Vec<_> = skills.filter(|(_, _, his)| !his.is_empty()).collect();
        for (thing, picture, _) in &saboteurs {
            for skill in saboteurs.iter().filter(|(_, his, _)| his == picture).flat_map(|(_, _, skills)| skills) {
                if !self.TheThingFactory[*thing].m_behaviorModuleInfo.iter().any(|info| info.class == skill.class) {
                    let skill = self.forSomebodyElse(skill);
                    self.TheThingFactory[*thing].m_behaviorModuleInfo.push(skill)
                }
            }
        }
    }
    /// The weapons of somebody who does nothing but disable vehicles, and the data of his AI
    fn jammer(&self, thing: Thing) -> Option<(Vec<WeaponTemplateRef>, u32)> {
        let it = &self.TheThingFactory[thing];
        let weapons: Vec<_> = it.m_weaponTemplateSets.iter().flat_map(|set| set.m_template).filter(|weapon| weapon.is_some()).collect();
        let isOne = !weapons.is_empty() && weapons.iter().all(|weapon| self.TheWeaponStore[*weapon].m_damageType == DamageType::DAMAGE_SUBDUAL_VEHICLE);
        it.friend_getAIModuleInfo(self).filter(|_| isOne).map(|data| (weapons, data))
    }

    /// An upgrade that changes the buttons of a building takes none of its powers away and moves none of them where its place is free.
    fn keepPowers(&mut self, before: &AsciiString, after: &AsciiString) {
        let sets = &self.TheControlBar.m_commandSets;
        let find = |name: &AsciiString| self.TheNameKeyGenerator.findKey(name).map(|key| sets.find(key)).filter(|it| it.is_some());
        let (Some(before), Some(after)) = (find(before), find(after)) else { return };
        if before == after {
            return;
        }
        let isPower = |button: CommandButtonRef| {
            let kind = self.TheControlBar.m_commandButtons[button].m_command;
            kind == GUICommandType::GUI_COMMAND_SPECIAL_POWER || kind == GUICommandType::GUI_COMMAND_SPECIAL_POWER_CONSTRUCT
        };
        let mut buttons = sets[after].m_command;
        for (place, button) in sets[before].m_command.iter().enumerate().filter(|(_, button)| button.is_some() && isPower(**button)) {
            let (now, free) = (buttons.iter().position(|it| it == button), buttons.iter().position(|it| it.is_none()));
            let to = if buttons[place].is_none() { Some(place) } else { now.or(free) };
            let Some(to) = to.filter(|_| to != now) else { continue };
            if let Some(now) = now {
                buttons[now] = CommandButtonRef::NONE
            }
            buttons[to] = *button
        }
        self.TheControlBar.m_commandSets[after].m_command = buttons
    }
}
