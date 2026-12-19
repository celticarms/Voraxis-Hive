#Requires -Version 7.0
# Build the same installable folder that players get from GitHub Releases.
# A test profile also contains saves, logs and other mods. Naming each
# file keeps those out, even when you work in a busy directory.
param([string] $Destination = $PSScriptRoot)
$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'local.voraxis'
$manifest = Get-Content -Raw -LiteralPath (Join-Path $source 'mod.json') | ConvertFrom-Json
if ($manifest.id -ne 'local.voraxis' -or $manifest.script -ne 'main.js' -or
    $manifest.version -notmatch '^\d+\.\d+\.\d+$') { throw 'Unexpected Voraxis manifest' }
# List every model explicitly. A missing file should stop the build before
# it creates the ZIP. A wildcard would silently omit that creature and could
# also ship an artist's backup copy from the same folder.
# Dropnauts includes the Workshop preview in the mod hash. Keep the
# same PNG in both downloads so players from either source match.
$files = @(
    'main.js', 'mod.json', 'README.md', 'registry.json', 'preview.png'
    'models/README.md'
    'models/skitterling.json'
    'models/riftclaw.json'
    'models/spinecaster.json'
    'models/hive-warrior.json'
    'models/siege-behemoth.json'
    'models/broodmother.json'
    'models/skyreaver.json'
    'models/hive-spire.json'
    'models/spore-spire.json'
    'models/hive-lance.json'
)
$content = @{}
foreach ($name in $files) {
    $content[$name] = [IO.File]::ReadAllBytes((Join-Path $source $name))
}
$code = [Text.Encoding]::UTF8.GetString($content['main.js'])
if ($code -match 'console\.warn\(.LIB |function defendBase\(|__director\.setSpeed|test-instrumented') {
    throw 'A playtest driver is present in the release source'
}
$guide = [Text.Encoding]::UTF8.GetString($content['README.md'])
if (-not $guide.StartsWith("# Voraxis Hive $($manifest.version)" + [char]10) -and
    -not $guide.StartsWith("# Voraxis Hive $($manifest.version)" + [char]13)) {
    throw 'Update the field guide to match the manifest first'
}
$outDir = (Resolve-Path -LiteralPath $Destination).Path
$file = Join-Path $outDir "Voraxis-Hive-$($manifest.version).zip"
# Use stable file order, paths and timestamps. A rebuild on the same runtime
# should have the same checksum even if the checkout happened weeks later.
# CreateNew also protects earlier release files from accidental replacement.
$stream = [IO.File]::Open($file, [IO.FileMode]::CreateNew)
try {
    $zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($name in $files) {
            $entry = $zip.CreateEntry("local.voraxis/$name", [IO.Compression.CompressionLevel]::Optimal)
            $entry.LastWriteTime = [DateTimeOffset]::new(2000, 1, 1, 0, 0, 0, [TimeSpan]::Zero)
            $entry.ExternalAttributes = 0
            $part = $entry.Open()
            try { $part.Write($content[$name], 0, $content[$name].Length) }
            finally { $part.Dispose() }
        }
    } finally { $zip.Dispose() }
} finally { $stream.Dispose() }
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash.ToLowerInvariant()
"$hash  $([IO.Path]::GetFileName($file))"
