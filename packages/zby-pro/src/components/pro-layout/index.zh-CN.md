---
category: Components
group: 布局
title: ProLayout
subtitle: 专业布局
description: 面向中后台应用的菜单、全局页签、面包屑、页面保活与布局扩展方案。
---

## 何时使用

ProLayout 适用于需要统一导航框架的中后台应用。它提供左侧图标菜单、多级 Drawer 菜单、全局页签、固定与拖拽排序、页签右键关闭、菜单收藏、面包屑、页面保活、异常页和浏览器标题同步。

`ReactRouterProLayout` 是推荐入口。业务先在 React 树外创建稳定的 `RouterCore`，再把实例交给布局。`@zby/router-core` 是 ProLayout 的内部引擎，不对外单独发布；路由注册、权限、页签状态、KeepAlive 和持久化由它管理，ProLayout 负责界面与浏览器副作用。

## 基础用法

`createRouterCore` 必须在组件外创建，不能在每次渲染时重新创建。

```tsx
import { DashboardOutlined, ShoppingOutlined } from '@ant-design/icons'
import { createRouterCore } from '@zby/router-core'
import {
  type ProLayoutRoute,
  ReactRouterProLayout,
} from '@zby/pro/pro-layout'
import { BrowserRouter } from 'react-router-dom'

function DashboardPage() {
  return <div>工作台</div>
}

function OrderListPage() {
  return <div>订单列表</div>
}

const routes: ProLayoutRoute[] = [
  {
    path: '/dashboard',
    title: '工作台',
    icon: DashboardOutlined,
    element: DashboardPage,
  },
  {
    path: '/orders',
    title: '订单管理',
    icon: ShoppingOutlined,
    routes: [
      {
        path: '/orders/list',
        title: '订单列表',
        element: OrderListPage,
      },
    ],
  },
]

const router = createRouterCore<ProLayoutRoute>({
  routes,
  defaultRedirectPath: '/dashboard',
  keepAlive: { maxCachedPages: 10 },
  storageKey: 'admin-platform',
  maxFixedTabCount: 4,
})

export function App() {
  return (
    <BrowserRouter basename="/platform">
      <ReactRouterProLayout
        router={router}
        title="数字化平台"
        minimumContentWidth={960}
      />
    </BrowserRouter>
  )
}
```

`ReactRouterProLayout` 内部已经装配 `RouterCoreProvider`。不要在外层再包一层 Provider。

## 路由懒加载

使用 `lazyPage` 创建点击后才加载的 `React.lazy` 页面，并把组件引用直接传给 `element`：

```tsx
import {
  lazyPage,
  type ProLayoutRoute,
} from '@zby/pro/pro-layout'

const OrderListPage = lazyPage(
  () => import('./pages/OrderListPage'),
)

const routes: ProLayoutRoute[] = [
  {
    path: '/orders',
    title: '订单列表',
    element: OrderListPage,
  },
]
```

不要写成 `element: <OrderListPage />`。首次进入该路由时才下载页面 chunk，由页面级 `Suspense` 承接加载中状态；KeepAlive 仍打开时再次进入不会重新下载。菜单和页签不会在悬停或聚焦时预加载。

## 顶部扩展

有顶栏时，语言按钮、主题按钮和搜索按钮始终显示。`header.extra` 只放业务自己的按钮，例如用户菜单，排在这三个按钮后面。`noBar` 会连顶栏一起隐藏。

```tsx
import { mergeLocales } from '@zby/ui'
import { ReactRouterProLayout, UserMenu } from '@zby/pro/pro-layout'

function PlatformLayout() {
  return (
    <ReactRouterProLayout
      router={router}
      title="数字化平台"
      locales={[
        { key: 'zh-CN', label: '简体中文', pack: zhCN },
        { key: 'en-US', label: 'English', pack: enUS },
      ]}
      defaultLocale="zh-CN"
      defaultTheme={{ mode: 'auto', density: 'default' }}
      configProvider={{ prefixCls: 'zby', theme: { cssVar: { prefix: 'zby' } } }}
      header={{
        logo: <strong>Digital Platform</strong>,
        extra: <UserMenu name="沈彬峰" menus={[{ key: 'logout', label: '退出登录' }]} />,
      }}
    />
  )
}
```

