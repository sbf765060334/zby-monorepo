---
category: Utilities
group: 国际化
title: '@zby/intl'
subtitle: 国际化
description: 基于 i18next 的 ZBY React 国际化基础设施。
---

## 何时使用

`@zby/intl` 用于在 ZBY 组件库和业务应用之间共享同一个国际化上下文。它负责注册语言资源、响应受控的语言状态，并统一提供文案读取、日期格式化和数字格式化能力。

底层使用 `i18next` 和 `react-i18next`。使用 `ReactRouterProLayout` 时，布局内部会包住 antd `ConfigProvider`、`App` 和 `ZbyIntlProvider`。不使用布局的页面，以及测试或已有 i18next 实例的场景，直接使用 `ZbyIntlProvider`。

## 基本用法

应用根节点：

```tsx
import antdZhCN from 'antd/locale/zh_CN'
import { ReactRouterProLayout } from '@zby/pro'
import { mergeLocales } from '@zby/ui'
import uiZhCN from '@zby/ui/locale/zh_CN'
import proZhCN from '@zby/pro/locale/zh_CN'

const zhCN = mergeLocales({
  antd: antdZhCN,
  packs: [uiZhCN, proZhCN, appZhCN],
})

export default function AppRoot() {
  return (
    <ReactRouterProLayout
      router={router}
      title="数字化平台"
      locales={[{ key: 'zh-CN', label: '简体中文', pack: zhCN }]}
    />
  )
}
```

`ZbyIntlProvider` 是底层引擎。`locale` 是语言码字符串，`resources` 是 `{ 'zh-CN': 文案树 }`。语言偏好和顶栏切换由 ProLayout 负责。页面用 `useIntl().locale` 读取，用 `useLocale().setLocale` 切换。

## 语言资源

语言资源以 locale 为第一层键，文案支持嵌套对象：

```ts
export const appLocales = {
  'zh-CN': {
    app: {
      greeting: '你好，{{name}}',
    },
  },
  'en-US': {
    app: {
      greeting: 'Hello, {{name}}',
    },
  },
}
```

使用 `@zby/ui` 的 `mergeLocales` 在业务侧组合当前语言的 antd / ui / pro / 应用语言包。`mergeIntlResources` 是更底层的工具，用来深合并 `{ 'zh-CN': 文案树 }` 这种结构，供 `createIntl` 或测试使用。同名 key 以后传入的资源为准。

## 读取文案

```tsx
import { useIntl } from '@zby/intl'

function Greeting() {
  const intl = useIntl()

  return (
    <>
      <p>{intl.getMessage('app.greeting', '你好，{{name}}', { name: 'ZBY' })}</p>
      <p>{intl.formatDate(new Date())}</p>
      <p>{intl.formatNumber(123456.78)}</p>
    </>
  )
}
```

组件库推荐使用 `getMessage` 并提供 `defaultMessage`。语言包缺少 key 时，界面会显示默认文案，而不是直接暴露文案 key。

## 批量数字与日期格式化

`formatNumber` / `formatDate` 和 `intl` 上的同名方法保留逐次格式化的便捷用法，每次调用会构造原生 formatter。列表、列渲染和导出等重复调用场景，使用 `createNumberFormatter` / `createDateFormatter` 显式创建一次，再重复调用返回的函数；库不维护全局 formatter 缓存。

下面的 Hook 放在业务工具层，数量和金额规则由业务定义。在列表组件顶部调用一次，让所有行共用返回的函数：

```tsx
import { useMemo } from 'react'
import { createDateFormatter, createNumberFormatter, useIntl } from '@zby/intl'

function useOrderFormatters(currency = 'CNY') {
  const { locale } = useIntl()

  return useMemo(() => ({
    quantity: createNumberFormatter(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 6,
    }),
    money: createNumberFormatter(locale, { style: 'currency', currency }),
    date: createDateFormatter(locale, {
      year: 'numeric', month: '2-digit', day: '2-digit',
    }),
  }), [locale, currency])
}

function OrderList({ rows }: {
  rows: { id: string, quantity: number, amount: number, createdAt: string }[]
}) {
  const format = useOrderFormatters()

  return (
    <table>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td>{format.quantity(row.quantity)}</td>
            <td>{format.money(row.amount)}</td>
            <td>{format.date(row.createdAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
```

创建函数固定创建时的语言和配置；之后修改原 options 对象不会改变已创建的函数，语言或配置变化时应重新创建。`useMemo` 仅用于减少重复构造，重新计算不影响正确性。日期默认使用运行环境时区，需要统一时区时显式传入 `timeZone`。

