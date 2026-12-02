import React from 'react'
import type { ReactOptions } from 'i18next'
import {
  useTranslation,
  type UseTranslationOptions,
} from 'react-i18next'
import { DEFAULT_NAMESPACE } from './constants'
import { createIntlShape } from './intl'
import { IntlConfigContext } from './provider'
import type { IntlShape } from './types'

type TranslationOptions = UseTranslationOptions<undefined> &
  Pick<ReactOptions, 'bindI18nStore'>

const translationOptions: TranslationOptions = {
  bindI18nStore: 'added removed',
}

// React 组件内使用的统一入口。
// 它从 react-i18next 拿到底层 i18next 实例，再包装成项目自己的 IntlShape。
export function useIntl(): IntlShape {
  // fallbackLocale/defaultNamespace 来自 ZbyIntlProvider 的补充配置。
  const { fallbackLocale, defaultNamespace } = React.useContext(IntlConfigContext)

  // useTranslation 会读取最近的 I18nextProvider，
  // 因此组件库和业务代码只要处在 ZbyIntlProvider 下面，就能共享同一个 i18next 实例。
  const { i18n, t } = useTranslation(
    defaultNamespace || DEFAULT_NAMESPACE,
    translationOptions,
  )

  const locale = i18n.resolvedLanguage || i18n.language || fallbackLocale

  // locale 变化及资源 added/removed 都需要刷新引用，才能更新依赖 [intl] 的派生值。
  // useTranslation 在这些事件后更新 t；无关渲染仍复用原来的 IntlShape。
  return React.useMemo(
    () => createIntlShape(i18n, fallbackLocale, defaultNamespace),
    [defaultNamespace, fallbackLocale, i18n, locale, t],
  )
}
