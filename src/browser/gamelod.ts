// Which computer this is, for GameLODManager. The C++ knows processors and graphics cards of 2003 by their names and runs a benchmark for the others. What a browser says is less, and any computer that has
// a graphics card in WebGL 2 is far above the best of them: so the detail is high, unless the processor draws the pictures or there is hardly any memory. The player can choose otherwise in the options.

import { ChipsetType, CpuType, G, GameLODFile } from '../engine/all.ts'

const MB = 1024 * 1024

/** Whether the processor draws in place of a graphics card. */
function drawsWithProcessor(): boolean {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
  if (!gl) return true
  const names = [gl.getParameter(gl.RENDERER)]
  if (gl.getExtension('WEBGL_debug_renderer_info')) names.push(gl.getParameter(0x9246)) // UNMASKED_RENDERER_WEBGL, which RENDERER is in Firefox
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(names.join(' '))
}

/** For the worker, before the engine starts. */
export function startGameLOD(): void {
  const isSlow = drawsWithProcessor()
  // Not every browser says it. The answer is in GB and ends at 8.
  const { deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number }

  GameLODFile.isAskedAtEachStart = true
  GameLODFile.testMinimumRequirements = (videoChipType, cpuType, cpuFreq, numRAM, intBenchIndex, floatBenchIndex, memBenchIndex) => {
    if (videoChipType) videoChipType.value = (G.TheWritableGlobalData!.m_chipSetType || (isSlow ? ChipsetType.DC_TNT2 : ChipsetType.DC_GENERIC_PIXEL_SHADER_2_0)) as ChipsetType
    if (cpuType) cpuType.value = CpuType.P4
    if (cpuFreq) cpuFreq.value = 2500
    if (numRAM) numRAM.value = (deviceMemory < 2 ? 256 : 1024) * MB
    if (intBenchIndex && floatBenchIndex && memBenchIndex) intBenchIndex.value = floatBenchIndex.value = memBenchIndex.value = 10
    return true
  }
}
