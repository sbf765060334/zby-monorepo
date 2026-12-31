const defaults = [',', '，', ';', '；', '、', ' ', '\u3000', '\t', '\r\n', '\n', '\r']

export type TokenSeparators = string[] | ((defaults: string[]) => string[])

export function sameValues(a: string[], b: string[]) {
  return a.length === b.length && a.every((v, i) => v === b[i])
}

export function unique(values: string[], deduplicate: boolean) {
  return deduplicate ? Array.from(new Set(values)) : values
}

export function createParser(config?: TokenSeparators) {
  const separators = typeof config === 'function' ? config([...defaults]) : config ?? defaults
  const inline = separators.find((item) => item && !/[\r\n\t]/.test(item))
  const joiner = defaults.every((item) => separators.includes(item)) ? ', ' : inline ?? ','
  // 只有换行或 Tab 的配置也需要可在单行中编辑的分隔符。
  const tokens = Array.from(new Set(inline ? separators : [...separators, ',']))
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((item) => item.replace(/[.*+?^${}()[\]\\|]/g, '\\$&'))
  const separator = new RegExp(`(${tokens.join('|')})`, 'u')

  function parse(text: string) {
    return text.split(separator).filter((part, i) => i % 2 === 0 && part !== '')
  }

  // 保留未删除项之间的原有分隔符；按出现位置区分同名标签。
  function remove(text: string, index: number, target?: string) {
    const parts = text.split(separator)
    let position = 0
    let result = ''
    let between = ''
    for (const [i, part] of parts.entries()) {
      if (i % 2) {
        if (result) between += part
      } else if (part) {
        if (target !== undefined ? part === target : position++ === index) {
          between = ''
          continue
        }
        result += between + part
        between = ''
      }
    }
    return result
  }

  function paste(text: string) {
    return text.replace(/[\r\n\t]+$/u, '').replace(/[\r\n\t]+/gu, () => joiner)
  }

  return { parse, remove, paste, joiner }
}
