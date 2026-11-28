<p align="center">
  <img src="assets/logo.png" width="112" alt="小红薯项目图标，一只正在看书的小猫">
</p>

# 小红薯

小红薯是一款简洁的小红书桌面阅读器，支持 **Windows 和 macOS**。用一个可贴边收起的小窗刷图文、看视频、读长图。

## 下载与安装

| 系统 | 下载 | 安装方法 |
| --- | --- | --- |
| Windows 11（x64） | [下载 EXE 安装器](https://github.com/cuixiaoyan/xiaoshu-reader/releases/download/v0.1.1/XiaoshuReader-0.1.1-windows-x64-setup.exe) | 退出旧版小窗后运行安装器，再从桌面的「小红书小窗（安装版）」打开。 |
| macOS 14 及以上（Apple Silicon） | [下载 Mac 试装包](https://github.com/cuixiaoyan/xiaoshu-reader/releases/download/v0.1.1/XiaoshuReader-0.1.1-macos-arm64.zip) | 解压 ZIP，把 `.app` 拖到「应用程序」。此版本采用 ad-hoc 签名，尚未通过 Apple 公证，真机启动待验证。 |

[查看所有版本](https://github.com/cuixiaoyan/xiaoshu-reader/releases)

## 快速上手

1. 首次打开，按小红书网页提示扫码。登录资料保存在本机，后续可继续使用有效会话。
2. 顶部切换「全部」「图文」「视频」。每页最多 5 条，滚到边界继续滚动即可翻页。点右下角刷新。
3. 拖动顶部点阵，把窗口吸附到桌面左侧、右侧或顶部。鼠标移开自动收起，移回边缘或按 `Ctrl + Alt + X` 展开。点图钉可保持展开。

- **阅读**　支持浅色和深色模式。双击图片或点「长图」，可按宽度展开滚读。从详情返回时会回到原页。
- **Windows 设置**　拖左下角调整窗口尺寸，松手自动保存。点齿轮可以还原最小窗口（320 × 455，随系统缩放）或切换登录账号。

## 界面截图

截图来自 Windows 小窗，使用本地示例笔记和插图。

| 浅色图文列表 | 深色设置 | 浅色长图滚读 |
| --- | --- | --- |
| <img src="assets/screenshots/feed.png" width="240" alt="浅色图文列表，窗口无边框，每页五条"> | <img src="assets/screenshots/settings.png" width="240" alt="深色设置菜单，包含快捷键、收起延迟和还原最小窗口"> | <img src="assets/screenshots/long-image.png" width="240" alt="浅色图片查看器，长图按宽度展开"> |

<details>
<summary>源码运行、项目结构与 Windows 内存实测</summary>

## 从源码运行 Windows 版

1. 克隆仓库后，在项目目录打开 Windows PowerShell。
2. 执行 `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Setup-WebView2.ps1`，恢复项目所用的 WebView2 SDK 文件。电脑还需安装 WebView2 Runtime。
3. 双击 [Launch.cmd](Launch.cmd)。

如果命令行连不上 NuGet，可以在浏览器下载官方 SDK，再给上面的命令追加 `-PackagePath .\microsoft.web.webview2.1.0.2903.40.nupkg`。脚本会校验安装包的 SHA-256。 [NuGet 官方下载页](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40)

## 体积和内存

仓库文件合计约 2 MiB（含图标和截图），代码和文档约 140 KiB。Windows 小窗使用本机的 WebView2 Runtime，网页登录资料与网页缓存另存于本机。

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
