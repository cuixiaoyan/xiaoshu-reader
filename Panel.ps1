param([switch]$SelfCheck, [switch]$CheckSavedSession)
if ($CheckSavedSession) { $SelfCheck = $true }

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
# Windows PowerShell 5.1 is DPI-unaware by default, so Windows would stretch the whole window.
$dpiApi = [Windows.Forms.Form].Assembly.GetType('System.Windows.Forms.SafeNativeMethods')
$setDpiAware = $dpiApi.GetMethod('SetProcessDPIAware', [Reflection.BindingFlags]'Static,NonPublic,Public')
if ($setDpiAware) { $null = $setDpiAware.Invoke($null, $null) }
[Windows.Forms.Application]::EnableVisualStyles()
$screenGraphics = [Drawing.Graphics]::FromHwnd([IntPtr]::Zero)
try { $dpiScale = $screenGraphics.DpiX / 96 } finally { $screenGraphics.Dispose() }

function ConvertTo-PanelPixels([int]$value) {
    [int][Math]::Round($value * $dpiScale)
}

function Wait-UiTask($task) {
    while (-not $task.IsCompleted) {
        [Windows.Forms.Application]::DoEvents()
        Start-Sleep -Milliseconds 15
    }
    $task.GetAwaiter().GetResult()
}

function Invoke-Page([string]$scriptText) {
    if ($null -ne $view.CoreWebView2) {
        $view.CoreWebView2.ExecuteScriptAsync($scriptText)
    }
}

function Set-RoundedRegion($control, [int]$radius) {
    $path = New-Object Drawing.Drawing2D.GraphicsPath
    $diameter = $radius * 2
    $right = $control.Width - $diameter
    $bottom = $control.Height - $diameter
    try {
        $path.AddArc(0, 0, $diameter, $diameter, 180, 90)
        $path.AddArc($right, 0, $diameter, $diameter, 270, 90)
        $path.AddArc($right, $bottom, $diameter, $diameter, 0, 90)
        $path.AddArc(0, $bottom, $diameter, $diameter, 90, 90)
        $path.CloseFigure()
        $control.Region = New-Object Drawing.Region($path)
    } finally {
        $path.Dispose()
    }
}

function Get-PanelBounds([bool]$collapsed) {
    $area = $script:area
    $maxX = [Math]::Max(0, $area.Width - $script:panelWidth)
    $maxY = [Math]::Max(0, $area.Height - $script:panelHeight)
    if ($script:dockSide -eq 'top') {
        $x = $area.Left + [Math]::Min($maxX, [Math]::Max(0, $script:dockOffset))
        if ($collapsed) {
            return [Drawing.Rectangle]::new(($x + [int](($script:panelWidth - $edgeLength) / 2)), $area.Top, $edgeLength, $edgeWidth)
        }
        return [Drawing.Rectangle]::new($x, $area.Top, $script:panelWidth, $script:panelHeight)
    }
    $y = $area.Top + [Math]::Min($maxY, [Math]::Max(0, $script:dockOffset))
    $width = if ($collapsed) { $edgeWidth } else { $script:panelWidth }
    $height = if ($collapsed) { $edgeLength } else { $script:panelHeight }
    $x = if ($script:dockSide -eq 'left') { $area.Left } else { $area.Right - $width }
    [Drawing.Rectangle]::new($x, $y, $width, $height)
}

function Save-PanelPlacement($screen) {
    if ($SelfCheck) { return }
    try {
        $null = [IO.Directory]::CreateDirectory($dataFolder)
        $placement = @{
            monitor = $screen.DeviceName
            side = $script:dockSide
            offset = $script:dockOffset
            width = [int][Math]::Round($script:panelWidth / $dpiScale)
            height = [int][Math]::Round($script:panelHeight / $dpiScale)
        } | ConvertTo-Json -Compress
        [IO.File]::WriteAllText($placementFile, $placement)
    } catch { Write-Warning '小窗位置和尺寸无法保存。' }
}

function Set-PanelDock($screen, [Drawing.Point]$cursor, [Drawing.Point]$origin) {
    $script:area = $screen.WorkingArea
    $area = $script:area
    $left = [Math]::Abs($cursor.X - $area.Left)
    $right = [Math]::Abs($area.Right - $cursor.X)
    $top = [Math]::Abs($cursor.Y - $area.Top)
    if ($top -le [Math]::Min($left, $right)) {
        $script:dockSide = 'top'
        $script:dockOffset = $origin.X - $area.Left
    } else {
        $script:dockSide = if ($left -lt $right) { 'left' } else { 'right' }
        $script:dockOffset = $origin.Y - $area.Top
    }
    $script:panelWidth = [Math]::Min([Math]::Max($minWidth, $script:panelWidth), $area.Width)
    $script:panelHeight = [Math]::Min([Math]::Max($minHeight, $script:panelHeight), $area.Height)
    Save-PanelPlacement $screen
    Place-Panel $false
}

function Initialize-Hotkey([Action]$toggle) {
    $assembly = [AppDomain]::CurrentDomain.DefineDynamicAssembly(
        [Reflection.AssemblyName]::new('XhsPanelHotkey'), [Reflection.Emit.AssemblyBuilderAccess]::Run)
    $module = $assembly.DefineDynamicModule('Win32')
    $native = $module.DefineType('XhsHotkeyNative', [Reflection.TypeAttributes]'Public, Abstract, Sealed')
    foreach ($method in 'RegisterHotKey', 'UnregisterHotKey') {
        $parameters = if ($method -eq 'RegisterHotKey') { [IntPtr], [int], [uint32], [uint32] } else { [IntPtr], [int] }
        $pinvoke = $native.DefinePInvokeMethod($method, 'user32.dll',
            [Reflection.MethodAttributes]'Public, Static, PinvokeImpl', [Reflection.CallingConventions]::Standard,
            [bool], [type[]]$parameters, [Runtime.InteropServices.CallingConvention]::Winapi,
            [Runtime.InteropServices.CharSet]::Auto)
        $pinvoke.SetImplementationFlags([Reflection.MethodImplAttributes]::PreserveSig)
    }
    $script:hotkeyNative = $native.CreateType()
    $script:hotkeyId = 0x37A1
    $script:hotkeyWindow = $form.Handle

    $type = $module.DefineType('XhsHotkeyFilter', [Reflection.TypeAttributes]::Public)
    $type.AddInterfaceImplementation([Windows.Forms.IMessageFilter])
    $callback = $type.DefineField('Toggle', [Action], [Reflection.FieldAttributes]::Public)
    $handler = [Windows.Forms.IMessageFilter].GetMethod('PreFilterMessage')
    $implementation = $type.DefineMethod($handler.Name, [Reflection.MethodAttributes]'Public, Virtual, Final',
        [bool], [type[]]@([Windows.Forms.Message].MakeByRefType()))
    $il = $implementation.GetILGenerator()
    $skip = $il.DefineLabel()
    $op = [Reflection.Emit.OpCodes]
    $il.Emit($op::Ldarg_1)
    $il.Emit($op::Call, [Windows.Forms.Message].GetProperty('Msg').GetGetMethod())
    $il.Emit($op::Ldc_I4, [int]0x0312)
    $il.Emit($op::Bne_Un_S, $skip)
    $il.Emit($op::Ldarg_1)
    $il.Emit($op::Call, [Windows.Forms.Message].GetProperty('WParam').GetGetMethod())
    $il.Emit($op::Ldc_I4, [int]$script:hotkeyId)
    $il.Emit($op::Newobj, [IntPtr].GetConstructor([type[]]@([int])))
    $il.Emit($op::Call, [IntPtr].GetMethod('op_Equality'))
    $il.Emit($op::Brfalse_S, $skip)
    $il.Emit($op::Ldarg_0)
    $il.Emit($op::Ldfld, $callback)
    $il.Emit($op::Callvirt, [Action].GetMethod('Invoke'))
    $il.Emit($op::Ldc_I4_1)
    $il.Emit($op::Ret)
    $il.MarkLabel($skip)
    $il.Emit($op::Ldc_I4_0)
    $il.Emit($op::Ret)
    $type.DefineMethodOverride($implementation, $handler)
    $filterType = $type.CreateType()
    $script:hotkeyFilter = [Activator]::CreateInstance($filterType)
    $filterType.GetField('Toggle').SetValue($script:hotkeyFilter, $toggle)

    foreach ($shortcut in @($script:preferredHotkey, 'Ctrl+Alt+X', 'Ctrl+Alt+Shift+X') | Select-Object -Unique) {
        if (Register-PanelHotkey $shortcut) {
            $script:hotkeyRegistered = $true
            [Windows.Forms.Application]::AddMessageFilter($script:hotkeyFilter)
            return $shortcut
        }
    }
}

function Register-PanelHotkey([string]$shortcut) {
    $flags = if ($shortcut -eq 'Ctrl+Alt+Shift+X') { 0x4007 } else { 0x4003 }
    if (-not $script:hotkeyNative::RegisterHotKey($script:hotkeyWindow, $script:hotkeyId, $flags, 0x58)) { return $false }
    $script:activeHotkey = $shortcut
    $tips.SetToolTip($moveGrip, "$($moveGrip.AccessibleName) · $shortcut")
    $true
}

function Save-PanelSettings {
    if ($SelfCheck) { return }
    try {
        $null = [IO.Directory]::CreateDirectory($dataFolder)
        $data = @{ hotkey = $script:preferredHotkey; collapseDelay = $script:collapseDelay }
        [IO.File]::WriteAllText($settingsFile, ($data | ConvertTo-Json -Compress))
    } catch { Write-Warning '小窗设置无法保存。' }
}

