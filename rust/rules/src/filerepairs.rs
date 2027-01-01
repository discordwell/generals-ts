//! Ours and not translated: src/engine/filerepairs.ts in Rust: the repairs of the original's known faults that lie in the player's own files. Each is a rule over all that is loaded and asks what a thing is and not its name.
//! docs/repairs.md says what each fault is.

use crate::*;
use enums::*;
use math::basetype::PI;

type Thing = ThingTemplateRef;

impl Rules {
    /// For a game by the rules Optimized: behind the files and before the map, so that the numbers of a map hold as ever.
    pub fn repairFiles(&mut self) {
        for weapon in self.TheWeaponStore.iter_mut() {
            // Some have a weapon that hits nothing, so that whoever sits in them or on them shoots at aircraft. For that nobody has to turn, or to stop.
            if weapon.m_antiMask & WeaponAntiMaskType::WEAPON_ANTI_GROUND.0 as u32 == 0 && weapon.m_projectileName.is_empty() && weapon.m_primaryDamage < 0.01 {
                weapon.m_aimDelta = PI
            }
        }
        // The newest first, as the other engine goes over them: two things can have the same buttons.
        let mut things: Vec<Thing> = self.TheThingFactory.iter().map(|(at, _)| at).collect();
        things.reverse();
        for thing in &things {
            self.repairThing(*thing);
            self.repairAI(*thing)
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
        let Some(mut squish) = things.iter().find_map(|thing| of(self, *thing)) else { return };
        // With a name of its own: a saved game finds each module by it, and a man may have that of the other one already.
        squish.m_moduleTag = "ModuleTag_SquishCollide".into();
        let mut data = self.moduleDatas.whole(squish.data).copy();
        data.setModuleTagNameKey(self.TheNameKeyGenerator.nameToKey(squish.m_moduleTag.as_bytes()));
        squish.data = self.moduleDatas.push(data);
        for thing in things {
            let it = &self.TheThingFactory[thing];
            let isSoldier = it.m_kindof.test(KindOfType::KINDOF_INFANTRY) && it.m_kindof.test(KindOfType::KINDOF_SELECTABLE);
            if isSoldier && it.m_crushableLevel == 0 && of(self, thing).is_none() {
                self.TheThingFactory[thing].m_behaviorModuleInfo.push(squish.clone())
            }
        }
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
    fn repairAI(&mut self, thing: Thing) {
        let it = &self.TheThingFactory[thing];
        let Some(data) = it.friend_getAIModuleInfo(self) else { return };
        let has = |class: u16| it.m_behaviorModuleInfo.iter().any(|info| info.class == class);
        let (deploys, isOfMob) = (has(classes::DEPLOY_STYLE_AI_UPDATE), has(classes::MOB_MEMBER_SLAVED_UPDATE));
        let isGuard = it.m_kindof.test(KindOfType::KINDOF_INFANTRY) && it.m_kindof.test(KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS);
        let ai = self.moduleDatas.get_mut::<AIUpdateModuleData>(data);
        // A gun that deploys shoots at whom it is told to, and not first at whoever comes near while it deploys.
        if deploys {
            ai.m_autoAcquireEnemiesWhenIdle |= AutoAcquireStates::AAS_Idle_Not_While_Attacking.0 as u32
        }
        // The soldiers of a defence shoot at buildings by themselves as little as other defences do.
        if isGuard {
            ai.m_autoAcquireEnemiesWhenIdle &= !(AutoAcquireStates::AAS_Idle_Attack_Buildings.0 as u32)
        }
        // Members of a mob who are hurt and have been left behind run as fast as the others, or they never catch up, and die of it.
        for way in ai.getLocomotorSet(LocomotorSetType::LOCOMOTORSET_PANIC).filter(|_| isOfMob).into_iter().flatten().filter(|way| way.is_some()) {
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
