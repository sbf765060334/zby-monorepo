import dayjs from 'dayjs'
import { describe, expect, it } from 'vitest'

import {
  getAutoWidthKind,
  getSelectMeasurePlan,
  resolveAutoWidthTagProps,
  resolveInlineSearchControlStyle,
} from '../search-control-layout'
import type { SearchSizeToken } from '../search-control-layout'

const REGION_OPTIONS = [
  {
    label: '华东',
    value: 'east',
    children: [
      { label: '上海', value: 'sh' },
      { label: '杭州', value: 'hz' },
      { label: '苏州', value: 'sz' },
    ],
  },
  {
    label: '华北',
    value: 'north',
    children: [{ label: '北京', value: 'bj' }],
  },
]

const LABEL_OPTIONS = [
  { label: '华东', value: 'east' },
  { label: '加急', value: 'urgent' },
  { label: '保税', value: 'bonded' },
  { label: '易碎', value: 'fragile' },
  { label: '冷链', value: 'cold' },
]

const WAREHOUSE_TREE = [
  {
    title: '华东',
    value: 'east-wh',
    children: [
      { title: '上海仓', value: 'sh-wh' },
      { title: '杭州仓', value: 'hz-wh' },
    ],
  },
]

const TOKEN: SearchSizeToken = {
  controlHeight: 32,
  fontFamily: 'sans-serif',
  fontSize: 14,
  fontSizeIcon: 12,
  lineWidth: 1,
  marginXXS: 4,
  marginXS: 8,
  paddingSM: 12,
  paddingXS: 8,
  paddingXXS: 4,
}

const COMPACT_TOKEN: SearchSizeToken = {
  ...TOKEN,
  controlHeight: 28,
  fontSize: 12,
  fontSizeIcon: 10,
  marginXS: 4,
  paddingSM: 8,
  paddingXS: 4,
}

describe('getAutoWidthKind', () => {
  it('whitelists input, picker and select families', () => {
    expect(getAutoWidthKind('Input')).toBe('input')
    expect(getAutoWidthKind('MultiInput')).toBe('input')
    expect(getAutoWidthKind('Input.Password')).toBe('input')
    expect(getAutoWidthKind('Search')).toBe('input')
    expect(getAutoWidthKind('DatePicker')).toBe('picker')
    expect(getAutoWidthKind('RangePicker')).toBe('picker')
    expect(getAutoWidthKind('TimePicker')).toBe('picker')
    expect(getAutoWidthKind('Select')).toBe('select')
    expect(getAutoWidthKind('Cascader')).toBe('select')
    expect(getAutoWidthKind('TreeSelect')).toBe('select')
  })

  it('skips controls outside the whitelist', () => {
    expect(getAutoWidthKind('Switch')).toBeNull()
    expect(getAutoWidthKind('Radio')).toBeNull()
    expect(getAutoWidthKind('Radio.Group')).toBeNull()
    expect(getAutoWidthKind('input')).toBeNull()
  })
})

