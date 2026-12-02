---
category: Utilities
group: Internationalization
title: '@zby/intl'
description: Shared i18next-based internationalization infrastructure for ZBY React packages.
---

## When To Use

Use `@zby/intl` to share one internationalization context across ZBY component packages and an application. It registers locale resources, follows a controlled locale value, and provides consistent message lookup, date formatting, and number formatting.

The package uses `i18next` and `react-i18next` internally. `ReactRouterProLayout` nests antd `ConfigProvider`, `App`, and `ZbyIntlProvider`. Use `ZbyIntlProvider` directly for pages outside the layout, in tests, or when you already have an i18next instance.

## Basic Usage

Application root:

```tsx
import antdEnUS from 'antd/locale/en_US'
import { ReactRouterProLayout } from '@zby/pro'
import { mergeLocales } from '@zby/ui'
import uiEnUS from '@zby/ui/locale/en_US'
import proEnUS from '@zby/pro/locale/en_US'

const enUS = mergeLocales({
  antd: antdEnUS,
  packs: [uiEnUS, proEnUS, appEnUS],
})

export default function AppRoot() {
  return (
    <ReactRouterProLayout
      router={router}
      title="Digital Platform"
      locales={[{ key: 'en-US', label: 'English', pack: enUS }]}
    />
  )
}
```

`ZbyIntlProvider` is the lower-level engine. `locale` is a language code string and `resources` is `{ 'en-US': messageTree }`. ProLayout owns the locale preference and the header switch. Pages read `useIntl().locale` and change it with `useLocale().setLocale`.

## Locale Resources

Resources use the locale as the first-level key and support nested message objects:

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

Use `mergeLocales` from `@zby/ui` to assemble the current-language antd / ui / pro / app packs at the application root. `mergeIntlResources` is the lower-level helper that deeply merges `{ 'zh-CN': messageTree }` maps, for `createIntl` or tests. Later resources override matching keys.

## Reading Messages

```tsx
import { useIntl } from '@zby/intl'

function Greeting() {
  const intl = useIntl()

  return (
    <>
      <p>{intl.getMessage('app.greeting', 'Hello, {{name}}', { name: 'ZBY' })}</p>
      <p>{intl.formatDate(new Date())}</p>
      <p>{intl.formatNumber(123456.78)}</p>
    </>
  )
}
```

Component packages should prefer `getMessage` with a `defaultMessage`. When a key is missing from the locale resources, the UI displays the default copy instead of exposing the message key.

## Batch Number And Date Formatting

`formatNumber` / `formatDate`, including the methods on `intl`, remain convenient one-off operations that construct a native formatter on each call. For lists, columns, and exports, use `createNumberFormatter` / `createDateFormatter` once and reuse the returned functions. The library maintains no global formatter cache.

Keep business rules in an application hook. Call it at the list level so all rows share its functions:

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

Each function captures the locale and options at creation. Mutating the original options later does not change it; create another function when the language or configuration changes. `useMemo` reduces construction work, but recomputation is safe. Dates use the runtime's timezone unless `timeZone` is specified.

Numbers still return an empty string for `NaN` / `Infinity` / `-Infinity`, and dates return an empty string for invalid dates. Factories validate locale/options immediately and propagate native exceptions; existing convenience functions still check input values before validating configuration. Factories do not add business defaults for currencies or precision.

Non-React code can create a function at the start of a task and reuse it in a loop:

```ts
const formatQuantity = createNumberFormatter('en-US', { maximumFractionDigits: 6 })
const labels = [0, 12.3, 1234.567].map(formatQuantity)
```

Run `pnpm --filter @zby/intl benchmark` for a reproducible comparison. It builds the current source, reports the runtime, warms up, and repeats single-configuration and mixed-locale/currency workloads, with separate construction and format measurements. Results describe formatting costs only, not full-page performance.

## Non-React Usage

Use `createIntl` in utilities, tests, or server-side preprocessing:

```ts
import { createIntl } from '@zby/intl'

const intl = createIntl({
  locale: 'en-US',
  fallbackLocale: 'zh-CN',
  resources: appLocales,
})

intl.getMessage('app.greeting', 'Hello, {{name}}', { name: 'ZBY' })
```

## API

### ZbyIntlProvider

`IntlProvider` is an alias of `ZbyIntlProvider`.

| Property | Description | Type | Default |
| --- | --- | --- | --- |
| locale | Active locale controlled by application state | `string` | Required |
| fallbackLocale | Locale used when the active locale is missing a message | `string` | `zh-CN` |
| resources | Locale resources registered with i18next | `IntlResources` | `{}` |
| defaultNamespace | Default i18next namespace | `string` | `translation` |
| i18n | Existing i18next instance supplied by the application | `i18n` | Created internally |
| children | React children that consume the internationalization context | `React.ReactNode` | - |

### useIntl

`useIntl()` returns `IntlShape`:

Language changes and resource additions, replacements, or removals refresh the `intl` reference so memoized values, effects depending on `[intl]`, and memo children receiving it as a prop can update. Unrelated renders preserve the reference where possible. Formatters that depend only on language should use `[locale, ...businessConfiguration]` to avoid reconstruction on message updates.

Equivalent fresh resource objects skip redundant synchronization regardless of property order. Shared initial resource objects may still notify consumers to preserve in-place mutation behavior; reference stability is not guaranteed for every resource synchronization event.

Equivalent fresh resource objects skip redundant synchronization regardless of property order. Shared initial resource objects may still notify consumers to preserve in-place mutation behavior; reference stability is not guaranteed for every resource synchronization event.

| Field | Description | Type |
| --- | --- | --- |
| locale | Locale currently resolved by i18next | `string` |
| fallbackLocale | Fallback locale configured on the provider | `string` |
| i18n | Raw i18next instance for advanced use cases | `i18n` |
| t | Translation method close to i18next `t` | `(id, options?) => string` |
| getMessage | Recommended method with default copy and interpolation | `(id, defaultMessage?, values?) => string` |
| formatMessage | Semantic alias of `getMessage` | `(id, values?, defaultMessage?) => string` |
| formatDate | Format a date with the active locale | `(value, options?) => string` |
| formatNumber | Format a number with the active locale | `(value, options?) => string` |

### Resource Utilities

| Function | Description |
| --- | --- |
| mergeIntlResources | Deeply merge resources by locale; later resources have higher priority |
| normalizeResources | Convert the lightweight resource shape to the i18next namespace shape |

### Creation And Formatting Utilities

| Function | Description |
| --- | --- |
| createIntl | Create an `IntlShape` for non-React use cases |
| createI18n | Create an isolated i18next instance |
| createIntlShape | Wrap an existing i18next instance as `IntlShape` |
| createNumberFormatter | `(locale, options?) => (value: number) => string`; explicitly create a reusable number formatting function |
| createDateFormatter | `(locale, options?) => (value: DateInput) => string`; explicitly create a reusable date formatting function |
| formatDate | Format a date with a specified locale |
| formatNumber | Format a number with a specified locale |

