import { describe, it } from 'vitest'

import { checkComponentMessages, checkTranslation, messagesOf } from '../../../../test-utils/locale'

import enUS from '../en_US'
import myMM from '../my_MM'
import viVN from '../vi_VN'
import zhCN from '../zh_CN'

describe('ui locale packs', () => {
  const base = messagesOf(zhCN)

  it.each([enUS, viVN, myMM])('checks keys, text and variables for $locale', (pack) => {
    checkTranslation(base, pack)
  })

  it('checks component keys, Chinese fallbacks and JSX text', () => {
    checkComponentMessages(new URL('../../components/', import.meta.url), base)
  })
})
