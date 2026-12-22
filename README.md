# paste-as-file

网页版 DeepSeek 风格的 DSH 客户端插件：粘贴到会话输入框的纯文本超过阈值后，自动转为附件（`.txt` 或 `.md`），不再糊满输入框。

## 功能

- **自动转附件**：粘贴文本 ≥ 阈值（默认 **1000 字**，与网页版 DeepSeek 一致）时，拦截粘贴并把剪贴板文本打包成 `pasted-YYYYMMDD-HHMMSS.txt` 附件，走编辑器自身的附件通道。
- **格式可切换**：在输入框下方的插件条中选择 `.txt` 或 `.md`。
- **阈值可调整**：在插件条中直接输入新的阈值（1 – 100000000 字），即时生效。
- **纯文本逃逸**：按住 **Shift + 粘贴**（或再次普通粘贴）始终插入纯文本原文——插件从不改写剪贴板。
- **轻提示**：转换成功/失败在插件条右侧显示约 5 秒。

## 安装

```powershell
plugin_manager install_bundle F:\DeepSeek Harness\dsh-paste-as-file
```

## 原理

客户端模块在文档捕获阶段挂 `paste` 监听器；命中「会话输入框 + 纯文本 + 超阈值」时，用 `DataTransfer` 合成一个只带 `File` 的 `ClipboardEvent` 重新派发，让 `@deepseek-ai/dsh-client-ui-conversation` 编辑器的文件分支（`intakeFiles → addFiles`）自然完成附件入库。设置存于 `localStorage`（`paste-as-file.threshold` / `paste-as-file.format`）。

## 目录

| 文件 | 作用 |
| --- | --- |
| `package.json` | 清单：`dsh.bundle.patch` + `dsh.client` 注入声明 |
| `cordis.patch.yml` | 向 cordis 注册 `paste-as-file` 插件项 |
| `index.js` | 宿主侧空实现（逻辑全在客户端） |
| `client.js` | 粘贴钩子 + 插件条设置 UI |
| `locale/en.json` `locale/zh.json` | 插件名与描述（中英） |
| `icon.svg` | 插件图标 |
