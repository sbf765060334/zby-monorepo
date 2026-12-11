import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import process from 'node:process'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.MODAL_PLAYWRIGHT_MODULE || 'playwright')

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('http://127.0.0.1:5188/tests/modal-height.html')
    await page.waitForSelector('.ant-modal-body')
    let checks = 0
    for (const bodyHeightMode of ['max-height', 'fill']) {
      for (const centered of [false, true]) {
        for (const height of [800, 500, 249, 140, 800]) {
          await page.setViewportSize({ width: 1200, height })
          await page.evaluate((options) => window.updateModal(options), { bodyHeightMode, centered })
          await page.waitForTimeout(100)
          await page.locator('.ant-modal-wrap').evaluate((wrap) => {
            wrap.scrollTop = 0
          })
          const result = await page.evaluate(() => {
            const modal = document.querySelector('.ant-modal')
            const body = document.querySelector('.ant-modal-body')
            const box = document.querySelector('.ant-modal-container')
            const wrap = document.querySelector('.ant-modal-wrap')
            return {
              top: modal.getBoundingClientRect().top,
              bodyHeight: body.clientHeight,
              overflow: getComputedStyle(body).overflowY,
              boxHeight: box.offsetHeight,
              budget: Number.parseFloat(getComputedStyle(modal).maxHeight),
              scrollHeight: wrap.scrollHeight,
              viewport: wrap.clientHeight,
            }
          })
          assert.ok(result.top >= 0, `${bodyHeightMode}/${centered}/${height}: title is reachable`)
          if (height <= 360) {
            assert.equal(result.overflow, 'visible', 'short viewport scrolls the whole modal')
            assert.ok(result.bodyHeight >= 600, 'body is not squeezed away')
            assert.ok(result.scrollHeight > result.viewport, 'outer wrap can scroll')
            await page.getByRole('textbox', { name: 'first' }).focus()
            await page.getByRole('textbox', { name: 'last' }).focus()
            const bounds = await page.getByRole('textbox', { name: 'last' }).boundingBox()
            assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height, 'last input is reachable')
            await page.getByRole('button', { name: /OK|确\s*定/ }).focus()
            const footer = await page.locator('.ant-modal-footer').boundingBox()
            assert.ok(footer.y >= 0 && footer.y + footer.height <= height, 'footer actions are reachable')
          } else {
            assert.equal(result.overflow, 'auto', 'normal viewport scrolls the body')
            assert.ok(result.boxHeight <= result.budget + 1, 'modal respects height budget')
            assert.ok(result.bodyHeight > 0, 'body remains visible')
          }
          checks++
        }
      }
    }
    await page.setViewportSize({ width: 360, height: 249 })
    await page.evaluate(() => window.updateModal({ centered: true, title: null, footer: null }))
    await page.waitForTimeout(100)
    assert.ok(await page.locator('.ant-modal-body').evaluate((body) => body.clientHeight >= 600), 'narrow viewport without header/footer')
    await page.setViewportSize({ width: 1200, height: 800 })
    await page.evaluate(() => window.updateModal({ viewportMaxHeight: '20em', style: { fontSize: 32 } }))
    await page.waitForTimeout(100)
    assert.equal(await page.locator('.ant-modal').evaluate((modal) => getComputedStyle(modal).maxHeight), '640px', 'CSS resolves font-relative sizes natively')
    await page.evaluate(() => window.updateModal({ open: false, destroyOnHidden: true }))
    await page.waitForTimeout(400)
    await page.setViewportSize({ width: 1200, height: 140 })
    await page.evaluate(() => window.updateModal({ destroyOnHidden: true }))
    await page.waitForTimeout(400)
    assert.ok(await page.locator('.ant-modal-body').evaluate((body) => body.clientHeight >= 600), 'reopened modal uses current viewport')
    assert.deepEqual(errors, [])
    process.stdout.write(`PASS: ${checks} viewport/mode/centering checks; focus, footer, narrow viewport, CSS units and reopen\n`)
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