数字格式化仍将 `NaN` / `Infinity` / `-Infinity` 转为空字符串，日期格式化仍将无效日期转为空字符串。创建函数会立即校验 locale/options，非法配置直接抛出原生异常；原有便捷函数仍先检查输入值，再校验配置。金额的币种、位数等默认规则不由创建函数添加。

非 React 场景同样可以在一次任务开始时创建，在循环中复用：

```ts
const formatQuantity = createNumberFormatter('zh-CN', { maximumFractionDigits: 6 })
const labels = [0, 12.3, 1234.567].map(formatQuantity)
```

可运行 `pnpm --filter @zby/intl benchmark` 对照便捷调用与显式复用的成本。脚本先构建当前源码，输出运行环境，并预热后重复测量单配置、混合语言/币种，以及独立的构造和 format 成本。数据只反映格式化层，不代表完整业务页面的性能提升。

## 非 React 用法

工具函数、测试或服务端预处理可以使用 `createIntl`：

```ts
import { createIntl } from '@zby/intl'

const intl = createIntl({
  locale: 'zh-CN',
  fallbackLocale: 'zh-CN',
  resources: appLocales,
})

intl.getMessage('app.greeting', '你好，{{name}}', { name: 'ZBY' })
```

## API

### ZbyIntlProvider

`IntlProvider` 是 `ZbyIntlProvider` 的别名。

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| locale | 当前生效语言，由业务状态控制 | `string` | 必填 |
| fallbackLocale | 当前语言缺少文案时使用的兜底语言 | `string` | `zh-CN` |
| resources | 注册到 i18next 的语言资源 | `IntlResources` | `{}` |
| defaultNamespace | 默认 i18next namespace | `string` | `translation` |
| i18n | 复用业务已有的 i18next 实例 | `i18n` | 内部创建 |
| children | 使用国际化上下文的 React 子节点 | `React.ReactNode` | - |

### useIntl

`useIntl()` 返回 `IntlShape`：

语言或文案资源新增、替换、移除时会更新 `intl` 引用，依赖 `[intl]` 的 `useMemo`、`useEffect` 及仅通过 props 接收它的 memo 子组件可以响应更新；无关的重复渲染会尽量保持引用稳定。仅依赖语言的 formatter 建议使用 `[locale, ...业务配置]`，避免文案变化时重复构造。

内容相同的新资源对象会跳过重复同步，属性顺序不影响判断。共享的初始资源对象仍可能触发通知，以兼容原地修改；不保证每次资源同步事件都保持 `intl` 引用。

内容相同的新资源对象会跳过重复同步，属性顺序不影响判断。共享的初始资源对象仍可能触发通知，以兼容原地修改；不保证每次资源同步事件都保持 `intl` 引用。

| 字段 | 说明 | 类型 |
| --- | --- | --- |
| locale | i18next 当前解析后的语言 | `string` |
| fallbackLocale | Provider 配置的兜底语言 | `string` |
| i18n | 原始 i18next 实例，供高级场景使用 | `i18n` |
| t | 接近 i18next `t` 的翻译方法 | `(id, options?) => string` |
| getMessage | 支持默认文案和插值的推荐方法 | `(id, defaultMessage?, values?) => string` |
| formatMessage | `getMessage` 的语义化别名 | `(id, values?, defaultMessage?) => string` |
| formatDate | 按当前 locale 格式化日期 | `(value, options?) => string` |
| formatNumber | 按当前 locale 格式化数字 | `(value, options?) => string` |

### 资源工具

| 方法 | 说明 |
| --- | --- |
| mergeIntlResources | 按 locale 深度合并多份资源，后传入的资源优先级更高 |
| normalizeResources | 将轻量资源结构转换为 i18next namespace 结构 |

### 创建与格式化工具

| 方法 | 说明 |
| --- | --- |
| createIntl | 创建可在非 React 场景使用的 `IntlShape` |
| createI18n | 创建一份独立的 i18next 实例 |
| createIntlShape | 将已有 i18next 实例包装为 `IntlShape` |
| createNumberFormatter | `(locale, options?) => (value: number) => string`，显式创建可复用的数字格式化函数 |
| createDateFormatter | `(locale, options?) => (value: DateInput) => string`，显式创建可复用的日期格式化函数 |
| formatDate | 使用指定 locale 格式化日期 |
| formatNumber | 使用指定 locale 格式化数字 |