describe('getSelectMeasurePlan', () => {
  it('measures tags as separate labels including freely entered values', () => {
    expect(
      getSelectMeasurePlan(
        { mode: 'tags', options: [{ value: '12', label: '订单12' }] },
        ['12', '232323'],
        'Select',
      ),
    ).toEqual({ labels: ['订单12', '232323'], mode: 'tags', restCount: 0 })
  })

  it.each([
    { maxTagCount: 0, labels: [], restCount: 2 },
    { maxTagCount: 1, labels: ['12'], restCount: 1 },
    { maxTagCount: 'responsive', labels: ['12', '232323'], restCount: 0 },
  ])('respects maxTagCount=$maxTagCount when measuring tags', ({ maxTagCount, labels, restCount }) => {
    expect(getSelectMeasurePlan({ mode: 'tags', maxTagCount }, ['12', '232323'], 'Select'))
      .toEqual({ labels, mode: 'tags', restCount })
  })

  it('joins cascader single value as a full path', () => {
    expect(
      getSelectMeasurePlan({ options: REGION_OPTIONS }, ['east', 'sh'], 'Cascader'),
    ).toEqual({
      labels: ['华东 / 上海'],
      mode: 'single',
      restCount: 0,
    })
  })

  it('uses a parent label when cascader single stops at the parent', () => {
    expect(getSelectMeasurePlan({ options: REGION_OPTIONS }, ['east'], 'Cascader')).toEqual({
      labels: ['华东'],
      mode: 'single',
      restCount: 0,
    })
  })

  it('falls back to the missing path segment', () => {
    expect(
      getSelectMeasurePlan({ options: REGION_OPTIONS }, ['east', 'xx'], 'Cascader'),
    ).toEqual({
      labels: ['华东 / xx'],
      mode: 'single',
      restCount: 0,
    })
  })

  it('uses the last path segment for cascader multiple tags', () => {
    expect(
      getSelectMeasurePlan(
        { multiple: true, options: REGION_OPTIONS },
        [
          ['east', 'sh'],
          ['east', 'hz'],
        ],
        'Cascader',
      ),
    ).toEqual({
      labels: ['上海', '杭州'],
      mode: 'tags',
      restCount: 0,
    })
  })

  it('measures a collapsed parent path as the parent label', () => {
    expect(
      getSelectMeasurePlan({ multiple: true, options: REGION_OPTIONS }, [['east']], 'Cascader'),
    ).toEqual({
      labels: ['华东'],
      mode: 'tags',
      restCount: 0,
    })
  })

  it('keeps all cascader tags when maxTagCount is omitted or responsive', () => {
    const value = [
      ['east', 'sh'],
      ['east', 'hz'],
      ['north', 'bj'],
    ]
    const expected = {
      labels: ['上海', '杭州', '北京'],
      mode: 'tags' as const,
      restCount: 0,
    }

    expect(
      getSelectMeasurePlan({ multiple: true, options: REGION_OPTIONS }, value, 'Cascader'),
    ).toEqual(expected)
    expect(
      getSelectMeasurePlan(
        { maxTagCount: 'responsive', multiple: true, options: REGION_OPTIONS },
        value,
        'Cascader',
      ),
    ).toEqual(expected)
  })

  it('adds a +n rest tag when maxTagCount is a number', () => {
    expect(
      getSelectMeasurePlan(
        { maxTagCount: 1, multiple: true, options: REGION_OPTIONS },
        [
          ['east', 'sh'],
          ['east', 'hz'],
        ],
        'Cascader',
      ),
    ).toEqual({
      labels: ['上海'],
      mode: 'tags',
      restCount: 1,
    })
    expect(
      getSelectMeasurePlan(
        { maxTagCount: 1, mode: 'multiple', options: LABEL_OPTIONS },
        ['east', 'urgent', 'bonded'],
        'Select',
      ),
    ).toEqual({
      labels: ['华东'],
      mode: 'tags',
      restCount: 2,
    })
  })

  it('resolves tree select labels from treeData title', () => {
    expect(
      getSelectMeasurePlan({ treeData: WAREHOUSE_TREE }, 'sh-wh', 'TreeSelect'),
    ).toEqual({
      labels: ['上海仓'],
      mode: 'single',
      restCount: 0,
    })
  })
})

