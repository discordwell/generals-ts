/** node tools/original/visualc/patch.ts <generalszh.exe> <record.bin> <new program> [<first frame> <last frame>]   With frames it writes the words of their checksums, and does not ask whether the recording's are the same. See record.S. */
import { readFileSync, writeFileSync } from 'node:fs'

const [program, code, to, first, last] = process.argv.slice(2)
if (!program || !code || !to) throw new Error('usage: node tools/original/visualc/patch.ts <generalszh.exe> <record.bin> <new program> [<first frame> <last frame>]')
const exe = readFileSync(program), record = readFileSync(code)
const BASE = 0x400000, RECORD = 0x918740
if (exe.subarray(RECORD - BASE, RECORD - BASE + record.length).some(byte => byte !== 0)) throw new Error('this is another build: weekly-2026-12-25 is wanted')

/** Jumps from `at` to the entry in the table of record.S. `was` is what stands there. */
function jump(at: number, entry: number, was: string): void {
  const old = Buffer.from(was, 'hex'), place = exe.subarray(at - BASE, at - BASE + old.length)
  if (!place.equals(old)) throw new Error(`other code at ${at.toString(16)}`)
  place.fill(0x90)
  place[0] = 0xe9
  place.writeInt32LE(RECORD + 5 * entry - at - 5, 1)
}

if (last !== undefined) {
  record.writeUInt32LE(Number(first), 32)
  record.writeUInt32LE(Number(last), 36)
  jump(0x5e6510, 0, '568b742408') // XferCRC::xferImplementation
  jump(0x4b6660, 1, '6aff68b6778d00') // GameLogic::getCRC
  exe.set([0xc2, 0x0c, 0x00], 0x5ec2e0 - BASE) // RecorderClass::handleCRCMessage returns
}
jump(0x8cf432, 2, 'ff2560939100') // _CIacos
jump(0x8cf42c, 3, 'ff255c939100') // _CIasin
jump(0x8cf3e0, 4, 'ff253c939100') // _CIpow
jump(0x8cf420, 5, 'ff2554939100') // _CIfmod
exe.set(record, RECORD - BASE)
writeFileSync(to, exe)