`locales` 里的 `pack` 用 `mergeLocales` 把 antd、组件库和应用文案合成一份。不传 `locales` 时，顶栏使用内置的中文、英文、越南语和缅甸语，文案只有 ProLayout 自带语言包。主题、密度和语言都存在 ProLayout 内部，并写入内部的 `ConfigProvider` 和 `ZbyIntlProvider`。页面用 `useTheme()` 读取和切换主题，用 `useIntl().locale` 读取当前语言，用 `useLocale().setLocale` 切换语言。布局外面没有这几层，`useTheme()` 和 `useLocale()` 会抛错。不用 ProLayout 的页面自己组合 antd `ConfigProvider`、`App` 和 `ZbyIntlProvider`。

## 路由约定

路由固定配置属于 `createRouterCore`，不能传给 ProLayout。包括 `routes`、`hasAuth`、`defaultRedirectPath`、`keepAlive`、`storageAdapter`、`storageKey` 和 `maxFixedTabCount`。

一级菜单中的页面和目录必须互斥：

- 配置 `element` 表示点击后直接进入页面，不要再配置 `routes`。
- 配置 `routes` 表示点击后打开多级菜单，不要再配置 `element`。
- `ignore` 会从菜单和全局搜索中隐藏当前分支，但不会改变 router-core 的路由注册结果。
- 带 `:param` 或通配符的页面路径不会出现在一级或叶子菜单中；只含这类子页面的目录也会被收起。仍可通过 `/orders/79` 这类具体地址进入。
- `_blank` 使用原生链接打开；站内地址会保留 React Router 的 basename。
- `prompt` 用于没有页面的入口，点击只弹提示：`true` 使用内置文案，其余按文案描述符解释。

页面导航应使用 router-core 命令。完整页面跳转使用 `router.jumpTo(path)`；仅更新当前页面 search 或 hash 时使用 `router.smartNavigate(...)`。

## 菜单文案与多语言

`title`、`tag.text` 和 `prompt` 存放的是**文案描述符**，不是已经翻译好的成品文案。翻译发生在渲染时，因此切换语言不需要重建 `RouterCore`，已经打开的页签、面包屑、收藏和搜索结果都会同步更新。

```tsx
// 字符串：直接当语言包 key 用；语言包里没有时原样显示这个字符串
{ path: '/dashboard', title: 'app.menu.dashboard' }

// 对象：需要兜底文案或插值参数时使用
{
  path: '/reports/gmv',
  title: { key: 'app.menu.reports.gmv', defaultMessage: 'GMV 报表' },
  tag: { text: 'app.menu.tag.beta', color: 'processing' },
  prompt: { key: 'app.menu.reports.gmvPrompt', values: { contact: 'ops@example.com' } },
}
```

文案本身放进应用原有的语言包，通过 `locales` 交给 ProLayout 即可，路由不需要单独的多语言机制。`prompt: true` 使用 ProLayout 内置的“暂未开放”文案。

不带 key 语义的字面量可以照常写：`tag: 'Beta'` 在语言包里匹配不到，界面上仍然显示 `Beta`。

## 全局搜索

有顶栏时，放大镜按钮由 ProLayout 自己渲染。点击按钮或按 `Ctrl/Command + K` 打开搜索。

- 未输入时只展示最近搜索，默认最多保留 20 条，可通过 `searchHistoryLimit` 调整，例如 `searchHistoryLimit={50}`。设为 `0` 不保留历史；负数按 `0` 处理，小数向下取整，非有限数回退为 `20`。调小上限会立即裁剪并保存，调大不会恢复已移除的记录。
- 输入后按权限路由的完整标题路径和 pathname 过滤，并高亮所有匹配文字。
- 每条结果同时展示完整标题层级与真实 pathname。
- 目录、动态占位路径、通配符、`prompt`、`_blank` 和 `ignore` 分支不会进入结果。
- 最近搜索固定存储在 `zby-pro-layout:route-search`，路由删除或权限失效后会自动清理对应记录。
- 内容较多时只有结果列表使用浏览器原生滚动条，搜索框和分区标题保持可见。

## 页面内容容器

`ProLayoutContentContainer` 用于统一页面内部的全高布局。`fill` 模式会把 children 包装为一个填满剩余空间的 Card，主体不滚动。`stack` 模式按内容增高，页面滚动发生在 `page-body`。传入 `items` 时默认使用 `stack`。

```tsx
import { ProLayoutContentContainer } from '@zby/pro/pro-layout'

export function OrderPage() {
  return (
    <ProLayoutContentContainer
      mode="stack"
      header={<OrderToolbar />}
      aside={<OrderFilters />}
      asideWidth={280}
      footer={<OrderActions />}
    >
      <ProLayoutContentContainer.Item>
        <OrderSummary />
      </ProLayoutContentContainer.Item>
      <ProLayoutContentContainer.Item bodyPadding={false}>
        <OrderTable />
      </ProLayoutContentContainer.Item>
    </ProLayoutContentContainer>
  )
}
```

