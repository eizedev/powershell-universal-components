#Requires -Version 7.4

<#
.SYNOPSIS
    The text of THIRD-PARTY-NOTICES.txt for a component module: the licence and NOTICE files of every
    runtime package in its package-lock.json.

.DESCRIPTION
    Bundled libraries keep their licences: Apache-2.0 and BSD ask for the text and NOTICE with every
    copy. Each runtime package (not dev) contributes a header line and its LICENSE and NOTICE files.
    For a package that ships none, build/licenses/<package>.txt holds the licence of its source
    repository: a first line "Version: <version>", a line "Source: <address>" whose path names that
    version (/<version>/ or /v<version>/), then the text (<package>@<version>.txt for a second
    version of a package in the lock file). When either is not the locked version, the
    build stops, so the licence is checked again after an update. Without such a file, the notice
    uses the licence its package.json names. A library inside a package that the package's own files leave out has
    its licence in build/licenses/<package>+<library>.txt, in the same form. An optional package that is not installed
    (one for another platform) is not in the bundle and is left out. Any other package that is in the
    lock file but not installed stops the build: run npm ci first.

.PARAMETER Path
    The module's source folder, with package-lock.json and node_modules/.

.EXAMPLE
    ./build/Get-ThirdPartyNotice.ps1 -Path modules/PowerShellUniversal.Component.ECharts

.OUTPUTS
    System.String: the lines of the notices file.
#>
[CmdletBinding()]
[OutputType([string])]
param([Parameter(Mandatory)][string]$Path)
$ErrorActionPreference = 'Stop'

$overrides = Join-Path $PSScriptRoot 'licenses'

function Get-CheckedLicence([string]$File, [string]$Locked) {
    $version, $licence = (Get-Content -LiteralPath $File -Raw) -split '\r?\n', 2
    $source = ($licence -split '\r?\n', 2)[0]
    if ($version -ne "Version: $Locked" -or $source -notmatch "^Source: \S*[/@]v?$([regex]::Escape($Locked))/") {
        throw ('{0} is for "{1}" ({2}), the lock file has {3}: check the licence of that version and update the file.' -f $File, $version, $source, $Locked)
    }
    $licence
}

$lock = Get-Content -LiteralPath (Join-Path $Path 'package-lock.json') -Raw | ConvertFrom-Json -AsHashtable
foreach ($entry in $lock.packages.GetEnumerator() | Sort-Object Key) {
    if (-not $entry.Key -or $entry.Value.dev) { continue }
    $dir = Join-Path $Path $entry.Key
    if (-not (Test-Path -LiteralPath $dir -PathType Container)) {
        # an optional package for another platform is in the lock but not installed, and not in the bundle
        if ($entry.Value.optional) { continue }
        throw ('{0} is in package-lock.json but not installed; run npm ci in {1}.' -f $entry.Key, $Path)
    }
    $files = @(Get-ChildItem -LiteralPath $dir -File -ErrorAction Ignore | Where-Object Name -Match '^(LICEN[CS]E|NOTICE)(\.(md|txt))?$')
    '=' * 78
    '{0} {1} ({2})' -f ($entry.Key -replace '^.*node_modules/', ''), $entry.Value.version, $entry.Value.license
    '=' * 78
    $override = Join-Path $overrides "$($entry.Key -replace '^.*node_modules/', '').txt"
    # a second version of a package in the lock file has a file of its own
    $second = $override -replace '\.txt$', "@$($entry.Value.version).txt"
    if (Test-Path -LiteralPath $second) { $override = $second }
    if ($files.Count -eq 0 -and (Test-Path -LiteralPath $override)) {
        $licence = Get-CheckedLicence -File $override -Locked $entry.Value.version
        'The package ships no licence file. The licence of its source repository:'
        $licence
    }
    elseif ($files.Count -eq 0) {
        # some packages ship no licence file; their package.json names the licence
        $pkg = Get-Content -LiteralPath (Join-Path $dir 'package.json') -Raw | ConvertFrom-Json
        'The package ships no licence file. License: {0}; author: {1}.' -f $pkg.license, $(if ($pkg.author -is [string]) { $pkg.author } elseif ($pkg.author) { $pkg.author.name } else { 'not stated' })
    }
    foreach ($file in $files) { Get-Content -LiteralPath $file.FullName -Raw }
    $folder, $name = (Split-Path $override), (Split-Path $override -LeafBase)
    if (Test-Path -LiteralPath $folder) {
        foreach ($file in Get-ChildItem -LiteralPath $folder -File | Where-Object { $_.Name -like "$name+*.txt" }) { Get-CheckedLicence -File $file.FullName -Locked $entry.Value.version }
    }
}
