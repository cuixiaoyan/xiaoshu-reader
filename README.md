<p align="center">
  <img src="assets/logo.png" width="112" alt="小红薯项目图标，一只正在看书的小猫">
</p>

# 小红薯

小红薯是一个桌面小窗阅读器。它把小红书发现页整理成一行一篇的列表，支持贴边收起、图文与视频筛选，以及长图滚读。

## 界面截图

截图来自 Windows 小窗，使用本地示例笔记和插图。

| 浅色图文列表 | 深色设置 | 浅色长图滚读 |
| --- | --- | --- |
| <img src="assets/screenshots/feed.png" width="240" alt="浅色图文列表，窗口无边框，每页五条"> | <img src="assets/screenshots/settings.png" width="240" alt="深色设置菜单，包含快捷键、收起延迟和还原最小窗口"> | <img src="assets/screenshots/long-image.png" width="240" alt="浅色图片查看器，长图按宽度展开"> |

## 日常使用

- 拖动顶部工具栏的点阵，把小窗吸附到桌面左侧、右侧或顶部。鼠标离开后自动收起，移回边缘或按默认快捷键 `Ctrl + Alt + X` 展开。点图钉可以保持展开。
- Windows 小窗仅通过左下角调整宽高，拖动缩小的下限为 320 × 455（按系统缩放）。松手后自动记住尺寸和吸附位置。齿轮里的「还原最小窗口」可直接回到最小尺寸。
- 默认显示图文，也可以切换全部或视频。视频封面左下角有播放标识。每页最多 5 条，滚到边界后继续向上或向下滚动即可翻页。右下角刷新后，按小红书网页本次自然加载的条数重新分页。
- 从详情返回会回到原页，并短暂高亮刚浏览的笔记。用图片右上角的「长图」按钮或双击图片，可切换整图与按宽度滚读。图片查看器跟随小窗的深浅主题。
- 按网页提示扫码登录。浏览器资料留在本机，可以在下次启动时继续使用有效会话。Windows 小窗可在齿轮里选择「切换登录账号」，确认后退出当前账号并打开扫码登录页。

## 在 Windows 11 x64 上运行

1. 克隆仓库后，在项目目录打开 Windows PowerShell。
2. 执行 `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Setup-WebView2.ps1`，恢复项目所用的 WebView2 SDK 文件。电脑还需安装 WebView2 Runtime。
3. 双击 [Launch.cmd](Launch.cmd)，首次使用按网页提示扫码。Windows 试用安装版可使用安装器创建的「小红书小窗（安装版）」快捷方式。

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

Windows PowerShell + WebView2 版已在本机运行验证，并已生成 Windows 11 x64 试用安装包。Tauri 版配置面向 Windows 11 x64 和 Apple Silicon Mac，Mac 真机验证待完成。macOS 测试配置使用 ad-hoc 签名，正式公证需要 Apple Developer ID。 [双端打包说明](desktop/README.md)

仓库包含源码、文档、截图和图标。安装包、构建产物、下载的 WebView2 SDK 和本地浏览器资料均在版本控制范围之外。项目与小红书官方无隶属关系。