function Add-SettingGroup([string]$label, $choices, [scriptblock]$current, [scriptblock]$apply) {
    $group = $settingsMenu.Items.Add($label)
    foreach ($choice in $choices) {
        $item = $group.DropDownItems.Add([string]$choice[0])
        $item.Tag = @{ Value = $choice[1]; Current = $current; Apply = $apply }
        $item.Add_Click({
            param($sender, $eventArgs)
            & $sender.Tag.Apply $sender.Tag.Value
        })
    }
}

function Place-Panel([bool]$collapsed) {
    $script:isCollapsed = $collapsed
    if ($collapsed) {
        $script:foldedAt = $watch.ElapsedMilliseconds
        $script:suspendRequested = $false
    } elseif ($view.CoreWebView2 -and $view.CoreWebView2.IsSuspended) {
        $view.CoreWebView2.Resume()
    }
    $toolbar.Visible = -not $collapsed
    $resizeGrip.Visible = -not $collapsed
    # Keep the WebView's dimensions while folded so its page keeps its scroll position.
    $view.Visible = -not $collapsed
    $edge.Visible = $collapsed
    $form.Bounds = Get-PanelBounds $collapsed
    if ($collapsed) {
        Set-RoundedRegion $form (ConvertTo-PanelPixels 4)
        $null = Invoke-Page 'window.xhsPanel?.pause()'
    } else {
        Set-RoundedRegion $form (ConvertTo-PanelPixels 15)
        $gripWidth = ConvertTo-PanelPixels 20
        $gripHeight = ConvertTo-PanelPixels 16
        $w = $form.ClientSize.Width
        $h = $form.ClientSize.Height
        $view.SetBounds(0, $toolbar.Height, $w, $h - $toolbar.Height)
        $resizeGrip.SetBounds(0, $h - $gripHeight, $gripWidth, $gripHeight)
        $actions.Left = $w - $actions.Width - (ConvertTo-PanelPixels 9)
        $moveGrip.SetBounds($segments.Right + (ConvertTo-PanelPixels 5), (ConvertTo-PanelPixels 7),
            [Math]::Max((ConvertTo-PanelPixels 12), $actions.Left - $segments.Right - (ConvertTo-PanelPixels 10)), (ConvertTo-PanelPixels 28))
        $resizeGrip.Cursor = if ($script:dockSide -eq 'right') { [Windows.Forms.Cursors]::SizeNESW } else { [Windows.Forms.Cursors]::SizeNWSE }
    }
}

function Update-PanelSize([Drawing.Point]$point) {
    $dx = $point.X - $script:dragOrigin.X
    if ($script:dockSide -eq 'right') { $dx = -$dx }
    $width = [Math]::Min($script:area.Width, [Math]::Max($minWidth, $script:dragWidth + $dx))
    $height = [Math]::Min($script:area.Height, [Math]::Max($minHeight,
        [Math]::Min($script:area.Bottom - $form.Top, $script:dragHeight + $point.Y - $script:dragOrigin.Y)))
    if ($width -ne $script:panelWidth -or $height -ne $script:panelHeight) {
        $script:panelWidth = $width
        $script:panelHeight = $height
        Place-Panel $false
    }
}

function Complete-PanelResize {
    $grip = $script:resizeCapture
    if (-not $grip) { return }
    $script:resizeCapture = $null
    $script:dragOrigin = $null
    $grip.Capture = $false
    Save-PanelPlacement ([Windows.Forms.Screen]::FromRectangle($form.Bounds))
}

function Switch-PanelAccount {
    $core = $view.CoreWebView2
    $previousPage = $core.Source
    try {
        # Leave the current page before clearing its site data so it cannot write the old session back.
        $core.Navigate('about:blank')
        $deadline = $watch.ElapsedMilliseconds + 5000
        do {
            [Windows.Forms.Application]::DoEvents()
            if ($core.Source -eq 'about:blank' -and (Wait-UiTask (Invoke-Page 'location.href')) -eq '"about:blank"') { break }
            Start-Sleep -Milliseconds 25
        } while ($watch.ElapsedMilliseconds -lt $deadline)
        if ($watch.ElapsedMilliseconds -ge $deadline) { throw '无法离开当前网页。' }
        $null = Wait-UiTask ($core.Profile.ClearBrowsingDataAsync([Microsoft.Web.WebView2.Core.CoreWebView2BrowsingDataKinds]::AllSite))
        $core.Navigate($loginPage)
    } catch {
        if ($previousPage) { $core.Navigate($previousPage) }
        throw
    }
}

function New-ToolbarButtonType {
    # Override only the native decorations. Tab navigation and button activation remain native.
    $assembly = [AppDomain]::CurrentDomain.DefineDynamicAssembly(
        [Reflection.AssemblyName]::new('XhsPanelButtons'), [Reflection.Emit.AssemblyBuilderAccess]::Run)
    $module = $assembly.DefineDynamicModule('Controls')
    $type = $module.DefineType('XhsToolbarButton', [Reflection.TypeAttributes]::Public, [Windows.Forms.Button])
    $null = $type.DefineDefaultConstructor([Reflection.MethodAttributes]::Public)
    $op = [Reflection.Emit.OpCodes]
    $baseCue = [Windows.Forms.Button].GetProperty('ShowFocusCues', [Reflection.BindingFlags]'Instance, NonPublic').GetGetMethod($true)
    $cue = $type.DefineMethod($baseCue.Name, [Reflection.MethodAttributes]'Family, Virtual, HideBySig, SpecialName',
        [bool], [Type[]]@())
    $code = $cue.GetILGenerator()
    $code.Emit($op::Ldc_I4_0)
    $code.Emit($op::Ret)
    $type.DefineMethodOverride($cue, $baseCue)

    $keyboard = $type.DefineMethod('HasKeyboardCue', [Reflection.MethodAttributes]::Public, [bool], [Type[]]@())
    $code = $keyboard.GetILGenerator()
    $code.Emit($op::Ldarg_0)
    $code.Emit($op::Call, $baseCue)
    $code.Emit($op::Ret)

    $baseDefault = [Windows.Forms.Button].GetMethod('NotifyDefault')
    $default = $type.DefineMethod($baseDefault.Name, [Reflection.MethodAttributes]'Public, Virtual, HideBySig',
        [void], [Type[]]@([bool]))
    $code = $default.GetILGenerator()
    $code.Emit($op::Ldarg_0)
    $code.Emit($op::Ldc_I4_0)
    $code.Emit($op::Call, $baseDefault)
    $code.Emit($op::Ret)
    $type.DefineMethodOverride($default, $baseDefault)
    $type.CreateType()
}

function New-PanelButton([string]$text, [int]$width) {
    if (-not $script:toolbarButtonType) { $script:toolbarButtonType = New-ToolbarButtonType }
    $button = [Activator]::CreateInstance($script:toolbarButtonType)
    $button.Text = $text
    $button.Width = $width
    $button.Height = 29
    $button.Margin = New-Object Windows.Forms.Padding(1, 0, 1, 0)
    $button.FlatStyle = 'Flat'
    $button.FlatAppearance.BorderSize = 0
    $button.FlatAppearance.MouseOverBackColor = [Drawing.Color]::FromArgb(228, 232, 245)
    $button.BackColor = [Drawing.Color]::Transparent
    $button.ForeColor = [Drawing.Color]::FromArgb(73, 78, 101)
    $button.Add_ChangeUICues({ param($sender, $eventArgs) $sender.Invalidate() })
    $button.Add_Paint({
        param($sender, $paint)
        if (-not $sender.Focused -or -not $sender.HasKeyboardCue()) { return }
        $size = ConvertTo-PanelPixels 3
        $brush = [Drawing.SolidBrush]::new($script:palette.Accent)
        try {
            $paint.Graphics.SmoothingMode = 'AntiAlias'
            $paint.Graphics.FillEllipse($brush, ($sender.Width - $size) / 2,
                ($sender.Height - $size - (ConvertTo-PanelPixels 2)), $size, $size)
        } finally { $brush.Dispose() }
    })
    Set-RoundedRegion $button 8
    $button
}

