---
"@zby/pro": major
---

- components/pro-table/table-actions/ProTableActions.tsx：常态和 loading 共用图标槽位与宽度预算，图标展示时只压缩列内文案；分离按钮点击区域与列宽，修复链接确认前跳转及菜单确认项失效后无法收起的问题，统一操作控件的 border-box 盒模型。
- components/pro-table/table-actions/measurement.ts：新增操作尺寸测量，统一采用包含图标、间距和文案的 4em 最小列宽，计入显式最小宽度、图标外框、语义样式及链接尺寸，并响应字体和异步图片变化。此行为替代原有 3em 文字阈值及短文案豁免，窄容器可能更早收纳操作；需要保持旧版外露数量时，应增大操作区宽度或调整布局。未移除或改名公开 API。
- components/pro-table/table-actions/layout.ts：按列合并自然宽度预算，保持 loading 切换前后的网格轨道和相邻操作位置稳定。
- components/pro-table/style/index.ts：集中注册操作栏、固定图标槽位、文字省略和字体测量样式，支持操作栏脱离表格单独使用。
- components/pro-table/table-actions/README.md：说明统一最小列宽、loading 空间回收、语义样式、链接确认和盒模型规则，并链接浏览器回归说明。
- components/pro-table/table-actions/__tests__/ProTableActions.test.tsx：补充 loading 布局、交互区域、样式优先级、尺寸变化与确认后链接跳转的回归覆盖。
- components/pro-table/table-actions/__tests__/measurement.test.ts：覆盖最小列宽、显式宽度、图标外框、语义内容盒模型和浏览器尺寸解析。
- components/pro-table/table-actions/__tests__/layout.test.ts：验证自然列宽聚合与统一最小列宽下的收纳、恢复行为。
