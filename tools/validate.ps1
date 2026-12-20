#Requires -Version 7.0
# Run with pwsh -NoProfile -File tools/validate.ps1 path/to/poses.json -Backend Warp
# The DLLs come from Steam's bundled Chromium renderer. This test uses a
# local 1x1 offscreen surface and a software backend. It needs neither an
# open game nor a Steam session. Pass -Backend Both for an extra translation
# check through Microsoft's D3D11 software driver on Windows.
# Supply a fragment shader with a vertex shader for a link-only test.
# -Tolerance controls the absolute error allowed for feedback cases.
[CmdletBinding()]
param(
    [Parameter(Mandatory, Position=0)] [string]$Path,
    [ValidateSet('SwiftShader','Warp','Both')] [string]$Backend='SwiftShader',
    [double]$Tolerance=0.0002,
    [string]$AngleDirectory='C:\Program Files (x86)\Steam\bin\cef\cef.win64'
)
$ErrorActionPreference='Stop'
if (-not [Environment]::Is64BitProcess -or -not $IsWindows) {
    throw 'Use 64-bit PowerShell 7 on Windows.'
}
$json = if ($Path -eq '-') { [Console]::In.ReadToEnd() } else {
    [IO.File]::ReadAllText((Resolve-Path -LiteralPath $Path).Path)
}
if ([string]::IsNullOrWhiteSpace($json)) { throw 'The input needs at least one test case.' }
foreach ($file in 'libGLESv2.dll','libEGL.dll') {
    $library=(Resolve-Path -LiteralPath (Join-Path $AngleDirectory $file)).Path
    [void][Runtime.InteropServices.NativeLibrary]::Load($library)
}
if (-not ('Voraxis.AngleValidator' -as [type])) {
    Add-Type -Path (Join-Path $PSScriptRoot 'AngleValidator.cs')
}
if ($Backend -ne 'Warp') { [Voraxis.AngleValidator]::Run($json,$false,$Tolerance) }
if ($Backend -ne 'SwiftShader') { [Voraxis.AngleValidator]::Run($json,$true,$Tolerance) }
