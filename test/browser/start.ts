import type { TestContext } from 'node:test'

/** Null, and the test is left out, when the system here has not what a browser of Playwright needs. */
export async function startOrSkip<T>(context: TestContext, launch: () => Promise<T>): Promise<T | null> {
  try {
    return await launch()
  } catch (error) {
    if (!String(error).includes('missing dependencies')) throw error
    context.skip('this browser does not start here: npx playwright install-deps')
    return null
  }
}
