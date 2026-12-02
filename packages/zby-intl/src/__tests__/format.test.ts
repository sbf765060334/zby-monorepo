import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDateFormatter, createNumberFormatter, formatDate, formatNumber } from '../index'

afterEach(() => vi.restoreAllMocks())

const NativeNumberFormat = Intl.NumberFormat
const NativeDateTimeFormat = Intl.DateTimeFormat

// 构造函数的 spy 实现也必须能通过 new 调用。
function constructNumberFormat(...args: ConstructorParameters<typeof Intl.NumberFormat>) {
  return new NativeNumberFormat(...args)
}

function constructDateTimeFormat(...args: ConstructorParameters<typeof Intl.DateTimeFormat>) {
  return new NativeDateTimeFormat(...args)
}

describe('explicit formatters', () => {
  it.each(['zh-CN', 'en-US', 'vi-VN', 'my-MM'])('matches native number formatting in %s', (locale) => {
    const configurations: (Intl.NumberFormatOptions | undefined)[] = [
      undefined,
      { minimumFractionDigits: 0, maximumFractionDigits: 6 },
      { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false },
      { style: 'percent', maximumFractionDigits: 3 },
      { notation: 'compact', signDisplay: 'always' },
      { maximumSignificantDigits: 3 },
      { style: 'unit', unit: 'kilogram', unitDisplay: 'long' },
      ...['CNY', 'USD', 'EUR', 'VND', 'MMK', 'JPY'].map((currency) => ({
        style: 'currency' as const,
        currency,
      })),
    ]
    for (const options of configurations) {
      const native = new Intl.NumberFormat(locale, options)
      const format = createNumberFormatter(locale, options)
      for (const value of [0, -0, 1.2, -1234.567, 1234567.8912345]) {
        expect(format(value)).toBe(native.format(value))
        expect(formatNumber(locale, value, options)).toBe(native.format(value))
      }
    }
  })

  it.each(['zh-CN', 'en-US', 'vi-VN', 'my-MM'])('matches native date formatting in %s', (locale) => {
    const date = new Date('2026-07-01T12:34:56Z')
    for (const options of [undefined, { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' }] satisfies (Intl.DateTimeFormatOptions | undefined)[]) {
      const expected = new Intl.DateTimeFormat(locale, options).format(date)
      expect(createDateFormatter(locale, options)(date)).toBe(expected)
      expect(formatDate(locale, date, options)).toBe(expected)
    }
  })

  it('preserves native configuration errors and eager factory validation', () => {
    for (const options of [
      { style: 'currency' },
      { style: 'currency', currency: 'INVALID' },
      { minimumFractionDigits: 4, maximumFractionDigits: 2 },
      { maximumFractionDigits: -1 },
    ] satisfies Intl.NumberFormatOptions[]) {
      const error = options.currency === undefined && options.style === 'currency' ? TypeError : RangeError
      expect(() => createNumberFormatter('en-US', options)).toThrow(error)
      expect(() => formatNumber('en-US', 1, options)).toThrow(error)
    }
    expect(() => createNumberFormatter('en_US')).toThrow(RangeError)
    expect(() => formatNumber('en_US', 1)).toThrow(RangeError)
    expect(() => createDateFormatter('en_US')).toThrow(RangeError)
    expect(() => createDateFormatter('en-US', { timeZone: 'Invalid/Zone' })).toThrow(RangeError)
    expect(() => formatDate('en-US', 0, { timeZone: 'Invalid/Zone' })).toThrow(RangeError)
    // 便捷函数仍然先检查数值/日期，非法输入不触发配置校验。
    expect(formatNumber('en_US', Number.NaN, { style: 'currency' })).toBe('')
    expect(formatNumber('en_US', Infinity)).toBe('')
    expect(formatNumber('en_US', -Infinity)).toBe('')
    expect(formatDate('en_US', 'invalid')).toBe('')
  })

  it('creates independent functions without a shared cache', () => {
    const constructor = vi.spyOn(Intl, 'NumberFormat').mockImplementation(constructNumberFormat)
    const first = createNumberFormatter('en-US', { maximumFractionDigits: 2 })
    const second = createNumberFormatter('en-US', { maximumFractionDigits: 2 })
    const vietnamese = createNumberFormatter('vi-VN', { maximumFractionDigits: 2 })

    expect(first).not.toBe(second)
    expect(first(1234.5)).toBe('1,234.5')
    expect(vietnamese(1234.5)).toBe('1.234,5')
    expect(second(1234.5)).toBe('1,234.5')
    expect(constructor).toHaveBeenCalledTimes(3)
  })

  it('constructs a date formatter once for dates, timestamps and strings', () => {
    const constructor = vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(constructDateTimeFormat)
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'UTC',
    }
    const format = createDateFormatter('en-US', options)
    const date = new Date('2026-07-01T00:00:00Z')

    options.timeZone = 'America/Los_Angeles'
    expect(format(date)).toBe('07/01/2026')
    expect(format(date.getTime())).toBe('07/01/2026')
    expect(format(date.toISOString())).toBe('07/01/2026')
    expect(format('invalid')).toBe('')
    expect(format(new Date(Number.NaN))).toBe('')
    expect(constructor).toHaveBeenCalledTimes(1)
    expect(createDateFormatter('en-US', options)(date)).toBe('06/30/2026')
    expect(constructor).toHaveBeenCalledTimes(2)
  })

  it('constructs a number formatter once and keeps its creation-time options', () => {
    const constructor = vi.spyOn(Intl, 'NumberFormat').mockImplementation(constructNumberFormat)
    const options = { maximumFractionDigits: 2, useGrouping: false }
    const format = createNumberFormatter('en-US', options)

    options.maximumFractionDigits = 0
    expect(format(1234.567)).toBe('1234.57')
    expect(format(-12.345)).toBe('-12.35')
    expect(format(0)).toBe('0')
    expect(format(Number.NaN)).toBe('')
    expect(format(Infinity)).toBe('')
    expect(format(-Infinity)).toBe('')
    expect(constructor).toHaveBeenCalledTimes(1)
    expect(createNumberFormatter('en-US', options)(1234.567)).toBe('1235')
    expect(constructor).toHaveBeenCalledTimes(2)
  })
})
