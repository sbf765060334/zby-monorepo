// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'

import { measureAction } from '../measurement'

function actionFixture(tag: 'button' | 'a' = 'button') {
  const slot = document.createElement('div')
  const control = document.createElement(tag)
  control.style.cssText = 'font-size:14px;column-gap:8px;padding:0;border:1px solid;box-sizing:border-box'
  control.dataset.measureFixture = ''
  const sheet = document.createElement('style')
  sheet.dataset.measureTestStyle = ''
  sheet.textContent = '[data-measure-fixture] { max-width: 100% }'
  document.head.append(sheet)
  const wrapper = document.createElement('span')
  const icon = document.createElement('span')
  icon.dataset.actionIcon = ''
  icon.dataset.normalIcon = 'false'
  wrapper.append(icon)
  const label = document.createElement('span')
  label.dataset.actionLabel = ''
  label.textContent = '较长操作文案'
  Object.defineProperty(label, 'scrollWidth', { value: 100 })
  control.append(wrapper, label)
  slot.append(control)
  document.body.append(slot)
  vi.spyOn(icon, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 14, 14))
  return { slot, control, wrapper, label }
}

afterEach(() => {
  document.body.replaceChildren()
  document.querySelectorAll('[data-measure-test-style]').forEach((sheet) => sheet.remove())
  vi.restoreAllMocks()
})

describe('action column measurement', () => {
  it('includes an explicit minimum in both minimum and natural column widths', () => {
    const { slot, control } = actionFixture()
    control.style.minWidth = '160px'
    expect(measureAction(slot)).toMatchObject({ minimum: 160, natural: 160 })
  })

  it('includes the whole icon box and its margins without depending on loading', () => {
    const { slot, control, wrapper } = actionFixture()
    wrapper.style.marginInlineEnd = '12px'
    wrapper.style.marginRight = '12px'
    vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 40, 14))
    const before = measureAction(slot)
    expect(before).toMatchObject({ iconSpace: 60, minimum: 90, natural: 102 })
    control.classList.add('ant-btn-loading')
    expect(measureAction(slot)).toEqual(before)
  })

  it('does not reclaim space for an icon removed from layout by semantic styles', () => {
    const { slot, wrapper } = actionFixture()
    wrapper.style.display = 'none'
    expect(measureAction(slot)).toMatchObject({ iconSpace: 0, minimum: 56, natural: 102 })
  })

  it('measures link actions with the same minimum as buttons', () => {
    const { slot } = actionFixture('a')
    expect(measureAction(slot)).toMatchObject({ iconSpace: 22, minimum: 56, natural: 102, labelText: '较长操作文案' })
  })

  it('keeps readable text after semantic content padding', () => {
    const { slot, label } = actionFixture()
    label.style.paddingLeft = '8px'
    label.style.paddingRight = '8px'
    expect(measureAction(slot).minimum).toBe(68)
  })

  it('resolves an explicit width before the slot limit and restores the existing styles', () => {
    const { slot, control } = actionFixture()
    control.style.width = '160px'
    vi.spyOn(control, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, control.style.maxWidth === 'none' ? 160 : 56, 24))
    expect(measureAction(slot).natural).toBe(160)
    expect(control.style.maxWidth).toBe('')
    expect(control.style.width).toBe('160px')
  })

  it('keeps a consumer-provided maximum width in effect', () => {
    const { slot, control } = actionFixture()
    control.style.width = '160px'
    control.style.maxWidth = '120px'
    vi.spyOn(control, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, control.style.maxWidth === '120px' ? 120 : 160, 24))
    expect(measureAction(slot).natural).toBe(120)
    expect(control.style.maxWidth).toBe('120px')
  })

  it('includes stylesheet widths and restores a display declaration with its priority', () => {
    const { slot, control } = actionFixture()
    const sheet = document.querySelector<HTMLStyleElement>('[data-measure-test-style]')!
    sheet.textContent += '[data-measure-fixture] { width: 160px }'
    control.style.setProperty('display', 'inline-flex', 'important')
    vi.spyOn(control, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, control.style.maxWidth === 'none' ? 160 : 56, 24))
    expect(measureAction(slot).natural).toBe(160)
    expect(control.style.width).toBe('')
    expect(control.style.display).toBe('inline-flex')
    expect(control.style.getPropertyPriority('display')).toBe('important')
  })

  it('does not include a loading-dependent max-content width in the column budget', () => {
    const { slot, control } = actionFixture()
    control.style.width = 'max-content'
    vi.spyOn(control, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, control.classList.contains('ant-btn-loading') ? 124 : 102, 24))
    const before = measureAction(slot)
    control.classList.add('ant-btn-loading')
    expect(measureAction(slot)).toEqual(before)
    expect(before.natural).toBe(102)
  })
})
