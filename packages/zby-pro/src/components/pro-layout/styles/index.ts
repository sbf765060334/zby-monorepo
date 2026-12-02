import { useStyleRegister } from '@ant-design/cssinjs'
import { ConfigProvider, theme as antdTheme } from 'antd'
import * as React from 'react'

import { deriveSiderPalette } from '../theme/siderPalette'

const unit = (value: number | string) => typeof value === 'number' ? `${value}px` : value
const alignToGrid = (value: number) => Math.ceil(value / 4) * 4
/** 页签外形圆角。固定为默认主题下的 borderRadiusLG，不跟随圆角种子。 */
const TAB_CORNER_RADIUS = 8
/** 选中页签顶部圆弧比页签圆角多出的默认间距。 */
const TAB_CURVE_EXTRA = 4

/** 注册与 Shuzhi Drawer 模式一致的 ProLayout token 驱动样式。 */
export default function useProLayoutStyles(prefixCls: string) {
  const { cssVar, hashId, theme, token } = antdTheme.useToken()
  const { getPrefixCls } = React.useContext(ConfigProvider.ConfigContext)
  const styleToken = cssVar ?? token
  const headerHeight = Math.max(
    token.controlHeightSM + token.marginXXS,
    token.controlHeightLG - token.marginXXS / 2,
  )
  const headerTabHeight = Math.max(token.controlHeightSM, headerHeight - token.marginXXS)
  const headerIdleTabHeight = Math.max(
    token.controlHeightSM,
    headerHeight - token.marginXXS * 2,
  )
  // 侧栏尺寸沿用 Ant Design 当前算法的尺寸 token，并统一对齐到 4px 网格。
  // 默认算法得到 68/60/24，紧凑算法得到 60/52/20。
  const siderWidth = alignToGrid(
    token.controlHeightLG + token.paddingMD + token.paddingXXS * 2,
  )
  const siderItemHeight = alignToGrid(token.controlHeightLG + token.paddingMD)
  const siderItemPaddingBlock = (siderItemHeight - token.controlHeightLG) / 2
  const siderIconSize = token.fontSizeHeading3
  // 固定页签宽按密度 token 推算：左右 padding、钉/关图标、四字标题，另留 paddingXXS 避免亚像素裁切。
  const tabWidth = alignToGrid(
    token.paddingSM * 2 +
      token.lineWidth * 2 +
      token.fontSize * 6 +
      token.marginXXS * 2 +
      token.paddingXXS,
  )
  const tabCurveValue = Math.min(headerIdleTabHeight / 2, TAB_CORNER_RADIUS + TAB_CURVE_EXTRA)
  const tabCurveSize = unit(tabCurveValue)
  const tabTrailingPadding = unit(Math.max(0, tabCurveValue - TAB_CURVE_EXTRA))
  const tabSplitHeight = Math.max(token.lineWidthBold, token.fontSize)
  const headerHeightVar = `--${prefixCls}-header-height`
  const headerTabHeightVar = `--${prefixCls}-header-tab-height`
  const headerIdleTabHeightVar = `--${prefixCls}-header-idle-tab-height`
  const tabWidthVar = `--${prefixCls}-tab-width`
  const tabCurveSizeVar = `--${prefixCls}-tab-curve-size`
  const tabTrailingPaddingVar = `--${prefixCls}-tab-trailing-padding`
  const tabSplitHeightVar = `--${prefixCls}-tab-split-height`
  const siderWidthVar = `--${prefixCls}-sider-width`
  const siderItemHeightVar = `--${prefixCls}-sider-item-height`
  const siderItemPaddingBlockVar = `--${prefixCls}-sider-item-padding-block`
  const siderIconSizeVar = `--${prefixCls}-sider-icon-size`
  const siderBackgroundVar = `--${prefixCls}-sider-background`
  const siderTextVar = `--${prefixCls}-sider-text`
  const siderTextHoverVar = `--${prefixCls}-sider-text-hover`
  const siderTextActiveVar = `--${prefixCls}-sider-text-active`
  const siderDividerVar = `--${prefixCls}-sider-divider`
  // cssVar 下的 token 字符串不随种子变化，注册样式会被缓存。侧栏颜色放到根节点变量上，确定后立刻生效。
  const siderPalette = React.useMemo(
    () => deriveSiderPalette(token.colorPrimary),
    [token.colorPrimary],
  )
  const layoutCSSVariables = {
    [headerHeightVar]: unit(headerHeight),
    [headerTabHeightVar]: unit(headerTabHeight),
    [headerIdleTabHeightVar]: unit(headerIdleTabHeight),
    [tabWidthVar]: unit(tabWidth),
    [tabCurveSizeVar]: tabCurveSize,
    [tabTrailingPaddingVar]: tabTrailingPadding,
    [tabSplitHeightVar]: unit(tabSplitHeight),
    [siderWidthVar]: unit(siderWidth),
    [siderItemHeightVar]: unit(siderItemHeight),
    [siderItemPaddingBlockVar]: unit(siderItemPaddingBlock),
    [siderIconSizeVar]: unit(siderIconSize),
    [siderBackgroundVar]: `linear-gradient(180deg, ${siderPalette.gradientStart} 0%, ${siderPalette.gradientEnd} 100%)`,
    [siderTextVar]: siderPalette.text,
    [siderTextHoverVar]: siderPalette.textHover,
    [siderTextActiveVar]: siderPalette.textActive,
    [siderDividerVar]: siderPalette.divider,
  }
  // 派生尺寸由根节点 CSS 变量承载，主题切换时无需重新注册整份样式。
  useStyleRegister(
    {
      theme,
      token: styleToken,
      hashId,
      path: ['zby-pro', 'pro-layout', prefixCls, 'sider-palette'],
    },
    // 仅样式真正生成时才准备选择器和表达式，根节点变量仍随每次渲染更新。
    () => {
      const componentCls = `.${prefixCls}`
      const antCls = `.${getPrefixCls()}`
      const fixedIconWidth = unit(styleToken.fontSize)
      const fixedIconTextMargin = unit(styleToken.marginXXS)
      const unfixedLabelOffset = `calc((${fixedIconWidth} + ${fixedIconTextMargin}) * -1)`
      // 只延迟未固定图标露出。页签底色、文字色和点击不走这条过渡。
      const tabPinRevealDelay = '100ms'
      const tabSplitWidth = styleToken.marginXXS
      const tabAdjacentCurveStartCenter = `calc(100% - ${unit(TAB_CORNER_RADIUS)} - ${unit(tabSplitWidth)})`
      const tabAdjacentCurveEndCenter = `calc(${unit(TAB_CORNER_RADIUS)} + ${unit(tabSplitWidth)})`
      const headerHeightStyle = `var(${headerHeightVar})`
      const headerTabHeightStyle = `var(${headerTabHeightVar})`
      const headerIdleTabHeightStyle = `var(${headerIdleTabHeightVar})`
      const tabWidthStyle = `var(${tabWidthVar})`
      const tabCurveSizeStyle = `var(${tabCurveSizeVar})`
      const tabTrailingPaddingStyle = `var(${tabTrailingPaddingVar})`
      const tabSplitHeightStyle = `var(${tabSplitHeightVar})`
      const siderWidthStyle = `var(${siderWidthVar})`
      const siderItemHeightStyle = `var(${siderItemHeightVar})`
      const siderItemPaddingBlockStyle = `var(${siderItemPaddingBlockVar})`
      const siderIconSizeStyle = `var(${siderIconSizeVar})`
      const tabCurveOffset = `calc(${tabCurveSizeStyle} * -1)`
      const drawerColumnWidth = `var(--${prefixCls}-menu-column-width)`
      const surfaceShadow = styleToken.boxShadowTertiary || styleToken.boxShadowSecondary
      const siderBackground = `var(${siderBackgroundVar})`
      const siderText = `var(${siderTextVar})`
      const siderTextHover = `var(${siderTextHoverVar})`
      const siderTextActive = `var(${siderTextActiveVar})`
      const siderDivider = `var(${siderDividerVar})`

      return {
        [componentCls]: {
          display: 'flex',
          width: '100%',
          height: '100vh',
          minHeight: '100vh',
          overflow: 'auto hidden',
          background: styleToken.colorFillContent,

          [`${componentCls}-main`]: {
            position: 'relative',
            height: '100vh',
            minHeight: '100vh',
            boxSizing: 'border-box',
            overflow: 'hidden',
            background: styleToken.colorFillContent,
            transition: `padding-inline-start ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}`,
          },

          [`${componentCls}-sider`]: {
            position: 'fixed',
            insetBlockStart: 0,
            insetInlineStart: 0,
            zIndex: styleToken.zIndexPopupBase,
            display: 'flex',
            height: '100%',
            boxSizing: 'border-box',
            background: siderBackground,

            [`${antCls}-layout-sider-children`]: { height: '100%' },
          },

          [`${componentCls}-sider-inner`]: {
            display: 'flex',
            width: '100%',
            height: '100%',
            flexDirection: 'column',
          },

          [`${componentCls}-sider-logo`]: {
            width: '100%',
            boxSizing: 'border-box',
            paddingBlockStart: 18,
            paddingInline: 6,
            paddingBlockEnd: 16,
            overflow: 'hidden',

            img: {
              display: 'block',
              width: '100%',
              maxHeight: 30,
              objectFit: 'contain',
            },
          },

          [`${componentCls}-sider-menu-container`]: {
            position: 'relative',
            width: '100%',
            minHeight: 0,
            flex: 1,
            boxSizing: 'border-box',
            overflow: 'hidden',
          },

          [`${componentCls}-sider-menu-scroll`]: {
            width: '100%',
            height: '100%',
            overflowX: 'hidden',
            overflowY: 'auto',
            scrollbarWidth: 'none',
            ['-ms-overflow-style' as const]: 'none',

            '&::-webkit-scrollbar': {
              display: 'none',
              width: 0,
              height: 0,
            },
          },

          [`${componentCls}-sider-menu`]: {
            width: '100%',
            minHeight: '100%',
            boxSizing: 'border-box',
            paddingBlock: styleToken.paddingXS,
          },

          [`${componentCls}-sider-item`]: {
            position: 'relative',
            display: 'block',
            width: siderWidthStyle,
            height: siderItemHeightStyle,
            boxSizing: 'border-box',
            paddingBlock: siderItemPaddingBlockStyle,
            paddingInline: 0,
            border: 0,
            background: 'transparent',
            color: siderText,
            textAlign: 'center',
            textDecoration: 'none',
            cursor: 'pointer',
            userSelect: 'none',
            transition: `color ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}`,

            dl: {
              position: 'relative',
              display: 'flex',
              width: '100%',
              minHeight: styleToken.controlHeightLG,
              margin: 0,
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: styleToken.borderRadiusSM,
              transition: `background ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}`,
            },

            'dl::before': {
              position: 'absolute',
              insetBlockStart: '50%',
              insetInlineStart: 0,
              width: styleToken.lineWidthBold,
              height: '100%',
              background: siderTextActive,
              borderStartEndRadius: styleToken.borderRadiusSM,
              borderEndEndRadius: styleToken.borderRadiusSM,
              content: '""',
              opacity: 0,
              transform: 'translateY(-50%)',
              transition: `opacity ${styleToken.motionDurationMid} ${styleToken.motionEaseOut}`,
            },

            dt: {
              display: 'inline-flex',
              margin: 0,
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: siderIconSizeStyle,
              lineHeight: siderIconSizeStyle,
            },

            dd: {
              maxWidth: '100%',
              minWidth: 0,
              margin: 0,
              marginBlockStart: 2,
              fontSize: styleToken.fontSize,
              lineHeight: styleToken.lineHeight,
            },

            '&:hover': { color: siderTextHover },
            '&:focus-visible': {
              color: siderTextHover,
              outline: `${unit(styleToken.lineWidthFocus)} ${styleToken.lineType} ${styleToken.controlOutline}`,
              outlineOffset: styleToken.marginXXS,
            },
          },

          [`${componentCls}-sider-item-title`]: {
            display: 'block',
            maxWidth: '100%',
            minWidth: 0,
            overflow: 'hidden',
            color: 'inherit',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          },

          [`${componentCls}-sider-item-hover`]: { color: siderTextHover },
          [`${componentCls}-sider-item-active`]: {
            color: siderTextActive,
            '&:hover, &:focus-visible': { color: siderTextActive },
            dl: { '&::before': { opacity: 1 } },
          },

          [`${componentCls}-system-trigger`]: {
            display: 'flex',
            width: '100%',
            height: siderItemHeightStyle,
            flex: '0 0 auto',
            alignItems: 'center',
            justifyContent: 'center',
            border: 0,
            borderBlockStart: `1px solid ${siderDivider}`,
            background: 'transparent',
            color: siderText,
            fontSize: siderIconSizeStyle,
            cursor: 'pointer',
            transition: `color ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}`,

            '&:hover, &:focus-visible': { color: siderTextHover },
          },

          [`${componentCls}-header`]: {
            position: 'absolute',
            insetBlockStart: 0,
            insetInlineStart: 0,
            zIndex: 1,
            display: 'flex',
            width: '100%',
            height: headerHeightStyle,
            boxSizing: 'border-box',
            alignItems: 'center',
            paddingInline: styleToken.paddingSM,
            background: styleToken.colorBgContainer,
            transition: `padding-inline-start ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}, box-shadow ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}`,
          },
          [`${componentCls}-header-scrolled`]: {
            boxShadow: `0 6px 16px -8px ${styleToken.colorTextQuaternary}, ${surfaceShadow}`,
          },

          [`${componentCls}-tabs`]: {
            display: 'flex',
            minWidth: 0,
            height: '100%',
            maxHeight: headerHeightStyle,
            marginInlineStart: styleToken.marginXS,
            flex: 1,
            alignItems: 'center',
            overflow: 'hidden',
            background: styleToken.colorBgContainer,

            [`${antCls}-tabs`]: {
              maxWidth: '100%',
              height: '100%',
              maxHeight: headerHeightStyle,
            },
            [`${antCls}-tabs-nav`]: {
              height: '100%',
              maxHeight: headerHeightStyle,
              margin: 0,
              alignItems: 'flex-end',
              '&::before': { borderBlockEnd: 0 },
            },
            [`${antCls}-tabs-nav-wrap, ${antCls}-tabs-nav-list, ${antCls}-tabs-nav-operations`]: {
              height: '100%',
              maxHeight: headerHeightStyle,
              alignItems: 'flex-end',
            },
            [`${antCls}-tabs-nav-list`]: {
              paddingInlineStart: tabCurveSizeStyle,
              paddingInlineEnd: tabTrailingPaddingStyle,
            },
            [`${antCls}-tabs-nav-more`]: {
              display: 'inline-flex',
              width: styleToken.controlHeightSM,
              minWidth: styleToken.controlHeightSM,
              height: styleToken.controlHeightSM,
              alignSelf: 'center',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
              borderRadius: styleToken.borderRadiusSM,
              color: styleToken.colorTextTertiary,

              '&:hover, &:focus-visible, &[aria-expanded="true"]': {
                color: styleToken.colorTextSecondary,
              },
            },
            [`${antCls}-tabs-extra-content`]: {
              display: 'inline-flex',
              height: '100%',
              alignItems: 'center',
            },
            [`${antCls}-tabs-tab`]: {
              display: 'flex',
              width: tabWidthStyle,
              minWidth: tabWidthStyle,
              maxWidth: tabWidthStyle,
              height: headerIdleTabHeightStyle,
              minHeight: headerIdleTabHeightStyle,
              boxSizing: 'border-box',
              marginBlock: styleToken.marginXXS,
              marginInline: 0,
              paddingBlock: 0,
              paddingInline: styleToken.paddingSM,
              flex: `0 0 ${tabWidthStyle}`,
              alignItems: 'center',
              border: `${unit(styleToken.lineWidth)} ${styleToken.lineType} transparent`,
              borderRadius: `${unit(TAB_CORNER_RADIUS)} !important`,
              background: styleToken.colorBgContainer,
              color: styleToken.colorTextTertiary,
              fontSize: styleToken.fontSize,
              lineHeight: styleToken.lineHeight,
              transition: 'none',

              '&:hover, &:focus-visible': {
                borderColor: 'transparent',
                borderRadius: `${unit(TAB_CORNER_RADIUS)} !important`,
                background: styleToken.colorFillTertiary,
                color: styleToken.colorTextSecondary,
              },
            },
            // antd 卡片页签用 borderRadiusLG 写了更高优先级的圆角，悬浮胶囊会跟着主题变。
            [`${antCls}-tabs-card${antCls}-top > ${antCls}-tabs-nav ${antCls}-tabs-tab:not(${antCls}-tabs-tab-active),
            ${antCls}-tabs-card${antCls}-top > div > ${antCls}-tabs-nav ${antCls}-tabs-tab:not(${antCls}-tabs-tab-active),
            ${antCls}-tabs-card${antCls}-bottom > ${antCls}-tabs-nav ${antCls}-tabs-tab:not(${antCls}-tabs-tab-active),
            ${antCls}-tabs-card${antCls}-bottom > div > ${antCls}-tabs-nav ${antCls}-tabs-tab:not(${antCls}-tabs-tab-active)`]: {
              borderRadius: `${unit(TAB_CORNER_RADIUS)} !important`,

              '&:hover, &:focus-visible': {
                borderRadius: `${unit(TAB_CORNER_RADIUS)} !important`,
              },
            },
            [`${antCls}-tabs-tab-btn`]: {
              display: 'flex',
              minWidth: 0,
              height: '100%',
              flex: '1 1 auto',
              alignItems: 'center',
              overflow: 'hidden',
              color: 'inherit',
              lineHeight: styleToken.lineHeight,
              transition: 'none',

              '&:active, &:focus:not(:focus-visible)': {
                color: 'inherit',
              },
            },
            [`${antCls}-tabs-tab-active`]: {
              zIndex: 1,
              height: headerIdleTabHeightStyle,
              minHeight: headerIdleTabHeightStyle,
              margin: 0,
              borderColor: 'transparent',
              borderBlockEndColor: `${styleToken.colorBgLayout} !important`,
              borderRadius: `${tabCurveSizeStyle} ${tabCurveSizeStyle} 0 0 !important`,
              background: styleToken.colorBgLayout,
              color: styleToken.colorText,

              '&:hover, &:focus-visible': {
                borderColor: 'transparent',
                borderRadius: `${tabCurveSizeStyle} ${tabCurveSizeStyle} 0 0 !important`,
                background: styleToken.colorBgLayout,
                color: styleToken.colorText,
              },
            },
            [`${antCls}-tabs-tab-active ${antCls}-tabs-tab-btn`]: {
              color: styleToken.colorText,
              textShadow: 'none',
            },
            [`${antCls}-tabs-tab-remove, ${antCls}-tabs-tab:hover ${antCls}-tabs-tab-remove, ${antCls}-tabs-tab-active ${antCls}-tabs-tab-remove`]: {
              display: 'inline-flex',
              width: styleToken.fontSize,
              minWidth: styleToken.fontSize,
              height: styleToken.fontSize,
              flexShrink: 0,
              alignItems: 'center',
              justifyContent: 'center',
              marginInlineStart: styleToken.marginXXS,
              borderRadius: styleToken.borderRadiusXS,
              color: styleToken.colorTextQuaternary,
              lineHeight: unit(styleToken.fontSize),
              opacity: 1,
              transition: `background ${styleToken.motionDurationFast} ${styleToken.motionEaseInOut}, color ${styleToken.motionDurationFast} ${styleToken.motionEaseInOut}`,
            },
            [`${antCls}-tabs-tab-remove:hover, ${antCls}-tabs-tab:hover ${antCls}-tabs-tab-remove:hover, ${antCls}-tabs-tab-active ${antCls}-tabs-tab-remove:hover, ${antCls}-tabs-tab-remove:active, ${antCls}-tabs-tab-remove:focus-visible`]: {
              background: 'transparent',
              color: styleToken.colorText,
            },
            // 写在普通关闭色后面，悬停才不会把禁用图标点亮。
            // 不能用 pointer-events:none：点击会穿透到页签，变成切换页面。
            [`${componentCls}-tabs-close-disabled${antCls}-tabs ${antCls}-tabs-tab-remove,
            ${componentCls}-tabs-close-disabled${antCls}-tabs ${antCls}-tabs-tab:hover ${antCls}-tabs-tab-remove,
            ${componentCls}-tabs-close-disabled${antCls}-tabs ${antCls}-tabs-tab-active ${antCls}-tabs-tab-remove,
            ${componentCls}-tabs-close-disabled${antCls}-tabs ${antCls}-tabs-tab-remove:hover,
            ${componentCls}-tabs-close-disabled${antCls}-tabs ${antCls}-tabs-tab:hover ${antCls}-tabs-tab-remove:hover,
            ${componentCls}-tabs-close-disabled${antCls}-tabs ${antCls}-tabs-tab-active ${antCls}-tabs-tab-remove:hover,
            ${componentCls}-tabs-close-disabled${antCls}-tabs ${antCls}-tabs-tab-remove:active,
            ${componentCls}-tabs-close-disabled${antCls}-tabs ${antCls}-tabs-tab-remove:focus-visible`]: {
              background: 'transparent',
              color: styleToken.colorTextDisabled,
              cursor: 'not-allowed',
            },
            [`${antCls}-tabs-content-holder`]: { display: 'none' },
          },

          [`${componentCls}-tab-node`]: {
            position: 'relative',
            display: 'flex',
            width: tabWidthStyle,
            minWidth: tabWidthStyle,
            maxWidth: tabWidthStyle,
            height: '100%',
            flex: `0 0 ${tabWidthStyle}`,
            alignItems: 'flex-end',
            overflow: 'hidden',
            transition: `opacity ${styleToken.motionDurationFast} ${styleToken.motionEaseOut}`,
          },
          [`${componentCls}-tab-node-dragging`]: {
            zIndex: styleToken.zIndexPopupBase,
            overflow: 'visible',
            [`${antCls}-tabs-tab`]: {
              borderColor: styleToken.colorBorder,
              boxShadow: 'none',
            },
          },
          [`${componentCls}-tab-node-active`]: {
            zIndex: 1,
            height: headerTabHeightStyle,
            alignSelf: 'flex-end',
            alignItems: 'flex-start',
            overflow: 'visible',
            borderRadius: `${tabCurveSizeStyle} ${tabCurveSizeStyle} 0 0`,
            background: styleToken.colorBgLayout,

            '&::before, &::after': {
              position: 'absolute',
              insetBlockEnd: 0,
              width: tabCurveSizeStyle,
              height: tabCurveSizeStyle,
              content: '""',
              pointerEvents: 'none',
            },
            '&::before': {
              insetInlineStart: tabCurveOffset,
              background: `radial-gradient(circle at ${tabAdjacentCurveStartCenter} 0, transparent ${tabCurveSizeStyle}, ${styleToken.colorBgLayout} ${tabCurveSizeStyle})`,
            },
            '&::after': {
              insetInlineEnd: tabCurveOffset,
              background: `radial-gradient(circle at ${tabAdjacentCurveEndCenter} 0, transparent ${tabCurveSizeStyle}, ${styleToken.colorBgLayout} ${tabCurveSizeStyle})`,
            },
          },
          [`${componentCls}-tab-node-dropping`]: { opacity: 0.72 },
          [`${componentCls}-tab-split`]: {
            position: 'relative',
            width: tabSplitWidth,
            height: headerIdleTabHeightStyle,
            marginBlock: styleToken.marginXXS,
            flexShrink: 0,
            alignSelf: 'flex-end',
            transition: `opacity ${styleToken.motionDurationFast} ${styleToken.motionEaseOut}`,

            '&::before': {
              position: 'absolute',
              insetBlockStart: '50%',
              insetInline: 0,
              width: styleToken.lineWidth,
              height: tabSplitHeightStyle,
              marginInline: 'auto',
              background: styleToken.colorBorderSecondary,
              content: '""',
              transform: 'translateY(-50%)',
            },
          },
          [`${componentCls}-tab-split-hidden, ${componentCls}-tab-node:hover + ${componentCls}-tab-split, ${componentCls}-tab-split:has(+ ${componentCls}-tab-node:hover)`]: {
            opacity: 0,
          },
          [`${componentCls}-tab-label-wrap`]: {
            display: 'flex',
            maxWidth: '100%',
            minWidth: 0,
            flex: 1,
            alignItems: 'center',
            overflow: 'visible',
          },
          [`${componentCls}-tab-label`]: {
            position: 'relative',
            display: 'block',
            minWidth: 0,
            flex: 1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            marginInlineStart: unfixedLabelOffset,
            userSelect: 'none',
            transition: `margin-inline-start ${styleToken.motionDurationMid} ${styleToken.motionEaseOut}`,
          },
          [`${antCls}-tabs-tab:hover ${componentCls}-tab-label`]: {
            marginInlineStart: 0,
            transitionDelay: tabPinRevealDelay,
          },
          [`${componentCls}-fixed-icon:focus-visible + ${componentCls}-tab-label`]: {
            marginInlineStart: 0,
          },
          [`${componentCls}-tab-label-fixed`]: { marginInlineStart: 0 },
          [`${componentCls}-fixed-icon`]: {
            display: 'inline-flex',
            width: fixedIconWidth,
            minWidth: fixedIconWidth,
            height: styleToken.fontSize,
            marginInlineEnd: fixedIconTextMargin,
            flexShrink: 0,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'visible',
            padding: 0,
            border: 0,
            background: 'transparent',
            color: styleToken.colorTextQuaternary,
            fontSize: fixedIconWidth,
            cursor: 'pointer',
            opacity: 0,
            transform: 'rotate(0deg)',
            transition: `opacity ${styleToken.motionDurationMid} ${styleToken.motionEaseOut}, color ${styleToken.motionDurationFast} ${styleToken.motionEaseInOut}, transform ${styleToken.motionDurationMid} ${styleToken.motionEaseOut}`,

            '&:hover, &:focus-visible': { color: styleToken.colorTextSecondary },
          },
          [`${antCls}-tabs-tab:hover ${componentCls}-fixed-icon-unfixed`]: {
            opacity: 1,
            // opacity、color、transform 三条过渡里只延迟透明度，图标变色仍立即发生。
            transitionDelay: `${tabPinRevealDelay}, 0s, 0s`,
          },
          [`${componentCls}-fixed-icon-unfixed:focus-visible`]: {
            opacity: 1,
          },
          [`${componentCls}-fixed-icon-active`]: {
            color: styleToken.colorTextTertiary,
            opacity: 1,
            transform: 'rotate(-45deg)',
          },
          [`${componentCls}-collection-trigger`]: {
            marginInlineStart: 0,
            color: styleToken.colorTextTertiary,

            [`&:hover, &:focus-visible, &${antCls}-dropdown-open`]: {
              color: styleToken.colorTextSecondary,
            },
          },
          [`${componentCls}-header-extra`]: {
            display: 'flex',
            marginInlineStart: styleToken.marginLG,
            flex: '0 0 auto',
            alignItems: 'center',
            gap: styleToken.marginXXS,
            color: styleToken.colorTextTertiary,
          },
          [`${componentCls}-content, ${componentCls}-pages, ${componentCls}-page-body`]: {
            background: styleToken.colorBgLayout,
          },
          [`${componentCls}-breadcrumb`]: {
            position: 'sticky',
            insetBlockStart: 0,
            zIndex: 1,
            display: 'flex',
            minHeight: styleToken.controlHeight,
            flex: '0 0 auto',
            boxSizing: 'border-box',
            alignItems: 'center',
            paddingBlock: styleToken.paddingXXS,
            paddingInline: styleToken.paddingSM,
            background: styleToken.colorBgLayout,
            fontSize: styleToken.fontSize,

            [`${antCls}-breadcrumb`]: {
              fontSize: styleToken.fontSize,
            },
            [`${antCls}-breadcrumb-separator`]: {
              marginInline: styleToken.marginXXS,
            },
          },
          [`${componentCls}-breadcrumb-label`]: {
            marginInlineEnd: styleToken.marginXXS,
            color: styleToken.colorTextTertiary,
            fontSize: styleToken.fontSize,
            whiteSpace: 'nowrap',
          },
          [`${componentCls}-breadcrumb-item-title`]: {
            display: 'inline-flex',
            alignItems: 'center',
            lineHeight: styleToken.lineHeight,
            verticalAlign: 'top',
          },
          [`${componentCls}-breadcrumb-icon`]: { marginInlineEnd: styleToken.marginXXS },
          [`${componentCls}-breadcrumb-item-clickable`]: {
            cursor: 'pointer',
            '&:hover': { background: 'transparent', textDecoration: 'underline' },
          },
          [`${componentCls}-page-body`]: {
            position: 'relative',
            boxSizing: 'border-box',
            overflow: 'auto',
          },
          [`${componentCls}-exception-page`]: {
            display: 'flex',
            minHeight: '100%',
            boxSizing: 'border-box',
            alignItems: 'center',
            justifyContent: 'center',
            padding: styleToken.paddingSM,
          },
        },

        [`.${prefixCls}-tab-context-menu`]: {
          [`${antCls}-dropdown-menu`]: {
            minWidth: unit(alignToGrid(
              token.fontSize * 6 + token.paddingSM * 2 + token.paddingXS,
            )),
          },
        },

        [`.${prefixCls}-tabs-dropdown`]: {
          [`${antCls}-tabs-dropdown-menu-item > span`]: {
            minWidth: 0,
            overflow: 'hidden',
          },
          [`${componentCls}-tab-label-wrap`]: {
            width: '100%',
            minWidth: 0,
          },
          [`${componentCls}-tab-label`]: {
            position: 'static',
            display: 'block',
            minWidth: 0,
            flex: 1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            marginInlineStart: unfixedLabelOffset,
            userSelect: 'none',
            transition: `margin-inline-start ${styleToken.motionDurationMid} ${styleToken.motionEaseOut}`,
          },
          [`${antCls}-tabs-dropdown-menu-item:hover ${componentCls}-tab-label`]: {
            marginInlineStart: 0,
            transitionDelay: tabPinRevealDelay,
          },
          [`${componentCls}-fixed-icon:focus-visible + ${componentCls}-tab-label`]: {
            marginInlineStart: 0,
          },
          [`${componentCls}-tab-label-fixed`]: { marginInlineStart: 0 },
          [`${componentCls}-fixed-icon`]: {
            display: 'inline-flex',
            width: fixedIconWidth,
            minWidth: fixedIconWidth,
            height: styleToken.fontSize,
            marginInlineEnd: fixedIconTextMargin,
            flexShrink: 0,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
            border: 0,
            background: 'transparent',
            color: styleToken.colorTextQuaternary,
            fontSize: fixedIconWidth,
            cursor: 'pointer',
            opacity: 0,
            transform: 'rotate(0deg)',
            transition: `opacity ${styleToken.motionDurationMid} ${styleToken.motionEaseOut}, color ${styleToken.motionDurationFast} ${styleToken.motionEaseInOut}, transform ${styleToken.motionDurationMid} ${styleToken.motionEaseOut}`,

            '&:hover, &:focus-visible': { color: styleToken.colorTextSecondary },
          },
          [`${antCls}-tabs-dropdown-menu-item:hover ${componentCls}-fixed-icon-unfixed`]: {
            opacity: 1,
            transitionDelay: `${tabPinRevealDelay}, 0s, 0s`,
          },
          [`${componentCls}-fixed-icon-unfixed:focus-visible`]: {
            opacity: 1,
          },
          [`${componentCls}-fixed-icon-active`]: {
            color: styleToken.colorTextTertiary,
            opacity: 1,
            transform: 'rotate(-45deg)',
          },
          [`${antCls}-tabs-dropdown-menu-item-remove`]: {
            display: 'inline-flex',
            width: styleToken.fontSize,
            height: styleToken.fontSize,
            alignItems: 'center',
            justifyContent: 'center',
            marginInlineStart: styleToken.marginXXS,
            padding: 0,
            borderRadius: styleToken.borderRadiusXS,
            color: styleToken.colorTextQuaternary,
            lineHeight: unit(styleToken.fontSize),

            '&:hover, &:focus-visible': {
              color: styleToken.colorText,
            },
          },
          [`&.${prefixCls}-tabs-close-disabled ${antCls}-tabs-dropdown-menu-item-remove,
          &.${prefixCls}-tabs-close-disabled ${antCls}-tabs-dropdown-menu-item-remove:hover,
          &.${prefixCls}-tabs-close-disabled ${antCls}-tabs-dropdown-menu-item-remove:active,
          &.${prefixCls}-tabs-close-disabled ${antCls}-tabs-dropdown-menu-item-remove:focus-visible`]: {
            background: 'transparent',
            color: styleToken.colorTextDisabled,
            cursor: 'not-allowed',
          },
        },

        [`.${prefixCls}-menu-drawer`]: {
          [`${antCls}-drawer-section`]: {
            borderInlineEnd: `${unit(styleToken.lineWidth)} ${styleToken.lineType} ${styleToken.colorBorderSecondary}`,
            background: styleToken.colorBgElevated,
            boxShadow: surfaceShadow,
          },
          [`.${prefixCls}-menu-columns`]: {
            display: 'inline-block',
            height: '100%',
            columnWidth: drawerColumnWidth,
            columnGap: 0,
            columnFill: 'auto',
            background: styleToken.colorBgElevated,
          },
          [`.${prefixCls}-menu-group, .${prefixCls}-menu-entry`]: {
            width: drawerColumnWidth,
            boxSizing: 'border-box',
            breakInside: 'avoid',
            WebkitColumnBreakInside: 'avoid',
            paddingInline: styleToken.paddingMD,
            borderInlineEnd: `${unit(styleToken.lineWidth)} ${styleToken.lineType} ${styleToken.colorBorderSecondary}`,
          },
          [`.${prefixCls}-menu-group`]: { paddingBlock: styleToken.paddingSM },
          [`.${prefixCls}-menu-entry`]: { paddingBlock: 0 },
          [`.${prefixCls}-menu-title`]: {
            overflow: 'hidden',
            marginBlockEnd: styleToken.marginSM,
            paddingBlock: styleToken.paddingXS,
            paddingInlineEnd: styleToken.paddingSM,
            borderBlockEnd: `${unit(styleToken.lineWidth)} ${styleToken.lineType} ${styleToken.colorBorderSecondary}`,
            color: styleToken.colorTextTertiary,
            fontSize: styleToken.fontSizeSM,
            fontWeight: styleToken.fontWeightStrong,
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          },
          [`.${prefixCls}-menu`]: {
            position: 'relative',
            overflow: 'hidden',
            borderRadius: styleToken.borderRadiusSM,
            color: styleToken.colorTextSecondary,
            transition: `background ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}, color ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}`,

            '&:hover': {
              background: styleToken.colorFillTertiary,
              color: styleToken.colorText,
            },
          },
          [`.${prefixCls}-menu-row`]: {
            display: 'flex',
            alignItems: 'center',
            paddingBlock: styleToken.paddingXXS,
            paddingInlineEnd: styleToken.paddingXS,
          },
          [`.${prefixCls}-menu-main`]: { minWidth: 0, flex: 1 },
          [`.${prefixCls}-menu-direct .${prefixCls}-menu-row`]: {
            paddingInlineStart: `var(--${prefixCls}-menu-indent)`,
          },
          [`.${prefixCls}-menu-active`]: {
            position: 'relative',
            background: styleToken.colorPrimaryBg,
            color: styleToken.colorPrimaryText,

            '&:hover': {
              background: styleToken.colorPrimaryBg,
              color: styleToken.colorPrimaryText,
            },
            '&::before': {
              position: 'absolute',
              insetBlockStart: '50%',
              insetInlineStart: 0,
              width: styleToken.lineWidthBold,
              height: '100%',
              background: styleToken.colorPrimary,
              borderStartEndRadius: styleToken.borderRadiusXS,
              borderEndEndRadius: styleToken.borderRadiusXS,
              content: '""',
              transform: 'translateY(-50%)',
            },
          },
          [`.${prefixCls}-menu-button`]: {
            display: 'flex',
            width: '100%',
            minWidth: 0,
            minHeight: styleToken.controlHeight,
            boxSizing: 'border-box',
            alignItems: 'center',
            justifyContent: 'flex-start',
            gap: styleToken.marginXXS,
            padding: 0,
            border: 0,
            background: 'transparent',
            color: 'inherit',
            font: 'inherit',
            textAlign: 'start',
            textDecoration: 'none',
            cursor: 'pointer',

            '&:hover, &:active, &:focus, &:visited': {
              background: 'transparent',
              color: 'inherit',
            },
          },
          [`.${prefixCls}-menu-button-title`]: {
            minWidth: 0,
            flex: 1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          },
          [`.${prefixCls}-menu-tag`]: {
            flexShrink: 0,
            marginInlineStart: styleToken.marginXXS,
          },
          [`.${prefixCls}-menu-favorite`]: {
            display: 'inline-flex',
            width: styleToken.controlHeightXS,
            height: styleToken.controlHeightXS,
            flexShrink: 0,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
            border: 0,
            borderRadius: styleToken.borderRadiusXS,
            background: 'transparent',
            color: styleToken.colorTextTertiary,
            cursor: 'pointer',
            opacity: 1,
            transition: `background ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}, color ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}, opacity ${styleToken.motionDurationMid} ${styleToken.motionEaseOut}`,

            '@media (hover: hover) and (pointer: fine)': { opacity: 0 },
            '&:hover, &:focus-visible': {
              background: styleToken.colorWarningBg,
              color: styleToken.colorWarningTextHover,
            },
          },
          [`.${prefixCls}-menu:hover .${prefixCls}-menu-favorite, .${prefixCls}-menu-favorite-active`]: {
            opacity: 1,
          },
          [`.${prefixCls}-menu-favorite-active`]: {
            color: styleToken.colorWarningText,
            opacity: 1,
          },
        },

        [`.${prefixCls}-collection-panel`]: {
          display: 'flex',
          width: `calc(${unit(styleToken.controlHeightLG)} * 4)`,
          maxHeight: `calc(${unit(styleToken.controlHeightLG)} * 12 + ${unit(styleToken.paddingLG)})`,
          flexDirection: 'column',
          overflow: 'hidden',
          border: `${unit(styleToken.lineWidth)} ${styleToken.lineType} ${styleToken.colorBorderSecondary}`,
          borderRadius: styleToken.borderRadiusLG,
          background: styleToken.colorBgElevated,
          boxShadow: surfaceShadow,
          textAlign: 'start',

          [`.${prefixCls}-collection-header`]: {
            padding: styleToken.paddingSM,
            borderBlockEnd: `${unit(styleToken.lineWidth)} ${styleToken.lineType} ${styleToken.colorBorderSecondary}`,
            color: styleToken.colorText,
            fontWeight: styleToken.fontWeightStrong,
          },
          [`.${prefixCls}-collection-body`]: {
            minHeight: `calc(${unit(styleToken.controlHeightLG)} * 2 + ${unit(styleToken.paddingLG)})`,
            flex: 1,
            overflowY: 'auto',
            padding: styleToken.paddingSM,
            scrollbarWidth: 'thin',
          },
          [`.${prefixCls}-collection-item`]: {
            position: 'relative',
            display: 'flex',
            minWidth: 0,
            alignItems: 'center',
            borderRadius: styleToken.borderRadiusSM,
            color: styleToken.colorTextSecondary,
            transition: `background ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}, color ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}`,

            '&:hover': { background: styleToken.colorFillTertiary, color: styleToken.colorText },
          },
          [`.${prefixCls}-collection-item-active`]: {
            background: styleToken.colorPrimaryBg,
            color: styleToken.colorPrimaryTextActive,
          },
          [`.${prefixCls}-collection-item-main`]: {
            minWidth: 0,
            flex: 1,
            overflow: 'hidden',
            paddingBlock: styleToken.paddingXXS,
            paddingInline: styleToken.paddingXS,
            border: 0,
            background: 'transparent',
            color: 'inherit',
            cursor: 'pointer',
            textAlign: 'start',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          },
          [`.${prefixCls}-collection-remove`]: {
            position: 'absolute',
            insetBlockStart: '50%',
            insetInlineEnd: styleToken.paddingXXS,
            display: 'inline-flex',
            padding: 0,
            border: 0,
            background: 'transparent',
            color: styleToken.colorTextTertiary,
            fontSize: styleToken.fontSizeSM,
            cursor: 'pointer',
            opacity: 0,
            transform: 'translateY(-50%)',
            transition: `opacity ${styleToken.motionDurationFast} ${styleToken.motionEaseOut}, color ${styleToken.motionDurationFast} ${styleToken.motionEaseInOut}`,

            '&:hover, &:focus-visible': {
              color: styleToken.colorErrorTextHover,
              opacity: 1,
            },
          },
          [`.${prefixCls}-collection-item:hover .${prefixCls}-collection-remove, .${prefixCls}-collection-item:focus-within .${prefixCls}-collection-remove`]: {
            opacity: 1,
          },
          [`.${prefixCls}-collection-footer`]: {
            position: 'relative',
            paddingBlock: styleToken.paddingSM,
            color: styleToken.colorTextTertiary,
            fontSize: styleToken.fontSizeSM,
            textAlign: 'center',

            '&::before': {
              position: 'absolute',
              insetBlockStart: 0,
              insetInlineStart: '50%',
              width: `calc(${unit(styleToken.controlHeightLG)} + ${unit(styleToken.paddingLG)})`,
              borderBlockStart: `${unit(styleToken.lineWidth)} ${styleToken.lineType} ${styleToken.colorBorderSecondary}`,
              content: '""',
              transform: 'translateX(-50%)',
            },
          },
          [`.${prefixCls}-collection-footer-icon`]: {
            marginInline: styleToken.marginXXS,
            color: styleToken.colorWarningText,
          },
        },

        [`.${prefixCls}-system-popover`]: {
          [`${antCls}-popover-inner`]: {
            border: `${unit(styleToken.lineWidth)} ${styleToken.lineType} ${styleToken.colorBorderSecondary}`,
            boxShadow: surfaceShadow,
          },
          [`.${prefixCls}-system-list`]: {
            width: `calc(${unit(styleToken.controlHeightLG)} * 5 + ${unit(styleToken.paddingXL)})`,
          },
          [`.${prefixCls}-system-item`]: {
            position: 'relative',
            width: '100%',
            minHeight: styleToken.controlHeight,
            boxSizing: 'border-box',
            padding: styleToken.paddingXXS,
            border: 0,
            borderRadius: styleToken.borderRadiusSM,
            background: 'transparent',
            font: 'inherit',
            cursor: 'pointer',
            transition: `background ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}, color ${styleToken.motionDurationMid} ${styleToken.motionEaseInOut}`,

            '&:hover': {
              background: styleToken.colorFillTertiary,
              color: styleToken.colorPrimaryTextActive,
            },
            '&:disabled': { cursor: 'default' },
          },
          [`.${prefixCls}-system-item-content`]: {
            display: 'flex',
            width: '100%',
            minWidth: 0,
            alignItems: 'center',
            justifyContent: 'flex-start',
            gap: styleToken.marginXS,
            textAlign: 'start',
          },
          [`.${prefixCls}-system-item-active`]: {
            background: styleToken.colorPrimaryBg,
            color: styleToken.colorPrimaryTextActive,

            '&::before': {
              position: 'absolute',
              insetBlockStart: '50%',
              insetInlineStart: 0,
              width: styleToken.lineWidthBold,
              height: '60%',
              background: styleToken.colorPrimary,
              borderStartEndRadius: styleToken.borderRadiusXS,
              borderEndEndRadius: styleToken.borderRadiusXS,
              content: '""',
              transform: 'translateY(-50%)',
            },
          },
          [`.${prefixCls}-system-logo`]: {
            display: 'flex',
            width: styleToken.controlHeightSM,
            height: styleToken.controlHeightSM,
            boxSizing: 'border-box',
            alignItems: 'center',
            justifyContent: 'center',
            padding: styleToken.paddingXXS,
            border: `${unit(styleToken.lineWidth)} ${styleToken.lineType} ${styleToken.colorBorderSecondary}`,
            borderRadius: styleToken.borderRadiusSM,
            background: styleToken.colorBgElevated,

            img: { maxWidth: '100%', maxHeight: '100%' },
          },
        },
      }
    },
  )

  return {
    breadcrumbHeight: token.controlHeight,
    hashId,
    headerHeight,
    siderWidth,
    layoutCSSVariables,
  }
}