全局面包屑渲染在 `ProLayoutContentContainer` 顶部，并吸顶。容器默认显示面包屑，传 `hideBreadcrumb` 可隐藏。`ProLayout.showBreadcrumb` 为 false 时，容器内也不会渲染。

## 页签右键菜单

在可见页签上右键，可以关闭该页签、右侧页签或其他页签。批量关闭按从左到右的顺序执行。没有守卫的后台页当场关闭，不导航。带关闭守卫的页会先被打开，再执行守卫。选择留下就停在该页；选择关闭后先处理其余页签，若活动页被关掉，最后再回到右键点中的页签。活动页还在、且没有为了守卫离开过它时，结束不再导航。守卫抛错时留下该页并继续，结束后提示有页签未能关闭。等待异步守卫时，页签关闭图标和右键菜单都会禁用，图标仍然显示。固定页签同样会被关闭。

只剩一个页签时，三项都不可用。已经在最右侧时“关闭右侧页签”不可用。收进页签栏溢出菜单里的页签暂不提供右键菜单。

## API

### ReactRouterProLayout

`ReactRouterProLayoutProps` 继承全部 `ProLayoutProps`，并增加一个稳定的 router 实例和两个运行时回调。

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| router | 在 React 树外创建的稳定 RouterCore 实例 | `RouterCore<ProLayoutRoute>` | 必填 |
| title | 应用标题；页面存在标题时浏览器标题为“页面标题 - 应用标题” | `string` | 必填 |
| header | Logo 与页签栏右侧扩展内容 | `ProLayoutHeaderConfig` | - |
| searchHistoryLimit | 路由搜索历史上限；`0` 不保留历史，支持运行时调整 | `number` | `20` |
| showBreadcrumb | 是否在页签栏下方显示全局面包屑 | `boolean` | `true` |
| setPage | 当前页面标题变化后的通知；无匹配页面时传入空字符串 | `(pageName: string) => void` | - |
| onPageError | 页面渲染异常后的通知；接收原始异常、React 组件栈和当前 pathname | `ProLayoutPageErrorHandler` | - |
| pageLoading | 页面懒加载的 Suspense 占位；`false` 只关闭中央占位 | `false \| ProLayoutPageLoading` | `{ delay: 300 }` |
| beforeUnload | 离开或刷新页面前是否触发浏览器提示 | `boolean \| (() => boolean)` | - |
| minimumContentWidth | 内容区域最小宽度；数字按像素处理 | `number \| string` | - |
| noBar | 隐藏左侧菜单和顶部页签栏，让内容占满视口 | `boolean` | `false` |
| systemList | 左侧图标栏底部的系统切换入口 | `ProLayoutSystemItem[]` | - |
| prefixCls | CSS 类名前缀；未传时为 `ConfigProvider.getPrefixCls('pro-layout')`，默认 `ant-pro-layout` | `string` | `ant-pro-layout` |
| className | 布局根节点的业务类名 | `string` | - |
| rootClassName | 布局根节点的稳定根类名 | `string` | - |
| style | 布局根节点样式，优先级高于 `styles.root` | `React.CSSProperties` | - |
| classNames | 按语义节点追加类名 | `ProLayoutClassNames` | - |
| styles | 按语义节点覆盖非结构性内联样式；Header 的定位、尺寸和侧栏占位由布局统一管理 | `ProLayoutStyles` | - |
| onTabClose | 页签关闭并完成清理后的通知，不能撤销关闭 | `(tabKey, info) => void \| Promise<void>` | - |
| onStorageError | router-core 持久化加载或保存失败后的通知 | `(error, info) => void \| Promise<void>` | - |

### ProLayoutHeaderConfig

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| logo | 左侧图标栏顶部内容；函数形式不接收折叠状态 | `ReactNode \| (() => ReactNode)` | - |
| extra | 页签栏右侧内容，适合放置搜索、语言、主题和用户操作 | `ReactNode` | - |

### 语义节点

`classNames` 和 `styles` 支持以下节点：

| 名称 | 区域 |
| --- | --- |
| `root` | 布局根节点 |
| `sider` / `siderLogo` / `siderMenu` | 左侧图标栏、Logo 和菜单 |
| `menuDrawer` | 多级菜单 Drawer |
| `header` / `tabs` / `headerExtra` | 顶部区域、全局页签和右侧扩展 |
| `content` / `page` | 内容区域和活动页面 |

