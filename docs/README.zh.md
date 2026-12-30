# dsh-paste-as-file

**[English](../README.md) | 中文**

DeepSeek Harness（DSH）客户端插件：粘贴到会话输入框的纯文本超过阈值后，自动转为 `.txt` 或 `.md` 附件——与网页版 DeepSeek 行为一致。

<p align="center">
  <img src="img/demo-zh.gif" alt="演示：长文本粘贴变成文件卡片，点击可预览和编辑" width="720">
</p>

<p align="center">
  <img src="img/features-zh.png" alt="功能总览" width="880">
</p>

## ✨ 功能

### 1. 超长粘贴自动转附件

粘贴进会话输入框的纯文本达到阈值（默认 **20000 字**，与 DeepSeek 官方网页版一致）时，插件拦截粘贴，把剪贴板文本通过编辑器自身的附件通道打包成附件，不再糊满输入框。

![转换后的卡片](img/card-zh.png)

- 文件名可读：取文本开头几个词 + 时间戳，如 `会议纪要-20261225-164300.txt`
- 转换成功 / 失败在输入框下方显示约 5 秒的轻提示
- 按住 **Shift + 粘贴** 始终插入纯文本原文——插件从不改写你的剪贴板

### 2. 点击卡片即可预览与编辑

DSH 原生文件卡片不可点击（只有图片有预览），本插件为**自己生成的附件**补齐网页版行为：点击输入框上方或消息气泡里的文件卡片，弹出全文预览框（Esc / 点遮罩 / 点 ✕ 关闭）。点「编辑」修改正文，再点「保存」：

- 若卡片仍是输入框中的待发送草稿附件，保存会把编辑后的正文重新上传并替换原附件——发送出去的就是改过的内容
- 已发送消息里的卡片只更新本地预览
- 其他来源的文件不受影响

### 2b. 想要原文时保留原文

按住 **Shift + 粘贴**，插件完全不介入——原文原样进入输入框，可继续编辑后直接发送。

<p align="center">
  <img src="img/escape-zh.gif" alt="Shift+粘贴保留纯文本原文" width="720">
</p>

### 3. 阈值与格式随时调整

打开插件详情页即可修改阈值（1 – 100000000 字）或在 `.txt` / `.md` 之间切换，改动即时生效；输入默认值 20000 即恢复网页版行为。

<p align="center">
  <img src="img/threshold-zh.gif" alt="设置：阈值与格式" width="720">
</p>

### 4. Markdown 渲染切换

预览 `.md` 文件时，预览框标题栏出现「渲染 / 原文」切换。**渲染**按格式化 HTML 展示 Markdown——标题、粗体/斜体、行内代码、围栏代码块、有序/无序列表、引用、表格、分隔线、链接（`javascript:` 链接会被中和）和图片——由内置的零依赖渲染器完成，全部文本先做 HTML 转义再替换，明暗主题都能正常阅读。**原文**（或「编辑」）显示纯文本。选择记忆在 `localStorage`（`paste-as-file.mdRender`），默认渲染视图；编辑模式下隐藏该切换。

### 5. 预览框大小可鼠标调整

拖动预览框右下角的握柄即可用鼠标调整大小——宽高跟随指针（最小 360 × 240），尺寸仅对当前预览生效，下一个文件仍以默认大小打开。

## 📦 安装

插件市场收录合并后：

```powershell
dsh plugin add dsh-paste-as-file
```

或直接从 GitHub 安装：

```powershell
dsh plugin add github:yezhu05/dsh-paste-as-file
```

安装后刷新 Web 界面，打开插件详情页即可调整阈值 / 格式。

## ⚙️ 工作原理

客户端模块在 `document` 上注册捕获阶段的 `paste` 监听。当事件来自会话输入框、携带纯文本、超过阈值（且未按 Shift）时，插件调用 `preventDefault()` 并重新派发一个只带 `File` 的合成 `ClipboardEvent`，让 `@deepseek-ai/dsh-client-ui-conversation` 走自己正常的附件分支（`intakeFiles → addFiles`）。转换出的文本同时写入 `localStorage`（`paste-as-file.previews`，最多 20 条 / 每条 2M 字符），用于点击预览。设置卡片通过 `plugins.bundle.config` 插槽渲染（以包名 `dsh-paste-as-file` 为 key）。设置保存在 `localStorage`（`paste-as-file.threshold` / `paste-as-file.format`）。

无网络访问、无遥测；本地存储仅上述三个 key。

兼容性：`package.json` 声明 `engines.dsh`（`>=0.3.0-rc.5`），同时覆盖 DSH 0.3.0-rc.5 与 0.4.0-rc.1。0.3.0-rc.5 上已实机测试（粘贴转换、删除卡片、再次粘贴，全部通过）；0.4.0-rc.1 上已对照源码核对插槽与会话服务调用，新增的 Markdown 渲染与预览框调整大小尚未在运行中的应用里实测。

## 🗂 文件结构

| 文件 | 作用 |
| --- | --- |
| `package.json` | 清单：`dsh.bundle.patch` + `dsh.client` 注入声明 |
| `cordis.patch.yml` | 向 cordis 注册 `paste-as-file` 插件 |
| `index.js` | 宿主侧占位（全部逻辑在客户端模块） |
| `client.js` | 粘贴钩子 + 设置卡片 + 轻提示 + 文件卡片预览与编辑 |
| `locale/en.json` `locale/zh.json` | 插件标题与描述（英文/中文） |
| `icon.svg` | 插件图标 |
| `tools/gen_readme_art.py` | README 图片 / GIF 生成脚本（Pillow） |

## 📋 版本

本仓库采用单一版本线，以下功能均包含在 **1.0.0** 中。

- **1.0.0** — 统一发布：超长粘贴自动转 `.txt`/`.md` 附件（默认阈值 20000 字，对齐网页版）、阈值与格式在插件详情页随时可调、可读文件名、Shift+粘贴纯文本逃逸、点击预览、正文编辑（草稿附件保存后重新上传替换，已发送卡片只更新本地预览）；适配 DSH 0.3.0-rc.5（`engines.dsh`）。
- **1.1.0** — 适配 DSH 0.4.0-rc.1（`engines.dsh >=0.4.0-rc.1`；对本插件无破坏性 API 变更）。新增：`.md` 预览的 Markdown 渲染/原文切换（零依赖防 XSS 渲染器，偏好可记忆）、预览框右下角握柄拖拽调整大小（最小 360 × 240）。
- **1.2.0** — `engines.dsh` 放宽为 `>=0.3.0-rc.5`，同一版本同时覆盖 DSH 0.3.0-rc.5（已实测）与 0.4.0-rc.1（已核对源码）。无代码改动。

## 📄 许可证

[MIT](../LICENSE)
