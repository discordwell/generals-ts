import type { TestContext } from 'node:test'

/** What Playwright says when a browser cannot be here, and what helps. Whatever else keeps it from starting is a fault. */
const REASONS: readonly [RegExp, (name: string) => string][] = [
  [/Executable doesn't exist/, name => `not installed: pnpm exec playwright install ${name}`],
  [/missing dependencies/, name => `the system lacks libraries for it: pnpm exec playwright install-deps ${name}`],
  [/not supported on/, () => 'Playwright has none for this system'],
]

/** Null, and the test is left out with the reason, when the machine has not got the browser. */
export async function startOrSkip<T>(context: TestContext, name: 'chromium' | 'firefox' | 'webkit', launch: () => Promise<T>): Promise<T | null> {
  try {
    return await launch()
  } catch (error) {
    const [, reason] = REASONS.find(([message]) => message.test(String(error))) ?? []
    if (!reason) throw error
    context.skip(`${name}: ${reason(name)}`)
    return null
  }
}
