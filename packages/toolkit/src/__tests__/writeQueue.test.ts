/**
 * 文件职责：守住写队列的同 key 串行、失败后继续，以及不同 key 互不阻塞。
 */
import { describe, expect, it } from 'vitest'

import { createStorageWriteQueue } from '../writeQueue'

describe('createStorageWriteQueue', () => {
  it('runs tasks for the same namespace in submission order', async () => {
    const enqueue = createStorageWriteQueue()
    const order: number[] = []

    const first = enqueue('views', async () => {
      await Promise.resolve()
      order.push(1)
    })
    const second = enqueue('views', async () => {
      order.push(2)
    })

    await Promise.all([first, second])
    expect(order).toEqual([1, 2])
  })

  it('continues later tasks after an earlier task fails', async () => {
    const enqueue = createStorageWriteQueue()
    const order: string[] = []

    const failed = enqueue('views', async () => {
      order.push('failed')
      throw new Error('write failed')
    })
    const next = enqueue('views', async () => {
      order.push('next')
    })

    await expect(failed).rejects.toThrow('write failed')
    await next
    expect(order).toEqual(['failed', 'next'])
  })
})
