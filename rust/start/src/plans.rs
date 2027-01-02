//! What computers cost in each step: their turns and the scripts of their sides, in processor time where one thread has it all.

use std::collections::BTreeMap;
use std::time::Duration;
use world::World;

/// The stages of a frame (`World::mark`) in which computers think
const STAGES: [&str; 4] = ["scripts", "6 PLAYERS", "6 PLAYERS, deeds", "players"];

#[derive(Default)]
pub struct Plans {
    /// All that these stages have taken before this frame
    before: [Duration; 2],
    /// Milliseconds of each frame: scripts, and turns
    took: [Vec<f64>; 2],
}
impl Plans {
    /// `isDeep`: also each part of a turn by its name, which makes everything slower
    pub fn new(w: &mut World, isDeep: bool) -> Plans {
        w.watch_it(isDeep);
        Plans::default()
    }
    pub fn frame(&mut self, w: &World) {
        let Some(watch) = &w.watch else { return };
        let sum = |names: &[&str]| watch.stages.iter().filter(|stage| names.contains(&stage.name)).map(|stage| stage.time).sum::<Duration>();
        let now = [sum(&STAGES[..1]), sum(&STAGES[1..])];
        for (took, (now, before)) in self.took.iter_mut().zip(now.iter().zip(&self.before)) {
            took.push((*now - *before).as_secs_f64() * 1000.0)
        }
        self.before = now
    }
    /// A line for the scripts, one for the turns, and where it is asked for one for each part of a turn of Brutal
    pub fn lines(&self, w: &World) -> Vec<String> {
        let minute = 60 * w.steps() as usize;
        let line = |(name, took): (&str, &Vec<f64>)| {
            let mut sorted = took.clone();
            sorted.sort_by(f64::total_cmp);
            let (longest, at) = took.iter().zip(0..).fold((0.0, 0), |most: (f64, usize), it| if *it.0 > most.0 { (*it.0, it.1) } else { most });
            format!(
                "{name}: {:.3} ms a step, 1 of 100 above {:.3}, the longest {longest:.2} at {:.1} min",
                took.iter().sum::<f64>() / took.len().max(1) as f64,
                sorted.get(sorted.len() * 99 / 100).copied().unwrap_or(0.0),
                at as f64 / minute as f64
            )
        };
        let parts: BTreeMap<_, _> = w.watch.iter().filter(|watch| watch.isDeep).flat_map(|watch| &watch.sites).collect();
        let isPart = |name: &str| ["look", "learn", "build", "spend", "lead", "aim", "strike", "wageWar", "grow", "updateGenericScripts"].contains(&name);
        let parts = parts.into_iter().filter(|(name, _)| isPart(name)).map(|(name, spent)| {
            let all = spent.all.as_secs_f64() * 1000.0;
            format!(
                "{name}: {:.3} ms a step, {} times, {:.3} ms each, the longest {:.2}",
                all / self.took[0].len().max(1) as f64,
                spent.count,
                all / spent.count as f64,
                spent.longest.as_secs_f64() * 1000.0
            )
        });
        ["scripts", "turns"].into_iter().zip(&self.took).map(line).chain(parts).collect()
    }
}
