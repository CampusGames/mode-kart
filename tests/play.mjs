import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const root =
  process.env.CAMPUS_GAMES_ROOT ||
  ['engine', '../campus-games', '../../campus-games'].find((p) =>
    existsSync(resolve(p, 'scripts/compose.mjs')),
  )
const { chromium } = createRequire(resolve(root, 'package.json'))('playwright')
const url = pathToFileURL(resolve('dist-content/campus-games.html')).href
const errors = []
const browser = await chromium.launch({
  channel: process.env.KART_CHANNEL || undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (const map of ['whu', 'zgca']) {
    const touch = map === 'zgca'
    const ctx = await browser.newContext({
      offline: true,
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1040, height: 650 },
    })
    const page = await ctx.newPage()
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 100))
    })
    // Advance the browser's animation clock for a full race without touching the simulation.
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window)
      let delta = 0
      window.requestAnimationFrame = (cb) =>
        raf((now) => {
          if (window.fastForward) delta += 210
          cb(now + delta)
        })
    })
    const wait = (phase) => page.waitForSelector('#kart[data-phase=' + phase + ']', { timeout: 120000 })
    const click = (action) => page.locator('#kart [data-action=' + action + ']:visible').click()
    const photo = async (label) => {
      if (!process.env.KART_SHOTS) return
      mkdirSync(process.env.KART_SHOTS, { recursive: true })
      await page.screenshot({
        path: resolve(process.env.KART_SHOTS, map + '-' + label + '.jpg'),
        quality: 90,
      })
    }
    await page.goto(url + '#play/kart/' + map)
    await wait('ready')
    await page.click('[data-color="4"]')
    await photo('ready')
    await click('sound')
    await click('start')
    await wait('countdown')
    await page.keyboard.press('Escape')
    await wait('pause')
    await click('resume')
    await wait('race')
    if (!touch) await page.keyboard.down('w')
    await page.waitForFunction(() => +document.querySelector('.kr-dial b').textContent > 45)
    await photo('race')
    if (touch) {
      const cdp = await ctx.newCDPSession(page)
      const points = await Promise.all(
        ['left', 'drift'].map(async (key, id) => {
          const b = await page.locator('[data-drive=' + key + ']').boundingBox()
          return { x: b.x + b.width / 2, y: b.y + b.height / 2, id }
        }),
      )
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points })
      assert.equal(await page.locator('#kart .held').count(), 2)
      await page.waitForTimeout(570)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else {
      await page.keyboard.down('Shift')
      await page.keyboard.down('a')
      await page.waitForTimeout(560)
      await page.keyboard.up('a')
      await page.keyboard.up('Shift')
    }
    await page.waitForFunction(
      () => parseFloat(document.querySelector('.kr-dial i span').style.width) > 0,
    )
    await click('pause')
    await wait('pause')
    const clock = () => page.locator('.kr-lap div').textContent()
    const before = await clock()
    await page.waitForTimeout(280)
    assert.equal(await clock(), before)
    await click('resume')
    if (!touch) {
      await page.keyboard.up('w')
      await page.keyboard.down('w')
    }
    if (process.env.KART_FULL) {
      await page.evaluate(() => (window.fastForward = true))
      await wait('finish')
      await page.evaluate(() => (window.fastForward = false))
      assert.equal(await page.locator('.kr-result strong').count(), 3)
      assert.ok(
        Number(await page.evaluate((m) => localStorage.getItem('campus-games:kart:v1:' + m), map)) > 0,
      )
      await photo('finish')
    } else await click('pause')
    await click('restart')
    await wait('ready')
    assert.equal(await page.locator('#kart').count(), 1)
    assert.equal(await page.getAttribute('[data-color="4"]', 'aria-pressed'), 'true')
    await click('home')
    await page.waitForSelector('#lobby')
    assert.equal(await page.locator('#kart').count(), 0)
    await page.click('[data-game=explore]')
    await page.click('#launch')
    await page.waitForSelector('#loader[hidden]', { state: 'attached', timeout: 75000 })
    assert.equal(await page.getAttribute('body', 'data-screen'), 'explore')
    assert.equal(await page.locator('#canvas canvas').count(), 1)
    await ctx.close()
    console.log('✓', map, touch ? 'touch' : 'keyboard', process.env.KART_FULL ? 'three laps' : 'smoke')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
