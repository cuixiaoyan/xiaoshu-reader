# 小红书小窗桌面版

双端共用项目根目录的 `Feed.js`。阅读窗负责网页、登录和阅读交互，本地工具栏负责窗口、快捷键和设置。Windows 旧版仍可使用桌面快捷方式启动。

## Windows 11 x64

在 Windows 上安装 Rust、Visual Studio C++ 生成工具和 Tauri CLI 2。关闭旧版小窗后再启动迁移版。两个版本使用同一 Windows 互斥锁保护原 WebView2 资料，升级测试需要确认现场登录能否沿用。

授权构建后，在本目录执行 `cargo tauri build --target x86_64-pc-windows-msvc`。安装产物位于相应目标目录的 `release/bundle/nsis`。安装程序采用当前用户安装，并处理 WebView2 运行时缺失的情况。

## macOS Apple Silicon

在装有 Xcode 命令行工具和 Tauri CLI 2 的 Apple Silicon Mac 上，授权构建后执行 `cargo tauri build --target aarch64-apple-darwin`。安装产物位于相应目标目录的 `release/bundle/dmg`。

配置采用 `signingIdentity: "-"` 的临时签名，适合本机试用。缺少 Apple Developer ID 时无法做正式公证，经浏览器下载的测试包可能被 Gatekeeper 拦截。Mac 使用自己的 WKWebView 登录资料，首用需扫码。

发布前分别实测首次登录、退出后重开、视频、长图、跨屏吸附、快捷键、设置保存和安装卸载。对比两端展开及长时间收起的内存和恢复耗时，再确定常驻性能。
