// @vitest-environment jsdom

import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { ConfigProvider, Form } from 'antd'
import type { InputRef } from 'antd'
import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MultiInput } from '..'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function type(input: HTMLInputElement, value: string) {
  fireEvent.change(input, { target: { value } })
}

describe('MultiInput', () => {
  it('prefers an external replacement when deduplication changes at the same time', () => {
    const changed = vi.fn()
    const { container, rerender } = render(<MultiInput value={['A', 'A']} onChange={changed} />)
    rerender(<MultiInput value={['B']} deduplicate onChange={changed} />)
    expect(container.querySelector('input')!.value).toBe('B')
    expect(changed).not.toHaveBeenCalled()
  })

  it('applies count once when composition ends', () => {
    const changed = vi.fn()
    const { container } = render(
      <MultiInput count={{ max: 2, exceedFormatter: (text) => text.slice(0, 2) }} onChange={changed} />,
    )
    const input = container.querySelector('input')!
    fireEvent.compositionStart(input)
    type(input, '中文词')
    fireEvent.compositionEnd(input)
    expect(input.value).toBe('中文')
    expect(changed).toHaveBeenCalledExactlyOnceWith(['中文'])
  })

  it('forwards Input presentation, native attributes and events without bypassing paste cancellation', () => {
    const onClear = vi.fn()
    const onPressEnter = vi.fn()
    const onInput = vi.fn()
    const { container, getByRole, getByText } = render(
      <MultiInput
        id="codes"
        aria-label="单号"
        name="codes"
        data-field="codes"
        prefix="订单"
        suffix="项"
        allowClear
        size="small"
        variant="filled"
        status="warning"
        classNames={{ input: 'editor' }}
        styles={() => ({ input: { color: 'red' } })}
        showCount
        onInput={onInput}
        onPressEnter={onPressEnter}
        onClear={onClear}
        onPaste={(event) => event.preventDefault()}
      />,
    )
    const input = getByRole('textbox', { name: '单号' }) as HTMLInputElement
    expect(input.matches('#codes.editor[name=codes][data-field=codes]')).toBe(true)
    expect(input.style.color).toBe('red')
    expect(getByText('订单')).toBeTruthy()
    expect(getByText('项')).toBeTruthy()
    fireEvent.input(input, { target: { value: 'A,B' } })
    expect(onInput).toHaveBeenCalledTimes(1)
    expect(getByText('3')).toBeTruthy()
    fireEvent.paste(input, { clipboardData: { getData: () => 'C\nD' } })
    expect(input.value).toBe('A,B')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onPressEnter).toHaveBeenCalledTimes(1)
    fireEvent.click(container.querySelector('.ant-input-clear-icon')!)
    expect(onClear).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('')
  })

  it('renders a React node from maxTagPlaceholder with the omitted values', () => {
    const { getByText } = render(
      <MultiInput defaultValue={['A', 'B']} maxTagCount={1} maxTagPlaceholder={(items) => <b>{items[0].value}</b>} />,
    )
    expect(getByText('B').tagName).toBe('B')
  })

  it('limits multiline paste to the available length without deleting the suffix', () => {
    const changed = vi.fn()
    const { container } = render(<MultiInput defaultValue={['AXB']} maxLength={6} onChange={changed} />)
    const input = container.querySelector('input')!
    input.setSelectionRange(1, 2)
    fireEvent.paste(input, { clipboardData: { getData: () => '1\n234' } })
    expect(input.value).toBe('A1, 2B')
    expect(changed).toHaveBeenCalledWith(['A1', '2B'])
  })

  it('uses count strategy and exceedFormatter for Excel paste', () => {
    const { container } = render(
      <MultiInput count={{ max: 2, strategy: (text) => text.split(',').length, exceedFormatter: (text) => text.split(',').slice(0, 2).join(',') }} />,
    )
    const input = container.querySelector('input')!
    fireEvent.paste(input, { clipboardData: { getData: () => 'A\tB\tC' } })
    expect(input.value).toBe('A, B')
  })

  it('recovers space after the overflow placeholder becomes shorter', () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(110)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return new DOMRect(0, 0, this.textContent === 'long' ? 90 : 50, 20)
    })
    const field = (label: string) => <MultiInput defaultValue={['A', 'B']} maxTagCount={1} maxTagPlaceholder={label} />
    const { container, rerender } = render(field('long'))
    expect(container.querySelector('[title]')?.getAttribute('title')).toBe('A\nB')
    rerender(field('short'))
    expect(container.querySelector('[title]')?.getAttribute('title')).toBe('B')
  })

  it('switches the text layer immediately in both directions without disabling the outer focus effect', () => {
    const { container } = render(<MultiInput defaultValue={['PO001']} allowClear />)
    const input = container.querySelector('input')!
    const wrapper = container.querySelector<HTMLElement>('.ant-input-affix-wrapper')!

    act(() => input.focus())
    expect(input.style.transition).toBe('none')
    expect(input.style.opacity).not.toBe('0')
    expect(container.querySelector('.ant-select-selection-item')).toBeNull()

    act(() => input.blur())
    expect(input.style.transition).toBe('none')
    expect(input.style.opacity).toBe('0')
    expect(container.querySelector('.ant-select-selection-item')?.textContent).toBe('PO001')
    expect(wrapper.style.transition).not.toBe('none')
  })

  it('keeps raw separators and the same input while a controlled parent echoes fresh arrays', () => {
    const changed = vi.fn()
    const ref = React.createRef<InputRef>()
    function Field() {
      const [value, setValue] = React.useState<string[]>([])
      return (
        <MultiInput
          ref={ref}
          value={[...value]}
          onChange={(next) => {
            setValue(next)
            changed(next)
          }}
          allowClear
        />
      )
    }
    const { container } = render(<Field />)
    const input = container.querySelector('input')!
    act(() => ref.current!.focus())
    type(input, '001')
    type(input, '001，')
    expect(changed).toHaveBeenCalledTimes(1)
    act(() => ref.current!.blur())
    expect(container.querySelector('.ant-select-selection-item')?.textContent).toBe('001')
    fireEvent.click(container.querySelector('.ant-select-selection-item')!)
    expect(document.activeElement).toBe(input)
    expect(input.value).toBe('001，')
    type(input, '001，，a;A；B、C　D E-F/2')
    expect(changed).toHaveBeenLastCalledWith(['001', 'a', 'A', 'B', 'C', 'D', 'E-F/2'])
    fireEvent.click(container.querySelector('.ant-input-clear-icon')!)
    expect(changed).toHaveBeenLastCalledWith([])
    expect(input.value).toBe('')
  })

  it.each([false, true])('removes the selected occurrence or all equal tokens with deduplicate=%s', (deduplicate) => {
    const changed = vi.fn()
    const { container } = render(<MultiInput onChange={changed} deduplicate={deduplicate} />)
    const input = container.querySelector('input')!
    type(input, 'A，B A;C')
    expect(changed).toHaveBeenLastCalledWith(deduplicate ? ['A', 'B', 'C'] : ['A', 'B', 'A', 'C'])
    fireEvent.click(container.querySelector('.ant-select-selection-item-remove')!)
    expect(changed).toHaveBeenLastCalledWith(deduplicate ? ['B', 'C'] : ['B', 'A', 'C'])
    expect(document.activeElement).not.toBe(input)
    expect(input.value).toBe(deduplicate ? 'B;C' : 'B A;C')
  })

  it('preserves duplicates across a deduplicate toggle and defers composition', () => {
    const changed = vi.fn()
    const { container, rerender } = render(<MultiInput onChange={changed} />)
    const input = container.querySelector('input')!
    fireEvent.compositionStart(input)
    type(input, 'A A')
    expect(changed).not.toHaveBeenCalled()
    fireEvent.compositionEnd(input)
    expect(changed).toHaveBeenLastCalledWith(['A', 'A'])
    rerender(<MultiInput deduplicate onChange={changed} />)
    expect(changed).toHaveBeenLastCalledWith(['A'])
    expect(input.value).toBe('A A')
    rerender(<MultiInput onChange={changed} />)
    expect(changed).toHaveBeenLastCalledWith(['A', 'A'])
  })

  it('pastes Excel rows and columns at selection, and respects a custom separator', () => {
    const changed = vi.fn()
    const { container } = render(<MultiInput defaultValue={['1', '2', '3']} tokenSeparators={['|']} onChange={changed} />)
    const input = container.querySelector('input')!
    expect(input.value).toBe('1|2|3')
    input.setSelectionRange(2, 3)
    fireEvent.paste(input, { clipboardData: { getData: () => '001\r\n002\t003\r\n' } })
    expect(input.value).toBe('1|001|002|003|3')
    expect(input.selectionStart).toBe(13)
    expect(changed).toHaveBeenCalledWith(['1', '001', '002', '003', '3'])
  })

  it('accepts literal additional tokens and formats a changed external value without notifying', () => {
    const changed = vi.fn()
    const { container, rerender } = render(<MultiInput tokenSeparators={(defaults) => [...defaults, '||', '.']} onChange={changed} />)
    const input = container.querySelector('input')!
    type(input, 'A||B,C.D')
    expect(changed).toHaveBeenCalledWith(['A', 'B', 'C', 'D'])
    rerender(<MultiInput value={['01', '02']} formatter={(items) => items.join('；')} onChange={changed} />)
    expect(input.value).toBe('01；02')
    rerender(<MultiInput value={undefined} onChange={changed} />)
    expect(input.value).toBe('')
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('shows titles for omitted and shortened values, and respects disabled and readOnly', () => {
    const { container, rerender } = render(
      <ConfigProvider componentDisabled>
        <MultiInput defaultValue={['ABC', 'D', 'E']} maxTagCount={1} maxTagTextLength={2} maxTagPlaceholder={(items) => `more ${items.length}`} />
      </ConfigProvider>,
    )
    expect(container.querySelector('input')!.disabled).toBe(true)
    expect(container.querySelector('[title="ABC"]')?.textContent).toBe('AB…')
    expect(container.querySelector('[title="D\\a E"]')?.textContent).toBe('more 2')
    expect(container.querySelector('.ant-select-selection-item-remove')).toBeNull()
    rerender(<MultiInput defaultValue={['A']} readOnly />)
    expect(container.querySelector('.ant-select-selection-item-remove')).toBeNull()
  })

  it('uses the available width and keeps all values even in an extremely narrow field', () => {
    let width = 110
    let measure = () => {}
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { measure = callback }
      observe() {}
      disconnect() {}
    })
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => width)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, 50, 20))
    const { container } = render(<MultiInput defaultValue={['A', 'B', 'C']} />)
    expect(container.querySelector('[title="B\\a C"]')?.textContent).toBe('+2')
    width = 55
    act(() => measure())
    expect(container.textContent).toContain('+3')
    width = 200
    act(() => measure())
    expect(container.querySelector('input')?.value).toBe('A, B, C')
    expect(container.textContent).toBe('ABC')
  })

  it('settles when a custom overflow label gets shorter as more values are hidden', () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(110)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const width = this.textContent === 'long' ? 60 : this.textContent === '+' ? 10 : 50
      return new DOMRect(0, 0, width, 20)
    })
    const { container } = render(
      <MultiInput defaultValue={['A', 'B', 'C']} maxTagPlaceholder={(items) => items.length === 1 ? 'long' : '+'} />,
    )
    expect(container.querySelector('[title="B\\a C"]')?.textContent).toBe('+')
  })

  it('keeps pasted Excel text while a controlled parent toggles deduplication', () => {
    function Field({ deduplicate }: { deduplicate: boolean }) {
      const [value, setValue] = React.useState<string[]>([])
      return <MultiInput value={value} onChange={setValue} deduplicate={deduplicate} />
    }
    const { container, rerender } = render(<Field deduplicate={false} />)
    const input = container.querySelector('input')!
    fireEvent.paste(input, { clipboardData: { getData: () => '001\r\n002\t001\r\n' } })
    expect(input.value).toBe('001, 002, 001')
    rerender(<Field deduplicate />)
    expect(container.textContent).toBe('001002')
    rerender(<Field deduplicate={false} />)
    expect(container.textContent).toBe('001002001')
    expect(input.value).toBe('001, 002, 001')
  })

  it('provides custom renderers the original value, position and close handler', () => {
    const changed = vi.fn()
    const { getByText } = render(
      <MultiInput
        defaultValue={['ABC', 'ABC', 'XYZ']}
        onChange={changed}
        maxTagCount={2}
        tagRender={({ value, label, index, isMaxTag, onClose }) => isMaxTag
          ? <span>{label}</span>
          : <button type="button" onClick={onClose}>{value}-{index}</button>}
      />,
    )
    expect(getByText('+1')).toBeTruthy()
    fireEvent.click(getByText('ABC-1'))
    expect(changed).toHaveBeenCalledWith(['ABC', 'XYZ'])
  })

  it('submits arrays through Form.Item', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }))
    const submit = vi.fn()
    const { container } = render(
      <Form onFinish={submit}><Form.Item name="codes"><MultiInput /></Form.Item></Form>,
    )
    type(container.querySelector('input')!, 'A，B')
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!)
    })
    expect(submit).toHaveBeenCalledWith({ codes: ['A', 'B'] })
  })
})
