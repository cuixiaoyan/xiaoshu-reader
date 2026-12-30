<p align="center">
  <img src="assets/logo.png" width="112" alt="小红薯项目图标，一只正在看书的小猫">
</p>

# 小红薯

小红薯把小红书放进一个可贴边收起的桌面小窗。移到屏幕边缘展开，翻几条笔记、看一段视频，移开鼠标就收回到小猫图标。

[下载安装](#下载与安装) · [使用说明](#使用小窗) · [开发与测试](desktop/README.md)

## macOS 界面预览

| 图文推荐 | 视频搜索 | 设置与账号 |
| :---: | :---: | :---: |
| <img src="assets/screenshots/mac-feed.jpg" width="256" alt="浅色图文列表，每页五条笔记"> | <img src="assets/screenshots/mac-search.jpg" width="256" alt="深色模式搜索日落，展示视频结果"> | <img src="assets/screenshots/mac-settings.jpg" width="256" alt="设置快捷键、收起延迟和切换两个账号"> |

演示图使用当前分支的界面代码在 WebKit 中离线渲染，笔记、插图和昵称均为示例。实际毛玻璃颜色随桌面背景变化。

## 下载与安装

下面是 **v0.1.1** 的安装包。上方演示的是 `main` 分支开发版，新版界面、搜索和多账号等改动尚未打包发布。想体验当前版本，可按[源码构建说明](desktop/README.md#macos-apple-silicon)在 Mac 上运行。

| 系统 | 下载 | 安装方法 |
| --- | --- | --- |
| Windows 11（x64） | [下载 EXE 安装器](https://github.com/cuixiaoyan/xiaoshu-reader/releases/download/v0.1.1/XiaoshuReader-0.1.1-windows-x64-setup.exe) | 退出旧版小窗后运行安装器，再从桌面的「小红书小窗（安装版）」打开。 |
| macOS 14 及以上（Apple Silicon） | [下载 Mac 试装包](https://github.com/cuixiaoyan/xiaoshu-reader/releases/download/v0.1.1/XiaoshuReader-0.1.1-macos-arm64.zip) | 解压 ZIP，把 `.app` 拖到「应用程序」。此版本采用 ad-hoc 签名，尚未通过 Apple 公证。 |

[查看所有版本](https://github.com/cuixiaoyan/xiaoshu-reader/releases)

## 使用小窗

首次打开按网页提示扫码登录。拖动顶部点阵，把小窗吸附到屏幕左侧、右侧或顶部。点图钉可以保持展开。

### macOS 开发版

- **发现与搜索**　顶部切换图文和视频。点放大镜输入关键词，按回车搜索。切换分类会按原词重新搜索，清空后回到推荐。
- **翻页与返回**　列表每页最多五条。滚到边缘继续滚动，或用触控板横滑翻页。打开笔记后按 `Esc` 返回原页。
- **图片与链接**　双击预览图片或点「长图」按宽度滚读。右键点图片可复制、保存或操作笔记链接。封面可能是缩略图。
- **切换账号**　点齿轮，在「我的账号」里点「＋ 添加」，扫码后点昵称即可切换。退出登录会清除该账号的本地登录数据，点「−」还会移除账号位置。
- **后台休眠**　推荐第一页收起满 60 秒后，满足条件时释放阅读网页，再次展开会重新加载。搜索、详情、翻页和未发送的文字会阻止回收。

| 快捷键 | 操作 |
| --- | --- |
| `Control + Option + X` | 隐藏整个小窗和小猫，再按恢复。可在设置中更改 |
| `⌘ F` / `⌘ R` | 搜索 / 刷新 |
| `←` / `→` | 列表翻页，视频后退或前进 5 秒 |
| `空格` / `M` | 暂停或继续播放 / 切换静音 |
| `↑` / `↓` | 调节视频音量 |

### Windows 版

使用 PowerShell 和 WebView2。拖动左下角调整窗口大小，点齿轮可还原最小窗口或切换登录账号。

<details>
<summary>查看 Windows 界面示例</summary>

| 浅色图文列表 | 深色设置 | 浅色长图滚读 |
| --- | --- | --- |
| <img src="assets/screenshots/feed.png" width="240" alt="浅色图文列表，窗口无边框，每页五条"> | <img src="assets/screenshots/settings.png" width="240" alt="深色设置菜单，包含快捷键、收起延迟和还原最小窗口"> | <img src="assets/screenshots/long-image.png" width="240" alt="浅色图片查看器，长图按宽度展开"> |

</details>

<details>
<summary>源码运行、项目结构与 Windows 内存实测</summary>

## 从源码运行 Windows 版

1. 克隆仓库后，在项目目录打开 Windows PowerShell。
2. 执行 `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Setup-WebView2.ps1`，恢复项目所用的 WebView2 SDK 文件。电脑还需安装 WebView2 Runtime。
3. 双击 [Launch.cmd](Launch.cmd)。

如果命令行连不上 NuGet，可以在浏览器下载官方 SDK，再给上面的命令追加 `-PackagePath .\microsoft.web.webview2.1.0.2903.40.nupkg`。脚本会校验安装包的 SHA-256。 [NuGet 官方下载页](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40)

## Windows 历史内存测量

Windows 小窗使用本机的 WebView2 Runtime，网页登录资料与网页缓存另存于本机。

一次 Windows 11 x64 实测使用独立的新浏览器资料打开真实发现页，本批加载 31 条，未播放视频。下表为 PowerShell 主进程及其 WebView2 子进程的私有工作集之和，表示当时常驻物理内存。

| 状态 | 私有工作集 |
| --- | ---: |
| 展开图文列表 | 约 519–521 MiB |
| 收起 3 秒 | 约 505 MiB |
| 收起 35–45 秒，网页已挂起 | 约 342–361 MiB |
| 重新展开 2.5 秒 | 约 404 MiB |

展开时主进程本身约 87–88 MiB。总占用随网页内容、浏览时长和 WebView2 版本变化。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| [Launch.cmd](Launch.cmd)、[StartPanel.js](StartPanel.js)、[Setup-WebView2.ps1](Setup-WebView2.ps1) | Windows 源码启动、安装版隐藏启动和 WebView2 SDK 准备脚本 |
| [Panel.ps1](Panel.ps1) | Windows 小窗、贴边收起、设置、快捷键和网页休眠 |
| [Feed.js](Feed.js) | 两个桌面版本共享的列表、翻页、筛选和图片阅读逻辑 |
| [desktop/](desktop/) | Tauri 跨平台窗口、工具栏和安装包配置 |

Windows 安装器使用 PowerShell + WebView2 小窗，Mac 试装包使用 Tauri。 [双端打包说明](desktop/README.md)

</details>

小红薯是独立项目，与小红书官方无隶属关系。
