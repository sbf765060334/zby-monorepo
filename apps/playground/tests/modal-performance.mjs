import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import process from 'node:process'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.MODAL_PLAYWRIGHT_MODULE || 'playwright')

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
    await page.goto('http://127.0.0.1:5188/tests/modal-height.html')
    await page.waitForSelector('.ant-modal-body')
    await page.waitForTimeout(500)
    const client = await page.context().newCDPSession(page)
    await client.send('Performance.enable')
    const metrics = async () => Object.fromEntries((await client.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]))
    for (const open of [true, false]) {
      await page.evaluate((open) => window.updateModal({ open, forceRender: true }), open)
      await page.waitForTimeout(500)
      await page.evaluate(() => {
        window.perfCounts = { probes: 0, writes: 0 }
        window.perfObserver?.disconnect()
        window.perfObserver = new MutationObserver((records) => {
          for (const record of records) {
            for (const node of record.addedNodes) {
              if (node instanceof HTMLElement && node.style.position === 'fixed' && node.style.width === '0px') {
                window.perfCounts.probes++
              }
            }
            if (record.type === 'attributes' && record.target.classList.contains('ant-modal')) {
              window.perfCounts.writes++
            }
          }
        })
        window.perfObserver.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] })
      })
      const before = await metrics()
      await page.evaluate(() => {
        for (let index = 0; index < 100; index++) {
          window.dispatchEvent(new Event('resize'))
        }
      })
      await page.waitForTimeout(200)
      const after = await metrics()
      await page.waitForTimeout(200)
      const idle = await metrics()
      const counts = await page.evaluate(() => window.perfCounts)
      const result = { open, ...counts, layouts: after.LayoutCount - before.LayoutCount, layoutMs: (after.LayoutDuration - before.LayoutDuration) * 1000 }
      process.stdout.write(`${JSON.stringify(result)}\n`)
      if (process.env.MODAL_PERF_ASSERT) {
        assert.ok(counts.probes <= 1, 'resize bursts must not repeatedly allocate probes')
        assert.ok(counts.writes <= 1, 'unchanged heights must not repeatedly write styles')
        assert.equal(idle.LayoutCount, after.LayoutCount, 'idle modal must not cause a layout loop')
        if (!open) {
          assert.equal(counts.probes + counts.writes, 0, 'closed modals must not measure')
        }
      }
    }
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
