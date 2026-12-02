# @zby/intl

## 0.2.0

### Minor Changes

- - `src/format.ts`：新增 createNumberFormatter 和 createDateFormatter，支持业务显式创建并复用格式化函数，不引入全局缓存；保留现有逐次格式化接口与输入处理行为。
  - `src/useIntl.ts`：语言和文案资源变化时刷新 intl 引用，避免依赖 intl 的 memo 派生值及子组件保留旧文案。
  - `src/provider.tsx`：跳过内容相同资源对象的重复同步，避免 intl 引用无意义更新；保留共享初始资源对象的更新通知。
  - `src/__tests__/format.test.ts`、`src/__tests__/provider.test.tsx`：补充格式化兼容性、实例复用和 React 更新回归测试。
  - `src/index.zh-CN.md`、`src/index.en-US.md`：补充批量格式化使用示例和接口说明。
  - `scripts/benchmark-formatters.mjs`、`package.json`、`docs/intl-formatters-performance.md`：增加可复现的格式化性能对照脚本和测试记录。

  跳过内容相同的新资源对象的重复同步，避免父组件内联 resources 时导致 intl 引用无意义更新；共享初始资源对象仍保留更新通知，以兼容原地修改。
