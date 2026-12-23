/**
 * 文件职责：提供按命名空间串行的 Promise 队列。
 *
 * IndexedDB 读写和上层 Adapter 都可能对同一个 key 连续提交。队列保证后一次操作
 * 看到前一次完成后的结果；某一次失败不会把后续任务永远卡住。
 */

/** 队列里实际执行的一次异步任务。 */
type StorageWriteAction = () => Promise<void>

/** 传入命名空间和任务，把任务接到对应命名空间队尾。 */
export type StorageWriteQueue = (
  namespace: string,
  action: StorageWriteAction,
) => Promise<void>

/**
 * 创建按命名空间分组的 Promise 队列。
 *
 * 同一 namespace 严格串行；不同 namespace 互不影响。返回给调用方的 Promise
 * 保留本次真实成功或失败，队尾节点会吸收错误，避免一次失败阻断后续任务。
 */
export function createStorageWriteQueue(): StorageWriteQueue {
  // Map 只保存每个 namespace 当前队尾的永不 reject Promise。
  const queueTails = new Map<string, Promise<void>>()

  return (namespace, action) => {
    // 前序失败不能阻断本次任务，因此从吸收错误后的队尾继续执行 action。
    const previous = queueTails.get(namespace) || Promise.resolve()
    const operation = previous.catch(() => undefined).then(action)
    // operation 保留本次真实结果；queueTail 仅用于串联后续任务，必须吸收错误。
    const queueTail = operation.then(
      () => undefined,
      () => undefined,
    )
    queueTails.set(namespace, queueTail)
    void queueTail.then(() => {
      // 完成时可能已有新任务接在后面，只允许最新队尾清理自己的 Map 项。
      if (queueTails.get(namespace) === queueTail)
        queueTails.delete(namespace)
    })
    return operation
  }
}