function Set-ButtonIcon($button, [string]$icon, [string]$label) {
    $button.Tag = $icon
    $button.AccessibleName = $label
    $tips.SetToolTip($button, $label)
    $button.Add_Paint({
        param($sender, $paint)
        $g = $paint.Graphics
        $state = $g.Save()
        $pen = New-Object Drawing.Pen($sender.ForeColor, 1.45)
        try {
            $g.SmoothingMode = 'AntiAlias'
            $pen.StartCap = $pen.EndCap = 'Round'
            $pen.LineJoin = 'Round'
            $g.TranslateTransform(($sender.Width - 18 * $dpiScale) / 2, ($sender.Height - 18 * $dpiScale) / 2)
            $g.ScaleTransform($dpiScale, $dpiScale)
            switch ($sender.Tag) {
                'back' {
                    $g.DrawLine($pen, 3.5, 9, 15, 9)
                    $g.DrawLine($pen, 3.5, 9, 8, 4.5)
                    $g.DrawLine($pen, 3.5, 9, 8, 13.5)
                }
                'theme' {
                    if ($script:panelTheme -eq 'dark') {
                        $g.DrawEllipse($pen, 5.75, 5.75, 6.5, 6.5)
                        for ($i = 0; $i -lt 8; $i++) {
                            $g.DrawLine($pen, 9, 1.6, 9, 3.4)
                            $g.TranslateTransform(9, 9)
                            $g.RotateTransform(45)
                            $g.TranslateTransform(-9, -9)
                        }
                    } else {
                        $moon = New-Object Drawing.Drawing2D.GraphicsPath
                        try {
                            $moon.AddBezier(14.8, 11.6, 13.2, 15.4, 8.2, 16.2, 5.4, 13.3)
                            $moon.AddBezier(5.4, 13.3, 2.3, 9.9, 4.3, 4.2, 8.6, 3.1)
                            $moon.AddBezier(8.6, 3.1, 6.2, 7.4, 9.9, 12.4, 14.8, 11.6)
                            $moon.CloseFigure()
                            $g.DrawPath($pen, $moon)
                        } finally { $moon.Dispose() }
                    }
                }
                'pin' {
                    $g.DrawLine($pen, 9, 11.2, 9, 16)
                    $points = [Drawing.PointF[]]@(
                        [Drawing.PointF]::new(6, 3), [Drawing.PointF]::new(12, 3),
                        [Drawing.PointF]::new(11.4, 7.1), [Drawing.PointF]::new(13.6, 10.1),
                        [Drawing.PointF]::new(13.6, 11.2), [Drawing.PointF]::new(4.4, 11.2),
                        [Drawing.PointF]::new(4.4, 10.1), [Drawing.PointF]::new(6.6, 7.1),
                        [Drawing.PointF]::new(6, 3)
                    )
                    $g.DrawLines($pen, $points)
                }
                'close' {
                    $g.DrawLine($pen, 4.9, 4.9, 13.1, 13.1)
                    $g.DrawLine($pen, 4.9, 13.1, 13.1, 4.9)
                }
                'settings' {
                    $radii = 5.3, 6.7, 6.7, 5.3
                    $points = [Drawing.PointF[]]@(for ($i = 0; $i -lt 32; $i++) {
                        $angle = $i * [Math]::PI / 16
                        $radius = $radii[$i % 4]
                        [Drawing.PointF]::new((9 + $radius * [Math]::Cos($angle)), (9 + $radius * [Math]::Sin($angle)))
                    })
                    $g.DrawPolygon($pen, $points)
                    $g.DrawEllipse($pen, 6.9, 6.9, 4.2, 4.2)
                }
            }
        } finally {
            $pen.Dispose()
            $g.Restore($state)
        }
    })
}

function Set-PanelMode([string]$mode) {
    $script:panelMode = $mode
    foreach ($key in $modeButtons.Keys) {
        $button = $modeButtons[$key]
        $button.BackColor = if ($key -eq $mode) { $script:palette.Selected } else { [Drawing.Color]::Transparent }
        $button.ForeColor = if ($key -eq $mode) { $script:palette.Ink } else { $script:palette.Muted }
    }
    $null = Invoke-Page "window.xhsPanel?.setAppearance('$mode', '$script:panelTheme')"
}

function Update-PinStyle {
    $pin.BackColor = if ($script:keepOpen) { $script:palette.Active } else { [Drawing.Color]::Transparent }
    $pin.ForeColor = if ($script:keepOpen) { $script:palette.Accent } else { $script:palette.Muted }
    $label = if ($script:keepOpen) { '恢复自动收起' } else { '固定展开' }
    $pin.AccessibleName = $label
    $tips.SetToolTip($pin, $label)
}

function Set-WebColorScheme {
    if ($view.CoreWebView2) {
        $view.CoreWebView2.Profile.PreferredColorScheme = if ($script:panelTheme -eq 'dark') { 'Dark' } else { 'Light' }
    }
}

function Set-PanelTheme([string]$theme) {
    $script:panelTheme = $theme
    $script:palette = $palettes[$theme]
    $form.BackColor = $toolbar.BackColor = $view.DefaultBackgroundColor = $script:palette.Shell
    $resizeGrip.BackColor = $script:palette.Footer
    $segments.BackColor = $edge.BackColor = $script:palette.Track
    $edge.ForeColor = $script:palette.Muted
    $settingsMenu.BackColor = $script:palette.Shell
    foreach ($group in $settingsMenu.Items) {
        $group.ForeColor = $script:palette.Ink
        if (-not $group.HasDropDownItems) { continue }
        $group.DropDown.BackColor = $script:palette.Shell
        foreach ($item in $group.DropDownItems) { $item.ForeColor = $script:palette.Ink }
    }
    foreach ($button in @($back, $themeButton, $settingsButton, $pin, $close) + @($modeButtons.Values)) {
        $button.ForeColor = $script:palette.Muted
        $button.FlatAppearance.MouseOverBackColor = $script:palette.Hover
        $button.FlatAppearance.MouseDownBackColor = $script:palette.Hover
    }
    $label = if ($theme -eq 'dark') { '切换浅色模式' } else { '切换深色模式' }
    $themeButton.AccessibleName = $label
    $tips.SetToolTip($themeButton, $label)
    $themeButton.Invalidate()
    Update-PinStyle
    Set-WebColorScheme
    Set-PanelMode $script:panelMode
}

if (-not $SelfCheck -or $CheckSavedSession) {
    $showRequest = New-Object Threading.EventWaitHandle($false, 'AutoReset', 'Local\XhsCornerPanel.Show')
    $created = $false
    $singleInstance = New-Object Threading.Mutex($true, 'Local\XhsCornerPanel', [ref]$created)
    if (-not $created) {
        if (-not $CheckSavedSession) { $null = $showRequest.Set() }
        $showRequest.Dispose()
        $singleInstance.Dispose()
        if ($CheckSavedSession) { throw '请先关闭小窗再检查登录状态。' }
        return
    }
}