describe('resolveInlineSearchControlStyle', () => {
  it.each([TOKEN, COMPACT_TOKEN])('sizes tags like multiple selections at fontSize=$fontSize', (token) => {
    for (const value of [[], ['12'], ['12', '232323']]) {
      const props = { placeholder: '请输入采购订单' }
      const tags = resolveInlineSearchControlStyle('select', { ...props, mode: 'tags' }, value, token, 'Select')
      const multiple = resolveInlineSearchControlStyle('select', { ...props, mode: 'multiple' }, value, token, 'Select')
      expect(tags).toEqual(multiple)
    }

    const measure = (value: string[]) => resolveInlineSearchControlStyle('select', { mode: 'tags' }, value, token, 'Select')
    const narrowWidth = measure(['12'])?.width
    const wideWidth = measure(['12', '232323'])?.width
    if (typeof narrowWidth !== 'number' || typeof wideWidth !== 'number') {
      throw new TypeError('Expected numeric measured widths')
    }
    expect(wideWidth).toBeGreaterThan(narrowWidth)
    expect(resolveInlineSearchControlStyle('select', { mode: 'tags', style: { width: 280 } }, ['12'], token, 'Select'))
      .toEqual({ width: 280 })
  })

  it('sizes every auto-width control and caps it at the container', () => {
    const selectStyle = resolveInlineSearchControlStyle(
      'select',
      { mode: 'multiple', options: LABEL_OPTIONS, placeholder: '标签' },
      ['east', 'urgent'],
      TOKEN,
      'Select',
    )
    const inputStyle = resolveInlineSearchControlStyle(
      'input',
      { placeholder: '客户名称' },
      '星河贸易',
      TOKEN,
      'Input',
    )
    const pickerStyle = resolveInlineSearchControlStyle(
      'picker',
      { placeholder: ['开始日期', '结束日期'] },
      ['2026-08-01', '2026-08-31'],
      TOKEN,
      'RangePicker',
    )

    expect(selectStyle?.width).toBeTypeOf('number')
    expect(selectStyle?.maxWidth).toBe('100%')
    expect(selectStyle?.minWidth).toBe(0)
    expect(inputStyle?.width).toBeTypeOf('number')
    expect(inputStyle?.maxWidth).toBe('100%')
    expect(inputStyle?.minWidth).toBe(0)
    expect(pickerStyle?.width).toBeUndefined()
    expect(pickerStyle?.maxWidth).toBe('100%')
    expect(pickerStyle?.minWidth).toBeTypeOf('number')
  })

  it('keeps a long value as a preferred width instead of a pixel minimum', () => {
    const style = resolveInlineSearchControlStyle(
      'input',
      { allowClear: true },
      '1'.repeat(400),
      TOKEN,
      'Input',
    )

    expect(style?.width).toBeTypeOf('number')
    expect(style?.width as number).toBeGreaterThan(400)
    expect(style?.maxWidth).toBe('100%')
    expect(style?.minWidth).toBe(0)
  })

  it('keeps an explicit maxWidth without adding an automatic width', () => {
    const style = resolveInlineSearchControlStyle(
      'select',
      { options: LABEL_OPTIONS, style: { maxWidth: 240 } },
      ['east'],
      TOKEN,
      'Select',
    )

    expect(style).toEqual({ maxWidth: 240 })
  })

  it('keeps input width aligned with affix chrome instead of select padding', () => {
    const withClear = resolveInlineSearchControlStyle(
      'input',
      { allowClear: true, placeholder: '客户名称' },
      '1111111111111111',
      TOKEN,
      'Input',
    )
    const withoutClear = resolveInlineSearchControlStyle(
      'input',
      { placeholder: '客户名称' },
      '1111111111111111',
      TOKEN,
      'Input',
    )

    expect(withClear?.width as number).toBeGreaterThan(withoutClear?.width as number)
    expect((withClear?.width as number) - (withoutClear?.width as number)).toBe(
      TOKEN.fontSizeIcon + TOKEN.marginXXS,
    )
  })

  it('keeps an explicit width', () => {
    const style = resolveInlineSearchControlStyle(
      'select',
      { options: LABEL_OPTIONS, style: { width: 280 } },
      ['east'],
      TOKEN,
      'Select',
    )

    expect(style).toEqual({ width: 280 })
  })

  it('keeps multiple-tag width aligned with density', () => {
    const props = {
      maxTagCount: 'responsive' as const,
      mode: 'multiple',
      options: LABEL_OPTIONS,
    }
    const value = ['east', 'urgent', 'bonded', 'fragile']
    const compactStyle = resolveInlineSearchControlStyle('select', props, value, COMPACT_TOKEN, 'Select')
    const defaultStyle = resolveInlineSearchControlStyle('select', props, value, TOKEN, 'Select')

    expect(compactStyle?.width as number).toBeLessThan(defaultStyle?.width as number)
    expect(compactStyle?.width as number).toBeLessThan(260)
    expect(defaultStyle?.width as number).toBeLessThan(320)
  })

  it('sizes numeric rest using the + n ... placeholder', () => {
    const oneTag = resolveInlineSearchControlStyle(
      'select',
      { mode: 'multiple', options: LABEL_OPTIONS },
      ['east'],
      TOKEN,
      'Select',
    )
    const onePlusRest = resolveInlineSearchControlStyle(
      'select',
      { maxTagCount: 1, mode: 'multiple', options: LABEL_OPTIONS },
      ['east', 'urgent'],
      TOKEN,
      'Select',
    )
    const compactRest = resolveInlineSearchControlStyle(
      'select',
      { maxTagCount: 1, mode: 'multiple', options: LABEL_OPTIONS },
      ['east', 'urgent'],
      COMPACT_TOKEN,
      'Select',
    )

    expect(onePlusRest?.width as number).toBeGreaterThan(oneTag?.width as number)
    expect(compactRest?.width as number).toBeLessThan(onePlusRest?.width as number)
  })

  it('sizes empty select placeholders so the text is not ellipsized', () => {
    const single = resolveInlineSearchControlStyle(
      'select',
      { options: LABEL_OPTIONS, placeholder: '状态' },
      undefined,
      TOKEN,
      'Select',
    )
    const multiple = resolveInlineSearchControlStyle(
      'select',
      { maxTagCount: 'responsive', mode: 'multiple', options: LABEL_OPTIONS, placeholder: '标签' },
      undefined,
      TOKEN,
      'Select',
    )
    const compactSingle = resolveInlineSearchControlStyle(
      'select',
      { options: LABEL_OPTIONS, placeholder: '状态' },
      undefined,
      COMPACT_TOKEN,
      'Select',
    )

    expect(single?.width as number).toBeGreaterThan(62)
    expect(multiple?.width as number).toBeGreaterThan(62)
    expect(compactSingle?.width as number).toBeLessThan(single?.width as number)
    expect(compactSingle?.width as number).toBeGreaterThan(50)
  })

  it('measures a dayjs range by the displayed date instead of its UTC string', () => {
    const strings = resolveInlineSearchControlStyle(
      'picker',
      { placeholder: ['开始日期', '结束日期'] },
      ['2026-10-05', '2026-10-14'],
      TOKEN,
      'RangePicker',
    )
    const dates = resolveInlineSearchControlStyle(
      'picker',
      { placeholder: ['开始日期', '结束日期'] },
      [dayjs('2026-10-05'), dayjs('2026-10-14')],
      TOKEN,
      'RangePicker',
    )
    const custom = resolveInlineSearchControlStyle(
      'picker',
      { format: 'YYYY/MM/DD', placeholder: ['开始日期', '结束日期'] },
      [dayjs('2026-10-05'), dayjs('2026-10-14')],
      TOKEN,
      'RangePicker',
    )
    const customStrings = resolveInlineSearchControlStyle(
      'picker',
      { placeholder: ['开始日期', '结束日期'] },
      ['2026/10/05', '2026/10/14'],
      TOKEN,
      'RangePicker',
    )

    expect(String(dayjs('2026-10-05')).length).toBeGreaterThan('2026-10-05'.length)
    expect(dates?.minWidth).toBe(strings?.minWidth)
    expect(dates?.minWidth as number).toBeLessThan(280)
    expect(custom?.minWidth).toBe(customStrings?.minWidth)
  })

  it('fits both range placeholders plus separator, suffix and border', () => {
    const text = 8 * TOKEN.fontSize
    const padding = (TOKEN.paddingSM - TOKEN.lineWidth) * 2
    const separator = TOKEN.fontSize + 2 + TOKEN.paddingXS * 2
    const suffix = TOKEN.fontSize + TOKEN.paddingXS
    const borders = TOKEN.lineWidth * 2
    const style = resolveInlineSearchControlStyle(
      'picker',
      { placeholder: ['开始日期', '结束日期'] },
      undefined,
      TOKEN,
      'RangePicker',
    )

    expect(style?.width).toBeUndefined()
    expect(style?.minWidth).toBe(Math.ceil(text + padding + separator + suffix + borders))
    expect(style?.minWidth as number).toBeGreaterThan(154)
  })

  it('reserves antd start and end padding in auto-width extra', () => {
    const inlinePad = TOKEN.paddingSM - TOKEN.lineWidth
    const arrow = Math.max(Math.ceil(TOKEN.fontSize * 1.25), TOKEN.fontSizeIcon)
    const extra = inlinePad * 2 + arrow + TOKEN.lineWidth * 2
    const single = resolveInlineSearchControlStyle(
      'select',
      { options: LABEL_OPTIONS, placeholder: '状态' },
      undefined,
      TOKEN,
      'Select',
    )
    const input = resolveInlineSearchControlStyle(
      'input',
      { placeholder: '客户名称' },
      undefined,
      TOKEN,
      'Input',
    )

    expect(single?.width).toBe(Math.ceil(2 * TOKEN.fontSize + extra + 1))
    expect(input?.width).toBe(Math.ceil(4 * TOKEN.fontSize + inlinePad * 2))
  })

  it('measures MultiInput tags after blur instead of summing raw text only', () => {
    const values = ['PO001', 'PO002']
    const textWidth = resolveInlineSearchControlStyle(
      'input',
      { allowClear: true },
      values,
      TOKEN,
      'Input',
    )?.width as number
    const tagWidth = resolveInlineSearchControlStyle(
      'input',
      { allowClear: true },
      values,
      TOKEN,
      'MultiInput',
    )?.width as number
    const editingWidth = resolveInlineSearchControlStyle(
      'input',
      { allowClear: true },
      values,
      TOKEN,
      'MultiInput',
      undefined,
      true,
    )?.width as number

    expect(tagWidth).toBeGreaterThan(textWidth)
    expect(tagWidth).toBeGreaterThan(editingWidth)
  })

  it('reserves a MultiInput prefix in both editing and tag states', () => {
    const values = ['PO001', 'PO002']
    const withoutPrefix = resolveInlineSearchControlStyle(
      'input',
      { allowClear: true },
      values,
      TOKEN,
      'MultiInput',
    )?.width as number
    const withPrefix = resolveInlineSearchControlStyle(
      'input',
      { allowClear: true, prefix: '$' },
      values,
      TOKEN,
      'MultiInput',
    )?.width as number
    const editingWithPrefix = resolveInlineSearchControlStyle(
      'input',
      { allowClear: true, prefix: '$' },
      values,
      TOKEN,
      'MultiInput',
      undefined,
      true,
      'PO001, PO002',
    )?.width as number

    expect(withPrefix).toBeGreaterThan(withoutPrefix)
    expect(editingWithPrefix).toBeGreaterThan(
      resolveInlineSearchControlStyle(
        'input',
        { allowClear: true },
        values,
        TOKEN,
        'MultiInput',
        undefined,
        true,
        'PO001, PO002',
      )?.width as number,
    )
  })

  it('measures a custom MultiInput overflow label', () => {
    const values = ['PO001', 'PO002', 'PO003']
    const defaultWidth = resolveInlineSearchControlStyle(
      'input',
      { maxTagCount: 1 },
      values,
      TOKEN,
      'MultiInput',
    )?.width as number
    const customWidth = resolveInlineSearchControlStyle(
      'input',
      { maxTagCount: 1, maxTagPlaceholder: 'more hidden values' },
      values,
      TOKEN,
      'MultiInput',
    )?.width as number

    expect(customWidth).toBeGreaterThan(defaultWidth)
    const byValue = resolveInlineSearchControlStyle(
      'input',
      { maxTagCount: 1, maxTagPlaceholder: (items: { value: string }[]) => items[0].value === 'PO002' ? 'more hidden values' : '?' },
      values,
      TOKEN,
      'MultiInput',
    )
    expect(byValue?.width).toBe(customWidth)
  })

  it('measures MultiInput composition before the first array is emitted', () => {
    const text = '订单号'.repeat(10)
    const width = (value?: string[]) =>
      resolveInlineSearchControlStyle('input', {}, value, TOKEN, 'MultiInput', undefined, true, text)?.width
    expect(width()).toBe(width([text]))
    expect(width([])).toBe(width([text]))
  })

  it('measures only visible MultiInput values and remove icons', () => {
    const width = (props: Record<string, boolean>, items = ['A', 'B']) =>
      resolveInlineSearchControlStyle('input', props, items, TOKEN, 'MultiInput')?.width as number
    expect(width({ deduplicate: true }, ['A', 'A', 'B'])).toBe(width({}))
    expect(width({ readOnly: true })).toBe(width({}) - 20)
    expect(width({ disabled: true })).toBe(width({ readOnly: true }))
  })

  it('uses the MultiInput size when measuring text', () => {
    const values = ['PO2026010001', 'PO2026010002']
    const middle = resolveInlineSearchControlStyle(
      'input',
      {},
      values,
      { ...TOKEN, controlPaddingHorizontalSM: 8, fontSizeLG: 16 },
      'MultiInput',
      'middle',
      true,
      'PO2026010001, PO2026010002',
    )?.width as number
    const large = resolveInlineSearchControlStyle(
      'input',
      { size: 'large' },
      values,
      { ...TOKEN, controlPaddingHorizontalSM: 8, fontSizeLG: 16 },
      'MultiInput',
      'middle',
      true,
      'PO2026010001, PO2026010002',
    )?.width as number
    const small = resolveInlineSearchControlStyle(
      'input',
      { size: 'small' },
      values,
      { ...TOKEN, controlPaddingHorizontalSM: 8, fontSizeLG: 16 },
      'MultiInput',
      'middle',
      true,
      'PO2026010001, PO2026010002',
    )?.width as number

    expect(large).toBeGreaterThan(middle)
    expect(small).toBe(middle - 2 * (TOKEN.paddingSM - TOKEN.paddingXS))
  })
})

