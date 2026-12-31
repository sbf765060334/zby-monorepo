import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { expect } from 'vitest'

export function messagesOf(pack: { locale: string }) {
  const messages = new Map<string, string>()
  function visit(value: unknown, path: string) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) {
        if (!path && key === 'locale') continue
        visit(child, path ? `${path}.${key}` : key)
      }
      return
    }
    if (typeof value !== 'string' || !value.trim())
      throw new Error(`${pack.locale} ${path} 需要非空译文`)
    messages.set(path, value)
  }
  visit(pack, '')
  return messages
}

function variables(text: string) {
  return [...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((match) => match[1]).sort()
}

export function checkTranslation(base: Map<string, string>, pack: { locale: string }) {
  const messages = messagesOf(pack)
  expect([...messages.keys()].sort()).toEqual([...base.keys()].sort())
  for (const [key, text] of messages) {
    expect(variables(text), `${pack.locale} ${key}`).toEqual(variables(base.get(key)!))
  }
}

// 仅分析静态调用和直接显示的 JSX 文案。动态键、调用方传值和上游表格源码另行验证。
export function checkComponentMessages(directory: URL, base: Map<string, string>) {
  const root = fileURLToPath(directory)
  const errors: string[] = []
  for (const file of readdirSync(root, { recursive: true })) {
    if (!/\.tsx?$/.test(file) || /__tests__|RcTableInner|\.test\.|\.d\.ts$/.test(file)) continue
    const text = readFileSync(join(root, file), 'utf8')
    if (!text.includes('getMessage') && !file.endsWith('.tsx')) continue
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
    function visit(node: ts.Node) {
      const report = (detail: string) => {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source))
        errors.push(`${file}:${line + 1} ${detail}`)
      }
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'getMessage') {
        const [key, fallback] = node.arguments
        if (key && ts.isStringLiteralLike(key) && key.text.startsWith('zby.')) {
          if (!base.has(key.text)) report(`缺少翻译键 ${key.text}`)
          else if (fallback && ts.isStringLiteralLike(fallback) && fallback.text !== base.get(key.text))
            report(`中文回退不一致 ${key.text}`)
        }
      }
      if ((ts.isJsxText(node) || (ts.isStringLiteralLike(node) && ts.isJsxAttribute(node.parent))) &&
        /[\p{Script=Han}：，、。]/u.test(node.text)) {
        report(`硬编码文案 ${node.text.trim()}`)
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  expect(errors).toEqual([])
}
