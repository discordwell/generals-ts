//! A game under the client of the engine in TypeScript: that one starts the map, then this one has every frame, and says behind each what has become of whom (twins.rs).

use crate::handed::{Handed, HandedObject, HandedTemplate};
use crate::twins::{Twins, bodyOf};
use bitflags::DisabledMaskType;
use enums::*;
use files::{Disk, FileSystem};
use logic::Ground;
use math::basetype::{Coord3D, Region3D, fast_float_floor};
use math::real::toInt;
use object::*;
use orders::{Argument, Message, Selections};
use partition::PartitionManager;
use std::sync::Arc;
use threads::Threads;
use world::{Class, Order, World};

pub struct Play {
    world: World,
    twins: Twins,
    /// For the page, until the next frame
    rows: Vec<u32>,
}

impl Play {
    pub fn begin(folders: &[Arc<dyn Disk>; 2], handed: &[u8], threads: usize) -> Play {
        let handed = Handed::read(handed);
        let mut files = FileSystem::default();
        files.mount(b"", folders[0].clone());
        files.mount(b"C:\\Generals\\", folders[1].clone());
        files.init(b"C:\\Generals\\");
        let mut rules = Rules::load(&files).unwrap_or_else(|e| panic!("{e}"));
        rules.TheGlobalData.m_groundStiffness = handed.groundStiffness;
        rules.TheGlobalData.m_unitDamagedThresh = handed.unitDamagedThresh;
        rules.TheGlobalData.m_unitReallyDamagedThresh = handed.unitReallyDamagedThresh;
        rules.TheGlobalData.m_historicDamageLimit = handed.historicDamageLimit;
        let mut page = FromPage::default();
        let templates: Vec<ThingTemplateRef> = handed.templates.iter().map(|it| putTemplate(&mut rules, &mut page, it)).collect();

        let players = handed.relationships.len();
        let mut w = logic::begin(Order::Fast(1), handed.seed, Arc::new(rules), players, Arc::new(Threads::new(threads)));
        w.frame = handed.frame;
        // The map without its border
        let [across, up] = [0, 1].map(|i| (handed.size[i] - 2 * handed.size[2]) as Real * 10.0);
        let map = Region3D { lo: Coord3D::default(), hi: Coord3D { x: across, y: up, z: 0.0 } };
        w.put(PartitionManager::new(map, w.rules::<Rules>().TheGlobalData.m_partitionCellSize, false));
        w.put(Ground(groundOf(handed.size, handed.heights)));
        w.put(page);
        w.put(Selections::new(players));
        w.the_mut::<PlayerList>().relationships = handed.relationships.iter().map(|all| all.iter().map(|it| Relationship(*it)).collect()).collect();
        let teams: Vec<(u32, Idx<Team>)> =
            handed.teams.iter().map(|(id, player)| (*id, w.add_free(Team { m_id: *id, m_player: *player as u8, ..Default::default() }))).collect();
        for object in &handed.objects {
            let team = teams.iter().find(|(id, _)| *id == object.team).map(|(_, team)| *team);
            putObject(&mut w, object, templates[object.template as usize], team)
        }
        w.nextNumber(handed.nextObjectID);
        let mut twins = Twins::default();
        logic::settle(&mut w);
        twins.begin(&w);
        let mut play = Play { world: w, twins, rows: Vec::new() };
        play.rows = play.twins.names(&play.world);
        play
    }

    /// `orders`: for each its kind, its player, how many arguments it has, and these with four words each.
    pub fn frame(&mut self, orders: &[u8]) {
        let words: Vec<u32> = orders.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
        let mut rest = &words[..];
        while let [kind, player, count, behind @ ..] = rest {
            let (arguments, next) = behind.split_at(*count as usize * 4);
            let arguments = arguments.as_chunks::<4>().0.iter().map(|it| Argument(*it)).collect();
            orders::dispatch(&mut self.world, &Message { kind: GameMessage_Type(*kind as i32), player: *player as u8, arguments });
            rest = next
        }
        logic::update(&mut self.world);
        self.rows.clear();
        self.twins.write(&mut self.world, &mut self.rows)
    }

    /// What the page reads: see twins.rs.
    pub fn rows(&self) -> &[u32] {
        &self.rows
    }

    /// For a test, in the place of the rows: of all that is there the number, the template, the matrix and the health.
    pub fn look(&mut self) {
        self.rows.clear();
        self.twins.look(&self.world, &mut self.rows)
    }

    /// The whole state in one number, for whoever compares.
    pub fn sum(&self) -> u64 {
        self.world.sums().iter().fold(0, |sum: u64, (_, it)| sum.rotate_left(7) ^ it)
    }
}

