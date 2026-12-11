import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { ProModal } from '../../../packages/zby-pro/src/components/pro-modal'
import type { ProModalProps } from '../../../packages/zby-pro/src/components/pro-modal'

declare global {
  interface Window {
    updateModal: (options?: Partial<ProModalProps>) => void
    wrapModal: () => void
  }
}

const root = createRoot(document.getElementById('root')!)
window.updateModal = (options = {}) => flushSync(() => root.render(
  <ProModal open title="Title" {...options}>
    <div style={{ height: 600 }}><input aria-label="first" />Content</div>
    <input aria-label="last" />
  </ProModal>,
))
window.updateModal()
window.wrapModal = () => window.updateModal({ modalRender: (node) => <section>{node}</section> })
