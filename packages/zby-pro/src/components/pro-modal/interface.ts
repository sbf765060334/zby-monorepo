import type { ModalProps } from 'antd'

export type ProModalBodyHeightMode = 'max-height' | 'fill'

export interface ProModalProps extends Omit<ModalProps, 'prefixCls'> {
  /**
   * 内容区高度模式。
   * `max-height`：自然高度，超出视口预算后由内容区 CSS 滚动。
   * `fill`：撑满视口预算，适合内部布局需要 `height: 100%` 的场景。
   */
  bodyHeightMode?: ProModalBodyHeightMode
  /**
   * 弹窗盒子的最大高度，接受任意 CSS 高度。
   * 数字按像素处理。要跟着视口走，传 `calc(100vh - 120px)` 或 `70vh`，不用自己量当前视口像素。
   * 未传时桌面端为 `calc(100vh - 200px)`，窄屏或视口高度不超过 600px 时为 `calc(100vh - marginXS * 2)`。
   * 传入后两种宽度都使用该值。
   * 视口高度不超过 360px 时，取消内部高度约束，改为整个弹窗滚动；调用方内联样式仍按 CSS 优先级生效。
   */
  viewportMaxHeight?: React.CSSProperties['maxHeight']
  /**
   * ProModal 根节点类名前缀；未传时为 ConfigProvider.getPrefixCls('pro-modal')。
   * 不转发给内部 antd Modal，Modal 自身前缀仍走 ConfigProvider。
   */
  prefixCls?: string
}