fn putTemplate(rules: &mut Rules, page: &mut FromPage, it: &HandedTemplate) -> ThingTemplateRef {
    let key = |rules: &mut Rules, name: &[u8]| rules.TheNameKeyGenerator.nameToKey(name);
    let (mut modules, mut armors) = (Vec::new(), Vec::new());
    if it.hasBody {
        let armor = key(rules, &it.armor);
        if !it.armor.is_empty() {
            armors.push(ArmorTemplateSet { m_template: rules.TheArmorStore.find(armor), ..Default::default() })
        }
        let data = ActiveBodyModuleData { m_maxHealth: it.maxHealth, m_initialHealth: it.initialHealth, ..Default::default() };
        modules.push(ModuleInfo { class: ActiveBody::NUMBER, data: rules.moduleDatas.add(data), ..Default::default() })
    }
    if it.hasAI {
        // Its locomotors and its physics as the rules have them. What dozers, trucks and jets do beside driving comes with their classes.
        let name = key(rules, &it.name);
        let real = rules.TheThingFactory.find(name);
        for info in if real.is_some() { rules.TheThingFactory[real].m_behaviorModuleInfo.clone() } else { vec![] } {
            if info.class == PhysicsBehavior::NUMBER || logic::isAI(info.class) {
                let class = if info.class == PhysicsBehavior::NUMBER { info.class } else { AIUpdateInterface::NUMBER };
                modules.push(ModuleInfo { class, ..info })
            }
        }
    }
    let template = ThingTemplate {
        m_nameString: it.name.clone(),
        m_templateID: it.id as u16,
        m_kindof: it.kindof,
        m_isTrainable: it.isTrainable,
        m_experienceValues: it.experienceValues,
        m_experienceRequired: it.experienceRequired,
        m_occlusionDelay: it.occlusionDelay,
        m_behaviorModuleInfo: modules,
        m_armorTemplateSets: armors,
        ..Default::default()
    };
    let name = key(rules, &it.name);
    let at = rules.TheThingFactory.put(name, template, false);
    let place = at.index();
    page.geometry.resize(page.geometry.len().max(place + 1), GeometryInfo::default());
    page.weapons.resize(page.geometry.len(), Default::default());
    page.geometry[place] = it.geometry.clone();
    page.weapons[place] = it.weapons.each_ref().map(|name| if name.is_empty() { WeaponTemplateRef::NONE } else { rules.findWeaponTemplate(name) });
    at
}

fn putObject(w: &mut World, it: &HandedObject, template: ThingTemplateRef, team: Option<Idx<Team>>) {
    w.nextNumber(it.id);
    let object = w.now_nobody(|w| TheThingFactory_newObject(w, template, team));
    assert!(w.number(object) == it.id, "the objects come by their numbers");
    let row = &mut w[object];
    (row.m_producerID, row.m_status, row.m_disabledMask, row.m_modelCondition) = (it.producer, it.status, it.disabled, it.condition);
    row.m_geometryInfo = it.geometry.clone();
    if let Some(body) = bodyOf(w, object) {
        let body = &mut w[body];
        (body.m_maxHealth, body.m_currentHealth, body.m_prevHealth) = (it.maxHealth, it.health, it.health)
    }
    let isHeld = it.disabled.testForAny(DisabledMaskType::bit(DisabledType::DISABLED_HELD.0));
    w.now(object, |w| {
        // It has got its shape after it was made.
        PartitionManager_unRegisterObject(w, object);
        if isHeld {
            return w[object].keepTransform(&it.transform);
        }
        PartitionManager_registerObject(w, object);
        setTransformMatrix(w, &it.transform)
    })
}

/// BaseHeightMapRenderObjClass::getHeightMapHeight, until there is a crate for the ground: no bridges yet.
pub fn groundOf([width, height, border]: [i32; 3], data: Vec<u8>) -> Box<dyn Fn(Real, Real) -> Real + Send + Sync> {
    const MAP_XY_FACTOR_INV: Real = 0.1;
    const MAP_HEIGHT_SCALE: Real = 0.625;
    Box::new(move |x, y| {
        let (xdiv, ydiv) = (x * MAP_XY_FACTOR_INV, y * MAP_XY_FACTOR_INV);
        let (ixf, iyf) = (fast_float_floor(xdiv), fast_float_floor(ydiv));
        let (fx, fy) = (xdiv - ixf, ydiv - iyf);
        let (ix, iy) = (toInt(ixf) + border, toInt(iyf) + border);
        let at = |x: i32, y: i32| data[(x + y * width) as usize] as Real;
        if ix > width - 3 || iy > height - 3 || iy < 1 || ix < 1 {
            // getClipHeight
            return at(ix.clamp(0, width - 1), iy.clamp(0, height - 1)) * MAP_HEIGHT_SCALE;
        }
        let (p0, p2) = (at(ix, iy), at(ix + 1, iy + 1));
        if fy > fx {
            let p3 = at(ix, iy + 1);
            (p3 + (1.0 - fy) * (p0 - p3) + fx * (p2 - p3)) * MAP_HEIGHT_SCALE
        } else {
            let p1 = at(ix + 1, iy);
            (p1 + fy * (p2 - p1) + (1.0 - fx) * (p0 - p1)) * MAP_HEIGHT_SCALE
        }
    })
}
