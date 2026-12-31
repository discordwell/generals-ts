// Direct3D 8 on WebGL 2, in the browsers that Playwright has: d3d8-page.ts draws and compares with d3d8-rules.ts.
//   BROWSERS=webkit node --test test/browser/d3d8.test.ts
//   BROWSERS=firefox xvfb-run -a node --test test/browser/d3d8.test.ts    on a machine without a screen, where Firefox has no WebGL else

import { deepEqual } from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const playwright = await import('playwright')
const names = (process.env.BROWSERS?.split(',') ?? ['chromium', 'firefox', 'webkit'].filter(name => existsSync(playwright[name as 'chromium'].executablePath()))) as ('chromium' | 'firefox' | 'webkit')[]

for (const name of names) {
  test(`Direct3D 8 in ${name}`, { timeout: 600_000 }, async context => {
    const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('d3d8-page.ts', import.meta.url))], bundle: true, format: 'iife', target: 'es2022', write: false })
    // Without a graphics card Firefox draws with the processor only when it is told to.
    const browser = await startOrSkip(context, () => playwright[name].launch(name === 'firefox' ? { firefoxUserPrefs: { 'webgl.force-enabled': true }, env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1' } as Record<string, string> } : {}))
    if (!browser) return
    try {
      const page = await browser.newPage()
      page.on('console', message => context.diagnostic(message.text()))
      page.on('pageerror', error => context.diagnostic(String(error)))
      await page.setContent('<!doctype html><title>Direct3D 8</title>')
      if (!(await page.evaluate(() => new OffscreenCanvas(1, 1).getContext('webgl2') !== null))) return context.skip('this browser has no WebGL 2 here')
      await page.addScriptTag({ content: outputFiles[0]!.text })
      const results = await page.evaluate(() => (globalThis as unknown as { run(): Promise<{ name: string; failures: string[] }[]> }).run())
      for (const { name, failures } of results) await context.test(name, () => deepEqual(failures, []))
    } finally {
      await browser.close()
    }
  })
}
