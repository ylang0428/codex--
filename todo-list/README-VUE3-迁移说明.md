# Vue 3 迁移说明（差异版）

> 原 `README.md` 保持不变。本文件用于记录框架迁移差异，便于逐项核对；Markdown 本身不支持 Word 式“修订/追踪更改”。

## 工程差异

```diff
- Next.js 16 + React 19 + Vinext
+ Vue 3 + TypeScript + Vite

- React Hooks（useState/useEffect/useMemo）
+ Vue Composition API（ref/computed/watch/onMounted）

- Next.js App Router 页面与动态 Metadata
+ Vue 单页入口与 index.html 静态 Metadata

- Vinext Worker 服务端渲染入口
+ Cloudflare 静态资源 Worker 与 SPA 回退
```

## 保持不变

- 页面布局、中文文案、桌面端和移动端响应式样式。
- 任务新增、编辑、完成、恢复、删除、搜索和筛选。
- 浏览器本地存储键 `qingdan-tasks-v1` 及任务字段格式。
- `.openai/hosting.json`、Sites 打包元数据、现有图标和社交分享图片。
- `examples/d1` 仅作为未启用示例保留。

## 本地命令

```text
npm install
npm run dev
npm run lint
npm test
```
