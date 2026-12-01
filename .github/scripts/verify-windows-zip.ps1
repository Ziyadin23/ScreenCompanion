param([string]$DesktopRoot = (Join-Path $PSScriptRoot '../../desktop'))

$ErrorActionPreference = 'Stop'
$DesktopRoot = (Resolve-Path -LiteralPath $DesktopRoot).ProviderPath
$utf8NoBom = [Text.UTF8Encoding]::new($false)
$version = (Get-Content -Raw -LiteralPath (Join-Path $DesktopRoot 'package.json') | ConvertFrom-Json).version
if ([string]::IsNullOrWhiteSpace($version)) { throw 'Missing version in package.json.' }
$version = $version.Trim()
$exeName = "SC-v$version.exe"
$readmeName = "SC-v$version-README.txt"
$zipPath = Join-Path $DesktopRoot "dist/SC-v$version.zip"
$exeHash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $DesktopRoot "dist/$exeName")).Hash.ToLowerInvariant()
$templatePath = Join-Path $DesktopRoot 'scripts/README-PORTABLE.txt'
$template = [IO.File]::ReadAllText($templatePath, $utf8NoBom)
if (-not $template.Contains('{{VERSION}}')) {
    throw 'Portable README template is missing the {{VERSION}} placeholder.'
}
$normalized = [regex]::Replace($template, '\r\n?', "`n")
$rendered = $normalized.Replace('{{VERSION}}', $version)
if ($rendered -match '\{\{[^}]+\}\}') {
    throw 'Rendered portable README contains unresolved placeholders.'
}
if (-not $rendered.EndsWith("`n")) {
    $rendered += "`n"
}
$expectedReadmeBytes = $utf8NoBom.GetBytes($rendered)
$sha256 = [Security.Cryptography.SHA256]::Create()
try {
    $readmeHash = [BitConverter]::ToString($sha256.ComputeHash($expectedReadmeBytes)).Replace('-', '').ToLowerInvariant()
} finally {
    $sha256.Dispose()
}
$standaloneReadmePath = Join-Path $DesktopRoot "dist/$readmeName"
if (-not (Test-Path -LiteralPath $standaloneReadmePath -PathType Leaf)) {
    throw "Missing rendered portable README: $readmeName."
}
$standaloneReadmeHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $standaloneReadmePath).Hash.ToLowerInvariant()
if ($standaloneReadmeHash -cne $readmeHash) {
    throw "Rendered README bytes differ for $readmeName."
}
$validator = Join-Path $PSScriptRoot 'verify-windows-zip.mjs'
$PSNativeCommandUseErrorActionPreference = $false
$message = & node $validator $zipPath $exeName $exeHash $readmeHash 2>&1
if ($LASTEXITCODE -ne 0) { throw ($message -join [Environment]::NewLine) }
Write-Output "Verified $exeName, $readmeName and README.txt against the build inputs."
