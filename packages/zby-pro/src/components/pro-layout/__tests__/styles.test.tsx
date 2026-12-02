// @vitest-environment jsdom

import { createCache, extractStyle, StyleProvider } from '@ant-design/cssinjs'
import { cleanup, render } from '@testing-library/react'
import { ConfigProvider, theme } from 'antd'
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import useProLayoutStyles from '../styles'
import { deriveSiderPalette } from '../theme/siderPalette'

afterEach(cleanup)

function StyleProbe({ id = 'layout' }: { id?: string }) {
  const { getPrefixCls } = React.useContext(ConfigProvider.ConfigContext)
  const prefixCls = getPrefixCls('pro-layout')
  const { hashId, headerHeight, siderWidth, layoutCSSVariables } = useProLayoutStyles(prefixCls)

  return (
    <div
      data-testid={id}
      data-header-height={headerHeight}
      data-sider-width={siderWidth}
      className={`${prefixCls} ${hashId}`}
      style={layoutCSSVariables}
    />
  )
}

describe('ProLayout theme styles', () => {
  it('updates the root palette when the primary token changes within one style cache', () => {
    const cache = createCache()
    const tree = (colorPrimary: string) => (
      <StyleProvider cache={cache}>
        <ConfigProvider theme={{ cssVar: { key: 'layout-palette' }, token: { colorPrimary } }}>
          <StyleProbe />
        </ConfigProvider>
      </StyleProvider>
    )
    const view = render(tree('#1677ff'))
    const root = view.getByTestId('layout')
    const originalBackground = root.style.getPropertyValue('--ant-pro-layout-sider-background')
    const originalText = root.style.getPropertyValue('--ant-pro-layout-sider-text')

    view.rerender(tree('#52c41a'))

    const green = deriveSiderPalette('#52c41a')
    const updatedBackground = root.style.getPropertyValue('--ant-pro-layout-sider-background')
    expect(updatedBackground).not.toBe(originalBackground)
    expect(updatedBackground).toContain(green.gradientStart)
    expect(updatedBackground).toContain(green.gradientEnd)
    expect(root.style.getPropertyValue('--ant-pro-layout-sider-divider')).toBe(green.divider)
    expect(root.style.getPropertyValue('--ant-pro-layout-sider-text')).toBe(originalText)
    expect(extractStyle(cache)).toContain('var(--ant-pro-layout-sider-background)')

    view.rerender(tree('#1677ff'))
    expect(root.style.getPropertyValue('--ant-pro-layout-sider-background')).toBe(originalBackground)
  })

  it('updates metrics and root variables when density changes without changing the primary', () => {
    const cache = createCache()
    const tree = (compact: boolean) => (
      <StyleProvider cache={cache}>
        <ConfigProvider
          theme={{
            cssVar: { key: 'layout-density' },
            algorithm: compact ? theme.compactAlgorithm : theme.defaultAlgorithm,
          }}
        >
          <StyleProbe />
        </ConfigProvider>
      </StyleProvider>
    )
    const view = render(tree(false))
    const root = view.getByTestId('layout')
    const originalBackground = root.style.getPropertyValue('--ant-pro-layout-sider-background')
    expect(root.dataset.headerHeight).toBe('38')
    expect(root.style.getPropertyValue('--ant-pro-layout-sider-width')).toBe('68px')

    view.rerender(tree(true))

    expect(root.dataset.headerHeight).toBe('33')
    expect(root.dataset.siderWidth).toBe('60')
    expect(root.style.getPropertyValue('--ant-pro-layout-header-height')).toBe('33px')
    expect(root.style.getPropertyValue('--ant-pro-layout-sider-width')).toBe('60px')
    expect(root.style.getPropertyValue('--ant-pro-layout-sider-background')).toBe(originalBackground)

    view.rerender(tree(false))
    expect(root.style.getPropertyValue('--ant-pro-layout-header-height')).toBe('38px')
    expect(root.style.getPropertyValue('--ant-pro-layout-sider-width')).toBe('68px')
  })

  it('keeps nested palettes and variable names isolated across prefix updates', () => {
    const cache = createCache()
    const tree = (innerPrefix: string, colorPrimary: string) => (
      <StyleProvider cache={cache}>
        <ConfigProvider prefixCls="outer" theme={{ cssVar: { key: 'layout-outer' } }}>
          <StyleProbe id="outer" />
          <ConfigProvider
            prefixCls={innerPrefix}
            direction="rtl"
            theme={{ cssVar: { key: 'layout-inner' }, token: { colorPrimary } }}
          >
            <StyleProbe id="inner" />
          </ConfigProvider>
        </ConfigProvider>
      </StyleProvider>
    )
    const view = render(tree('inner', '#52c41a'))
    const outer = view.getByTestId('outer')
    const inner = view.getByTestId('inner')
    const outerStyle = outer.getAttribute('style')
    expect(inner.style.getPropertyValue('--inner-pro-layout-sider-background'))
      .toContain(deriveSiderPalette('#52c41a').gradientStart)

    view.rerender(tree('updated', '#722ed1'))

    expect(outer.getAttribute('style')).toBe(outerStyle)
    expect(inner.classList.contains('updated-pro-layout')).toBe(true)
    expect(inner.style.getPropertyValue('--inner-pro-layout-sider-background')).toBe('')
    expect(inner.style.getPropertyValue('--updated-pro-layout-sider-background'))
      .toContain(deriveSiderPalette('#722ed1').gradientStart)
    expect(extractStyle(cache)).toContain('var(--updated-pro-layout-sider-background)')
  })
})
