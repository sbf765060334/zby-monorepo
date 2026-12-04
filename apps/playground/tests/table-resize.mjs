import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import process from 'node:process'

// Use a locally installed Playwright or supply the desktop's bundled module path.
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.TABLE_PLAYWRIGHT_MODULE || 'playwright')
async function main() {
  const browser = await chromium.launch({
    headless: true,
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--disable-features=OverlayScrollbar,OverlayScrollbars,FluentOverlayScrollbar,FluentScrollbars'],
    ...(process.env.TABLE_CHROME_PATH ? { executablePath: process.env.TABLE_CHROME_PATH } : { channel: 'chrome' }),
  })
  const page = await browser.newPage({ viewport: { width: 1800, height: 900 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text())
    }
  })
  page.on('requestfailed', (request) => errors.push(`${request.url()}: ${request.failure()?.errorText}`))
  let checks = 0
  const settle = () => page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame += 1) {
      await new Promise(requestAnimationFrame)
    }
  })
  const update = async (next, reset = false) => {
    await page.evaluate(({ next, reset }) => window.tableResizeHarness.update(next, reset), { next, reset })
    await settle()
  }
  const measure = () => page.evaluate(() => {
    const body = document.querySelector('.ant-table-body')
    const bounds = (selector) => Array.from(document.querySelectorAll(selector), (cell) => {
      const rect = cell.getBoundingClientRect()
      return [rect.left, rect.right]
    })
    return {
      client: body.clientWidth,
      outer: body.offsetWidth,
      scroll: body.scrollWidth,
      height: body.clientHeight,
      contentHeight: body.scrollHeight,
      tableWidth: body.querySelector('table').getBoundingClientRect().width,
      columns: Array.from(body.querySelectorAll('col'), (col) => Number.parseFloat(col.style.width)),
      header: bounds('.ant-table-header th:not(.ant-table-cell-scrollbar)'),
      body: bounds('.ant-table-tbody .ant-table-row:first-child td'),
      summary: bounds('div.ant-table-summary td'),
    }
  })
  const check = async (overflow, label) => {
    const value = await measure()
    if (overflow) {
      assert.ok(value.scroll > value.client, `${label}: missing genuine horizontal scroll ${JSON.stringify(value)}`)
    } else {
      assert.equal(value.scroll, value.client, `${label}: unwanted horizontal overflow ${JSON.stringify(value)}`)
    }
    if (value.body.length) {
      for (const region of ['header', 'summary']) {
        assert.equal(value[region].length, value.body.length, `${label}: ${region} column count`)
        value.body.forEach((edges, index) => edges.forEach((edge, side) => {
          // Summary's last cell also spans the measured scrollbar gutter.
          const gutter = region === 'summary' && index === value.body.length - 1 && side === 1
            ? value.outer - value.client
            : 0
          assert.ok(Math.abs(edge - (value[region][index][side] - gutter)) <= 1, `${label}: ${region} misalignment ${JSON.stringify(value)}`)
        }))
      }
    }
    checks += 1
    return value
  }

  try {
    await page.goto(`${process.env.TABLE_REGRESSION_ORIGIN || 'http://127.0.0.1:5189'}/tests/table-resize.html`)
    await page.waitForFunction(() => !!window.tableResizeHarness)
    for (const pro of [false, true]) {
      for (const size of ['large', 'small']) {
        for (const thin of [false, true]) {
          for (const wide of [false, true]) {
            const label = JSON.stringify({ pro, size, thin, wide })
            await update({ pro, size, thin, wide }, true)
            await check(wide, `${label} empty`)
            for (const count of [2, 40, 0]) {
              await update({ count })
              const value = await check(wide, `${label} rows=${count}`)
              if (count === 2) {
                assert.ok(value.contentHeight <= value.height, `${label}: short data should fit vertically`)
              }
              if (count === 40) {
                assert.ok(value.contentHeight > value.height, `${label}: long data should scroll vertically`)
              }
            }
            await update({ count: 40 })
            // Resize the host directly: Table receives no React update.
            for (const width of [1400, 1000, 1248]) {
              await page.locator('#host').evaluate((host, width) => {
                host.style.width = `${width}px`
              }, width)
              await settle()
              await check(wide || width === 1000, `${label} width=${width}`)
            }
          }
        }
      }
    }

    await update({ count: 40 }, true)
    const gutterSample = await measure()
    const handle = page.locator('.ant-table-cell-resize-handle').first()
    const drag = async (delta, expectedOverflow, resizeWhileHeld = false) => {
      const box = await handle.boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width / 2 + delta, box.y + box.height / 2, { steps: 5 })
      await settle()
      await check(expectedOverflow, `during drag ${delta}`)
      if (resizeWhileHeld) {
        for (const [width, overflow] of [[1400, false], [1000, true], [1248, false]]) {
          await page.locator('#host').evaluate((host, width) => {
            host.style.width = `${width}px`
          }, width)
          await settle()
          await check(overflow, `paused drag viewport ${width}`)
        }
      }
      await page.mouse.up()
      await settle()
      await check(expectedOverflow, `after drag ${delta}`)
    }
    await drag(40, false, true)
    await drag(200, true)
    const body = page.locator('.ant-table-body')
    await body.evaluate((body) => {
      body.scrollLeft = 100
    })
    await settle()
    await check(true, 'scrolled fixed summary')
    await body.evaluate((body) => {
      body.scrollLeft = 0
    })
    await settle()
    await drag(-200, false)
    // Switching the gutter style changes clientWidth without changing the outer box.
    await update({ thin: false })
    await check(false, 'normal gutter after drag')
    await update({ thin: true, count: 0 })
    await check(false, 'empty after drag')
    await update({ count: 40 })
    const stable = await check(false, 'refilled after drag')
    await settle()
    assert.deepEqual(await measure(), stable, 'layout must settle without oscillating')
    await update({ fixed: true, wide: true, count: 40 }, true)
    await check(true, 'fixed end column')
    await body.evaluate((body) => {
      body.scrollLeft = 100
    })
    await settle()
    await check(true, 'scrolled fixed end column')
    assert.deepEqual(errors, [], 'browser errors, including ResizeObserver loops')
    process.stdout.write(`${JSON.stringify({ checks, errors, gutter: gutterSample.outer - gutterSample.client, result: 'passed' })}\n`)
  } catch (error) {
    console.error(`Browser errors: ${JSON.stringify(errors)}`)
    console.error((await page.locator('body').textContent()).slice(0, 2000))
    throw error
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
