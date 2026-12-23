/**
 * 文件职责：声明 @zby/toolkit 的构建入口、模块格式和类型产物。
 *
 * 第一期只发布根入口。idb-keyval 作为实现细节打进包内，调用方不必再单独安装。
 */
import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['./src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
})
