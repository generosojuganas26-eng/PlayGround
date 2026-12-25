import { createRequire } from 'node:module'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'

const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR
if (!url || !output) throw new Error('Set CAPTURE_URL and CAPTURE_DIR.')
mkdirSync(output, { recursive: true })

const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const config = JSON.parse(await (await import('node:fs/promises')).readFile(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
if (process.platform === 'linux') process.env.DISPLAY ||= ':' + (await (await import('node:fs/promises')).readFile(join(runtime, 'display'), 'utf8')).trim()

let browser
let exitCode = 1
const transient = error => Object.assign(error, { exitCode: 75 })
try {
  browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }).catch(error => { throw transient(error) })
  for (const [name, width, height, isMobile] of [
    ['desktop', 1440, 900, false],
    ['mobile', 390, 844, true]
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile, hasTouch: isMobile }).catch(error => { throw transient(error) })
    const page = await context.newPage().catch(error => { throw transient(error) })
    page.setDefaultTimeout(20000)
    const defects = []
    page.on('pageerror', error => defects.push(`JavaScript exception: ${error.message}`))
    page.on('response', response => {
      const responseUrl = new URL(response.url())
      if (responseUrl.origin !== new URL(url).origin || (response.status() === 404 && responseUrl.pathname === '/favicon.ico')) return
      if (response.status() >= 400) defects.push(`HTTP ${response.status()}: ${response.url()}`)
    })

    let response
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
    } catch (error) {
      throw transient(error)
    }
    if (!response?.ok()) {
      const status = response?.status()
      throw Object.assign(new Error(`Preview navigation returned HTTP ${status ?? 'no response'}`), {
        exitCode: !response || [408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1
      })
    }

    try {
      await page.locator('body').waitFor({ state: 'visible' })
      await page.waitForFunction(() => {
        const canvas = document.querySelector('#game')
        const menu = document.querySelector('#menu')
        return document.readyState === 'complete' && document.title.includes('Payback') &&
          canvas instanceof HTMLCanvasElement && canvas.width > 0 && canvas.height > 0 &&
          menu && getComputedStyle(menu).display !== 'none' && menu.innerText.includes('PAYBACK')
      }, undefined, { timeout: 15000 })
      await page.waitForFunction(() => document.fonts.status === 'loaded', undefined, { timeout: 10000 })
      await page.waitForTimeout(1000)
      await page.screenshot({ path: join(output, `final-${name}.png`), timeout: 30000 })
    } catch (error) {
      if (error.name === 'TimeoutError' || error.name === 'Error' && !browser.isConnected()) {
        throw Object.assign(new Error(`Rendered content did not become available for ${name}: ${error.message}`), { exitCode: browser.isConnected() ? 1 : 75 })
      }
      if (!browser.isConnected()) throw transient(error)
      throw error
    } finally {
      await context.close().catch(error => { if (browser?.isConnected()) console.error(`Browser context cleanup: ${error.message}`) })
    }
    if (defects.length) throw new Error(`${name} page defects: ${defects.join('; ')}`)
    console.log(`Captured ${name}: ${join(output, `final-${name}.png`)}`)
  }
  exitCode = 0
} catch (error) {
  console.error(error)
  exitCode = error.exitCode || 1
} finally {
  if (browser) {
    try { await browser.close() }
    catch (error) { console.error(`Could not close capture browser: ${error.message}`); if (exitCode === 0) exitCode = 75 }
  }
}
process.exitCode = exitCode