describe('resolveAutoWidthTagProps', () => {
  const value = ['east', 'urgent', 'bonded', 'fragile']
  const responsive = { mode: 'multiple', maxTagCount: 'responsive', options: LABEL_OPTIONS }

  it('keeps the transition override from empty to first selection', () => {
    for (const selected of [[], ['east']]) {
      expect(resolveAutoWidthTagProps(responsive, selected, true)).toEqual({ 'data-responsive-tags': true })
    }
  })

  it('measures large tags with the effective font size without enlarging the arrow', () => {
    const token = { ...TOKEN, fontSizeLG: 16 }
    const width = (size?: string, providerSize?: string) =>
      resolveInlineSearchControlStyle('select', { ...responsive, size }, value.slice(0, 2), token, 'Select', providerSize)?.width

    expect(width()).toBe(158)
    expect(width('large')).toBe(166)
    expect(width(undefined, 'large')).toBe(166)
    expect(width('middle', 'large')).toBe(158)
  })

  it('reserves the text prefix and its margins without double counting the placeholder inset', () => {
    const props = { ...responsive, prefix: '客户', placeholder: '标签' }
    const width = (selected: string[], token: SearchSizeToken) =>
      resolveInlineSearchControlStyle('select', props, selected, token, 'Select')?.width

    expect(width(value.slice(0, 2), TOKEN)).toBe(198)
    expect(width([], TOKEN)).toBe(103)
    expect(width(value.slice(0, 2), COMPACT_TOKEN)).toBe(167)
  })

  it('uses labelInValue text, then the matching option or raw value for missing labels', () => {
    const props = { ...responsive, labelInValue: true }
    const selected = [
      { label: '自定义名称', value: 'east' },
      { label: 0, value: 'zero' },
      { value: 'urgent' },
      { value: 'other' },
    ]
    expect(getSelectMeasurePlan(props, selected, 'Select')?.labels)
      .toEqual(['自定义名称', '0', '加急', 'other'])
  })

  it.each(['multiple', 'tags'])('keeps explicit responsive settings in %s mode', (mode) => {
    const props = { mode, maxTagCount: 'responsive', options: LABEL_OPTIONS }
    const merged = { ...props, ...resolveAutoWidthTagProps(props, value, true) }

    expect(merged).toHaveProperty('data-responsive-tags', true)
    expect(merged.maxTagCount).toBe('responsive')
    expect(getSelectMeasurePlan(merged, value, 'Select')).toEqual({
      labels: ['华东', '加急', '保税', '易碎'],
      mode: 'tags',
      restCount: 0,
    })
    expect(resolveInlineSearchControlStyle(
      'select',
      { ...merged, style: { maxWidth: 160 } },
      value,
      TOKEN,
      'Select',
    )).toEqual({ maxWidth: 160 })
  })

  it.each([undefined, 0, 1])('leaves maxTagCount=%s untouched', (maxTagCount) => {
    expect(resolveAutoWidthTagProps({ mode: 'multiple', maxTagCount }, value, true)).toEqual({})
  })

  it('leaves explicit widths and other auto-width selectors unchanged', () => {
    const props = { mode: 'multiple', maxTagCount: 'responsive', style: { width: 280 } }
    expect(resolveAutoWidthTagProps(props, value, true)).toEqual({})
    expect(resolveAutoWidthTagProps({ ...props, style: { maxWidth: 280 } }, value, true)).toEqual({})
    expect(resolveAutoWidthTagProps({ multiple: true, maxTagCount: 'responsive' }, value, false))
      .toEqual({})
  })
})