### ProLayoutRoute

`ProLayoutRoute` 扩展 `RouterRoute`。router-core 会消费基础路由字段，ProLayout 解释 UI 字段。

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| path | 注册路径，支持静态段、`:param` 和末尾 `*` | `string` | 必填 |
| title | 菜单、页签和面包屑默认标题 | `ProLayoutTitle` | 必填 |
| routes | 子路由 | `ProLayoutRoute[]` | - |
| auth | 交给 `createRouterCore` 的 `hasAuth` 判断的权限码 | `string` | - |
| supportMultipleTabs | 动态路由的真实 pathname 是否分别创建页签 | `boolean` | `false` |
| element | 页面组件、带静态 `preload` 的组件或 React Element | `ProLayoutRouteComponent` | - |
| preload | 路由级预加载函数；存在时优先于 `element.preload` | `() => void \| Promise<void>` | - |
| icon | 菜单和面包屑图标组件 | `ComponentType<ProLayoutRouteIconProps>` | - |
| _blank | 是否使用原生链接打开 | `boolean` | `false` |
| target | 原生链接 target | `'_blank' \| '_self' \| string` | `'_blank'` |
| ignore | 从 ProLayout 可见菜单树和搜索中隐藏该分支 | `boolean` | `false` |
| prompt | 点击时提示且不进入页面；`true` 使用内置文案，其余按标题描述符解释 | `true \| ProLayoutTitle` | - |
| tag | 菜单状态标签；`text` 按标题描述符解释 | `string \| { text: ProLayoutTitle; color?: TagProps['color'] }` | - |

### ProLayoutTitle

`title`、`tag.text` 以及 `true` 之外的 `prompt` 统一使用该类型，均在渲染时才翻译。

| 写法 | 说明 |
| --- | --- |
| `string` | 语言包 key；匹配不到时原样显示该字符串 |
| `{ key, defaultMessage?, values? }` | `defaultMessage` 在 key 缺失时兜底；`values` 对应模板里的 `{{name}}` 占位符 |

### lazyPage

`lazyPage(loader)` 接收 `() => Promise<{ default: ComponentType<Record<string, never>> }>`，返回可直接用于 `route.element` 的懒组件。首次渲染时开始加载模块；同一组件会去重进行中的请求并复用成功结果。加载失败后会清理失败缓存，错误边界重试或再次进入时可以重新请求。渲染已经失败后再调用 `preload()`，不会挡住这次重试；预取成功或仍在进行时，重试会复用该请求。组件上仍有 `preload(): Promise<void>`，供业务自行提前加载，ProLayout 默认不会在菜单或页签悬停时调用。

### ProLayoutPageLoading

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| delay | 默认 Spin 延迟显示的毫秒数 | `number` | `300` |
| description | 默认 Spin 的说明内容 | `SpinProps['description']` | - |
| indicator | 默认 Spin 的自定义指示符 | `SpinProps['indicator']` | - |
| render | 完全替换默认占位，接收当前真实 pathname | `(info: { pathname: string }) => ReactNode` | - |

活动页面进入 Suspense 且等待超过 150ms 时，ProLayout 会显示顶部页面加载进度；页面成功提交、加载失败、切走或失活时结束。KeepAlive 缓存页恢复且未再次进入 Suspense 时不会显示，非活动缓存页的等待也不会保持进度条。

配置 `render` 时不会再包裹默认 Spin；配置 `pageLoading={false}` 时，Suspense 等待期间中央区域渲染 `null`，顶部页面加载进度仍按上述规则工作。

### ProLayoutSystemItem

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| systemName | 系统唯一名称 | `string` | 必填 |
| name | 展示名称 | `string` | 必填 |
| description | 系统说明 | `string` | 必填 |
| logo | Logo URL | `string` | 必填 |
| url | 系统地址 | `string` | 必填 |
| active | 是否为当前系统 | `boolean` | `false` |

### useTheme

`useTheme()` 只能在 `ReactRouterProLayout` 内调用。返回 `theme`（`auto`、`light` 或 `dark`）、`resolvedTheme`（实际的 `light` 或 `dark`）、`density`（`default` 或 `compact`），以及 `setMode`、`setDensity`。偏好存在 `zby-pro:theme-preference`。`defaultTheme` 只在没有本地记录时生效，默认是亮色和默认密度。

