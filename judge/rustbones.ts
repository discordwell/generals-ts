/**
 * Holds the bones that the logic can ask for in the Rust engine (rust/rules/src/bones.rs) against those of this one: of each thing in each of its conditions where they are, and the muzzles of its weapons.
 *
 *   node judge/rustbones.ts <folder of Zero Hour, with Generals in ZH_Generals> [--show NAME]
 */
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { G, GlobalDataFile, HeadlessGameEngine, KEYNAME, mountFolder, setStringInRegistry, Version, W3DModelDrawModuleData } from '../src/engine/all.ts'
import { nodeFolder } from './disk.ts'

const folder = process.argv[2]
if (!folder) throw new Error('usage: node judge/rustbones.ts <folder of Zero Hour>')
const show = process.argv[3] === '--show' ? process.argv[4] : undefined

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(folder)))
mountFolder('ZH_Generals', nodeFolder(resolve(folder, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
G.TheGameEngine = new HeadlessGameEngine()
G.TheGameEngine.init_int_char(2, ['port', '-headless'])
G.TheGameLogic!.isInGameLogicUpdate = () => true // Bones are only worked out then.

const bits = new DataView(new ArrayBuffer(4))
const hex = (row: Float32Array): string => [...row].map(x => (bits.setFloat32(0, x + 0), bits.getUint32(0).toString(16).padStart(8, '0'))).join(' ')
const ours = new Map<string, string>()
/** Whose data other things share too, with the scale of the first one. */
const shared = new Map<unknown, number>()
let otherScale = 0
for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
  const thing = it.getFinalOverride()
  thing.m_drawModuleInfo.m_info.forEach(({ second: data }, module) => {
    if (!(data instanceof W3DModelDrawModuleData)) return
    const scale = thing.getAssetScale()
    data.m_conditionStates.forEach((info, state) => {
      if (shared.has(info) && shared.get(info) !== scale) {
        otherScale++
        info.m_validStuff = 0
      }
      shared.set(info, scale)
      info.validateStuff(null, scale, data.m_extraPublicBones)
      const place = `${thing.getName()}|${module}|${state}`
      for (const [key, bone] of info.m_pristineBones) ours.set(`${place}|${KEYNAME(key)}`, `${bone.boneIndex}|${hex(bone.mtx.Row)}`)
      info.m_weaponBarrelInfoVec.forEach((barrels, slot) => barrels.forEach((barrel, i) => ours.set(`${place}|muzzle ${slot} ${i}`, `${i}|${hex(barrel.m_projectileOffsetMtx.Row)}`)))
    })
  })
}

const theirs = new Map<string, string>()
for (const line of execFileSync('rust/x', ['run', 'judge-files', 'bones', resolve(folder), resolve(folder, 'ZH_Generals')], { maxBuffer: 2 ** 31 - 1, stdio: ['ignore', 'pipe', 'inherit'] }).toString('latin1').split('\n')) {
  const [thing, module, state, name, index, matrix] = line.split('|')
  if (matrix) theirs.set(`${thing}|${module}|${state}|${name}${name!.startsWith('muzzle ') ? ` ${index}` : ''}`, `${index}|${matrix}`)
}
let same = 0
const wrong: string[] = []
for (const key of new Set([...ours.keys(), ...theirs.keys()])) {
  if (ours.get(key) === theirs.get(key)) same++
  else if (!show || key.includes(show)) wrong.push(`${key}\n  here ${ours.get(key)}\n  Rust ${theirs.get(key)}`)
}
console.log(`${same} bones and muzzles the same, ${wrong.length} not. ${otherScale} conditions are shared by things of another scale.`)
for (const line of wrong.slice(0, 12)) console.log(line)
process.exit(wrong.length ? 1 : 0)
