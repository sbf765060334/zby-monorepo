import { getLocalStorageItem, setLocalStorageItem } from '@zby/toolkit'
import { useCallback, useMemo, useState } from 'react'

import type { ProLocale } from './LocaleSwitch'

const DEFAULT_STORAGE_KEY = 'zby-pro:locale-preference'
const DEFAULT_LOCALE: ProLocale = 'zh-CN'

export interface UseLocalePreferenceOptions {
  /** 没有有效本地记录时使用的初始语言。 */
  defaultValue?: string
  /** 允许写入的语言。省略时只接受内置的四种语言。 */
  allowed?: readonly string[]
}

export interface UseLocalePreferenceReturn {
  /** 当前语言偏好。 */
  value: string
  /** 更新语言偏好并触发本地持久化。 */
  setValue: (value: string) => void
}

/** 管理受控语言选择器使用的语言偏好和本地持久化，不创建任何 Provider。 */
export function useLocalePreference(
  options: UseLocalePreferenceOptions = {},
): UseLocalePreferenceReturn {
  const { allowed } = options
  const fallback = options.defaultValue || DEFAULT_LOCALE
  const [value, setLocale] = useState(() =>
    readPreference(DEFAULT_STORAGE_KEY, fallback, allowed))

  const setValue = useCallback((nextValue: string) => {
    if (!isAllowedLocale(nextValue, allowed))
      return
    persistPreference(DEFAULT_STORAGE_KEY, nextValue)
    setLocale(nextValue)
  }, [allowed])

  return useMemo(() => ({ value, setValue }), [setValue, value])
}

function readPreference(
  storageKey: string,
  fallback: string,
  allowed: readonly string[] | undefined,
): string {
  // 语言偏好继续按裸字符串读取，例如 zh-CN；toolkit 只负责安全取出原文。
  const storedValue = getLocalStorageItem(storageKey)
  return storedValue && isAllowedLocale(storedValue, allowed) ? storedValue : fallback
}

function persistPreference(storageKey: string, value: string) {
  // 写入失败时仍保留内存中的语言，不能让持久化失败打断语言切换。
  setLocalStorageItem(storageKey, value)
}

function isAllowedLocale(value: string, allowed: readonly string[] | undefined) {
  if (allowed)
    return allowed.includes(value)
  return value === 'zh-CN' || value === 'en-US' || value === 'vi-VN' || value === 'my-MM'
}
