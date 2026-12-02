// @vitest-environment jsdom

import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import { memo, useMemo } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { createI18n } from '../createI18n'
import { createNumberFormatter } from '../format'
import { ZbyIntlProvider } from '../provider'
import { useIntl } from '../useIntl'
import type { IntlShape } from '../types'

afterEach(cleanup)

const resources = {
  'zh-CN': { greeting: '你好' },
  'en-US': { greeting: 'Hello' },
}

function LocaleProbe() {
  const intl = useIntl()

  return (
    <output data-testid="locale">
      {intl.locale}:{intl.getMessage('greeting')}
    </output>
  )
}

const MemoLocaleProbe = memo(LocaleProbe)

function DerivedMessage({ intl }: { intl: IntlShape }) {
  const message = useMemo(() => intl.getMessage('greeting'), [intl])
  return <output data-testid="derived">{message}</output>
}

const MemoDerivedMessage = memo(DerivedMessage)

function DerivedMessageProbe() {
  const intl = useIntl()
  return <MemoDerivedMessage intl={intl} />
}

describe('ZbyIntlProvider', () => {
  it('keeps intl stable when a parent recreates identical nested resources', () => {
    function Wrapper({ children }: { children: React.ReactNode }) {
      return (
        <ZbyIntlProvider
          locale="zh-CN"
          resources={{ 'zh-CN': {
            greeting: '你好',
            nested: { confirm: '确定' },
            items: ['甲', '乙'],
          } }}
        >
          {children}
        </ZbyIntlProvider>
      )
    }
    const hook = renderHook(() => useIntl(), { wrapper: Wrapper })
    const first = hook.result.current
    hook.rerender()
    expect(hook.result.current).toBe(first)
  })

  it('compares resource patches independently of key order while preserving existing keys', () => {
    const instance = createI18n({
      locale: 'zh-CN',
      resources: { 'zh-CN': { greeting: '你好', nested: { confirm: '确定', cancel: '取消' } } },
    })
    let messages = { greeting: '你好', nested: { confirm: '确定' } }
    function Wrapper({ children }: { children: React.ReactNode }) {
      return <ZbyIntlProvider locale="zh-CN" i18n={instance} resources={{ 'zh-CN': messages }}>{children}</ZbyIntlProvider>
    }
    const hook = renderHook(() => useIntl(), { wrapper: Wrapper })
    const first = hook.result.current
    messages = { nested: { confirm: '确定' }, greeting: '你好' }
    hook.rerender()
    expect(hook.result.current).toBe(first)
    expect(hook.result.current.getMessage('nested.cancel')).toBe('取消')

    messages = { greeting: '你好', nested: { confirm: '确认' } }
    hook.rerender()
    expect(hook.result.current).not.toBe(first)
    expect(hook.result.current.getMessage('nested.confirm')).toBe('确认')
    expect(hook.result.current.getMessage('nested.cancel')).toBe('取消')
  })

  it('still notifies consumers when a shared initial resource object is mutated', () => {
    const messages = { greeting: '你好' }
    function Wrapper({ children }: { children: React.ReactNode }) {
      return <ZbyIntlProvider locale="zh-CN" resources={{ 'zh-CN': messages }}>{children}</ZbyIntlProvider>
    }
    const hook = renderHook(() => {
      const intl = useIntl()
      return useMemo(() => intl.getMessage('greeting'), [intl])
    }, { wrapper: Wrapper })
    expect(hook.result.current).toBe('你好')
    messages.greeting = '更新'
    hook.rerender()
    expect(hook.result.current).toBe('更新')
  })

  it('does not skip sparse array resource changes', () => {
    const initial = [] as unknown as string[]
    initial.length = 1
    function Wrapper({ children }: { children: React.ReactNode }) {
      return <ZbyIntlProvider locale="zh-CN" resources={{ 'zh-CN': { items: initial } }}>{children}</ZbyIntlProvider>
    }
    const hook = renderHook(() => {
      const intl = useIntl()
      return useMemo(() => intl.i18n.getResource('zh-CN', 'translation', 'items.0'), [intl])
    }, { wrapper: Wrapper })
    expect(hook.result.current).toBeNull()
    initial[0] = '甲'
    hook.rerender()
    expect(hook.result.current).toBe('甲')
  })

  it('keeps the intl reference stable across unrelated renders', () => {
    function Wrapper({ children }: { children: React.ReactNode }) {
      return <ZbyIntlProvider locale="zh-CN" resources={resources}>{children}</ZbyIntlProvider>
    }
    const { result, rerender } = renderHook(() => useIntl(), { wrapper: Wrapper })
    const first = result.current
    rerender()
    expect(result.current).toBe(first)
  })

  it('updates derived messages for resource additions and removals on a custom instance', async () => {
    const instance = createI18n({
      locale: 'zh-CN',
      fallbackLocale: 'en-US',
      resources: { 'zh-CN': { greeting: '你好' }, 'en-US': { greeting: 'Hello' } },
    })
    render(
      <ZbyIntlProvider locale="zh-CN" fallbackLocale="en-US" i18n={instance}>
        <DerivedMessageProbe />
      </ZbyIntlProvider>,
    )
    expect(screen.getByTestId('derived').textContent).toBe('你好')
    act(() => {
      instance.addResourceBundle('zh-CN', 'translation', { greeting: '更新' }, true, true)
    })
    await waitFor(() => expect(screen.getByTestId('derived').textContent).toBe('更新'))
    act(() => {
      instance.removeResourceBundle('zh-CN', 'translation')
    })
    await waitFor(() => expect(screen.getByTestId('derived').textContent).toBe('Hello'))
  })

  it('rebuilds locale-dependent formatters and keeps separate providers independent', async () => {
    const chinese = createI18n({
      locale: 'zh-CN',
      resources: { 'zh-CN': { greeting: '你好' }, 'en-US': { greeting: 'Hello' } },
    })
    const vietnamese = createI18n({ locale: 'vi-VN', resources: { 'vi-VN': { greeting: 'Xin chào' } } })
    function Wrapper({ children }: { children: React.ReactNode }) {
      return <ZbyIntlProvider locale="zh-CN" i18n={chinese}>{children}</ZbyIntlProvider>
    }
    function VietnameseWrapper({ children }: { children: React.ReactNode }) {
      return <ZbyIntlProvider locale="vi-VN" i18n={vietnamese}>{children}</ZbyIntlProvider>
    }
    const first = renderHook(() => {
      const intl = useIntl()
      const { locale } = intl
      const format = useMemo(() => createNumberFormatter(locale, { style: 'currency', currency: 'CNY' }), [locale])
      const derived = useMemo(() => ({
        message: intl.getMessage('greeting'),
        money: intl.formatNumber(1234.5, { style: 'currency', currency: 'CNY' }),
      }), [intl])
      return { format, derived, intl }
    }, { wrapper: Wrapper })
    const second = renderHook(() => useIntl(), { wrapper: VietnameseWrapper })
    const other = second.result.current
    const initialFormat = first.result.current.format

    act(() => {
      chinese.addResourceBundle('zh-CN', 'translation', { greeting: '更新' }, true, true)
    })
    expect(first.result.current.derived.message).toBe('更新')
    expect(first.result.current.format).toBe(initialFormat)
    await act(async () => {
      await chinese.changeLanguage('en-US')
    })
    expect(first.result.current.derived.message).toBe('Hello')
    const expected = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'CNY' }).format(1234.5)
    expect(first.result.current.derived.money).toBe(expected)
    expect(first.result.current.format).not.toBe(initialFormat)
    expect(first.result.current.format(1234.5)).toBe(expected)
    expect(second.result.current).toBe(other)
    expect(other.locale).toBe('vi-VN')
    expect(other.formatNumber(1234.5)).toBe('1.234,5')
  })

  it('updates memoized derived messages and memo children after a language switch', async () => {
    const view = render(
      <ZbyIntlProvider locale="zh-CN" resources={resources}>
        <DerivedMessageProbe />
      </ZbyIntlProvider>,
    )
    expect(screen.getByTestId('derived').textContent).toBe('你好')

    view.rerender(
      <ZbyIntlProvider locale="en-US" resources={resources}>
        <DerivedMessageProbe />
      </ZbyIntlProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('derived').textContent).toBe('Hello'))
  })

  it('updates derived messages when resources are replaced without changing locale', async () => {
    const view = render(
      <ZbyIntlProvider locale="zh-CN" resources={{ 'zh-CN': { greeting: '你好' } }}>
        <DerivedMessageProbe />
      </ZbyIntlProvider>,
    )
    expect(screen.getByTestId('derived').textContent).toBe('你好')

    view.rerender(
      <ZbyIntlProvider locale="zh-CN" resources={{ 'zh-CN': { greeting: '新文案' } }}>
        <DerivedMessageProbe />
      </ZbyIntlProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('derived').textContent).toBe('新文案'))
  })

  it('follows the controlled locale prop', async () => {
    const view = render(
      <ZbyIntlProvider locale="zh-CN" resources={resources}>
        <LocaleProbe />
      </ZbyIntlProvider>,
    )

    expect(screen.getByTestId('locale').textContent).toBe('zh-CN:你好')

    view.rerender(
      <ZbyIntlProvider locale="en-US" resources={resources}>
        <LocaleProbe />
      </ZbyIntlProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('locale').textContent).toBe('en-US:Hello')
    })
  })

  it('updates memoized consumers when current locale resources change', async () => {
    const view = render(
      <ZbyIntlProvider
        locale="zh-CN"
        resources={{ 'zh-CN': { greeting: '旧文案' } }}
      >
        <MemoLocaleProbe />
      </ZbyIntlProvider>,
    )

    expect(screen.getByTestId('locale').textContent).toBe('zh-CN:旧文案')

    view.rerender(
      <ZbyIntlProvider
        locale="zh-CN"
        resources={{ 'zh-CN': { greeting: '新文案' } }}
      >
        <MemoLocaleProbe />
      </ZbyIntlProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('locale').textContent).toBe('zh-CN:新文案')
    })
  })

  it('re-resolves the active locale when fallbackLocale changes', async () => {
    const view = render(
      <ZbyIntlProvider
        locale="fr-FR"
        fallbackLocale="zh-CN"
        resources={resources}
      >
        <LocaleProbe />
      </ZbyIntlProvider>,
    )

    expect(screen.getByTestId('locale').textContent).toBe('zh-CN:你好')

    view.rerender(
      <ZbyIntlProvider
        locale="fr-FR"
        fallbackLocale="en-US"
        resources={resources}
      >
        <LocaleProbe />
      </ZbyIntlProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('locale').textContent).toBe('en-US:Hello')
    })
  })

  it('uses the latest custom i18n instance and syncs resources only to it', async () => {
    const instanceA = createI18n({
      locale: 'zh-CN',
      resources: { 'zh-CN': { greeting: 'Instance A' } },
    })
    const instanceB = createI18n({
      locale: 'zh-CN',
      resources: { 'zh-CN': { greeting: 'Instance B' } },
    })
    const view = render(
      <ZbyIntlProvider locale="zh-CN" i18n={instanceA}>
        <LocaleProbe />
      </ZbyIntlProvider>,
    )

    expect(screen.getByTestId('locale').textContent).toBe('zh-CN:Instance A')

    view.rerender(
      <ZbyIntlProvider
        locale="zh-CN"
        i18n={instanceB}
        resources={{ 'zh-CN': { greeting: 'Instance B updated' } }}
      >
        <LocaleProbe />
      </ZbyIntlProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('locale').textContent).toBe(
        'zh-CN:Instance B updated',
      )
    })
    expect(instanceA.t('greeting')).toBe('Instance A')
  })
})
