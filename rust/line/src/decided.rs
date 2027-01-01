use object::*;
use players::VictoryConditions;
use world::World;

/// The slots of those who have won. It is asked behind each frame, and what it has once found stays: when a match is decided the winners go home too, and whoever goes has lost like all others.
#[derive(Default)]
pub struct Decided(Option<Vec<u8>>);
impl Decided {
    pub fn look(&mut self, w: &World, playerOf: impl Fn(u8) -> Option<u8>) {
        let victory = w.the::<VictoryConditions>();
        if self.0.is_none() && victory.m_singleAllianceRemaining {
            let hasWon = |slot: &u8| playerOf(*slot).is_some_and(|player| !victory.m_isDefeated.has(player) && victory.m_players.has(player));
            self.0 = Some((0..64).filter(hasWon).collect())
        }
    }
    pub fn winners(&self) -> &[u8] {
        self.0.as_deref().unwrap_or_default()
    }
}
