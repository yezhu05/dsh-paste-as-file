# dsh-paste-as-file

网页版 DeepSeek 风格的 DSH 客户端插件：粘贴到会话输入框的纯文本超过阈值后，自动转为附件（`.txt` 或 `.md`），不再糊满输入框。

## 功能

- **自动转附件**：粘贴文本 ≥ 阈值（默认 **20000 字**，与网页版 DeepSeek 官方行为一致）时，拦截粘贴并把剪贴板文本打包成附件，走编辑器自身的附件通道。
- **文件名可读**：附件名取自文本开头的几个词 + 时间戳，一眼可辨（如 `会议纪要-20261222-204300.txt`）。
- **格式可切换**：在插件详情页的设置卡片中选择 `.txt` 或 `.md`。
- **阈值可调整**：在设置卡片中直接输入新阈值（1 – 100000000 字），即时生效；恢复默认只需清空存储或输入 20000。
- **纯文本逃逸**：按住 **Shift + 粘贴**（或再次普通粘贴）始终插入纯文本原文——插件从不改写剪贴板。
- **轻提示**：转换成功/失败在输入框下方显示约 5 秒。
- **点击预览**：DSH 原生的文件卡片本身不可点击（图片才有预览），本插件为**自己生成的附件**补齐了网页版行为——点击输入框上方或消息气泡里的文件卡片，弹出全文预览框（Esc / 点遮罩 / 点 ✕ 关闭）。其他来源的文件不受影响。

## 安装

```powershell
plugin_manager install_bundle F:\DeepSeek Harness\dsh-paste-as-file
```

装完刷新 Web GUI 页面，在「插件」页找到「长文本粘贴转附件」进入详情页调整阈值与格式。

## 原理

客户端模块在文档捕获阶段挂 `paste` 监听器；命中「会话输入框 + 纯文本 + 超阈值」时，用 `DataTransfer` 合成一个只带 `File` 的 `ClipboardEvent` 重新派发，让 `@deepseek-ai/dsh-client-ui-conversation` 编辑器的文件分支（`intakeFiles → addFiles`）自然完成附件入库。转换文本同时存入 `localStorage`（`paste-as-file.previews`，最多 20 条 / 每条 200 万字），供点击预览使用。设置卡片通过 `plugins.bundle.config` 插槽（以包名 `dsh-paste-as-file` 为 key，与官方 voice-input bundle 同一契约）渲染在插件详情页。设置存于 `localStorage`（`paste-as-file.threshold` / `paste-as-file.format`）。

## 目录

| 文件 | 作用 |
| --- | --- |
| `package.json` | 清单：`dsh.bundle.patch` + `dsh.client` 注入声明 |
| `cordis.patch.yml` | 向 cordis 注册 `paste-as-file` 插件项 |
| `index.js` | 宿主侧空实现（逻辑全在客户端） |
| `client.js` | 粘贴钩子 + 插件详情页设置卡片 + 输入框轻提示 + 文件卡片点击预览 |
| `locale/en.json` `locale/zh.json` | 插件名与描述（中英） |
| `icon.svg` | 插件图标 |

## 版本

- **2.0.0** — 默认阈值对齐官方网页版（20000 字）；设置从输入框插件条移到插件详情页；附件名改为文本开头几个词 + 时间戳。
- **2.2.0** — 修复点击文件卡片预览不弹出：预览监听器不再被误加入预览状态广播集合（曾被无参调用抛错）；预览层改经 `useDocumentPortal` 挂到 `document.body`，避免被输入框的层叠上下文裁剪。
- **2.1.0** — 新增点击文件卡片弹出全文预览（DSH 原生文件卡片不可点击）。
- **1.0.0** — 初始版本，阈值默认 1000 字，设置在输入框插件条。