顶栏主题菜单包含跟随系统、亮色、暗黑、默认布局、紧凑布局和个性化。个性化抽屉左侧编辑全局种子，右侧预览草稿。调整、单行重置和恢复默认都只改草稿；点击确定后写入 `zby-pro:theme-seed`，并更新内部 `ConfigProvider`。关闭抽屉会丢弃草稿。`defaultThemeSeed` 只在没有本地种子时生效。颜色字段为 `null` 时跟随 antd 默认关系，例如信息色跟随品牌色。业务要读已经生效的颜色、字号和圆角时，用 antd 的 `theme.useToken()`。

### useLocale

`useLocale()` 只能在 `ReactRouterProLayout` 内调用。返回 `locale` 和 `setLocale`。当前文案用 `useIntl().locale` 读取，和这里是同一份语言。偏好存在 `zby-pro:locale-preference`。`defaultLocale` 只在没有本地记录时生效；省略时使用 `locales` 的第一项，再省略则是 `zh-CN`。顶栏语言菜单只列出 `locales`。传入列表之外的语言不会被写进去。

### ProLayoutContentContainer

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| mode | 内容布局模式 | `'fill' \| 'stack'` | 有 `items` 时为 `stack`，否则为 `fill` |
| header | 顶部固定内容 | `ReactNode` | - |
| footer | 底部内容 | `ReactNode` | - |
| hideBreadcrumb | 隐藏容器顶部面包屑。ProLayout 总开关为 false 时也不渲染 | `boolean` | `false` |
| breadcrumbClassName / breadcrumbStyle | 面包屑类名和样式 | `string / CSSProperties` | - |
| aside | 侧栏插槽，不带默认背景、宽度和间距 | `ReactNode` | - |
| asidePosition | 侧栏位置 | `'start' \| 'end'` | `'start'` |
| asideWidth | 侧栏宽度 | `CSSProperties['width']` | - |
| items | 配置式内容卡片 | `ProLayoutContentContainerItemConfig[]` | - |
| padding | 内容内边距；`false` 表示 0 | `CSSProperties['padding'] \| false` | 主题默认值 |
| gap | 侧栏和主体之间的间距。不传则没有间距 | `CSSProperties['gap']` | - |
| itemBodyPadding | 所有内容卡片的 body 内边距 | `CSSProperties['padding'] \| false` | - |
| itemProps | 所有内容卡片的公共属性 | `ProLayoutContentContainerItemProps` | - |
| contentClassName / contentStyle | 内容区域类名和样式 | `string / CSSProperties` | - |
| bodyClassName / bodyStyle | 主体区域类名和样式 | `string / CSSProperties` | - |
| footerClassName / footerStyle | 底部区域类名和样式 | `string / CSSProperties` | - |
| asideClassName / asideStyle | 侧栏类名和样式 | `string / CSSProperties` | - |
| prefixCls | CSS 类名前缀；未传时为 `ConfigProvider.getPrefixCls('pro-layout')`，默认 `ant-pro-layout` | `string` | `ant-pro-layout` |

除上表属性外，容器还透传原生 `div` 属性。

### ProLayoutContentContainer.Item

Item 基于 Ant Design `Card`，但不开放 Card 的标题、Tab 等 Header API。

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| fill | 是否填满主体剩余空间 | `boolean` | `false` |
| bodyPadding | Card body 内边距；`false` 表示 0 | `CSSProperties['padding'] \| false` | - |
| prefixCls | CSS 类名前缀；未传时为 `ConfigProvider.getPrefixCls('pro-layout')`，默认 `ant-pro-layout` | `string` | `ant-pro-layout` |
| children | 内容 | `ReactNode` | - |

其余属性继承支持的 Ant Design `CardProps`；默认 `variant="borderless"`。

### 布局 Context Hooks

| Hook | 返回值 | 说明 |
| --- | --- | --- |
| `useProLayoutContext()` | `ProLayoutContextValue` | 返回尺寸、`noBar` 和 `showBreadcrumb` |
| `useProLayoutContext(selector, equalityFn?)` | `Selected` | 精确订阅布局 Context 的选中部分 |
| `useProLayoutMetrics()` | `{ headerHeight; breadcrumbHeight; siderWidth }` | 返回全部 Token 派生尺寸 |
| `useProLayoutHeaderHeight()` | `number` | 顶部页签栏高度 |
| `useProLayoutBreadcrumbHeight()` | `number` | 面包屑区域高度 |
| `useProLayoutSiderWidth()` | `number` | 左侧图标栏宽度 |

这些 Hook 在 ProLayout 外调用时返回 0 尺寸的稳定默认值。
