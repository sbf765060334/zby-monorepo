---
"@zby/pro": patch
---

- components/pro-view-management/adapters.ts：IndexedDB 开库、排队和 SSR 降级改为调用 @zby/toolkit，视图库名和 load/update 契约保持不变
- components/pro-layout/locale/useLocalePreference.ts：语言偏好改为通过 toolkit 读写，继续按裸字符串保存
- components/pro-layout/theme/useThemePreference.ts：主题偏好改为通过 toolkit 读写，继续兼容旧版裸字符串并保存原 JSON 结构
- components/pro-layout/theme/useThemeSeedPreference.ts：主题种子改为通过 toolkit 读写，继续保存原 JSON 和 nested config
- components/pro-layout/search/RouteSearch.tsx：最近搜索改为通过 toolkit 读写，继续保存原 JSON 字符串数组
- package.json：增加 @zby/toolkit 依赖，移除直接依赖 idb-keyval
- tsdown.config.ts：将 @zby/toolkit 列为外部依赖，避免打进包内
