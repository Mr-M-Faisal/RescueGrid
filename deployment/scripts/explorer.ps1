# Local Explorer preference. Only directories made hidden by this script are restored.
[CmdletBinding(SupportsShouldProcess)]
param([switch]$Undo)

$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'This script requires Windows.' }
$root = (Get-Item -LiteralPath (Join-Path $PSScriptRoot '..\..')).FullName
if (!(Test-Path -LiteralPath (Join-Path $root 'package.json') -PathType Leaf)) {
    throw 'Run the copy inside the RescueGrid checkout.'
}
$allowed = @('node_modules', '.local', '.git')
$prefs = Join-Path $env:LOCALAPPDATA 'RescueGrid'
$hash = [System.Security.Cryptography.SHA256]::Create()
try {
    $key = [BitConverter]::ToString($hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($root.ToUpperInvariant()))).Replace('-', '')
} finally {
    $hash.Dispose()
}
$record = Join-Path $prefs "explorer-$key.txt"
$changed = @()
if (Test-Path -LiteralPath $record) {
    $changed = @(Get-Content -LiteralPath $record | Where-Object { $_ -in $allowed })
}
foreach ($name in $allowed) {
    $path = Join-Path $root $name
    if (!(Test-Path -LiteralPath $path -PathType Container)) { continue }
    $item = Get-Item -LiteralPath $path -Force
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
    $hidden = [IO.FileAttributes]::Hidden
    if ($Undo) {
        if ($name -notin $changed) { continue }
        if ($PSCmdlet.ShouldProcess($path, 'Restore previous visibility')) {
            $item.Attributes = $item.Attributes -band (-bnot $hidden)
            $changed = @($changed | Where-Object { $_ -ne $name })
            [IO.File]::WriteAllLines($record, [string[]]$changed)
        }
    } elseif (!($item.Attributes -band $hidden) -and $PSCmdlet.ShouldProcess($path, 'Hide in Explorer')) {
        [IO.Directory]::CreateDirectory($prefs) | Out-Null
        if ($name -notin $changed) {
            $changed += $name
            [IO.File]::WriteAllLines($record, [string[]]$changed)
        }
        $item.Attributes = $item.Attributes -bor $hidden
    }
}
