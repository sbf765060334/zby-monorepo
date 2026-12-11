// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import * as React from 'react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { ProModal } from '..'

const originalResizeObserver = globalThis.ResizeObserver
const originalMatchMedia = window.matchMedia

beforeAll(() => {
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
  it('passes custom modalRender through without adding a measurement wrapper', () => {
    const { container } = renderModal(
      <ProModal open getContainer={false} modalRender={(node) => <section data-testid="custom-modal">{node}</section>}>
        body
      </ProModal>,
    )
    expect(screen.getByTestId('custom-modal').textContent).toContain('body')
    expect(container.querySelector('.ant-pro-modal-measure')).toBeNull()
  })

  it('opens without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    try {
      const { unmount } = renderModal(<ProModal open getContainer={false}>body</ProModal>)
      expect(screen.getByText('body')).toBeTruthy()
      unmount()
    } finally {
      vi.stubGlobal('ResizeObserver', originalResizeObserver)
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
