//! The state of a frame as judge/dump.ts writes it, for judge/compare.ts: a line for the frame with the random numbers, and a sum for each object. In the frames of `detail` each field stands before the object that it is of.

use crate::gamelogic::{namesOf, whose};
use crate::*;
use logic::GameLogic;
use object::*;
use std::fmt::Write;
use std::sync::Arc;
use text::shown;
use thing::ObjectMembers;
use world::World;
use xfer::{Result, XferJudge};

/// To be called when a frame of the logic is done. Its number is that of the next one, as in the original.
pub fn dump(w: &mut World, rules: Arc<Rules>, detail: bool) -> Result<String> {
    let mut names = namesOf(w, rules);
    let mut text = format!("frame {} draws {} seed {:08x}\n", w.frame, w.random.draws, math::randomvalue::crcOf(&w.random));
    let list: Vec<Obj> = w.the::<GameLogic>().objects.iter().rev().copied().collect();
    for object in list {
        let mut judge = XferJudge::new(detail);
        w.now(object, |w| Object::xfer(w, object, &mut Linked { xfer: &mut judge, names: &mut names })).map_err(|error| whose(w, object, error))?;
        text.push_str(judge.detail.as_deref().unwrap_or(""));
        let template = shown(&names.rules.TheThingFactory[w[object].m_template].m_nameString);
        let _ = writeln!(text, "object {} {template} {:08x}", w.number(object), judge.sum);
    }
    Ok(text)
}
