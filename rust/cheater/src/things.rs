//! What a map may change, so that everything comes soon: each power is ready after some seconds, ranks come after a few points, nothing needs power, a command center sees the whole map, and whoever builds or makes something has a button for what the rules speak of, of all sides.

use crate::Dice;
use enums::*;
use object::forbiddenKinds::CAPTURER;
use object::*;
use std::fmt::Write;

/// As the text of a map.ini
pub fn text(rules: &Rules, dice: &mut Dice) -> String {
    let (mut text, mut buttons) = (String::new(), 0);
    let mut block = |head: &str, lines: &[String]| {
        let _ = write!(text, "{head}\r\n{}End\r\n", lines.iter().map(|line| format!("  {line}\r\n")).collect::<String>());
    };
    for rank in 2..=rules.TheRankInfoStore.getRankLevelCount() {
        block(&format!("Rank {rank}"), &[format!("SkillPointsNeeded = {}", (rank - 1) * 200), "SciencePurchasePointsGranted = 8".into()])
    }
    for (_, power) in rules.TheSpecialPowerStore.iter().filter(|(_, power)| power.m_reloadTime > 300) {
        block(&format!("SpecialPower {}", text::shown(&power.m_name)), &["ReloadTime = 9000".into()])
    }
    for (_, upgrade) in rules.TheUpgradeCenter.iter() {
        block(&format!("Upgrade {}", text::shown(&upgrade.m_name)), &["BuildTime = 2.0".into()])
    }

    let things: Vec<(&ThingTemplate, u16)> = rules.TheThingFactory.iter().map(|(_, thing)| (thing, kindsOfTemplate(rules, thing))).collect();
    let isBuilt = |thing: &ThingTemplate| thing.isKindOf(KindOfType::KINDOF_STRUCTURE);
    let ruled = |built: bool| -> Vec<(&ThingTemplate, u16)> {
        let named = things.iter().filter(|(thing, _)| thing.m_nameString != *"DefaultThingTemplate");
        named.filter(|(thing, kinds)| kinds & !CAPTURER != 0 && isBuilt(thing) == built).copied().collect()
    };
    let (houses, units) = (ruled(true), ruled(false));
    for (thing, _) in &things {
        let mut lines = vec!["BuildTime = 2.0".to_string(), "EnergyProduction = 0".into()];
        if houses.iter().chain(&units).any(|(it, _)| it.m_nameString == thing.m_nameString) {
            lines.extend(["Buildable = Yes", "BuildCost = 200", "Prerequisites", "End"].map(String::from))
        }
        // Who sees nobody has nobody to strike.
        if thing.isKindOf(KindOfType::KINDOF_COMMANDCENTER) {
            lines.push("ShroudClearingRange = 6000.0".into())
        }
        block(&format!("Object {}", text::shown(&thing.m_nameString)), &lines)
    }

    for (_, set) in rules.TheControlBar.m_commandSets.iter() {
        let taken = set.m_command.map(|it| it.is_some().then(|| rules.commandButton(it).m_command));
        let has = |what: GUICommandType| taken.contains(&Some(what));
        let builds = has(GUICommandType::GUI_COMMAND_DOZER_CONSTRUCT);
        if !builds && !has(GUICommandType::GUI_COMMAND_UNIT_BUILD) {
            continue;
        }
        let mut lines = Vec::new();
        for (i, _) in taken.iter().enumerate().filter(|(_, it)| it.is_none()) {
            // One of each kind in turn
            let those = if builds { &houses } else { &units };
            let kinds: Vec<u16> = (0..16).map(|bit| 1 << bit).filter(|kind| *kind != CAPTURER && those.iter().any(|(_, kinds)| kinds & kind != 0)).collect();
            let button = if !builds && i % 4 == 3 {
                let Some(name) = dice.one(&UPGRADES).map(|(name, _)| name) else { continue };
                let Some((_, upgrade)) = rules.TheUpgradeCenter.iter().find(|(_, it)| it.m_name == *name) else { continue };
                let command = if upgrade.m_type == UpgradeType::UPGRADE_TYPE_OBJECT { "OBJECT_UPGRADE" } else { "PLAYER_UPGRADE" };
                [format!("Command = {command}"), format!("Upgrade = {name}")]
            } else {
                let kind = kinds[buttons % kinds.len()];
                let of: Vec<&ThingTemplate> = those.iter().filter(|(_, kinds)| kinds & kind != 0).map(|(thing, _)| *thing).collect();
                let Some(thing) = dice.one(&of) else { continue };
                [format!("Command = {}", if builds { "DOZER_CONSTRUCT" } else { "UNIT_BUILD" }), format!("Object = {}", text::shown(&thing.m_nameString))]
            };
            block(&format!("CommandButton Cheater_{buttons}"), &button);
            lines.push(format!("{} = Cheater_{buttons}", i + 1));
            buttons += 1
        }
        block(&format!("CommandSet {}", text::shown(&set.m_name)), &lines)
    }
    text
}
