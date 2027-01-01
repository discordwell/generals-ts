/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: of NeutronMissileSlowDeathUpdate.cpp and NeutronMissileSlowDeathUpdate.h what INI files say.

use super::*;

fields! {
    #[derive(Clone)]
    pub struct BlastInfo {
        enabled: bool;
        /// delay after death to start the regular blast
        delay: Real;
        /// delay after death to start a scorch blast
        scorchDelay: Real;
        innerRadius: Real;
        outerRadius: Real;
        maxDamage: Real;
        /// any object in the outerRadius will always have at least this much damage done
        minDamage: Real;
        /// How much we topple stuff when it's hit by the blast
        toppleSpeed: Real;
        /// magnitude of the shockwave
        pushForceMag: Real;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct NeutronMissileSlowDeathBehaviorModuleData : SlowDeathBehaviorModuleData {
        m_blastInfo: [BlastInfo; NeutronBlast::MAX_NEUTRON_BLASTS.0 as usize], "Blast1Enabled": part(0, |it: &mut BlastInfo| &mut it.enabled, INI::parseBool), "Blast1Delay": part(0, |it: &mut BlastInfo| &mut it.delay, INI::parseDurationReal), "Blast1ScorchDelay": part(0, |it: &mut BlastInfo| &mut it.scorchDelay, INI::parseDurationReal), "Blast1InnerRadius": part(0, |it: &mut BlastInfo| &mut it.innerRadius, INI::parseReal), "Blast1OuterRadius": part(0, |it: &mut BlastInfo| &mut it.outerRadius, INI::parseReal), "Blast1MaxDamage": part(0, |it: &mut BlastInfo| &mut it.maxDamage, INI::parseReal), "Blast1MinDamage": part(0, |it: &mut BlastInfo| &mut it.minDamage, INI::parseReal), "Blast1ToppleSpeed": part(0, |it: &mut BlastInfo| &mut it.toppleSpeed, INI::parseReal), "Blast1PushForce": part(0, |it: &mut BlastInfo| &mut it.pushForceMag, INI::parseReal), "Blast2Enabled": part(1, |it: &mut BlastInfo| &mut it.enabled, INI::parseBool), "Blast2Delay": part(1, |it: &mut BlastInfo| &mut it.delay, INI::parseDurationReal), "Blast2ScorchDelay": part(1, |it: &mut BlastInfo| &mut it.scorchDelay, INI::parseDurationReal), "Blast2InnerRadius": part(1, |it: &mut BlastInfo| &mut it.innerRadius, INI::parseReal), "Blast2OuterRadius": part(1, |it: &mut BlastInfo| &mut it.outerRadius, INI::parseReal), "Blast2MaxDamage": part(1, |it: &mut BlastInfo| &mut it.maxDamage, INI::parseReal), "Blast2MinDamage": part(1, |it: &mut BlastInfo| &mut it.minDamage, INI::parseReal), "Blast2ToppleSpeed": part(1, |it: &mut BlastInfo| &mut it.toppleSpeed, INI::parseReal), "Blast2PushForce": part(1, |it: &mut BlastInfo| &mut it.pushForceMag, INI::parseReal), "Blast3Enabled": part(2, |it: &mut BlastInfo| &mut it.enabled, INI::parseBool), "Blast3Delay": part(2, |it: &mut BlastInfo| &mut it.delay, INI::parseDurationReal), "Blast3ScorchDelay": part(2, |it: &mut BlastInfo| &mut it.scorchDelay, INI::parseDurationReal), "Blast3InnerRadius": part(2, |it: &mut BlastInfo| &mut it.innerRadius, INI::parseReal), "Blast3OuterRadius": part(2, |it: &mut BlastInfo| &mut it.outerRadius, INI::parseReal), "Blast3MaxDamage": part(2, |it: &mut BlastInfo| &mut it.maxDamage, INI::parseReal), "Blast3MinDamage": part(2, |it: &mut BlastInfo| &mut it.minDamage, INI::parseReal), "Blast3ToppleSpeed": part(2, |it: &mut BlastInfo| &mut it.toppleSpeed, INI::parseReal), "Blast3PushForce": part(2, |it: &mut BlastInfo| &mut it.pushForceMag, INI::parseReal), "Blast4Enabled": part(3, |it: &mut BlastInfo| &mut it.enabled, INI::parseBool), "Blast4Delay": part(3, |it: &mut BlastInfo| &mut it.delay, INI::parseDurationReal), "Blast4ScorchDelay": part(3, |it: &mut BlastInfo| &mut it.scorchDelay, INI::parseDurationReal), "Blast4InnerRadius": part(3, |it: &mut BlastInfo| &mut it.innerRadius, INI::parseReal), "Blast4OuterRadius": part(3, |it: &mut BlastInfo| &mut it.outerRadius, INI::parseReal), "Blast4MaxDamage": part(3, |it: &mut BlastInfo| &mut it.maxDamage, INI::parseReal), "Blast4MinDamage": part(3, |it: &mut BlastInfo| &mut it.minDamage, INI::parseReal), "Blast4ToppleSpeed": part(3, |it: &mut BlastInfo| &mut it.toppleSpeed, INI::parseReal), "Blast4PushForce": part(3, |it: &mut BlastInfo| &mut it.pushForceMag, INI::parseReal), "Blast5Enabled": part(4, |it: &mut BlastInfo| &mut it.enabled, INI::parseBool), "Blast5Delay": part(4, |it: &mut BlastInfo| &mut it.delay, INI::parseDurationReal), "Blast5ScorchDelay": part(4, |it: &mut BlastInfo| &mut it.scorchDelay, INI::parseDurationReal), "Blast5InnerRadius": part(4, |it: &mut BlastInfo| &mut it.innerRadius, INI::parseReal), "Blast5OuterRadius": part(4, |it: &mut BlastInfo| &mut it.outerRadius, INI::parseReal), "Blast5MaxDamage": part(4, |it: &mut BlastInfo| &mut it.maxDamage, INI::parseReal), "Blast5MinDamage": part(4, |it: &mut BlastInfo| &mut it.minDamage, INI::parseReal), "Blast5ToppleSpeed": part(4, |it: &mut BlastInfo| &mut it.toppleSpeed, INI::parseReal), "Blast5PushForce": part(4, |it: &mut BlastInfo| &mut it.pushForceMag, INI::parseReal), "Blast6Enabled": part(5, |it: &mut BlastInfo| &mut it.enabled, INI::parseBool), "Blast6Delay": part(5, |it: &mut BlastInfo| &mut it.delay, INI::parseDurationReal), "Blast6ScorchDelay": part(5, |it: &mut BlastInfo| &mut it.scorchDelay, INI::parseDurationReal), "Blast6InnerRadius": part(5, |it: &mut BlastInfo| &mut it.innerRadius, INI::parseReal), "Blast6OuterRadius": part(5, |it: &mut BlastInfo| &mut it.outerRadius, INI::parseReal), "Blast6MaxDamage": part(5, |it: &mut BlastInfo| &mut it.maxDamage, INI::parseReal), "Blast6MinDamage": part(5, |it: &mut BlastInfo| &mut it.minDamage, INI::parseReal), "Blast6ToppleSpeed": part(5, |it: &mut BlastInfo| &mut it.toppleSpeed, INI::parseReal), "Blast6PushForce": part(5, |it: &mut BlastInfo| &mut it.pushForceMag, INI::parseReal), "Blast7Enabled": part(6, |it: &mut BlastInfo| &mut it.enabled, INI::parseBool), "Blast7Delay": part(6, |it: &mut BlastInfo| &mut it.delay, INI::parseDurationReal), "Blast7ScorchDelay": part(6, |it: &mut BlastInfo| &mut it.scorchDelay, INI::parseDurationReal), "Blast7InnerRadius": part(6, |it: &mut BlastInfo| &mut it.innerRadius, INI::parseReal), "Blast7OuterRadius": part(6, |it: &mut BlastInfo| &mut it.outerRadius, INI::parseReal), "Blast7MaxDamage": part(6, |it: &mut BlastInfo| &mut it.maxDamage, INI::parseReal), "Blast7MinDamage": part(6, |it: &mut BlastInfo| &mut it.minDamage, INI::parseReal), "Blast7ToppleSpeed": part(6, |it: &mut BlastInfo| &mut it.toppleSpeed, INI::parseReal), "Blast7PushForce": part(6, |it: &mut BlastInfo| &mut it.pushForceMag, INI::parseReal), "Blast8Enabled": part(7, |it: &mut BlastInfo| &mut it.enabled, INI::parseBool), "Blast8Delay": part(7, |it: &mut BlastInfo| &mut it.delay, INI::parseDurationReal), "Blast8ScorchDelay": part(7, |it: &mut BlastInfo| &mut it.scorchDelay, INI::parseDurationReal), "Blast8InnerRadius": part(7, |it: &mut BlastInfo| &mut it.innerRadius, INI::parseReal), "Blast8OuterRadius": part(7, |it: &mut BlastInfo| &mut it.outerRadius, INI::parseReal), "Blast8MaxDamage": part(7, |it: &mut BlastInfo| &mut it.maxDamage, INI::parseReal), "Blast8MinDamage": part(7, |it: &mut BlastInfo| &mut it.minDamage, INI::parseReal), "Blast8ToppleSpeed": part(7, |it: &mut BlastInfo| &mut it.toppleSpeed, INI::parseReal), "Blast8PushForce": part(7, |it: &mut BlastInfo| &mut it.pushForceMag, INI::parseReal), "Blast9Enabled": part(8, |it: &mut BlastInfo| &mut it.enabled, INI::parseBool), "Blast9Delay": part(8, |it: &mut BlastInfo| &mut it.delay, INI::parseDurationReal), "Blast9ScorchDelay": part(8, |it: &mut BlastInfo| &mut it.scorchDelay, INI::parseDurationReal), "Blast9InnerRadius": part(8, |it: &mut BlastInfo| &mut it.innerRadius, INI::parseReal), "Blast9OuterRadius": part(8, |it: &mut BlastInfo| &mut it.outerRadius, INI::parseReal), "Blast9MaxDamage": part(8, |it: &mut BlastInfo| &mut it.maxDamage, INI::parseReal), "Blast9MinDamage": part(8, |it: &mut BlastInfo| &mut it.minDamage, INI::parseReal), "Blast9ToppleSpeed": part(8, |it: &mut BlastInfo| &mut it.toppleSpeed, INI::parseReal), "Blast9PushForce": part(8, |it: &mut BlastInfo| &mut it.pushForceMag, INI::parseReal);
        m_scorchSize: Real, "ScorchMarkSize": INI::parseReal;
        /// the actual fx list that creates all the visuals.
        m_fxList: FXListRef, "FXList": parseFXList;
    }
}
module_data!(NeutronMissileSlowDeathBehaviorModuleData: SlowDeathBehaviorModuleData);
impl Rated for BlastInfo {
    fn rate(&mut self, steps: u32, _: &str) {
        self.delay.rate(steps, "parseDurationReal");
        self.scorchDelay.rate(steps, "parseDurationReal");
        self.toppleSpeed.rate(steps, "perFrame");
        self.pushForceMag.rate(steps, "perFrame")
    }
}