try {
    $sdk = Join-Path $PSScriptRoot 'webview2'
    $env:PATH = "$sdk;$env:PATH"
    Add-Type -LiteralPath (Join-Path $sdk 'Microsoft.Web.WebView2.Core.dll')
    Add-Type -LiteralPath (Join-Path $sdk 'Microsoft.Web.WebView2.WinForms.dll')

    $discover = 'https://www.xiaohongshu.com/explore?m_source=itab'
    $loginPage = 'https://www.xiaohongshu.com/login?redirectPath=%2Fexplore'
    $dataFolder = Join-Path $env:LOCALAPPDATA 'XhsCornerPanel'
    # The browser profile survives moving the project and restarting the app.
    $profile = Join-Path $dataFolder 'Profile'
    if ($SelfCheck -and -not $CheckSavedSession) {
        $profile = Join-Path $env:TEMP ('XhsCornerPanel-check-' + [guid]::NewGuid().ToString('N'))
    }
    $themeFile = Join-Path $dataFolder 'theme.txt'
    $savedTheme = Get-Content -LiteralPath $themeFile -Raw -ErrorAction SilentlyContinue
    $initialTheme = if ($savedTheme -and $savedTheme.Trim() -eq 'dark') { 'dark' } else { 'light' }
    $settingsFile = Join-Path $dataFolder 'settings.json'
    $settings = $null
    try { $settings = Get-Content -LiteralPath $settingsFile -Raw -ErrorAction Stop | ConvertFrom-Json } catch {}
    $script:panelMode = 'image'
    $script:preferredHotkey = if ($settings.hotkey -in 'Ctrl+Alt+X','Ctrl+Alt+Shift+X') { $settings.hotkey } else { 'Ctrl+Alt+X' }
    $script:collapseDelay = if ($settings.collapseDelay -in 110,250,500) { [int]$settings.collapseDelay } else { 110 }
    $edgeWidth = ConvertTo-PanelPixels 9
    $edgeLength = ConvertTo-PanelPixels 42
    $script:isCollapsed = $false
    $script:outsideSince = -1L
    $placementFile = Join-Path $dataFolder 'position.json'
    $savedPlacement = $null
    try { $savedPlacement = Get-Content -LiteralPath $placementFile -Raw -ErrorAction Stop | ConvertFrom-Json } catch {}
    $defaultWidth = 320
    $defaultHeight = 455
    $minWidth = ConvertTo-PanelPixels $defaultWidth
    $minHeight = ConvertTo-PanelPixels $defaultHeight
    $width = if (-not $SelfCheck -and $savedPlacement.width -is [ValueType]) { [Math]::Max($defaultWidth, $savedPlacement.width) } else { $defaultWidth }
    $height = if (-not $SelfCheck -and $savedPlacement.height -is [ValueType]) { [Math]::Max($defaultHeight, $savedPlacement.height) } else { $defaultHeight }
    $screen = [Windows.Forms.Screen]::AllScreens | Where-Object DeviceName -eq $savedPlacement.monitor | Select-Object -First 1
    if (-not $screen) { $screen = [Windows.Forms.Screen]::FromPoint([Windows.Forms.Cursor]::Position) }
    $script:area = $screen.WorkingArea
    $script:dockSide = if ($savedPlacement.side -in 'left','right','top') { $savedPlacement.side } else { 'right' }
    $script:dockOffset = if ($savedPlacement.offset -is [ValueType]) { [int]$savedPlacement.offset } else { ConvertTo-PanelPixels 48 }
    $script:panelWidth = [Math]::Min((ConvertTo-PanelPixels $width), $script:area.Width)
    $script:panelHeight = [Math]::Min((ConvertTo-PanelPixels $height), $script:area.Height)
    $palettes = @{
        light = @{ Shell='#F5F7FB'; Footer='#F3F6FC'; Track='#E7ECF6'; Ink='#222B40'; Muted='#55617A'; Accent='#A12D5A'; Active='#FBE5EE'; Selected='#FFFFFF'; Hover='#DCE5F4' }
        dark = @{ Shell='#1A1F2C'; Footer='#1B2231'; Track='#272F42'; Ink='#EDF1FB'; Muted='#B4C1DA'; Accent='#FFB2CD'; Active='#4F2D43'; Selected='#414D65'; Hover='#36435B' }
    }
    foreach ($colors in $palettes.Values) {
        foreach ($name in @($colors.Keys)) {
            $colors[$name] = [Drawing.ColorTranslator]::FromHtml($colors[$name])
        }
    }
    $tips = New-Object Windows.Forms.ToolTip

    $form = New-Object Windows.Forms.Form
    $form.Text = '小红书小窗'
    $form.TopMost = -not $SelfCheck
    $form.ShowInTaskbar = $false
    $form.FormBorderStyle = 'None'
    $form.AutoScaleMode = 'None'
    $form.StartPosition = 'Manual'
    $form.Font = New-Object Drawing.Font('Microsoft YaHei UI', 9)
    $form.Icon = New-Object Drawing.Icon((Join-Path $PSScriptRoot 'assets\app.ico'))
    $form.KeyPreview = $true

    $toolbar = New-Object Windows.Forms.Panel
    $toolbar.Dock = 'Top'
    $toolbar.Height = 44
    $form.Controls.Add($toolbar)

    $moveGrip = New-Object Windows.Forms.Label
    $moveGrip.AccessibleName = '拖动小窗，吸附到左、右或上边缘'
    $moveGrip.Cursor = [Windows.Forms.Cursors]::SizeAll
    $tips.SetToolTip($moveGrip, $moveGrip.AccessibleName)
    $settingsMenu = New-Object Windows.Forms.ContextMenuStrip
    $settingsMenu.ShowImageMargin = $false
    $settingsMenu.ShowCheckMargin = $true
    $settingsRenderer = New-Object Windows.Forms.ToolStripProfessionalRenderer
    $settingsRenderer.RoundedEdges = $false
    $settingsRenderer.Add_RenderToolStripBackground({
        param($sender, $paint)
        $paint.Graphics.Clear($script:palette.Shell)
    })
    $settingsRenderer.Add_RenderImageMargin({
        param($sender, $paint)
        $brush = [Drawing.SolidBrush]::new($script:palette.Shell)
        try { $paint.Graphics.FillRectangle($brush, $paint.AffectedBounds) } finally { $brush.Dispose() }
    })
    $settingsRenderer.Add_RenderMenuItemBackground({
        param($sender, $paint)
        $color = if ($paint.Item.Selected) { $script:palette.Hover } else { $script:palette.Shell }
        $brush = [Drawing.SolidBrush]::new($color)
        try { $paint.Graphics.FillRectangle($brush, 1, 0, $paint.Item.Width - 2, $paint.Item.Height) }
        finally { $brush.Dispose() }
    })
    $settingsRenderer.Add_RenderArrow({
        param($sender, $paint)
        $box = $paint.ArrowRectangle
        $x = $box.Left + $box.Width / 2
        $y = $box.Top + $box.Height / 2
        $paint.Graphics.SmoothingMode = 'AntiAlias'
        $pen = [Drawing.Pen]::new($script:palette.Ink, (ConvertTo-PanelPixels 1))
        try {
            $d = ConvertTo-PanelPixels 2
            $paint.Graphics.DrawLine($pen, $x - $d, $y - $d, $x + $d, $y)
            $paint.Graphics.DrawLine($pen, $x + $d, $y, $x - $d, $y + $d)
        } finally { $pen.Dispose() }
    })
    $settingsMenu.Renderer = $settingsRenderer
    $settingsMenu.Add_Opening({
        foreach ($group in $settingsMenu.Items) {
            if (-not $group.HasDropDownItems) { continue }
            foreach ($item in $group.DropDownItems) {
                $item.Checked = (& $item.Tag.Current) -eq $item.Tag.Value
            }
        }
    })
    Add-SettingGroup '快捷键' @(@('Ctrl+Alt+X','Ctrl+Alt+X'),@('Ctrl+Alt+Shift+X','Ctrl+Alt+Shift+X')) { $script:activeHotkey } {
        param($value)
        if (-not $script:hotkeyRegistered -or $value -eq $script:activeHotkey) { return }
        $old = $script:activeHotkey
        $null = $script:hotkeyNative::UnregisterHotKey($script:hotkeyWindow, $script:hotkeyId)
        if (Register-PanelHotkey $value) {
            $script:preferredHotkey = $value
            Save-PanelSettings
        } else {
            $null = Register-PanelHotkey $old
            $null = [Windows.Forms.MessageBox]::Show('此快捷键已被占用。', '小红书小窗')
        }
    }
    Add-SettingGroup '收起延迟' @(@('快 · 0.11 秒',110),@('中 · 0.25 秒',250),@('慢 · 0.5 秒',500)) { $script:collapseDelay } {
        param($value)
        $script:collapseDelay = $value
        Save-PanelSettings
    }
    $resetSize = $settingsMenu.Items.Add('还原最小窗口')
    $resetSize.Add_Click({
        $script:panelWidth = [Math]::Min($minWidth, $script:area.Width)
        $script:panelHeight = [Math]::Min($minHeight, $script:area.Height)
        Place-Panel $false
        Save-PanelPlacement ([Windows.Forms.Screen]::FromRectangle($form.Bounds))
    })
    $switchAccount = $settingsMenu.Items.Add('切换登录账号')
    $switchAccount.Add_Click({
        if (-not $view.CoreWebView2 -or -not $switchAccount.Enabled) { return }
        $switchAccount.Enabled = $false
        try {
            $decision = [Windows.Forms.MessageBox]::Show($form, '切换会退出小窗中的当前账号。要打开扫码登录吗？',
                '切换登录账号', 'OKCancel', 'Question', 'Button2')
            if ($decision -ne [Windows.Forms.DialogResult]::OK) { return }
            Switch-PanelAccount
        } catch {
            $null = [Windows.Forms.MessageBox]::Show($form, "无法打开账号切换：$($_.Exception.Message)", '切换登录账号', 'OK', 'Error')
        } finally {
            $script:outsideSince = $watch.ElapsedMilliseconds + 1300
            $switchAccount.Enabled = $true
        }
    })
    $moveGrip.Add_Paint({
        param($sender, $paint)
        $paint.Graphics.SmoothingMode = 'AntiAlias'
        $dot = [Drawing.SolidBrush]::new($script:palette.Muted)
        try {
            $size = ConvertTo-PanelPixels 2
            foreach ($row in -2, 2) {
                foreach ($column in -4, 0, 4) {
                    $paint.Graphics.FillEllipse($dot, ($sender.Width - $size) / 2 + (ConvertTo-PanelPixels $column),
                        ($sender.Height - $size) / 2 + (ConvertTo-PanelPixels $row), $size, $size)
                }
            }
        } finally { $dot.Dispose() }
    })
    $beginMove = {
        param($sender, $eventArgs)
        if ($eventArgs.Button -ne [Windows.Forms.MouseButtons]::Left) { return }
        $script:moveStart = [Windows.Forms.Cursor]::Position
        $script:moveWindowStart = $form.Location
        $script:moved = $false
        $script:moveCapture = $sender
        $sender.Capture = $true
    }
    $moveWindow = {
        param($sender, $eventArgs)
        if ($script:moveCapture -ne $sender -or -not $sender.Capture) { return }
        $cursor = [Windows.Forms.Cursor]::Position
        $dx = $cursor.X - $script:moveStart.X
        $dy = $cursor.Y - $script:moveStart.Y
        if (-not $script:moved -and [Math]::Abs($dx) + [Math]::Abs($dy) -lt (ConvertTo-PanelPixels 3)) { return }
        $script:moved = $true
        $form.Location = [Drawing.Point]::new(($script:moveWindowStart.X + $dx), ($script:moveWindowStart.Y + $dy))
    }
    $finishMove = {
        param($sender, $eventArgs)
        if ($script:moveCapture -ne $sender) { return }
        $script:moveCapture = $null
        $sender.Capture = $false
        if ($script:moved) {
            $cursor = [Windows.Forms.Cursor]::Position
            Set-PanelDock ([Windows.Forms.Screen]::FromPoint($cursor)) $cursor $form.Location
        }
    }
    foreach ($surface in $toolbar, $moveGrip) {
        $surface.Add_MouseDown($beginMove)
        $surface.Add_MouseMove($moveWindow)
        $surface.Add_MouseUp($finishMove)
    }
    $toolbar.Controls.Add($moveGrip)

    $segments = New-Object Windows.Forms.FlowLayoutPanel
    $segments.SetBounds(40, 7, 128, 33)
    $segments.Padding = New-Object Windows.Forms.Padding(3, 2, 0, 0)
    $segments.WrapContents = $false
    Set-RoundedRegion $segments 10
    $toolbar.Controls.Add($segments)

    $actions = New-Object Windows.Forms.FlowLayoutPanel
    $actions.SetBounds(0, 7, 104, 29)
    $actions.WrapContents = $false
    $toolbar.Controls.Add($actions)

    $modeButtons = @{}
    foreach ($entry in @(@('all','全部'), @('image','图文'), @('video','视频'))) {
        $button = New-PanelButton $entry[1] 39
        $button.Tag = $entry[0]
        $button.Add_Click({ param($sender, $eventArgs) Set-PanelMode $sender.Tag })
        $modeButtons[$entry[0]] = $button
        $segments.Controls.Add($button)
    }

    $back = New-PanelButton '' 27
    Set-ButtonIcon $back 'back' '返回'
    $back.Location = New-Object Drawing.Point(8, 7)
    $back.Add_Click({
        if ($view.CanGoBack) { $view.GoBack() }
        elseif ($view.CoreWebView2) { $view.CoreWebView2.Navigate($discover) }
    })
    $toolbar.Controls.Add($back)

    $settingsButton = New-PanelButton '' 24
    Set-ButtonIcon $settingsButton 'settings' '设置'
    $settingsButton.Add_Click({
        $settingsMenu.Show($settingsButton, [Drawing.Point]::new(0, $settingsButton.Height))
    })
    $actions.Controls.Add($settingsButton)

    $themeButton = New-PanelButton '' 24
    Set-ButtonIcon $themeButton 'theme' '切换深色模式'
    $themeButton.Add_Click({
        $next = if ($script:panelTheme -eq 'light') { 'dark' } else { 'light' }
        Set-PanelTheme $next
        if (-not $SelfCheck) {
            try {
                $null = [IO.Directory]::CreateDirectory($dataFolder)
                [IO.File]::WriteAllText($themeFile, $next)
            } catch {
                Write-Warning '小窗主题设置无法保存。'
            }
        }
    })
    $actions.Controls.Add($themeButton)

    $pin = New-PanelButton '' 24
    Set-ButtonIcon $pin 'pin' '固定展开'
    $pin.Add_Click({
        $script:keepOpen = -not $script:keepOpen
        Update-PinStyle
    })
    $actions.Controls.Add($pin)

    $close = New-PanelButton '' 24
    Set-ButtonIcon $close 'close' '关闭小窗'
    $close.Add_Click({ $form.Close() })
    $actions.Controls.Add($close)

    $view = New-Object Microsoft.Web.WebView2.WinForms.WebView2
    $properties = New-Object Microsoft.Web.WebView2.WinForms.CoreWebView2CreationProperties
    $properties.UserDataFolder = $profile
    $view.CreationProperties = $properties
    $form.Controls.Add($view)

    $resizeGrip = New-Object Windows.Forms.Label
    $resizeGrip.AccessibleName = '拖动左下角调整窗口大小'
    $tips.SetToolTip($resizeGrip, $resizeGrip.AccessibleName)
    $gripShape = [Drawing.Drawing2D.GraphicsPath]::new()
    try {
        $gripShape.AddPolygon([Drawing.Point[]]@([Drawing.Point]::Empty,
            [Drawing.Point]::new(0, (ConvertTo-PanelPixels 16)),
            [Drawing.Point]::new((ConvertTo-PanelPixels 20), (ConvertTo-PanelPixels 16))))
        $resizeGrip.Region = [Drawing.Region]::new($gripShape)
    } finally { $gripShape.Dispose() }
    $resizeGrip.Add_Paint({
        param($sender, $paint)
        $paint.Graphics.SmoothingMode = 'AntiAlias'
        $pen = [Drawing.Pen]::new([Drawing.Color]::FromArgb(120, $script:palette.Muted), (ConvertTo-PanelPixels 1))
        try {
            $paint.Graphics.DrawLine($pen, (ConvertTo-PanelPixels 5), (ConvertTo-PanelPixels 9), (ConvertTo-PanelPixels 10), (ConvertTo-PanelPixels 13))
        } finally { $pen.Dispose() }
    })
    $resizeGrip.Add_MouseEnter({ $resizeGrip.BackColor = $script:palette.Hover })
    $resizeGrip.Add_MouseLeave({ $resizeGrip.BackColor = $script:palette.Footer })
    $resizeGrip.Add_MouseDown({
        param($sender, $eventArgs)
        if ($eventArgs.Button -ne [Windows.Forms.MouseButtons]::Left) { return }
        $script:resizeCapture = $sender
        $script:dragOrigin = [Windows.Forms.Cursor]::Position
        $script:dragWidth = $script:panelWidth
        $script:dragHeight = $script:panelHeight
        $sender.Capture = $true
    })
    $resizeGrip.Add_MouseMove({
        param($sender, $eventArgs)
        if ($script:resizeCapture -eq $sender -and $sender.Capture) {
            Update-PanelSize ([Windows.Forms.Cursor]::Position)
        }
    })
    $resizeGrip.Add_MouseUp({ Complete-PanelResize })
    $form.Controls.Add($resizeGrip)
    $resizeGrip.BringToFront()

    $edge = New-Object Windows.Forms.Label
    $edge.AccessibleName = '展开小红书小窗'
    $edge.Dock = 'Fill'
    $edge.Add_Paint({
        param($sender, $paint)
        $paint.Graphics.SmoothingMode = 'AntiAlias'
        $pen = New-Object Drawing.Pen($script:palette.Muted, (ConvertTo-PanelPixels 2))
        try {
            $pen.StartCap = $pen.EndCap = 'Round'
            $x = $sender.Width / 2
            $y = $sender.Height / 2
            $stroke = ConvertTo-PanelPixels 6
            if ($script:dockSide -eq 'top') { $paint.Graphics.DrawLine($pen, $x - $stroke, $y, $x + $stroke, $y) }
            else { $paint.Graphics.DrawLine($pen, $x, $y - $stroke, $x, $y + $stroke) }
        } finally { $pen.Dispose() }
    })
    $edge.Add_MouseEnter({
        if ($script:isCollapsed -and -not $script:requireEdgeExit) {
            $script:outsideSince = -1L
            Place-Panel $false
        }
    })
    $edge.Add_Click({ Place-Panel $false })
    $form.Controls.Add($edge)
    $edge.BringToFront()

    $timer = New-Object Windows.Forms.Timer
    $timer.Interval = 25
    $watch = [Diagnostics.Stopwatch]::StartNew()
    $timer.Add_Tick({
        if ($script:suspendTask -and $script:suspendTask.IsCompleted) {
            $script:suspendTask = $null
            if (-not $script:isCollapsed -and $view.CoreWebView2.IsSuspended) { $view.CoreWebView2.Resume() }
        }
        if ($script:isCollapsed -and -not $script:suspendRequested -and -not $script:suspendTask -and
            $view.CoreWebView2 -and $watch.ElapsedMilliseconds - $script:foldedAt -ge 30000) {
            $script:suspendRequested = $true
            try { $script:suspendTask = $view.CoreWebView2.TrySuspendAsync() } catch {}
        }
        if ($showRequest -and $showRequest.WaitOne(0)) {
            Place-Panel $false
            $script:outsideSince = $watch.ElapsedMilliseconds + 1300
            return
        }
        if ($script:moveCapture) {
            $script:outsideSince = -1L
            if (-not $script:moveCapture.Capture) {
                $script:moveCapture = $null
                Place-Panel $false
            }
            return
        }
        $inside = $form.Bounds.Contains([Windows.Forms.Cursor]::Position)
        if ($script:requireEdgeExit) {
            if ($inside) { return }
            $script:requireEdgeExit = $false
        }
        if ($script:hotkeyHold) {
            if (-not $inside) { return }
            $script:hotkeyHold = $false
        }
        if ($script:resizeCapture) {
            $script:outsideSince = -1L
            if (-not $script:resizeCapture.Capture) { Complete-PanelResize }
            return
        }
        if ($script:keepOpen -or $settingsMenu.Visible -or -not $switchAccount.Enabled) {
            $script:outsideSince = -1L
            return
        }
        if ($inside) {
            $script:outsideSince = -1L
            if ($script:isCollapsed) { Place-Panel $false }
        } elseif (-not $script:isCollapsed) {
            if ($script:outsideSince -lt 0) { $script:outsideSince = $watch.ElapsedMilliseconds }
            if ($watch.ElapsedMilliseconds - $script:outsideSince -ge $script:collapseDelay) { Place-Panel $true }
        }
    })
    $form.Add_FormClosed({ $timer.Stop() })
    $form.Scale([Drawing.SizeF]::new($dpiScale, $dpiScale))
    Set-RoundedRegion $segments (ConvertTo-PanelPixels 10)
    foreach ($button in @($back, $themeButton, $settingsButton, $pin, $close) + @($modeButtons.Values)) {
        Set-RoundedRegion $button (ConvertTo-PanelPixels 8)
    }
    Set-PanelTheme $initialTheme
    Place-Panel $false
    if ($SelfCheck) {
        $cueProperty = [Windows.Forms.Button].GetProperty('ShowFocusCues', [Reflection.BindingFlags]'Instance, NonPublic')
        $buttonDefault = [Windows.Forms.Button].GetProperty('IsDefault', [Reflection.BindingFlags]'Instance, NonPublic')
        $back.NotifyDefault($true)
        if ($cueProperty.GetValue($back, $null) -or ($buttonDefault -and $buttonDefault.GetValue($back, $null)) -or -not $back.TabStop) {
            throw '工具栏仍绘制系统边框，或键盘导航不可用。'
        }
        if ($settingsMenu.Items.Count -ne 4 -or $switchAccount.Text -ne '切换登录账号') { throw '设置菜单缺少切换登录账号。' }
        $savedDelay = $script:collapseDelay
        $settingsMenu.Items[1].DropDownItems[1].PerformClick()
        if ($script:collapseDelay -ne 250) { throw '设置菜单无法切换收起延迟。' }
        $script:collapseDelay = $savedDelay
        $originalSide = $script:dockSide
        $originalOffset = $script:dockOffset
        $work = $script:area
        $origin = [Drawing.Point]::new(($work.Left + 120), ($work.Top + 120))
        foreach ($side in 'left', 'right', 'top') {
            $point = switch ($side) {
                'left' { [Drawing.Point]::new(($work.Left + 1), ($work.Top + $work.Height / 2)) }
                'right' { [Drawing.Point]::new(($work.Right - 1), ($work.Top + $work.Height / 2)) }
                'top' { [Drawing.Point]::new(($work.Left + $work.Width / 2), ($work.Top + 1)) }
            }
            Set-PanelDock $screen $point $origin
            $folded = Get-PanelBounds $true
            $docked = switch ($side) {
                'left' { $form.Left -eq $work.Left -and $folded.Left -eq $work.Left -and $folded.Width -eq $edgeWidth }
                'right' { $form.Right -eq $work.Right -and $folded.Right -eq $work.Right -and $folded.Width -eq $edgeWidth }
                'top' { $form.Top -eq $work.Top -and $folded.Top -eq $work.Top -and $folded.Height -eq $edgeWidth }
            }
            if ($script:dockSide -ne $side -or -not $docked) { throw "小窗吸附失败：$side" }
        }
        $normalWidth = $script:panelWidth
        $normalHeight = $script:panelHeight
        $script:dragOrigin = [Drawing.Point]::Empty
        $script:dragWidth = $normalWidth
        $script:dragHeight = $normalHeight
        Update-PanelSize ([Drawing.Point]::new(36, 48))
        if ($script:panelWidth -ne ($normalWidth + 36) -or $script:panelHeight -ne ($normalHeight + 48)) { throw '角落缩放应调整宽高。' }
        Update-PanelSize ([Drawing.Point]::new(-300, -400))
        if ($script:panelWidth -ne $normalWidth -or $script:panelHeight -ne $normalHeight) { throw '拖动缩小应停在初始窗口尺寸。' }
        Update-PanelSize ([Drawing.Point]::new(36, 48))
        $script:dragOrigin = $null
        $resetOffset = $script:dockOffset
        $resetSize.PerformClick()
        if ($script:panelWidth -ne $normalWidth -or $script:panelHeight -ne $normalHeight -or
            $script:dockSide -ne 'top' -or $script:dockOffset -ne $resetOffset) { throw '设置菜单未按初始尺寸还原窗口。' }
        $script:dockSide = $originalSide
        $script:dockOffset = $originalOffset
        Place-Panel $false
        Write-Host 'PASS: bottom-left corner resize; restore default size'
    }

    $form.Add_Shown({
        try {
            $null = Wait-UiTask ($view.EnsureCoreWebView2Async($null))
            $core = $view.CoreWebView2
            Set-WebColorScheme
            $core.Settings.IsStatusBarEnabled = $false
            $core.Settings.AreDefaultContextMenusEnabled = $false
            $core.Settings.AreBrowserAcceleratorKeysEnabled = $false
            $core.Settings.AreDevToolsEnabled = $false
            $core.Add_NewWindowRequested({
                param($sender, $request)
                $request.Handled = $true
                $uri = [uri]$request.Uri
                if ($uri.Scheme -eq 'https' -and $uri.Host -in 'www.xiaohongshu.com','www.rednote.com','rednote.com') {
                    $sender.Navigate($request.Uri)
                }
            })
            $core.Add_DOMContentLoaded({ $null = Invoke-Page "window.xhsPanel?.setAppearance('$script:panelMode', '$script:panelTheme')" })
            $feedSource = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'Feed.js') -Raw -Encoding UTF8
            $null = Wait-UiTask ($core.AddScriptToExecuteOnDocumentCreatedAsync($feedSource))
            $core.Navigate($discover)
            $form.ActiveControl = $view
            if (-not $SelfCheck) {
                try {
                    $shortcut = Initialize-Hotkey {
                        if ($script:moveCapture -or $script:resizeCapture -or -not $switchAccount.Enabled) { return }
                        $script:outsideSince = -1L
                        if ($script:isCollapsed) {
                            $script:requireEdgeExit = $false
                            $script:hotkeyHold = $true
                            Place-Panel $false
                        } else {
                            $script:hotkeyHold = $false
                            $script:requireEdgeExit = (Get-PanelBounds $true).Contains([Windows.Forms.Cursor]::Position)
                            Place-Panel $true
                        }
                    }
                } catch { Write-Warning "全局快捷键初始化失败：$($_.Exception.Message)" }
                $script:outsideSince = $watch.ElapsedMilliseconds + 1300
                $timer.Start()
                return
            }

            $settingsButton.PerformClick()
            if (-not $settingsMenu.Visible -or $moveGrip.ContextMenuStrip) { throw '设置入口没有正确移到按钮。' }
            $settingsMenu.Close()
            if (-not $resizeGrip.Visible -or $resizeGrip.Left -ne 0 -or $resizeGrip.Bottom -ne $form.ClientSize.Height -or
                $view.Left -ne 0 -or $view.Width -ne $form.ClientSize.Width -or $view.Bottom -ne $form.ClientSize.Height -or
                $form.GetChildAtPoint([Drawing.Point]::new((ConvertTo-PanelPixels 8), ($resizeGrip.Bottom - (ConvertTo-PanelPixels 4)))) -ne $resizeGrip) {
                throw '左下角缩放热区不可用，或窗口仍预留了边框。'
            }
            foreach ($appearance in 'light','dark') {
                Set-PanelTheme $appearance
                if ($settingsMenu.BackColor -ne $form.BackColor -or $settingsMenu.Items[0].DropDown.BackColor -ne $form.BackColor) {
                    throw '设置菜单未跟随主窗口主题。'
                }
            }
            Set-PanelTheme $initialTheme
            $deadline = $watch.ElapsedMilliseconds + 20000
            $defaultImageSeen = $false
            do {
                [Windows.Forms.Application]::DoEvents()
                Start-Sleep -Milliseconds 100
                $json = Wait-UiTask (Invoke-Page @'
(() => {
  const rows = [...document.querySelectorAll('#xhs-batch .note-item')].filter(row => row.getClientRects().length);
  const footer = document.querySelector('#xhs-page-bar');
  return {
    host: location.hostname,
    path: location.pathname,
    mode: document.documentElement.getAttribute('data-xhs-panel'),
    loaded: Boolean(rows[0] && getComputedStyle(rows[0]).visibility === 'visible'),
    visibleBottomNav: [...document.querySelectorAll('.bottom-menu, .bottom-menu-component, .bottom-menu-ai, .bottom-navigation, .bottom-nav, .mobile-bottom-nav, .floating-btn-sets')]
      .filter(el => getComputedStyle(el).display !== 'none').length,
    logged: Boolean(document.querySelector('[data-logged="1"]')),
    total: Number(footer?.dataset.batch || 0),
    covers: document.querySelectorAll('#xhs-batch .cover img[src^="https://"]').length,
    videos: rows.filter(row => row.querySelector('.play-icon')).length,
    shown: rows.filter(row => getComputedStyle(row).display !== 'none').length,
    height: Math.round(rows[0]?.getBoundingClientRect().height || 0),
    firstY: Math.round(rows[0]?.getBoundingClientRect().top || 0),
    secondY: Math.round(rows[1]?.getBoundingClientRect().top || 0),
    listGap: Math.round(footer?.getBoundingClientRect().top - rows.at(-1)?.getBoundingClientRect().bottom),
    dpi: devicePixelRatio,
    footerVisible: Boolean(footer?.getBoundingClientRect().height)
  };
})()
'@)
                $stats = $json | ConvertFrom-Json
                if (-not $defaultImageSeen -and $stats.loaded -and $stats.mode -eq 'image' -and $stats.total -gt 0) {
                    $defaultImageSeen = $true
                    Set-PanelMode 'all'
                }
            } until (($stats.loaded -and $stats.mode -eq 'all' -and $stats.total -gt 0) -or $watch.ElapsedMilliseconds -ge $deadline)
            $stats | ConvertTo-Json -Compress -Depth 4 | Write-Host
            if (-not $defaultImageSeen -or -not $stats.loaded -or -not $stats.footerVisible -or $stats.shown -ne 5 -or $stats.firstY -gt 15 -or $stats.secondY -le $stats.firstY -or $stats.listGap -lt 0 -or $stats.listGap -gt 14) { throw '默认图文、列表布局或分页异常。' }
            if ($stats.visibleBottomNav -ne 0) { throw '底部导航仍然显示。' }
            $check = Wait-UiTask (Invoke-Page @'
(() => {
  const rows = () => [...document.querySelectorAll('#xhs-batch .note-item')].filter(row => row.getClientRects().length);
  const first = rows()[0];
  const next = document.querySelector('[data-next]');
  const previous = document.querySelector('[data-previous]');
  const expected = Number(document.querySelector('#xhs-page-bar').dataset.batch);
  if (document.querySelector('[data-count]').textContent !== `本批 ${expected} 条`) return [{ mode: 'count', matches: false }];
  const seen = new Set(rows());
  const nextCovers = [...document.querySelectorAll('#xhs-batch .note-item')].slice(5, 10)
    .map(row => row.querySelector('.cover img')).filter(Boolean);
  if (!nextCovers.length || nextCovers.some(image => image.loading !== 'eager')) return [{ mode: 'preload', matches: false }];
  const pages = Math.ceil(expected / 5);
  for (let i = 1; i < pages && !next.disabled; i++) {
    next.click();
    if (rows().length !== Math.min(5, expected - i * 5)) return [{ mode: 'page', matches: false }];
    rows().forEach(row => seen.add(row));
  }
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 80, cancelable: true }));
  if (!next.disabled || document.querySelector('#xhs-page-bar output').textContent !== '已到本批末页，刷新可换一批') {
    const bar = document.querySelector('#xhs-page-bar');
    return [{ mode: 'end', matches: false, disabled: next.disabled, label: bar.querySelector('[data-page]').textContent,
      noteBottom: rows().at(-1)?.getBoundingClientRect().bottom, footerTop: bar.getBoundingClientRect().top,
      message: bar.querySelector('output').textContent }];
  }
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: -80, cancelable: true }));
  for (let i = 1; i < pages && !previous.disabled; i++) previous.click();
  if (seen.size !== expected || rows()[0] !== first) return [{ mode: 'page', matches: false }];
  const indicator = document.querySelector('[data-page]');
  const scrollers = [document.querySelector('#mfContainer'), document.scrollingElement];
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 80, cancelable: true }));
  const advanced = indicator.textContent.startsWith('2 /');
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 80, cancelable: true }));
  if (!advanced || !indicator.textContent.startsWith('2 /')) return [{ mode: 'wheel', matches: false }];
  scrollers.forEach(scroller => { scroller.scrollTop = 0; });
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: -80, cancelable: true }));
  if (!indicator.textContent.startsWith('1 /') || rows()[0] !== first) return [{ mode: 'reverse wheel', matches: false }];
  const theme = document.documentElement.dataset.xhsTheme;
  const filters = ['video', 'image'].map(mode => {
    window.xhsPanel.setAppearance(mode, theme);
    const candidates = [...document.querySelectorAll('#xhs-batch .note-item')].filter(row =>
      Boolean(row.querySelector('.play-icon')) === (mode === 'video'));
    const pages = Math.ceil(candidates.length / 5);
    let matches = rows().length === Math.min(5, candidates.length);
    for (let i = 1; i < pages; i++) {
      next.click();
      matches &&= rows().length === Math.min(5, candidates.length - i * 5);
    }
    return { mode, matches };
  });
  window.xhsPanel.setAppearance('all', theme);
  return filters;
})()
'@)
            foreach ($result in ($check | ConvertFrom-Json)) {
                if (-not $result.matches) { throw "筛选或翻页异常：$check" }
            }
            $normalHeight = $script:panelHeight
            try {
                $script:panelHeight = [Math]::Min($minHeight, $script:area.Height)
                Place-Panel $false
                $deadline = $watch.ElapsedMilliseconds + 2000
                do {
                    [Windows.Forms.Application]::DoEvents()
                    Start-Sleep -Milliseconds 100
                    $short = Wait-UiTask (Invoke-Page @'
(() => {
  const footer = document.querySelector('#xhs-page-bar')?.getBoundingClientRect();
  const rows = [...document.querySelectorAll('#xhs-batch .note-item:not([data-xhs-hidden])')];
  const visible = rows.filter(row => {
    const card = row.getBoundingClientRect();
    return card.height > 0 && card.top >= 0 && card.bottom <= footer.top + 1;
  });
  return { height: innerHeight, visible: visible.length };
})()
'@) | ConvertFrom-Json
                } until ($short.visible -eq 5 -or $watch.ElapsedMilliseconds -ge $deadline)
                if ($short.visible -ne 5) {
                    throw ('最小窗口下五条笔记未完整显示：' + ($short | ConvertTo-Json -Compress))
                }
                Write-Host 'PASS: five complete rows at the minimum window height'
            } finally {
                $script:panelHeight = $normalHeight
                Place-Panel $false
            }
            $playback = Wait-UiTask (Invoke-Page @'
(() => {
  const preview = document.createElement('video');
  const detail = document.createElement('video');
  let previewPaused = false;
  let detailPaused = false;
  preview.pause = () => { previewPaused = true; };
  detail.pause = () => { detailPaused = true; };
  document.querySelector('#exploreFeeds').append(preview);
  document.body.append(detail);
  preview.dispatchEvent(new Event('play'));
  detail.dispatchEvent(new Event('play'));
  preview.remove();
  detail.remove();
  return previewPaused && !detailPaused;
})()
'@)
            if ($playback -ne 'true') { throw '应拦截列表预览播放，并让详情视频继续播放。' }
            Write-Host 'PASS: feed video suppressed; detail video play event preserved'
            $previousTheme = $script:panelTheme
            $themeButton.PerformClick()
            $themeColor = Wait-UiTask (Invoke-Page 'getComputedStyle(document.documentElement).colorScheme')
            if ($script:panelTheme -eq $previousTheme -or ($themeColor | ConvertFrom-Json) -ne $script:panelTheme) { throw '深浅色切换失败。' }
            $timeOrigin = Wait-UiTask (Invoke-Page 'performance.timeOrigin')
            Set-PanelMode 'image'
            $busy = Wait-UiTask (Invoke-Page "(() => { const button = document.querySelector('[data-refresh]'); button.click(); return button.getAttribute('aria-busy'); })()")
            if (($busy | ConvertFrom-Json) -ne 'true') { throw '刷新未显示进行中。' }
            $deadline = $watch.ElapsedMilliseconds + 18000
            do {
                [Windows.Forms.Application]::DoEvents()
                Start-Sleep -Milliseconds 150
                $afterRefresh = Wait-UiTask (Invoke-Page @'
({ time: performance.timeOrigin, mode: document.documentElement.dataset.xhsPanel,
   theme: document.documentElement.dataset.xhsTheme,
   notice: document.querySelector('#xhs-page-bar')?.dataset.refreshResult,
   logged: Boolean(document.querySelector('[data-logged="1"]')) })
'@) | ConvertFrom-Json
            } until (($afterRefresh.time -gt [double]$timeOrigin -and $afterRefresh.notice -eq '刷新成功' -and $afterRefresh.mode -eq 'image' -and $afterRefresh.theme -eq $script:panelTheme) -or $watch.ElapsedMilliseconds -ge $deadline)
            if ($afterRefresh.time -le [double]$timeOrigin -or $afterRefresh.notice -ne '刷新成功' -or $afterRefresh.mode -ne 'image' -or $afterRefresh.theme -ne $script:panelTheme) {
                throw ('刷新反馈或状态异常：' + ($afterRefresh | ConvertTo-Json -Compress))
            }
            $themeButton.PerformClick()
            Set-PanelMode 'all'
            if ($CheckSavedSession) {
                if (-not $stats.logged -or -not $afterRefresh.logged) { throw '网站未确认现有资料中的登录状态。' }
                Set-PanelMode 'image'
                $target = Wait-UiTask (Invoke-Page @'
(() => {
  document.querySelector('[data-next]').click();
  const row = document.querySelector('#xhs-batch .note-item:not([data-xhs-hidden])');
  const id = row?.dataset.noteId || row?.querySelector('a.cover')?.pathname;
  const page = document.querySelector('[data-page]').textContent;
  row?.querySelector('a.cover')?.click();
  return { id, page };
})()
'@) | ConvertFrom-Json
                $deadline = $watch.ElapsedMilliseconds + 10000
                do {
                    [Windows.Forms.Application]::DoEvents()
                    Start-Sleep -Milliseconds 150
                    $sliderReady = Wait-UiTask (Invoke-Page "Boolean(document.querySelector('.xhs-slider-container .swiper-slide-active img')?.naturalWidth)")
                } until ($sliderReady -eq 'true' -or $watch.ElapsedMilliseconds -ge $deadline)
                if ($sliderReady -ne 'true') { throw '图文笔记内未显示图片。' }
                $layout = Wait-UiTask (Invoke-Page @'
(() => {
  const detail = document.querySelector('.note-detail-mask') || document.querySelector('#noteContainer');
  const publishers = [...detail.querySelectorAll('.author-wrapper > .info > .avatar-click')];
  const closeWidth = [...detail.querySelectorAll('.close-box')].find(button => button.getBoundingClientRect().width)
    ?.getBoundingClientRect().width;
  return { publishers: publishers.length, shown: publishers.filter(el => el.getClientRects().length).length, closeWidth };
})()
'@) | ConvertFrom-Json
                $layout | ConvertTo-Json -Compress | Write-Host
                if (-not $layout.publishers -or $layout.shown -ne 0 -or -not $layout.closeWidth -or $layout.closeWidth -gt 30) {
                    throw '详情顶部仍遮挡内容或关闭入口不可用。'
                }
                $null = Wait-UiTask (Invoke-Page "document.querySelector('.xhs-slider-container .swiper-slide-active img').click()")
                $deadline = $watch.ElapsedMilliseconds + 8000
                do {
                    [Windows.Forms.Application]::DoEvents()
                    Start-Sleep -Milliseconds 150
                    $preview = Wait-UiTask (Invoke-Page @'
(() => {
  const modal = document.querySelector('.preview-modal');
  const toolbar = modal?.querySelector('.preview-toolbar');
  const image = modal?.querySelector('.preview-content img');
  if (!toolbar || !image?.naturalWidth) return null;
  const rail = toolbar.getBoundingClientRect();
  const photo = image.getBoundingClientRect();
  const buttons = [...toolbar.querySelectorAll('.preview-toolbar-btn, .preview-toolbar-pager-num, .preview-toolbar-size-num')];
  return {
    viewport: innerWidth, railWidth: Math.round(rail.width), controls: buttons.length,
    bounds: [photo.left, photo.top, photo.right, photo.bottom, rail.top].map(Math.round),
    railFits: rail.left >= 0 && rail.right <= innerWidth && buttons.every(button => {
      const rect = button.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth;
    }),
    photoFits: photo.left >= -1 && photo.right <= innerWidth + 1 && photo.top >= -1 && photo.bottom <= rail.top + 1
  };
})()
'@) | ConvertFrom-Json
                } until ($preview -or $watch.ElapsedMilliseconds -ge $deadline)
                $preview | ConvertTo-Json -Compress | Write-Host
                if (-not $preview.railFits -or -not $preview.photoFits -or $preview.controls -lt 4) { throw '窄窗图片查看器的图片或工具栏超出了可见区域。' }
                $previewTheme = Wait-UiTask (Invoke-Page @'
(() => {
  const root = document.documentElement;
  const { xhsPanel: mode, xhsTheme: original } = root.dataset;
  const modal = document.querySelector('.preview-modal');
  const selectors = ['.close-icon-wrapper', '.preview-toolbar', '.xhs-image-fit'];
  const results = ['light', 'dark'].map(theme => {
    window.xhsPanel.setAppearance(mode, theme);
    const base = theme === 'light' ? 'rgb(230, 235, 242)' : 'rgb(17, 21, 30)';
    const surface = theme === 'light' ? 'rgb(248, 250, 253)' : 'rgb(34, 42, 56)';
    const ink = theme === 'light' ? 'rgb(41, 54, 74)' : 'rgb(238, 241, 247)';
    return getComputedStyle(modal).backgroundImage.includes(base)
      && selectors.every(selector => {
        const style = getComputedStyle(modal.querySelector(selector));
        return style.backgroundColor === surface && style.color === ink;
      })
      && [...modal.querySelectorAll('.preview-toolbar-pager-num, .preview-toolbar-size-num')]
        .every(label => getComputedStyle(label).color === ink);
  });
  window.xhsPanel.setAppearance(mode, original);
  return results.every(Boolean);
})()
'@)
                if ($previewTheme -ne 'true') { throw '图片查看器未跟随浅色和深色主题。' }
                $reading = Wait-UiTask (Invoke-Page @'
(() => {
  const modal = document.querySelector('.preview-modal');
  const photo = modal.querySelector('.preview-content img');
  photo.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  const reader = modal.querySelector('.xhs-read-image');
  const image = reader?.querySelector('img');
  const active = modal.hasAttribute('data-xhs-width-mode') && !reader.hidden &&
    image.src === (photo.currentSrc || photo.src) &&
    Math.abs(image.getBoundingClientRect().width - reader.clientWidth) < 2;
  modal.querySelector('.xhs-image-fit')?.click();
  return active && reader.hidden && !modal.hasAttribute('data-xhs-width-mode');
})()
'@)
                if ($reading -ne 'true') { throw '长图按宽度阅读或恢复适应窗口失败。' }
                $null = Wait-UiTask (Invoke-Page "document.querySelector('.preview-modal .close-icon-wrapper').click()")
                Start-Sleep -Milliseconds 250
                [Windows.Forms.Application]::DoEvents()
                $closed = Wait-UiTask (Invoke-Page "Boolean(!document.querySelector('.preview-modal') && document.querySelector('.xhs-slider-container'))")
                if ($closed -ne 'true') { throw '关闭图片预览后未返回笔记。' }
                $noteClosed = Wait-UiTask (Invoke-Page @'
(() => {
  const close = [...document.querySelectorAll('.note-detail-mask .close-box, #noteContainer .close-box')]
    .find(button => button.getClientRects().length);
  if (!close) return false;
  close.click();
  return true;
})()
'@)
                if ($noteClosed -ne 'true') { $back.PerformClick() }
                $deadline = $watch.ElapsedMilliseconds + 6000
                do {
                    [Windows.Forms.Application]::DoEvents()
                    Start-Sleep -Milliseconds 100
                    $returned = Wait-UiTask (Invoke-Page @'
(() => {
  const row = document.querySelector('.note-item[data-xhs-returned]');
  const saved = JSON.parse(sessionStorage.getItem('xhsPanelReturnTarget') || 'null');
  return { id: row?.dataset.noteId || row?.querySelector('a.cover')?.pathname,
           page: document.querySelector('[data-page]')?.textContent,
           saved: Boolean(saved), viaLink: Boolean(saved?.viaLink),
           isList: /^\/explore\/?$/.test(location.pathname),
           mode: document.documentElement.dataset.xhsPanel,
           batch: Number(document.querySelector('#xhs-page-bar')?.dataset.batch || 0) };
})()
'@) | ConvertFrom-Json
                } until ($returned.id -or $watch.ElapsedMilliseconds -ge $deadline)
                if (-not $target.id -or $returned.id -ne $target.id -or $returned.page -ne $target.page) {
                    $returned.PSObject.Properties.Remove('id')
                    throw ("从详情返回后未定位原笔记。原页 $($target.page)；返回状态 " + ($returned | ConvertTo-Json -Compress))
                }
                Set-PanelMode 'all'
                $late = Wait-UiTask (Invoke-Page @'
(() => {
  const next = document.querySelector('[data-next]');
  const pages = Math.ceil(Number(document.querySelector('#xhs-page-bar').dataset.batch) / 5);
  const page = document.querySelector('[data-page]');
  for (let i = 1; i < pages && !next.disabled; i++) next.click();
  const row = document.querySelector('#xhs-batch .note-item:not([data-xhs-hidden])');
  row?.querySelector('.cover')?.click();
  return { id: row?.dataset.noteId, page: page.textContent };
})()
'@) | ConvertFrom-Json
                $deadline = $watch.ElapsedMilliseconds + 8000
                do {
                    [Windows.Forms.Application]::DoEvents()
                    Start-Sleep -Milliseconds 100
                    $lateOpened = Wait-UiTask (Invoke-Page "Boolean(document.querySelector('#noteContainer, .note-detail-mask'))")
                } until ($lateOpened -eq 'true' -or $watch.ElapsedMilliseconds -ge $deadline)
                if ($lateOpened -ne 'true') { throw '末页笔记未能打开。' }
                $back.PerformClick()
                $deadline = $watch.ElapsedMilliseconds + 8000
                do {
                    [Windows.Forms.Application]::DoEvents()
                    Start-Sleep -Milliseconds 100
                    $lateReturned = Wait-UiTask (Invoke-Page @'
({ id: document.querySelector('#xhs-batch [data-xhs-returned]')?.dataset.noteId,
   page: document.querySelector('[data-page]')?.textContent })
'@) | ConvertFrom-Json
                } until ($lateReturned.id -or $watch.ElapsedMilliseconds -ge $deadline)
                if ($lateReturned.id -ne $late.id -or $lateReturned.page -ne $late.page) {
                    throw "末页打开笔记后返回异常，原页 $($late.page)，返回 $($lateReturned.page)。"
                }
                Write-Host "PASS: late-page navigation and return ($($late.page))"
                Place-Panel $true
                $suspended = Wait-UiTask $view.CoreWebView2.TrySuspendAsync()
                Place-Panel $false
                if (-not $suspended -or $view.CoreWebView2.IsSuspended) {
                    throw '隐藏网页休眠或展开恢复失败。'
                }
                Write-Host 'PASS: signed-in session, settings, reading flows, and WebView suspension/resume'
                $form.Close()
                return
            }
            $size = $form.Size
            Place-Panel $true
            $foldedThickness = if ($script:dockSide -eq 'top') { $form.Height } else { $form.Width }
            if ($foldedThickness -ne $edgeWidth -or $view.Visible) { throw '窗口收起失败。' }
            Place-Panel $false
            if ($form.Size -ne $size -or -not $view.Visible) { throw '窗口展开失败。' }
            $pageBefore = Wait-UiTask (Invoke-Page "document.querySelector('[data-next]').click(); document.querySelector('[data-page]').textContent")
            Place-Panel $true
            Place-Panel $false
            $pageAfter = Wait-UiTask (Invoke-Page "document.querySelector('[data-page]').textContent")
            if ($pageBefore -notmatch '2 /' -or $pageBefore -ne $pageAfter) { throw '窗口展开后页码变化。' }
            $null = Wait-UiTask (Invoke-Page "document.querySelector('#xhs-batch .note-item:not([data-xhs-hidden]) a.cover').click()")
            $deadline = $watch.ElapsedMilliseconds + 8000
            do {
                [Windows.Forms.Application]::DoEvents()
                Start-Sleep -Milliseconds 150
                $opened = Wait-UiTask (Invoke-Page @'
Boolean(document.querySelector('#noteContainer, .note-detail-mask') ||
  /^\/explore\//.test(location.pathname) || /扫码/.test(document.body?.innerText || ''))
'@)
            } until ($opened -eq 'true' -or $watch.ElapsedMilliseconds -ge $deadline)
            if ($opened -ne 'true') { throw '笔记入口未打开详情或登录提示。' }

            $cookieName = 'xhs_panel_switch_check'
            $core.CookieManager.AddOrUpdateCookie($core.CookieManager.CreateCookie($cookieName, 'probe', '.xiaohongshu.com', '/'))
            $beforeSwitch = Wait-UiTask ($core.CookieManager.GetCookiesAsync($loginPage))
            if (-not ($beforeSwitch | Where-Object Name -eq $cookieName)) { throw '切换账号测试未写入测试 Cookie。' }
            Switch-PanelAccount
            $afterSwitch = Wait-UiTask ($core.CookieManager.GetCookiesAsync($loginPage))
            if ($afterSwitch | Where-Object Name -eq $cookieName) { throw '切换账号后仍保留旧会话的测试 Cookie。' }
            $deadline = $watch.ElapsedMilliseconds + 12000
            do {
                [Windows.Forms.Application]::DoEvents()
                Start-Sleep -Milliseconds 150
                $loginStatus = Wait-UiTask (Invoke-Page @'
({ path: location.pathname, ready: /扫码|获取验证码/.test(document.body?.innerText || '') })
'@) | ConvertFrom-Json
            } until ($loginStatus.ready -or $watch.ElapsedMilliseconds -ge $deadline)
            if (-not $loginStatus.ready) { throw ('登录入口未显示：' + ($loginStatus | ConvertTo-Json -Compress)) }
            Write-Host 'PASS: isolated session cookie cleared and login page opened'
            Write-Host 'PASS: live feed, filters, themes, refresh, fold and restore, note and sign-in'
            $form.Close()
        } catch {
            $script:failure = $_
            $form.Close()
        }
    })
    [Windows.Forms.Application]::Run($form)
    if ($script:failure) { throw $script:failure }
} catch {
    if ($SelfCheck) { throw }
    $null = [Windows.Forms.MessageBox]::Show($_.Exception.Message, '小红书小窗', 'OK', 'Error')
} finally {
    if ($script:hotkeyRegistered) {
        $null = $script:hotkeyNative::UnregisterHotKey($script:hotkeyWindow, $script:hotkeyId)
        [Windows.Forms.Application]::RemoveMessageFilter($script:hotkeyFilter)
    }
    if ($timer) { $timer.Dispose() }
    if ($view) { $view.Dispose() }
    if ($form) { $form.Dispose() }
    if ($settingsMenu) { $settingsMenu.Dispose() }
    if ($tips) { $tips.Dispose() }
    if ($showRequest) { $showRequest.Dispose() }
    if ($singleInstance) { $singleInstance.Dispose() }
}
