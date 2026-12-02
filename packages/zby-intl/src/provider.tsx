import type { i18n } from 'i18next'
import React from 'react'
import { I18nextProvider } from 'react-i18next'
import { DEFAULT_LOCALE, DEFAULT_NAMESPACE } from './constants'
import { createI18n } from './createI18n'
import { normalizeResources } from './resources'
import type { IntlProviderProps, IntlResources, LocaleMessageValue } from './types'

// 这层 Context 只放 zby-intl 自己额外需要的配置。
// 真正的 i18next 实例由 react-i18next 的 I18nextProvider 提供，避免重复造一套上下文。
export const IntlConfigContext = React.createContext<{
  fallbackLocale: string
  defaultNamespace: string
}>({
  fallbackLocale: DEFAULT_LOCALE,
  defaultNamespace: DEFAULT_NAMESPACE,
})

// 资源同步是深合并：只检查本次传入的字段，已有的其他字段继续保留。
// 跳过内容相同的补丁，避免父组件内联 resources 时反复触发 added 事件。
function containsMessages(current: LocaleMessageValue | undefined, incoming: LocaleMessageValue): boolean {
  if (Object.is(current, incoming)) {
    // 初始化时可能共享调用方的对象；同一对象可能已被原地修改，仍需发送更新通知。
    return incoming === null || typeof incoming !== 'object'
  }
  if (Array.isArray(incoming)) {
    if (!Array.isArray(current) || current.length !== incoming.length)
      return false
    return incoming.every((value, index) =>
      index in current && containsMessages(current[index], index in incoming ? value : null),
    )
  }
  if (!current || !incoming || typeof current !== 'object' || typeof incoming !== 'object' || Array.isArray(current))
    return false
  return Object.keys(incoming).every((key) =>
    Object.getOwnPropertyDescriptor(current, key) !== undefined && containsMessages(current[key], incoming[key]),
  )
}

// 将外部传入的语言包同步到 i18next 实例。
// Provider 支持 resources 后续变化，所以这里使用 addResourceBundle 追加/覆盖资源。
function syncResources(instance: i18n, resources: IntlResources, defaultNamespace: string) {
  const normalizedResources = normalizeResources(resources, defaultNamespace)

  Object.keys(normalizedResources).forEach((locale) => {
    const namespaces = normalizedResources[locale] || {}

    Object.keys(namespaces).forEach((namespace) => {
      if (containsMessages(instance.getResourceBundle(locale, namespace), namespaces[namespace]))
        return
      // deep=true 表示深合并已有 namespace；overwrite=true 表示同名 key 以后传入的为准。
      instance.addResourceBundle(locale, namespace, namespaces[namespace], true, true)
    })
  })
}

function syncLanguage(instance: i18n, locale: string, fallbackLocale: string) {
  instance.options.fallbackLng = [fallbackLocale]
  void instance.changeLanguage(locale)
}

// 应用级国际化 Provider。
// 业务应用通常在根节点包一层，把 locale、fallbackLocale、合并后的 resources 传进来。
export function ZbyIntlProvider(props: IntlProviderProps) {
  const {
    children,
    locale,
    fallbackLocale = DEFAULT_LOCALE,
    resources = {},
    defaultNamespace = DEFAULT_NAMESPACE,
    i18n: customI18n,
  } = props

  // 内部实例随 Provider 生命周期保持稳定；业务传入的实例则始终以最新 prop 为准。
  const [internalInstance] = React.useState<i18n>(() =>
    createI18n({
      locale,
      fallbackLocale,
      resources,
      defaultNamespace,
    }),
  )
  const instance = customI18n ?? internalInstance

  // 当业务异步加载语言包，或者组件库语言包变更时，把新 resources 合并进 i18next。
  React.useEffect(() => {
    syncResources(instance, resources, defaultNamespace)
  }, [defaultNamespace, instance, resources])

  // locale 和 fallbackLocale 都是受控入参。fallback 变化后重新解析当前语言，
  // changeLanguage 会同时更新 resolvedLanguage 并通知 react-i18next 订阅者。
  React.useEffect(() => {
    syncLanguage(instance, locale, fallbackLocale)
  }, [fallbackLocale, instance, locale])

  // 这些配置供 useIntl 创建 IntlShape 使用。
  // useMemo 可以避免每次渲染都让下游组件拿到新的 context value。
  const contextValue = React.useMemo(
    () => ({ fallbackLocale, defaultNamespace }),
    [defaultNamespace, fallbackLocale],
  )

  return (
    // 外层放 zby-intl 的补充配置，内层放 react-i18next 所需的 i18next 实例。
    <IntlConfigContext.Provider value={contextValue}>
      <I18nextProvider i18n={instance}>{children}</I18nextProvider>
    </IntlConfigContext.Provider>
  )
}

export const IntlProvider = ZbyIntlProvider
