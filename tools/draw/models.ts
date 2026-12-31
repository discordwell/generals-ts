// Holds the models, animations and pictures that the crate `assets` reads from the player's files against those of the TypeScript engine: all of the game.
//
//   FAST=1 rust/x run assets FOLDER > build/assets.txt && node tools/draw/models.ts FOLDER build/assets.txt
//   node tools/draw/models.ts FOLDER - NAME      all words of one model, as `assets FOLDER NAME` says them
//
// FOLDER holds Zero Hour, and Generals in ZH_Generals.

import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { nodeFolder } from '../../judge/disk.ts'
import { installDirect3D } from '../../src/browser/d3d8.ts'
import * as Engine from '../../src/engine/all.ts'
import { idleFonts } from '../idlefonts.ts'
import { Intake, keepingCard } from './intake.ts'

const { G, mountFolder, setStringInRegistry, Version, Win32GameEngine, WinMainFile } = Engine
const [folder, list, only] = process.argv.slice(2)
if (!folder || !list) throw new Error('usage: node tools/draw/models.ts FOLDER LIST | FOLDER - NAME')

const { canvas, textures } = keepingCard(1024, 768)
installDirect3D({ canvas, present: () => {} })
idleFonts()
WinMainFile.clientWidth = 1024
WinMainFile.clientHeight = 768
mountFolder('', nodeFolder(resolve(folder)))
mountFolder('C:\\Generals\\', nodeFolder(join(resolve(folder), 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'C:\\Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
G.TheGameEngine = new Win32GameEngine()
G.TheGameEngine.init_int_char(7, ['generals', '-xres', '1024', '-yres', '768', '-noshellmap', '-quickstart'])
const manager = Engine.WW3DAssetManager.Get_Instance()!

/** FNV, by words, as in rust/assets/src/main.rs */
const checksum = (words: ArrayLike<number>): string => {
  let sum = 0x811c9dc5
  for (let i = 0; i < words.length; i++) {
    sum = Math.imul(sum ^ words[i]!, 0x01000193)
    sum = (sum << 5) | (sum >>> 27)
  }
  return (sum >>> 0).toString(16).padStart(8, '0')
}

class Names extends Intake {
  /** Instead of numbers, which go by who comes first */
  protected override skin(texture: Engine.TextureClass | null): number { return texture ? parseInt(checksum(new TextEncoder().encode(texture.Get_Texture_Name())), 16) : 0 }

  model(name: string): string | Uint32Array | null {
    const robj = manager.Create_Render_Obj(name)
    if (!robj) return null
    const words = this.wordsOf(robj)
    if (only) return words
    let hidden = 0
    const parts = robj.Class_ID() === Engine.RenderObjClass_CLASSID_MESH ? [robj] : Array.from({ length: Math.min(32, robj.Get_Num_Sub_Objects()) }, (_, i) => robj.Get_Sub_Object(i)!)
    parts.forEach((part, i) => { if (part.Is_Hidden()) hidden |= 1 << i })
    return `${checksum(words)} ${(hidden >>> 0).toString(16).padStart(8, '0')}`
  }
  animated(name: string): string | null {
    const anim = manager.Get_HAnim(name)
    const tree = anim && manager.Get_HTree(anim.Get_HName())
    return tree && checksum(new Uint32Array(this.posesOf(tree, anim).buffer))
  }
  picture(name: string): string | null {
    const texture = manager.Get_Texture(name)
    const skin = texture && this.pack(this.layersOf(texture, name), this.filtersOf(texture))
    return skin && `${checksum(skin.bytes)} [${[skin.width, skin.height, skin.levels, skin.layers, skin.internal, skin.minFilter, skin.magFilter, skin.wrapU, skin.wrapV].join(', ')}]`
  }
}
const names = new Names(Engine, textures, [0xff4020, 0x2060ff], { addModel: () => 0, addAnimation: () => 0, addSkin: () => {} })

if (only) for (const word of names.model(only) as Uint32Array) console.log(word.toString(16).padStart(8, '0'))
else {
  const count = new Map<string, { same: number; other: string[] }>()
  let unnamed = 0
  for (const line of readFileSync(list, 'utf8').trimEnd().split('\n')) {
    const [, kind, name, theirs] = /^(\S+) (.*?) ([0-9a-f]{8}.*)$/.exec(line)!
    const ours = kind === 'model' ? names.model(name!) : kind === 'animation' ? names.animated(name!) : names.picture(name!)
    if (kind === 'animation' && ours === null) {
      unnamed++ // It lies in a file of another name, so nobody can ask for it.
      continue
    }
    const counted = count.get(kind!) ?? { same: 0, other: [] }
    count.set(kind!, counted)
    if (ours === theirs) counted.same++
    else counted.other.push(`${name}: ${theirs}, here ${String(ours)}`)
  }
  for (const [kind, { same, other }] of count) console.log(`${kind}: ${same} the same, ${other.length} not\n${other.slice(0, 12).map(line => `  ${line}`).join('\n')}`)
  if (unnamed) console.log(`${unnamed} animations that the engine finds under no name`)
  process.exitCode = [...count.values()].every(({ other }) => other.length === 0) ? 0 : 1
}
process.exit()
