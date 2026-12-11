import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import process from 'node:process'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.MODAL_PLAYWRIGHT_MODULE || 'playwright')

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('http://127.0.0.1:5188/tests/modal-height.html')
    await page.waitForSelector('.ant-modal-body')
    for (const mode of ['max-height', 'fill']) {
      for (const height of [800, 249, 140, 800]) {
        await page.setViewportSize({ width: 1200, height })
        await page.evaluate((mode) => window.updateModal({ bodyHeightMode: mode, centered: true }), mode)
        await page.waitForTimeout(400)
        const result = await page.evaluate(() => {
          const modal = document.querySelector('.ant-modal')
          const body = document.querySelector('.ant-modal-body')
          const wrap = document.querySelector('.ant-modal-wrap')
          const container = document.querySelector('.ant-modal-container')
          return { budget: getComputedStyle(modal).maxHeight, body: body.clientHeight, box: container.clientHeight, top: modal.getBoundingClientRect().top, outer: !!document.querySelector('.ant-pro-modal-outer-scroll'), scroll: wrap.scrollHeight, view: wrap.clientHeight }
        })
        assert.equal(result.outer, height === 140, `${mode} at ${height}: scroll mode`)
        assert.ok(result.top >= 0, 'title must remain reachable')
        if (!result.outer) {
          assert.ok(result.body >= 96, 'body must remain usable')
        } else {
          await page.getByRole('textbox', { name: 'first' }).focus()
          await page.getByRole('textbox', { name: 'last' }).focus()
          const bounds = await page.getByRole('textbox', { name: 'last' }).boundingBox()
          assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height, 'keyboard focus must reveal last input')
        }
      }
    }
    await page.setViewportSize({ width: 1200, height: 800 })
    for (const viewportMaxHeight of ['80%', 100, 500]) {
      await page.evaluate((viewportMaxHeight) => window.updateModal({ viewportMaxHeight }), viewportMaxHeight)
      await page.waitForTimeout(400)
      const result = await page.evaluate(() => ({
        outer: !!document.querySelector('.ant-pro-modal-outer-scroll'),
        body: document.querySelector('.ant-modal-body').clientHeight,
      }))
      assert.equal(result.outer, viewportMaxHeight === 100, `custom ${viewportMaxHeight}`)
    }
    await page.setViewportSize({ width: 1200, height: 140 })
    await page.evaluate(() => window.updateModal({ viewportMaxHeight: 1000 }))
    await page.waitForTimeout(400)
    assert.ok(await page.locator('.ant-pro-modal-outer-scroll').count(), 'oversized custom budget must respect actual viewport')
    await page.setViewportSize({ width: 360, height: 400 })
    await page.evaluate(() => window.updateModal({ title: 'Long title '.repeat(100) }))
    await page.waitForTimeout(400)
    assert.ok(await page.locator('.ant-pro-modal-outer-scroll').count(), 'wrapped header requires fallback')
    await page.evaluate(() => window.updateModal())
    await page.waitForTimeout(400)
    assert.equal(await page.locator('.ant-pro-modal-outer-scroll').count(), 0, 'shortening header restores body scrolling')
    assert.deepEqual(errors, [], 'browser errors')
    await page.setViewportSize({ width: 1200, height: 800 })
    await page.evaluate(() => window.updateModal({ viewportMaxHeight: 'none' }))
    await page.waitForTimeout(400)
    assert.equal(await page.locator('.ant-pro-modal-outer-scroll').count(), 0, 'none must not be interpreted as zero height')
    await page.evaluate(() => window.updateModal())
    await page.waitForTimeout(100)
    await page.evaluate(() => window.wrapModal())
    await page.setViewportSize({ width: 1200, height: 140 })
    await page.waitForTimeout(400)
    assert.ok(await page.locator('.ant-pro-modal-outer-scroll').count(), 'changing modalRender must rebind measurement to the new content')
    await page.setViewportSize({ width: 1200, height: 800 })
    await page.evaluate(() => window.updateModal({ style: { maxHeight: 100 } }))
    await page.waitForTimeout(400)
    assert.ok(await page.locator('.ant-pro-modal-outer-scroll').count(), 'inline maxHeight must also activate fallback when body would collapse')
    for (const bodyHeightMode of ['max-height', 'fill']) {
      for (const [maxHeight, fallback] of [[100, true], [500, false], ['80%', false], ['calc(100vh - 700px)', true], ['none', false], [undefined, false]]) {
        await page.evaluate(({ maxHeight, bodyHeightMode }) => window.updateModal({ bodyHeightMode, viewportMaxHeight: 500, style: { maxHeight } }), { maxHeight, bodyHeightMode })
        await page.waitForTimeout(200)
        assert.equal(!!await page.locator('.ant-pro-modal-outer-scroll').count(), fallback, `${bodyHeightMode}: inline ${maxHeight}`)
      }
    }
    process.stdout.write('PASS: both modes, height recovery, percentage/pixel budgets, keyboard reachability, oversized custom budget\n')
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
