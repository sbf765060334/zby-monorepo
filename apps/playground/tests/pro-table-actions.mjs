import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import process from 'node:process'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.TABLE_ACTIONS_PLAYWRIGHT_MODULE || process.env.TABLE_PLAYWRIGHT_MODULE || 'playwright')

async function main() {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.TABLE_CHROME_PATH ? { executablePath: process.env.TABLE_CHROME_PATH } : { channel: 'chrome' }),
  })
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  const errors = []
  const failures = []
  let checks = 0
  page.on('pageerror', (error) => errors.push(error.message))
  const settle = () => page.evaluate(async () => {
    for (let frame = 0; frame < 5; frame += 1) {
      await new Promise(requestAnimationFrame)
    }
  })
  const update = async (next, reset = false) => {
    await page.evaluate(({ next, reset }) => window.tableActionsHarness.update(next, reset), { next, reset })
    await settle()
  }
  const measure = () => page.evaluate(() => {
    const root = document.querySelector('.ant-pro-table-actions')
    return {
      columns: getComputedStyle(root.firstElementChild).gridTemplateColumns,
      items: Array.from(root.querySelectorAll('[data-action-slot]:not([aria-hidden])'), (slot) => {
        const control = slot.querySelector('button, a')
        const label = control.querySelector('[data-action-label]')
        const icon = control.querySelector('[data-action-icon]')
        const box = control.getBoundingClientRect()
        const text = label.getBoundingClientRect()
        const style = getComputedStyle(control)
        return {
          x: slot.getBoundingClientRect().x,
          y: box.y,
          slotWidth: slot.getBoundingClientRect().width,
          controlWidth: box.width,
          labelWidth: text.width,
          labelContentWidth: text.width - Number.parseFloat(getComputedStyle(label).paddingLeft || '0') - Number.parseFloat(getComputedStyle(label).paddingRight || '0'),
          labelScroll: label.scrollWidth,
          labelOffset: text.x - box.x,
          fontSize: Number.parseFloat(getComputedStyle(label).fontSize),
          gap: Number.parseFloat(style.columnGap),
          iconWidth: icon?.getBoundingClientRect().width ?? 0,
          iconOuterWidth: icon?.parentElement.getBoundingClientRect().width ?? 0,
          loading: control.classList.contains('ant-btn-loading'),
        }
      }),
    }
  })
  const near = (actual, expected, label) => assert.ok(Math.abs(actual - expected) <= 1, `${label}: ${actual} vs ${expected}`)
  const stable = (before, after, label) => {
    assert.equal(after.items.length, before.items.length, `${label}: visible count`)
    assert.equal(after.columns, before.columns, `${label}: columns`)
    after.items.forEach((item, index) => {
      near(item.x, before.items[index].x, `${label}: item ${index} position`)
      near(item.y, before.items[index].y, `${label}: item ${index} vertical position`)
      near(item.slotWidth, before.items[index].slotWidth, `${label}: item ${index} width`)
    })
  }
  const check = async (name, callback) => {
    try {
      await callback()
      checks += 1
    } catch (error) {
      failures.push(`${name}: ${error.message}`)
    }
  }

  try {
    await page.goto(`${process.env.TABLE_ACTIONS_REGRESSION_ORIGIN || 'http://127.0.0.1:5187'}/tests/pro-table-actions.html`)
    await page.waitForFunction(() => !!window.tableActionsHarness && !!document.querySelector('[data-action-slot]'))
    await settle()

    for (const grid of [false, true]) {
      for (const anchor of [false, true]) {
        await check(`more aligns with adjacent controls grid=${grid} anchor=${anchor}`, async () => {
          await update({ grid, anchor, width: 240, visibleCount: 1, actionCount: grid ? 5 : 2, maxRows: 2 }, true)
          const before = await measure()
          for (const loading of [false, true, false]) {
            await update({ loading })
            const current = await measure()
            stable(before, current, 'aligned loading transition')
            const more = await page.locator('[data-more-slot]:not([aria-hidden]) button').boundingBox()
            near(current.items.at(-1).y, more.y, 'last-row action and more tops')
          }
        })
      }
    }

    await check('links navigate only after successful confirmation', async () => {
      await update({ anchor: true, confirm: true }, true)
      const initialUrl = page.url()
      const link = page.locator('[data-action-slot] a').first()
      await link.click()
      await page.getByText('确定执行该操作吗？', { exact: true }).waitFor({ state: 'visible' })
      assert.equal(page.url(), initialUrl, 'opening confirmation must not navigate')
      await page.getByRole('button', { name: /Cancel|取\s*消/ }).click()
      assert.equal(page.url(), initialUrl, 'cancel must not navigate')
      await link.click()
      await page.getByRole('button', { name: /OK|确\s*定/ }).click()
      assert.equal(page.url(), initialUrl, 'pending confirmation must not navigate')
      await page.waitForFunction(() => location.hash === '#target')
      assert.equal(await page.evaluate(() => window.tableActionsHarness.clicks), 1)
      await page.evaluate(() => history.replaceState(null, '', location.pathname))
    })

    for (const moveToVisible of [false, true]) {
      await check(`unmounted menu confirmation releases dropdown, move=${moveToVisible}`, async () => {
        await update({ grid: false, width: undefined, visibleCount: 0, confirm: true }, true)
        await page.mouse.move(1000, 700)
        await page.locator('.ant-pro-table-actions-more').hover()
        await page.getByText('保存较长文案', { exact: true }).click()
        await page.getByText('确定执行该操作吗？', { exact: true }).waitFor({ state: 'visible' })
        await update(moveToVisible ? { visibleCount: 1 } : { hideFirst: true })
        await page.mouse.move(1000, 700)
        await page.mouse.click(1000, 700)
        await page.getByRole('menuitem', { name: '查看较长文案' }).waitFor({ state: 'hidden', timeout: 1500 })
        await page.locator('.ant-pro-table-actions-more').hover()
        await page.getByRole('menuitem', { name: '查看较长文案' }).waitFor({ state: 'visible' })
      })
    }

    for (const property of ['minWidth', 'minInlineSize']) {
      await check(`minimum control size participates in the column budget: ${property}`, async () => {
        await update({ width: undefined, short: true, rootStyle: { [property]: 160 } }, true)
        const natural = await measure()
        assert.equal(natural.items.length, 2)
        assert.ok(natural.items.every((item) => item.slotWidth >= 160 && item.controlWidth <= item.slotWidth + 1))
        await update({ width: 300 })
        assert.equal((await measure()).items.length, 0, 'columns below the configured minimum must collapse')
        await update({ width: 328 })
        const before = await measure()
        assert.equal(before.items.length, 2)
        await update({ loading: true })
        stable(before, await measure(), 'minimum size loading')
      })
    }

    await check('block controls retain border-box bounds despite content-box configuration', async () => {
      await update({ width: 300, block: true, rootStyle: { boxSizing: 'content-box', paddingInline: 12 } }, true)
      const before = await measure()
      assert.equal(before.items.length, 2)
      assert.ok(before.items.every((item) => item.controlWidth <= item.slotWidth + 1), 'padding and borders must stay inside the slot')
      await update({ loading: true })
      const during = await measure()
      stable(before, during, 'border-box block loading')
      assert.ok(during.items.every((item) => item.controlWidth <= item.slotWidth + 1))
    })

    await check('short buttons keep their original hit area', async () => {
      await update({ width: undefined, short: true }, true)
      const value = await measure()
      assert.equal(value.items.length, 2)
      assert.ok(value.items[0].slotWidth >= 56, 'column retains its minimum')
      assert.ok(value.items[0].controlWidth < 30, 'column whitespace must not be part of the button')
      const box = await page.locator('[data-action-slot]').first().boundingBox()
      await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2)
      assert.equal(await page.evaluate(() => window.tableActionsHarness.clicks), 0, 'whitespace must not invoke the action')
    })

    for (const contextStyles of [false, true]) {
      for (const semanticFunction of [false, true]) {
        await check(`semantic root styles context=${contextStyles} function=${semanticFunction}`, async () => {
          await update({ width: undefined, rootStyle: { width: 160, columnGap: 24 }, contextStyles, semanticFunction }, true)
          const value = await measure()
          near(value.items[0].controlWidth, 160, 'configured width')
          near(value.items[0].gap, 24, 'configured gap')
          await update({ rootStyle: { width: '12em', columnGap: 12 } })
          near((await measure()).items[0].controlWidth, 168, 'updated font-relative width')
        })
      }
    }

    await check('loading-dependent semantic width is resolved by Ant Design', async () => {
      await update({ width: undefined, rootStyle: { width: 160 }, rootLoadingWidth: 240, semanticFunction: true }, true)
      near((await measure()).items[0].controlWidth, 160, 'initial semantic width')
      await update({ loading: true })
      near((await measure()).items[0].controlWidth, 240, 'loading semantic width')
    })

    await check('stylesheet and logical widths keep their native sizing', async () => {
      const style = await page.addStyleTag({ content: '.actions-wide { width: 160px; }' })
      try {
        await update({ width: undefined, short: true, className: 'actions-wide' }, true)
        near((await measure()).items[0].controlWidth, 160, 'stylesheet width')
        await update({ width: undefined, short: true, rootStyle: { inlineSize: 160 } }, true)
        near((await measure()).items[0].controlWidth, 160, 'logical inline size')
      } finally {
        await style.evaluate((element) => element.remove())
      }
    })

    await check('viewport-relative stylesheet widths update their column budget', async () => {
      const style = await page.addStyleTag({ content: '.actions-viewport { width: 12vw; }' })
      try {
        await update({ width: undefined, short: true, className: 'actions-viewport' }, true)
        near((await measure()).items[0].controlWidth, 144, 'initial viewport width')
        await page.setViewportSize({ width: 1400, height: 800 })
        await settle()
        near((await measure()).items[0].controlWidth, 168, 'resized viewport width')
      } finally {
        await style.evaluate((element) => element.remove())
        await page.setViewportSize({ width: 1200, height: 800 })
        await settle()
      }
    })

    await check('CSSOM fallback resolves sizes without losing keyboard focus', async () => {
      await update({ width: undefined, rootStyle: { width: 160 } }, true)
      const control = page.locator('[data-action-slot] button').first()
      await control.focus()
      await page.evaluate(() => {
        window.originalComputedStyleMap = Element.prototype.computedStyleMap
        Element.prototype.computedStyleMap = undefined
      })
      try {
        await update({ rootStyle: { width: '12em' } })
        near((await measure()).items[0].controlWidth, 168, 'CSSOM width')
        assert.ok(await control.evaluate((element) => document.activeElement === element), 'measurement must retain keyboard focus')
      } finally {
        await page.evaluate(() => {
          Element.prototype.computedStyleMap = window.originalComputedStyleMap
          delete window.originalComputedStyleMap
        })
      }
    })

    await check('intrinsic CSS width keywords do not change the column loading budget', async () => {
      await update({ width: undefined, grid: false, rootStyle: { width: 'max-content' } }, true)
      const before = await measure()
      await update({ loading: true })
      stable(before, await measure(), 'max-content loading')
    })

    await check('self-sizing custom label descendants resize without a parent update', async () => {
      await update({ width: undefined, customLabel: true }, true)
      const before = await measure()
      await page.evaluate(() => window.tableActionsHarness.resizeLabel(180))
      await settle()
      const after = await measure()
      assert.ok(after.items[0].slotWidth > before.items[0].slotWidth + 90, 'the new intrinsic label width must be measured')
      assert.ok(after.items[0].labelWidth >= after.items[0].labelScroll - 1, 'custom content fits its natural column')
    })

    await check('intrinsic text probes do not introduce page scroll overflow', async () => {
      await update({ longLabel: true }, true)
      for (const transform of ['', 'translateZ(0)']) {
        await page.locator('#host').evaluate((host, value) => {
          host.style.transform = value
        }, transform)
        await settle()
        const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
        assert.ok(dimensions.scroll <= dimensions.width, `measurement text must not overflow the viewport: ${JSON.stringify({ transform, ...dimensions })}`)
      }
    })

    await check('semantic content styles retain their own box model', async () => {
      await update({ contentStyle: { position: 'relative', paddingInline: 8 } }, true)
      assert.equal((await measure()).items.length, 0, 'content padding also belongs to the column minimum')
      await update({ width: 144 })
      const before = await measure()
      assert.equal(before.items.length, 2)
      await update({ loading: true })
      const after = await measure()
      stable(before, after, 'semantic content loading')
      assert.ok(after.items.every((item) => item.labelContentWidth >= 28 - 1), 'padding must not consume the readable character')
    })

    for (const [iconStyle, width] of [[{ width: 40 }, 168], [{ paddingInline: 8 }, 144], [{ marginInlineEnd: 12 }, 136]]) {
      await check(`icon box ${JSON.stringify(iconStyle)}`, async () => {
        await update({ iconStyle, width }, true)
        const before = await measure()
        assert.equal(before.items.length, 2)
        near(before.items[0].labelOffset, 1, 'hidden icon space is fully reclaimed')
        await update({ loading: true })
        const after = await measure()
        stable(before, after, 'icon loading')
        assert.ok(after.items.every((item) => item.labelWidth >= 28 - 1), 'keep one complete character and ellipsis')
      })
    }
    await check('hidden semantic icon does not pull text outside the button', async () => {
      await update({ iconStyle: { display: 'none' } }, true)
      near((await measure()).items[0].labelOffset, 1, 'hidden icon offset')
    })

    await check('asynchronous image dimensions refresh before loading', async () => {
      let release
      const ready = new Promise((resolve) => {
        release = resolve
      })
      await page.route('**/slow-loading.svg', async (route) => {
        await ready
        await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="14"><rect width="60" height="14" fill="blue"/></svg>' })
      })
      try {
        await update({ width: 208, dynamicIcon: true }, true)
        release()
        await page.waitForFunction(() => Array.from(document.querySelectorAll('[data-action-icon] img')).every((image) => image.complete && image.naturalWidth === 60))
        await settle()
        const before = await measure()
        assert.equal(before.items.length, 2)
        near(before.items[0].labelOffset, 1, 'loaded hidden icon space')
        await update({ loading: true })
        const during = await measure()
        stable(before, during, 'loaded image')
        assert.ok(during.items.every((item) => item.labelWidth >= 28 - 1), 'loaded icon leaves readable text')
        await update({ loading: false, width: 120 })
        assert.equal((await measure()).items.length, 0, 'narrow columns collapse when dimensions change')
        await update({ loading: true })
        assert.equal((await measure()).items.length, 0, 'loading itself does not change the narrow layout')
      } finally {
        release()
        await page.unroute('**/slow-loading.svg')
      }
    })

    await check('CSS font changes refresh natural widths without React updates', async () => {
      await update({ width: undefined }, true)
      const before = await measure()
      const style = await page.addStyleTag({ content: '#host .ant-btn { font-size: 20px !important; }' })
      try {
        await settle()
        const after = await measure()
        assert.equal(after.items[0].fontSize, 20)
        assert.ok(after.items[0].slotWidth > before.items[0].slotWidth + 30, 'column follows the larger font')
        assert.ok(after.items[0].labelWidth >= after.items[0].labelScroll - 1, 'available space must not truncate natural text')
      } finally {
        await style.evaluate((element) => element.remove())
        await settle()
      }
    })

    await check('links share the same measurement and column minimum', async () => {
      await update({ anchor: true }, true)
      const before = await measure()
      assert.equal(before.items.length, 2)
      near(before.items[0].labelOffset, 1, 'link label offset')
      await update({ loading: true })
      const during = await measure()
      stable(before, during, 'link loading')
      assert.ok(during.items.every((item) => item.labelWidth >= 28 - 1), 'link loading text is readable')
      await update({ width: 80 })
      assert.equal((await measure()).items.length, 0, 'links also obey the 4em minimum')
    })

    for (const grid of [false, true]) {
      await check(`unconstrained block actions grid=${grid}`, async () => {
        await update({ width: undefined, block: true, grid }, true)
        const before = await measure()
        await update({ loading: true })
        stable(before, await measure(), 'block loading')
        await update({ loading: false })
        stable(before, await measure(), 'block restored')
      })
    }

    for (const fontSize of [14, 16]) {
      for (const grid of [false, true]) {
        for (const iconPlacement of ['start', 'end']) {
          for (const rtl of [false, true]) {
            await check(`shared minimum ${JSON.stringify({ fontSize, grid, iconPlacement, rtl })}`, async () => {
              await update({ fontSize, grid, iconPlacement, rtl, width: fontSize * 8 + (grid ? 8 : 4) }, true)
              const before = await measure()
              assert.equal(before.items.length, 2)
              for (const loading of [true, false, true, false]) {
                await update({ loading })
                const current = await measure()
                stable(before, current, 'loading transition')
                if (loading) {
                  assert.ok(current.items.every((item) => item.labelWidth >= 2 * fontSize - 1 && item.iconOuterWidth >= item.iconWidth - 1))
                }
              }
            })
          }
        }
      }
    }
    assert.deepEqual(errors, [], 'browser errors, including ResizeObserver loops')
    process.stdout.write(`${JSON.stringify({ checks, failures, errors })}\n`)
    assert.deepEqual(failures, [], 'ProTableActions browser regressions')
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
