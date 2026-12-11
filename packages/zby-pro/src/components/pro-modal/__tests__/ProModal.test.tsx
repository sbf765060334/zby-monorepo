// @vitest-environment jsdom

import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import * as React from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { ProModal } from '..'

const originalResizeObserver = globalThis.ResizeObserver
const originalMatchMedia = window.matchMedia

class TestResizeObserver implements ResizeObserver {
  static notifications = new Set<() => void>()
  private readonly notify: () => void
  constructor(callback: ResizeObserverCallback) {
    this.notify = () => callback([], this)
    TestResizeObserver.notifications.add(this.notify)
  }

  observe() {}
  unobserve() {}
  disconnect() { TestResizeObserver.notifications.delete(this.notify) }
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', TestResizeObserver)
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({
    matches: false,
    media,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia
})

afterAll(() => {
  vi.stubGlobal('ResizeObserver', originalResizeObserver)
  window.matchMedia = originalMatchMedia
})

afterEach(() => {
  cleanup()
})

function renderModal(ui: React.ReactElement) {
  return render(<ConfigProvider>{ui}</ConfigProvider>)
}

describe('ProModal', () => {
  it.each([
    ['max-height', true],
    ['fill', true],
    ['max-height', false],
    ['fill', false],
  ] as const)('restores %s mode with ResizeObserver available=%s', async (bodyHeightMode, available) => {
    vi.stubGlobal('ResizeObserver', available ? TestResizeObserver : undefined)
    let budget = '150px'
    const originalComputedStyle = window.getComputedStyle.bind(window)
    const styles = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
      const result = originalComputedStyle(element, pseudo)
      if (element.classList.contains('ant-modal')) {
        return new Proxy(result, {
          get: (target, key) => {
            if (key === 'maxHeight') return budget
            if (key === 'getPropertyValue') return (name: string) => name === '--ant-pro-modal-max-height' ? budget : target.getPropertyValue(name)
            return Reflect.get(target, key)
          },
        })
      }
      return result
    })
    const rectangles = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return new DOMRect(0, 0, 100, this.classList.contains('ant-modal-container') ? 100 : 40)
    })
    const heights = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('ant-modal-container') ? 100 : 40
    })
    try {
      const { container } = renderModal(
        <ProModal open centered getContainer={false} bodyHeightMode={bodyHeightMode} title="Demo">
          reachable content
        </ProModal>,
      )
      expect(container.querySelector('.ant-pro-modal-outer-scroll')).not.toBeNull()
      expect(screen.getByText('reachable content')).toBeTruthy()
      act(() => {
        budget = '500px'
        if (available) TestResizeObserver.notifications.forEach((notify) => notify())
        else window.dispatchEvent(new Event('resize'))
      })
      await waitFor(() => expect(container.querySelector('.ant-pro-modal-outer-scroll')).toBeNull())
      expect(container.querySelector(`.ant-pro-modal-body-height-mode-${bodyHeightMode}`)).not.toBeNull()
    } finally {
      styles.mockRestore()
      rectangles.mockRestore()
      heights.mockRestore()
      vi.stubGlobal('ResizeObserver', TestResizeObserver)
    }
  })

  it('measures CSS expressions and cleans up without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    try {
      const { container, unmount } = renderModal(<ProModal open getContainer={false}>body</ProModal>)
      const wrap = container.querySelector('.ant-modal-wrap')!
      expect(wrap.querySelector('[style*="position: fixed"]')).not.toBeNull()
      act(() => window.dispatchEvent(new Event('resize')))
      unmount()
      expect(wrap.querySelector('[style*="position: fixed"]')).toBeNull()
    } finally {
      vi.stubGlobal('ResizeObserver', TestResizeObserver)
    }
  })

  it('defaults to max-height body mode', () => {
    const { container } = renderModal(
      <ProModal open getContainer={false} title="Demo">
        body
      </ProModal>,
    )

    const root = container.querySelector('.ant-pro-modal')
    expect(root?.className).toContain('ant-pro-modal-body-height-mode-max-height')
    expect(screen.getByText('body')).toBeTruthy()
  })

  it('applies fill body mode class', () => {
    const { container } = renderModal(
      <ProModal open getContainer={false} bodyHeightMode="fill" title="Demo">
        body
      </ProModal>,
    )

    const root = container.querySelector('.ant-pro-modal')
    expect(root?.className).toContain('ant-pro-modal-body-height-mode-fill')
  })

  it('inherits ConfigProvider prefixCls for the modal shell', () => {
    const { container } = render(
      <ConfigProvider prefixCls="zby">
        <ProModal open getContainer={false} title="Demo">
          body
        </ProModal>
      </ConfigProvider>,
    )

    expect(container.querySelector('.zby-pro-modal')).toBeTruthy()
    expect(container.querySelector('.ant-pro-modal')).toBeNull()
  })

  it('renders body content directly so css on the modal body owns scrolling', () => {
    const { container } = renderModal(
      <ProModal open getContainer={false} title="Demo">
        body
      </ProModal>,
    )

    const modalBody = container.querySelector('.ant-modal-body')

    expect(modalBody?.textContent).toContain('body')
    expect(container.querySelector('[data-zby-scroll-area-viewport]')).toBeNull()
    expect(container.querySelector('.ant-pro-modal-scroll')).toBeNull()
  })

  it('sets the viewport max-height variable from viewportMaxHeight', () => {
    const { container } = renderModal(
      <ProModal open getContainer={false} title="Demo" viewportMaxHeight={480}>
        body
      </ProModal>,
    )

    expect(container.querySelector('.ant-modal')?.getAttribute('style')).toContain(
      '--ant-pro-modal-max-height: 480px',
    )
  })
})
