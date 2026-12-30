Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor /SOLID lzma
!include "MUI2.nsh"
!include "x64.nsh"
!define APP "小红书小窗"
!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\XiaoshuReader"
!define MUI_ICON "../../assets/app.ico"
Name "${APP}"
OutFile "../../XiaoshuReader-${VERSION}-windows-x64-setup.exe"
InstallDir "$LOCALAPPDATA\Programs\XiaoshuReader"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "FileDescription" "${APP} 安装程序"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Xiaoshu Reader contributors"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

!macro checkRunning
  System::Call 'kernel32::OpenMutexW(i 0x100000, i 0, w "Local\XhsCornerPanel") p.r0'
  ${If} $0 P<> 0
    System::Call 'kernel32::CloseHandle(p r0)'
    MessageBox MB_OK|MB_ICONEXCLAMATION "请先退出小红书小窗，然后重试。" /SD IDOK
    Abort
  ${EndIf}
!macroend

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK "请使用 64 位 Windows。" /SD IDOK
    Abort
  ${EndIf}
  !insertmacro checkRunning
FunctionEnd

Function un.onInit
  !insertmacro checkRunning
FunctionEnd

Section
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File "../../Panel.ps1"
  File "../../Feed.js"
  File "../../Launch.cmd"
  File "../../StartPanel.js"
  SetOutPath "$INSTDIR\assets"
  File "../../assets/app.ico"
  SetOutPath "$INSTDIR\webview2"
  File "../../webview2/Microsoft.Web.WebView2.Core.dll"
  File "../../webview2/Microsoft.Web.WebView2.WinForms.dll"
  File "../../webview2/WebView2Loader.dll"
  File "../../webview2/LICENSE.txt"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\小红书小窗（安装版）.lnk" "$WINDIR\System32\wscript.exe" '"$INSTDIR\StartPanel.js"' "$INSTDIR\assets\app.ico"
  CreateShortcut "$SMPROGRAMS\小红书小窗.lnk" "$WINDIR\System32\wscript.exe" '"$INSTDIR\StartPanel.js"' "$INSTDIR\assets\app.ico"
  WriteRegStr HKCU "${REGKEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${REGKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${REGKEY}" "DisplayIcon" "$INSTDIR\assets\app.ico"
  WriteRegStr HKCU "${REGKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${REGKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${REGKEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Delete "$DESKTOP\小红书小窗（安装版）.lnk"
  Delete "$SMPROGRAMS\小红书小窗.lnk"
  DeleteRegKey HKCU "${REGKEY}"
  Delete "$INSTDIR\Panel.ps1"
  Delete "$INSTDIR\Feed.js"
  Delete "$INSTDIR\StartPanel.js"
  Delete "$INSTDIR\Launch.cmd"
  Delete "$INSTDIR\assets\app.ico"
  Delete "$INSTDIR\webview2\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\webview2\Microsoft.Web.WebView2.WinForms.dll"
  Delete "$INSTDIR\webview2\WebView2Loader.dll"
  Delete "$INSTDIR\webview2\LICENSE.txt"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR\assets"
  RMDir "$INSTDIR\webview2"
  RMDir "$INSTDIR"
SectionEnd
