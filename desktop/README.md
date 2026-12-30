# 小红书小窗桌面版

[返回项目首页](../README.md) · [查看界面演示](../README.md#macos-界面预览)

双端共用项目根目录的 `Feed.js`。阅读窗负责网页、登录和阅读交互，本地工具栏负责窗口、快捷键和设置。Windows 旧版仍可使用桌面快捷方式启动。

## Windows 11 x64

GitHub Releases 的 Windows 安装包采用 PowerShell 和 WebView2。安装 NSIS 3 后，在仓库根目录的 Windows PowerShell 中运行以下命令。SDK 下载和校验由准备脚本完成。

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Setup-WebView2.ps1
if ($LASTEXITCODE -ne 0) { throw "WebView2 SDK 安装失败" }
$version = (Get-Content -Raw -Encoding UTF8 .\desktop\tauri.conf.json | ConvertFrom-Json).version
makensis.exe /INPUTCHARSET UTF8 "/DVERSION=$version" .\desktop\windows\setup.nsi
```

安装程序写入当前用户的 `%LOCALAPPDATA%\Programs\XiaoshuReader`，卸载时保留 `%LOCALAPPDATA%\XhsCornerPanel` 中的偏好和网页登录资料。Windows 上的 Tauri 迁移版仍需单独测试。

## macOS Apple Silicon

需要 macOS 14 或更高版本、Xcode 命令行工具、Rust 和 Tauri CLI 2。前端使用原生 HTML、CSS 和 JavaScript，运行应用无需安装 npm 依赖。

从仓库根目录运行开发版。

```sh
cd desktop
cargo tauri build --debug --bundles app
open "target/debug/bundle/macos/小红书小窗.app"
```

如果尚未安装 Tauri CLI，可先执行 `cargo install tauri-cli --version "^2" --locked`。构建安装包可在 `desktop` 目录执行 `cargo tauri build --target aarch64-apple-darwin`，安装包位于 `target/aarch64-apple-darwin/release/bundle/dmg`。

配置采用 `signingIdentity: "-"` 的临时签名，适合本机试用。缺少 Apple Developer ID 时无法做正式公证，经浏览器下载的测试包可能被 Gatekeeper 拦截。Mac 使用自己的 WKWebView 登录资料，首用需扫码。

发布前分别实测首次登录、退出后重开、视频、长图、跨屏吸附、快捷键、设置保存和安装卸载。对比两端展开及长时间收起的内存和恢复耗时，再确定常驻性能。

## 使用小窗

- 点放大镜，输入关键词，按回车或点「搜索」。按 Esc 取消编辑。搜索框在搜索期间保持显示，点「清空」或删完关键词可返回当前分类的新推荐。如果小红书要求登录，扫码后重新打开搜索框，按回车重试。
- 发现和搜索共用每页五条的列表，可按左右键翻页。首页切换「图文」和「视频」会刷新推荐，再从新内容中选出对应类型。数量不足时最多向下加载三次。搜索页切换时使用原关键词和新的笔记类型重新搜索，从第一页开始显示。在详情页点击工具栏的太阳或月亮，可直接切换乳白和石墨灰两种背景。正文、评论和互动栏同步切换，图片和视频保留原色。
- 点齿轮调整快捷键和收起延迟。工具栏可切换明暗模式。macOS 菜单栏小猫可以展开、隐藏、重新加载、打开设置或退出。
- macOS 默认只有一个账号。点「＋ 添加」创建独立空间并扫码，点击其他账号的昵称即可切换。打开设置时更新当前昵称，同名时附加编号。旧版已识别的账号会保留。
- 「退出登录」保留账号位置。点「−」确认后会移除对应账号。两者都会清除该账号在小窗中的登录信息、缓存、昵称和旧版阅读记录。最后一个账号只能退出登录。移除当前账号后会切到剩余账号中的第一个。

### 快捷操作与资源使用

- 默认按 `Control + Option + X` 隐藏小窗和小猫，再按一次恢复。即使小窗已收起，快捷键也会先隐藏浮标。菜单栏仍可展开小窗。实际组合键见设置中的「隐藏与恢复」。
- 视频详情中按空格暂停或继续，左右方向键后退或前进 5 秒，上下方向键调节 5% 音量，按 M 切换静音。双击视频切换全屏，网页播放器的覆盖层可能会接管双击。macOS 按账号空间记住音量和静音状态。

- 在阅读区按 `⌘ F` 搜索，按 `⌘ R` 刷新当前内容，按 `Esc` 关闭预览或返回列表。输入评论时优先保留编辑器的键盘行为。
- 默认分页只创建当前页卡片。滚到边缘继续滚动或用触控板左右滑动可翻页。在详情正文右滑可返回。在能识别上一张和下一张按钮或 Swiper 的图片区域，双指横滑切图。长图阅读区仍可平移和缩放。
- 在 macOS 上右键点标题，顶部会临时显示「复制笔记链接」和「在浏览器打开」。使用不含登录参数的公开链接，浏览器可能要求重新登录。右键点封面或详情图片可以复制图片、保存图片、复制笔记链接或通过顶部按钮在浏览器打开笔记。保存时优先保留页面提供的图片文件，必要时转为 PNG。封面可能是缩略图。
- 看过的标题会略微变淡。小窗在当前网页会话中最多记录 80 篇笔记的位置和最近展示的 60 个推荐标识，优先展示新内容。重新打开时会尽量恢复滚动位置，评论排序和图片尺寸变化时可能略有偏差。
- 首页优先使用小红书网页继续获取新推荐，首屏就绪后展示，后续按需补齐。连续四批后重新加载网页以释放旧列表。网页没有返回新内容时也会回退到重新加载。
- 正在编辑评论或播放视频时暂缓鼠标移出自动收起。手动收起后暂停媒体、列表补载和页面观察，展开时尝试继续播放先前正在播放的视频。手动暂停的视频保持暂停。
- macOS 上，推荐第一页收起满 60 秒后，小窗会检查能否释放阅读网页。搜索、详情、翻页、登录弹窗或正在编辑的内容会阻止回收。回收后保留登录数据，再展开时重新加载推荐，可能短暂等待，网页会话中的已读标记和阅读位置可能重置。

## 本地回归测试

在 desktop 目录运行 `cargo test`。界面测试使用 Node.js 22 及以上版本，在 tests 子目录运行 `npm install` 和 `npm test`。测试采用模拟笔记和内存中的网页存储，不使用真实账号。
