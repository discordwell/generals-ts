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

// Translated to TypeScript and changed: SabotageSupplyDropzoneCrateCollide.cpp and SabotageSupplyDropzoneCrateCollide.h.

import {
  Coord3D, CrateCollide, CrateCollide_SabotageVictimType, CrateCollideModuleData, EvaMessage, type FieldParse, G, GameMakeColor, INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, type Object, type OCLUpdate, Relationship, StaticNameKey, type Thing, type Xfer, format, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SabotageSupplyDropzoneCrateCollide')
const key_ocl = new StaticNameKey('OCLUpdate')

const dataFieldParse: readonly FieldParse<SabotageSupplyDropzoneCrateCollideModuleData>[] = [
  ['StealCashAmount', INI.parseUnsignedInt, null, 'm_stealCashAmount'],
  [null, null, null, 0],
]

export class SabotageSupplyDropzoneCrateCollideModuleData extends CrateCollideModuleData {
  m_stealCashAmount = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** A crate (actually a saboteur - mobile crate) that resets the timer on the target supply dropzone. */
export class SabotageSupplyDropzoneCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SabotageSupplyDropzoneCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSabotageSupplyDropzoneCrateCollideModuleData(): SabotageSupplyDropzoneCrateCollideModuleData { return this.getModuleData() as SabotageSupplyDropzoneCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SabotageSupplyDropzoneCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, SabotageSupplyDropzoneCrateCollideModuleData.buildFieldParse)
    return data
  }

  override isValidToExecute(other: Object | null): boolean {
    // Extend functionality.
    if (!super.isValidToExecute(other)) return false

    // Can't sabotage dead structures
    if (other!.isEffectivelyDead()) return false

    // We can only sabotage supply dropzones.
    if (!other!.isKindOf(KindOfType.KINDOF_FS_SUPPLY_DROPZONE)) return false

    // Can only sabotage enemy buildings.
    const r = this.getObject()!.getRelationship(other)
    if (r !== Relationship.ENEMIES) return false

    return true
  }

  override executeCrateBehavior(other: Object): boolean {
    // Check to make sure that the other object is also the goal object in the AIUpdateInterface
    // in order to prevent an unintentional conversion simply by having the terrorist walk too close to it.
    // Assume ai is valid because CrateCollide::isValidToExecute(other) checks it.
    const obj = this.getObject()!
    const ai = obj.getAIUpdateInterface()
    if (ai && ai.getGoalObject() !== other) return false

    G.TheRadar!.tryInfiltrationEvent(other)

    this.doSabotageFeedbackFX(other, CrateCollide_SabotageVictimType.SAB_VICTIM_DROP_ZONE)

    // Reset the timer on the dropzone. Um... only the dropzone has an OCLUpdate and one, so
    // we can "assume" it's going to be safe. Otherwise, we'll have to write code to search for a specific OCLUpdate.
    const update = other.findUpdateModule(key_ocl.key()) as OCLUpdate | null
    if (update) update.resetTimer()

    // Steal cash!
    const targetMoney = other.getControllingPlayer()!.getMoney()
    const objectMoney = obj.getControllingPlayer()!.getMoney()
    if (targetMoney && objectMoney) {
      let cash = targetMoney.countMoney()
      const desiredAmount = this.getSabotageSupplyDropzoneCrateCollideModuleData().m_stealCashAmount
      // Check to see if they have the cash, otherwise, take the remainder!
      cash = Math.min(desiredAmount, cash)
      if (cash > 0) {
        // Steal the cash
        targetMoney.withdraw(cash)
        objectMoney.deposit(cash)
        const controller = obj.getControllingPlayer()
        if (controller) controller.getScoreKeeper()!.addMoneyEarned(cash)

        // Play the "cash stolen" EVA event if the local player is the victim!
        if (other.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_CashStolen)

        // Display cash income floating over the about to be deleted saboteur.
        let moneyString = format(G.TheGameText!.fetch('GUI:AddCash'), cash)
        const pos = new Coord3D()
        pos.set(obj.getPosition()!)
        pos.z = fround(pos.z + 20) // add a little z to make it show up above the unit.
        G.TheInGameUI!.addFloatingText(moneyString, pos, GameMakeColor(0, 255, 0, 255))

        // Display cash lost floating over the target
        moneyString = format(G.TheGameText!.fetch('GUI:LoseCash'), cash)
        pos.set(other.getPosition()!)
        pos.z = fround(pos.z + 30) // add a little z to make it show up above the unit.
        G.TheInGameUI!.addFloatingText(moneyString, pos, GameMakeColor(255, 0, 0, 255))
      } else {
        if (other.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_BuildingSabotaged)
      }
    }

    return true
  }

  override isSabotageBuildingCrateCollide(): boolean { return true }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
