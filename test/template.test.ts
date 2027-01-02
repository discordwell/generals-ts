import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as Engine from '../src/engine/all.ts'
import { W3DVERTMAT_STAGE0_MAPPING_ENVIRONMENT } from '../src/formats/w3d_file.ts'
import { skinsOf } from '../tools/models/game.ts'

const GREY = { R: 255, G: 255, B: 255 }
const material = (Attributes: number): Engine.VertexMaterialClass => new Engine.VertexMaterialClass({ Name: '', Info: { Attributes, Ambient: GREY, Diffuse: GREY, Specular: GREY, Emissive: GREY, Shininess: 1, Opacity: 1, Translucency: 0 }, MapperArgs: [null, null] })
const named = (name: string): Engine.TextureClass => ({ Get_Texture_Name: () => name, Add_Ref: () => {}, Release_Ref: () => {} }) as unknown as Engine.TextureClass
/** Two triangles on four corners. `passes`: of each pass its pictures, one or one for each triangle, where they lie, and whether they are a mirror */
const mesh = (...passes: [pictures: string[], at: number, isMirror?: boolean][]): Engine.MeshMatDescClass => {
  const pictures = passes.flatMap(([names]) => names)
  let first = 0
  const Passes = passes.map(([names, at], pass) => ({
    VertexMaterialIds: Uint32Array.of(pass), ShaderIds: null, DCGSource: false, Stages: [{ TextureIds: Uint32Array.from(names, () => first++), UV: new Float32Array(8).fill(at) }],
  }))
  return new Engine.MeshMatDescClass().Load({ ColorArray: null, Passes } as unknown as Parameters<Engine.MeshMatDescClass['Load']>[0], 2, 4, passes.length, [], passes.map(([, , isMirror]) => material(isMirror ? W3DVERTMAT_STAGE0_MAPPING_ENVIRONMENT : 0)), pictures.map(named))
}
const CORNERS = [0, 1, 2, 0, 2, 3]

// Ten makers of models painted after the wrong picture, or found out that it was: a lake on the roof of a lorry, sand on the steel of a bunker.
test('the pattern of a lorry shows its paint where that lies, and not the sky which it mirrors', () => {
  const skins = skinsOf(mesh([['lake'], 0.25, true], [['paint'], 0.5]), CORNERS)
  assert.deepEqual(skins, [{ picture: 'paint', coordinates: Array.from({ length: 4 }, () => [0.5, 0.5]), corners: CORNERS }])
  assert.deepEqual(skinsOf(mesh([['paint'], 0.5], [['lake'], 0.25, true]), CORNERS), skins)
})
test('the pattern of a mesh whose triangles have different pictures shows each of them', () => {
  assert.deepEqual(skinsOf(mesh([['sand', 'steel'], 0]), CORNERS).map(({ picture, corners }) => [picture, corners]), [['sand', [0, 1, 2]], ['steel', [0, 2, 3]]])
})
test('a mesh without a picture, and one that only mirrors, have one as well', () => {
  assert.deepEqual(skinsOf(mesh([[], 0]), CORNERS).map(({ picture, corners }) => [picture, corners]), [['', CORNERS]])
  assert.deepEqual(skinsOf(mesh([['lake'], 0, true]), CORNERS).map(({ picture }) => picture), ['lake'])
})
