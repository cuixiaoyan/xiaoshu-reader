var shell = new ActiveXObject("WScript.Shell");
var files = new ActiveXObject("Scripting.FileSystemObject");
var panel = files.BuildPath(files.GetParentFolderName(WScript.ScriptFullName), "Panel.ps1");
var powershell = shell.ExpandEnvironmentStrings("%SystemRoot%") + "\\System32\\WindowsPowerShell\\v1.0\\powershell.exe";
shell.Run('"' + powershell + '" -NoLogo -NoProfile -Sta -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File "' + panel + '"', 0, false);
