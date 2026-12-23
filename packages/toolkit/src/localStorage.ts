/**
 * 文件职责：提供 localStorage 的字符串级读写。
 *
 * 这里只负责把原始字符串安全地存进去、取出来。JSON 解析、语言白名单、主题旧值
 * 兼容都由调用方处理，避免工具包擅自改写业务已经落盘的数据格式。
 *
 * SSR、隐私模式或存储配额不足时不抛错：读取返回 null，写入返回 false。
 * 读取 window.localStorage 本身也可能抛 SecurityError，必须和 getItem/setItem
 * 放在同一层 try/catch 里，否则主题和语言初始化会被存储禁用直接打断。
 */

/**
 * 取得当前环境可用的 localStorage。
 *
 * SSR 或浏览器拒绝访问存储时返回 null，不把异常抛给调用方。
 */
function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined')
    return null

  try {
    return window.localStorage ?? null
  } catch {
    // 沙箱 iframe、禁用 Cookie 等环境里，读取 localStorage 访问器本身就会抛错。
    return null
  }
}

/**
 * 读取指定 key 的原始字符串。
 *
 * 没有记录、SSR 或读取失败时返回 null。空字符串会原样返回，由调用方决定是否当成缺失。
 */
export function getLocalStorageItem(key: string): string | null {
  const storage = getLocalStorage()
  if (!storage)
    return null

  try {
    return storage.getItem(key)
  } catch {
    // 浏览器禁用存储时按“没有本地记录”处理，调用方继续走自己的内存回退。
    return null
  }
}

/**
 * 写入指定 key 的原始字符串。
 *
 * 成功返回 true。SSR 或写入失败返回 false，调用方应继续保留内存状态。
 */
export function setLocalStorageItem(key: string, value: string): boolean {
  const storage = getLocalStorage()
  if (!storage)
    return false

  try {
    storage.setItem(key, value)
    return true
  } catch {
    // 配额不足或存储被禁用时不能打断主题、语言这类界面操作。
    return false
  }
}

/**
 * 删除指定 key。
 *
 * 成功返回 true。SSR 或删除失败返回 false。
 */
export function removeLocalStorageItem(key: string): boolean {
  const storage = getLocalStorage()
  if (!storage)
    return false

  try {
    storage.removeItem(key)
    return true
  } catch {
    return false
  }
}
