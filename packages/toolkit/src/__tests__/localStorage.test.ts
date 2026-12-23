// @vitest-environment jsdom

/**
 * 文件职责：守住 localStorage 原语的原始字符串读写，以及失败时的降级行为。
 *
 * 语言偏好会写入裸字符串，主题偏好会写入 JSON 文本。工具包必须原样保存，不能
 * 再包一层 { value, expiredTime }。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  getLocalStorageItem,
  removeLocalStorageItem,
  setLocalStorageItem,
} from '../localStorage'

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('localStorage primitives', () => {
  it('stores locale as a raw string and theme preference as the original JSON text', () => {
    expect(setLocalStorageItem('zby-pro:locale-preference', 'en-US')).toBe(true)
    expect(setLocalStorageItem(
      'zby-pro:theme-preference',
      JSON.stringify({ mode: 'dark', density: 'compact' }),
    )).toBe(true)

    expect(getLocalStorageItem('zby-pro:locale-preference')).toBe('en-US')
    expect(window.localStorage.getItem('zby-pro:locale-preference')).toBe('en-US')
    expect(getLocalStorageItem('zby-pro:theme-preference')).toBe(
      JSON.stringify({ mode: 'dark', density: 'compact' }),
    )
  })

  it('returns null for missing keys and removes existing values', () => {
    expect(getLocalStorageItem('missing-key')).toBeNull()
    setLocalStorageItem('zby-pro:theme-seed', '{"fontSize":14}')
    expect(removeLocalStorageItem('zby-pro:theme-seed')).toBe(true)
    expect(getLocalStorageItem('zby-pro:theme-seed')).toBeNull()
  })

  it('returns empty results when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    expect(getLocalStorageItem('zby-pro:locale-preference')).toBeNull()
    expect(setLocalStorageItem('zby-pro:locale-preference', 'zh-CN')).toBe(false)
    expect(removeLocalStorageItem('zby-pro:locale-preference')).toBe(false)
  })

  it('returns empty results when reading window.localStorage itself throws', () => {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage')
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('The operation is insecure.', 'SecurityError')
      },
    })

    try {
      expect(getLocalStorageItem('zby-pro:locale-preference')).toBeNull()
      expect(setLocalStorageItem('zby-pro:locale-preference', 'zh-CN')).toBe(false)
      expect(removeLocalStorageItem('zby-pro:locale-preference')).toBe(false)
    } finally {
      if (descriptor)
        Object.defineProperty(window, 'localStorage', descriptor)
    }
  })
})
