# ProTableActions

默认所有操作收入更多菜单，入口统一显示本地化的“更多”和向下图标。顶层 `maxVisibleCount` 指定外露操作数量上限；`layout` 只包含 `maxRows`、`maxColumns`，配置后优先于 `maxVisibleCount`。

```tsx
<ProTableActions actions={actions} />
<ProTableActions actions={actions} width="100%" maxVisibleCount={2} />
<ProTableActions actions={actions} layout={{ maxRows: actions.length, maxColumns: 1 }} />
<ProTableActions
  actions={actions}
  width={160}
  layout={{ maxRows: 3, maxColumns: 2 }}
/>
```

`layout` 表示最多行数、最多列数，始终按行填充。`maxColumns: 1` 表示纵向排列。容量包含溢出时的更多入口：例如 2 行 3 列可以展示 6 个操作，7 个操作时展示前 5 个加更多。隐藏操作先过滤，再计算数量。行列数向下取整且至少为 1，非法数值按 1 处理。

未传 `layout` 时，`maxVisibleCount` 未传或为 0 表示全部收纳；正数表示业务操作的外露数量上限，不包含更多入口。数值向下取整，负数、NaN、Infinity 按 0 处理。需要尽可能全部展示时传 `maxVisibleCount={actions.length}`，不再支持 `'all'`。

普通横向模式没有整体宽度约束时按自然宽度排列。有约束且存在溢出操作时，优先保留更多入口与间距，短按钮只占自然宽度，剩余空间反复均分给长按钮，长文案单行省略。没有溢出操作时不预留入口宽度。

网格指定 `width` 时，每列宽度为 `(内容区宽度 - 列间距 × (实际列数 - 1)) / 实际列数`，内容区不包含根节点的边框和左右 padding；未指定时，各列按本列内容的最大自然宽度排列。未占用的位置不补空按钮。

两种模式共用最小列宽和收纳流程：业务操作的常态与 loading 态使用同一个 `4em` 最小列宽，字号 14px 时为 56px，16px 时为 64px。该下限包含图标、间距、文案、padding 和边框；大图标或自定义间距需要更多空间时，取 `4em` 与“实际图标宽度 + 间距 + 最多 2em 的文案空间 + padding + 边框”的较大值，短文案也遵守同一列宽下限。默认尺寸下，loading 图标完整显示后仍可显示一个完整汉字和省略号。任何外露操作达不到最小列宽时，从末尾收纳一个操作并重新分配，直到满足或全部收纳。操作和菜单始终保持原顺序。网格开始收纳后，允许减少实际列数，并在行数上限内重新按行填充。例如 2 行 3 列可依次退化为 2 行 2 列、2 行 1 列及全部收纳。容器变宽或文案变短后从原始配置上限重新计算。

图标槽位与 ProLayout 页签图钉采用相同思路：未 loading 且没有普通图标时，文案回收隐藏图标的空间；loading 出现后，图标不收缩，文案在同一列内退让并省略。操作的自然宽度预算与最小列宽都不随 loading 状态改变，因此切换 loading 不会触发减列、收纳或相邻操作位移。自定义加载图标与普通图标共享槽位，配置保持相同时按较大图标的实际尺寸计算预算；替换图标、文案、字体或容器尺寸仍会重新计算布局。

所有模式都将列宽预算与按钮交互区域分开：槽位保留列宽，按钮默认按文字与图标的自然宽度收缩，最长不超过槽位。短按钮右侧的槽位留白不触发该按钮、Tooltip 或 Popconfirm。业务显式设置操作项的 `style.width`、`styles.root.width` 或 `block` 时，可主动扩大按钮区域，仍受槽位最大宽度限制。操作控件统一使用 `border-box`，使 padding 和边框包含在槽位宽度内；`block` 填满已分配的槽位，其内容进入 loading 不会撑大槽位。业务配置的 `minWidth` 或 `minInlineSize` 解析为固定长度后，也参与最小列宽和自然宽度计算，空间不足时正常收纳。

操作项继续使用 Ant Design 原生的 `styles`、`classNames` 和 ConfigProvider 配置优先级，支持对象和函数形式；默认样式不覆盖业务配置的宽度、间距或图标盒模型。链接操作项（`href`）与按钮遵守同一套测量和收纳规则。图片加载、图标外框和固有文字尺寸变化会触发合并测量，无需依赖 React 重渲染才能更新字号或异步图标的宽度。

整体 `width` 接受像素数值或 CSS 长度，优先于 `style.width`。只有显式提供这两个属性之一才启用宽度约束；组件不读取表格列宽。跟随操作列宽时，给列设置确定宽度并传 `width="100%"`。仅设置 `maxWidth` 不启用测量。

