//! What the page hands over of a template as long as the crate `rules` does not read it itself. It goes when that does.

use crate::*;
use world::One;
use xfer::State;

#[derive(Default)]
pub struct FromPage {
    /// By the number of the template
    pub geometry: Vec<GeometryInfo>,
    pub weapons: Vec<[WeaponTemplateRef; 3]>,
    pub locomotors: Vec<LocomotorTemplateRef>,
}
impl One for FromPage {
    const NUMBER: usize = ones::FROM_PAGE;
}
impl State for FromPage {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> xfer::Result<()> {
        Ok(())
    }
}
