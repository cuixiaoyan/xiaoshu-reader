param(
    [string]$Destination = (Join-Path $PSScriptRoot 'webview2'),
    [string]$PackagePath
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$download = -not $PackagePath
$package = if ($download) {
    Join-Path ([IO.Path]::GetTempPath()) ('xhs-webview2-' + [Guid]::NewGuid().ToString('N') + '.nupkg')
} else {
    (Get-Item -LiteralPath $PackagePath).FullName
}
$url = 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg'
$expectedHash = 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74'
$entries = @(
    'lib/net462/Microsoft.Web.WebView2.Core.dll'
    'lib/net462/Microsoft.Web.WebView2.WinForms.dll'
    'runtimes/win-x64/native/WebView2Loader.dll'
    'LICENSE.txt'
)

try {
    if ($download) {
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $package -TimeoutSec 120
    }
    if ((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ne $expectedHash) {
        throw 'The WebView2 package SHA-256 did not match the pinned release.'
    }

    $zip = [IO.Compression.ZipFile]::OpenRead($package)
    try {
        $dependencies = foreach ($path in $entries) {
            $file = $zip.GetEntry($path)
            if (-not $file) { throw "Missing package entry: $path" }
            $file
        }
        $directory = [IO.Directory]::CreateDirectory($Destination)
        foreach ($file in $dependencies) {
            $target = Join-Path $directory.FullName ([IO.Path]::GetFileName($file.FullName))
            [IO.Compression.ZipFileExtensions]::ExtractToFile($file, $target, $true)
        }
    } finally { $zip.Dispose() }

    Write-Host "WebView2 SDK ready: $($directory.FullName)"
} finally {
    if ($download -and (Test-Path -LiteralPath $package -PathType Leaf)) { Remove-Item -LiteralPath $package }
}
