//! Whom the page looks at: whoever stands near what its camera sees, who is chosen, and the buildings of whoever sits there. All others are asleep there. They are looked at in each sixteenth frame only, so nothing of them is older than half a
//! second at the page, and whoever comes into sight is told whole: `Told` keeps what the page knows of him.

use enums::KindOfType;
use object::*;
use world::World;

/// A sleeper is looked at once in so many frames of the page.
const BEAT: u32 = 16;
/// So many frames of the page somebody of the others has slept when it forgets him: a minute.
pub const FORGOTTEN: u32 = 1800;

/// So much nearer to what is seen than the edge of the box a soldier or a vehicle has to be: the edge is for houses and their shadows. The camera may go 40 until it says so (src/rust/eyes.ts), and then 80 are left.
const SMALL: f32 = 180.0;
/// And so much nearer to be in the picture: until then it is told of him in each fourth frame.
const SEEN: f32 = 220.0;

#[derive(Default)]
pub struct Eyes {
    /// What is seen of the map, with the edge that src/rust/eyes.ts puts around it
    lo: [f32; 2],
    hi: [f32; 2],
    /// By their numbers: who is chosen, and whom the camera follows
    chosen: Vec<u32>,
    /// It wants to hear of each shot, also of one that nobody sees: the camera looks for a fight by itself.
    pub hearsAll: bool,
    /// It has no twin of a unit of the others that it does not see, and asks `Twins::far` for its place.
    pub leavesOut: bool,
}
impl Eyes {
    /// The box, whether it hears all (1) and leaves others out (2), and who is chosen
    pub fn read(words: &[u32]) -> Option<Eyes> {
        let [x, y, farX, farY, bits, chosen @ ..] = words else { return None };
        let mut chosen = chosen.to_vec();
        chosen.sort_unstable();
        Some(Eyes {
            lo: [x, y].map(|it| f32::from_bits(*it)),
            hi: [farX, farY].map(|it| f32::from_bits(*it)),
            chosen,
            hearsAll: bits & 1 != 0,
            leavesOut: bits & 2 != 0,
        })
    }
    pub fn hasPlace(&self, x: f32, y: f32, isSmall: bool) -> bool {
        let less = if isSmall { SMALL } else { 0.0 };
        x >= self.lo[0] + less && x <= self.hi[0] - less && y >= self.lo[1] + less && y <= self.hi[1] - less
    }
    pub fn chosen(&self) -> &[u32] {
        &self.chosen
    }
    pub fn isChosen(&self, number: u32) -> bool {
        self.chosen.binary_search(&number).is_ok()
    }
    /// Of a soldier or a vehicle: whether some of him may be in the picture
    pub fn isInPicture(&self, x: f32, y: f32) -> bool {
        x >= self.lo[0] + SEEN && x <= self.hi[0] - SEEN && y >= self.lo[1] + SEEN && y <= self.hi[1] - SEEN
    }
    /// `told`: where the page has it. Who has gone out of sight since has to go there too. `seat`: of this player it is always seen.
    pub fn sees(&self, w: &World, object: Obj, number: u32, told: [f32; 2], isSmall: bool, seat: Option<u8>) -> bool {
        let at = w[object].getPosition();
        self.hasPlace(at.x, at.y, isSmall)
            || self.hasPlace(told[0], told[1], isSmall)
            || self.isChosen(number)
            || seat.is_some() && w[object].m_team.map(|team| w[team].m_player) == seat
    }
}
/// Whether it was the turn of this sleeper in one of the last `frames`, of which `turn` is the newest.
pub fn isDue(number: u32, turn: u32, frames: u32) -> bool {
    number.wrapping_add(turn) % BEAT < frames
}

/// Whether the twin of such a thing may sleep, and whether that of the player who sits there may not: the control bar asks his buildings and dozers wherever they are. What hangs between two others, as a laser, never sleeps: its place says
/// nothing of how far it reaches.
pub fn sleeps(template: &ThingTemplate) -> (bool, bool) {
    use KindOfType as K;
    let has = |kind| template.m_kindof.test(kind);
    let isUnit = has(K::KINDOF_INFANTRY) || has(K::KINDOF_VEHICLE) || has(K::KINDOF_PROJECTILE);
    (
        isUnit || isUnasked(template) || isLitter(template) || has(K::KINDOF_STRUCTURE) || has(K::KINDOF_IMMOBILE),
        has(K::KINDOF_STRUCTURE) || has(K::KINDOF_DOZER),
    )
}

/// Of whom there are thousands, and nothing in the page asks for one of them whom nobody sees. But not whoever looks like somebody else on the radar.
pub fn isOfCrowd(w: &World, object: Obj) -> bool {
    use KindOfType as K;
    let has = |kind| w.rules::<Rules>().TheThingFactory[w[object].m_template].m_kindof.test(kind);
    (has(K::KINDOF_INFANTRY) || has(K::KINDOF_VEHICLE)) && !has(K::KINDOF_PROJECTILE) && !has(K::KINDOF_DISGUISER)
}
/// A wreck, or a field of fire, poison or rays: it is there to be seen, and whose it is counts for nobody.
pub fn isLitter(template: &ThingTemplate) -> bool {
    template.m_kindof.test(KindOfType::KINDOF_HULK) || template.m_kindof.test(KindOfType::KINDOF_CLEANUP_HAZARD)
}
/// Whether the page has no twin of him now. Whoever is in something is there when that is: it is one of the others as he is, out of sight, and nobody of whoever sits there (`seat`) is in it.
pub fn isLeftOut(w: &World, object: Obj, seat: u8, eyes: &Eyes) -> bool {
    let isOfOthers = |it: Obj| w[it].m_team.is_some_and(|team| w[team].m_player != seat);
    let top = std::iter::successors(Some(object), |it| w[*it].m_containedBy).last().unwrap_or(object);
    let at = w[top].getPosition();
    let isUnit =
        || isOfOthers(object) && isOfCrowd(w, top) && isOfOthers(top) && w[top].m_contain.is_none_or(|it| w[it].m_containList.iter().all(|it| isOfOthers(*it)));
    eyes.leavesOut
        && (isLitter(&w.rules::<Rules>().TheThingFactory[w[object].m_template]) || isUnit())
        && !eyes.sees(w, top, w.number(top), [at.x, at.y], isOfCrowd(w, top), None)
}

/// A laser. It is over in a moment, and where it begins is its place, as far as the rules give it one.
pub fn isBeam(template: &ThingTemplate) -> bool {
    template.m_drawModuleInfo.iter().any(|it| it.first == "W3DLaserDraw")
}
/// A shell, a missile or a piece of debris
pub fn isUnasked(template: &ThingTemplate) -> bool {
    template.m_kindof.test(KindOfType::KINDOF_PROJECTILE) || template.m_drawModuleInfo.iter().any(|it| it.first == "W3DDebrisDraw")
}