更多入口优先完整展示；业务操作全部收纳后，入口最大宽度受内容区约束。入口文字放不下时省略，无法省略的自定义内容裁剪；极窄到连图标也放不下时继续裁剪。更多入口不参与业务文案阈值判断，不会再生成另一层更多入口。

没有溢出操作时不显示更多入口。所有模式（包括默认全部收纳）均使用相同的本地化文案和向下图标。

`moreText` 接受 ReactNode 并替换默认文字，`moreButtonProps.icon` 可配置图标，传 `null` 可移除默认图标，`moreButtonProps.iconPlacement` 可调整图标位置。完全自定义入口内容时可组合 `moreText={<CustomContent />}` 与 `moreButtonProps={{ icon: null }}`。默认入口沿用本地化的无障碍名称；自定义内容可通过 `moreButtonProps.title` 补充完整说明，并通过 `aria-label` 指定名称。

迁移：将 `layout.visibleCount` 改为顶层 `maxVisibleCount`，将 `'all'` 改为 `actions.length`；将 `layout.rows`、`layout.columns` 分别改为 `maxRows`、`maxColumns`。删除 `direction`，原纵向布局改用 `{ maxRows: 容量上限, maxColumns: 1 }`，注意网格容量包含溢出时的更多入口，与旧纵向数量规则不完全等价。旧的顶层 `visibleCount`、`showAll` 不恢复支持。

受约束的按钮从 label 提取文本作为原生 title，复杂内容可通过操作项的 `title` 显式指定，业务说明仍可使用 `tooltip`。颜色沿用 Ant Design 主题，行间距及普通按钮间距使用 `marginXXS`，网格列间距使用 `marginXS`。

操作项的 `loading` 同时作用于外露按钮和更多菜单：生效后显示加载图标并阻止操作执行；恢复为 `false` 后恢复普通图标和点击。支持 `{ delay, icon }`，延迟期间仍可操作，延迟结束后进入加载状态；结束加载或移除操作会取消未完成的延迟。图标默认位于文字起始侧，`iconPlacement="end"` 可移到末尾；未指定自定义加载图标时沿用 `ConfigProvider.button.loadingIcon` 或默认旋转图标。`loading` 由调用方控制，不会因普通 `onClick` 返回 Promise 自动开启。菜单中的确认操作同样遵守该状态。

同一操作按 key 共享一份有效加载状态：外露与收纳互相切换不会重新开始延迟；已经进入加载状态后，修改 `delay` 也不会暂时恢复点击。尚在等待时修改 `delay` 则取消旧计时，按新的延迟重新等待。

## 原生 Popconfirm 的异步确认示例

下面使用 Ant Design 原生 Popconfirm 演示：点击“删除”打开确认框，再点击“确定”，确认按钮自动进入 loading；模拟请求两秒后成功，确认框自动关闭。旋转图标出现在确认框的“确定”按钮上，外面的“删除”按钮不会自动进入 loading。

```tsx
import { Button, Popconfirm } from 'antd'

export function AsyncConfirmDemo() {
  return (
    <Popconfirm
      title="确定删除吗？"
      okText="确定"
      cancelText="取消"
      onConfirm={() => new Promise<void>((resolve) => {
        setTimeout(resolve, 2000) // 模拟异步删除请求；实际业务返回接口调用的 Promise。
      })}
    >
      <Button danger>删除</Button>
    </Popconfirm>
  )
}
```

关键是让 `onConfirm` 返回请求的 Promise，组件才能等待并自动管理 loading；使用 `void request()` 会丢弃返回值，无法触发这套行为。ProTableActions 会将 `popconfirm.onConfirm` 的返回值交给 Popconfirm；未配置专用确认回调时，使用操作项 `onClick` 的返回值。请求成功后自动关闭，失败后结束 loading 并保留确认框，错误提示由业务处理。配置 `href` 的确认操作只在确认回调成功后跳转，保留 `target` 和 `rel`；打开确认框、取消和等待请求期间均不跳转。菜单内确认项被移除、隐藏、移回外露区或撤销确认配置后，会释放菜单的保持展开状态。

```tsx
<ProTableActions
  record={record}
  actions={[{
    key: 'delete',
    label: '删除',
    popconfirm: {
      title: '确定删除吗？',
      onConfirm: ({ record }) => deleteOrder(record!.id),
    },
  }]}
/>
```

宽度测量会扣除根节点实际的左右 padding；按钮文案自行更新时也会重新分配宽度。

开发回归检查见 [操作栏 loading 布局回归说明](../../../../../../docs/pro-table-actions-loading-regression.md)。
