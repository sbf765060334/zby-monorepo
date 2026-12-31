import { describe, expect, it } from 'vitest'
import { createIntl } from '@zby/intl'

import { checkComponentMessages, checkTranslation, messagesOf } from '../../../../test-utils/locale'
import { zbyProIntlResources } from '../../locale/intl-resources'

import enUS from '../en_US'
import myMM from '../my_MM'
import viVN from '../vi_VN'
import zhCN from '../zh_CN'

describe('pro locale packs', () => {
  const base = messagesOf(zhCN)

  it.each([enUS, viVN, myMM])('checks keys, text and variables for $locale', (pack) => {
    checkTranslation(base, pack)
  })

  it('checks component keys, Chinese fallbacks and JSX text', () => {
    checkComponentMessages(new URL('../../components/', import.meta.url), base)
  })

  it.each([0, 1, 2, 6])('formats English totals for %i without plural errors', (count) => {
    const intl = createIntl({ locale: 'en-US', resources: zbyProIntlResources })
    const start = count ? 1 : 0
    expect(intl.getMessage('zby.pro.table.paginationTotal', '', { start, end: count, total: count }))
      .toBe(`${start}–${count} of ${count}`)
    expect(intl.getMessage('zby.pro.layout.seed.changes', '', { count })).toBe(`Changes: ${count}`)
  })

  it.each([zhCN, enUS, viVN, myMM])('keeps the complete theme example in $locale', (pack) => {
    const example = (prompt: string) => JSON.parse(prompt.slice(prompt.indexOf('{'), prompt.lastIndexOf('}') + 1))
    expect(example(pack.zby.pro.layout.seed.configPrompt)).toEqual(example(zhCN.zby.pro.layout.seed.configPrompt))
  })
})
