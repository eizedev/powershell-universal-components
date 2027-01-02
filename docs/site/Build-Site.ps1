#Requires -Version 7.4

<#
.SYNOPSIS
    Prepares the live parts of the documentation site: the examples, the command reference and the
    script that draws the charts. Zensical then builds the site from docs/ (zensical build).
.DESCRIPTION
    Runs every example in examples*.ps1 outside PSU with the real New-UDEChart, New-UDPerspective,
    New-UDPivotReport, New-UDEventCalendar, New-UDSurvey, New-UDGantt, New-UDTour, New-UDBarcode, New-UDCommandPalette or the media module's commands. What PSU provides is replaced by stubs: its [Endpoint] type, New-UDDynamic (draws
    its -Content), the components a tour points at (TourExample.ps1), a signed-in reader ($User, $Roles) and the app's $Repository. Invoke-RestMethod
    answers from the snapshots in data/ (see data/SOURCES.md), so the build needs no network and the
    examples still show the real call. It writes, all of it generated and not committed:

    - docs/site/generated/examples/<id>.md: the example's text, the placeholder the chart is drawn into
      and the example's code, followed by the code as a whole app script when the example has an App
      title; the pages in docs/ include it with --8<-- "examples/<id>.md".
    - docs/site/generated/reference/<command>.md: the parameters of every exported command, from the
      comment-based help; included by the reference pages.
    - docs/assets/charts/: charts.js (webpack, the modules' own React components), its lazy
      Perspective, pivot, event calendar, survey, Gantt, media, tour, barcode and command palette chunks and examples.json (the props of every example).
    - docs/assets/images/: the screenshots from assets/ that the pages show, the icon the site uses
      as logo and favicon, and the social preview its Open Graph tags name (overrides/main.html).
    - docs/robots.txt: allows every page and names the sitemap, from site_url in zensical.toml.

    Fails when an example is included by no page, so the examples and the pages stay in step.
.PARAMETER SkipNpmInstall
    Use the installed node_modules (faster when building repeatedly).
.EXAMPLE
    ./docs/site/Build-Site.ps1; uv run --with zensical zensical serve
#>
# $User, $Roles and $Repository below are read by the examples' commands, not by this script
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseDeclaredVarsMoreThanAssignments', '', Justification = 'PSU variables for the examples')]
[CmdletBinding()]
param(
    [switch]$SkipNpmInstall
)

$ErrorActionPreference = 'Stop'
$site = $PSScriptRoot
$repo = (Resolve-Path (Join-Path $site '..' '..')).Path
$docs = Join-Path $repo 'docs'
$generated = Join-Path $site 'generated'
$charts = Join-Path $docs 'assets' 'charts'
$modulesDir = Join-Path $repo 'modules'
# the modules whose commands the site documents and whose examples it runs: every folder in modules/,
# the demo modules last (each requires its component module, imported before it)
$moduleNames = @(Get-ChildItem -LiteralPath $modulesDir -Directory | Sort-Object { $_.Name.EndsWith('.Demo') }, Name | ForEach-Object Name)

# PSU's endpoint type, as in the Pester tests: event script blocks become a marker the page replaces
. (Join-Path $repo 'build' 'Add-EndpointType.ps1')
. (Join-Path $site 'Get-SurveyListAnswer.ps1')
. (Join-Path $site 'Get-CommandSearchAnswer.ps1')
. (Join-Path $site 'Format-HelpText.ps1')
. (Join-Path $site 'TourExample.ps1')
# a public API in an example: the snapshot of that address in data/ (data/<host>/<path>, or the file
# data/Addresses.psd1 names for an address with a query string), returned as Invoke-RestMethod returns
# JSON (an array is one object in the pipeline, as there)
$snapshotOf = Import-PowerShellDataFile -LiteralPath (Join-Path $site 'data' 'Addresses.psd1')
function Invoke-RestMethod {
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidOverwritingBuiltInCmdlets', '', Justification = 'Answers the examples from snapshots while the site is built')]
    param([Parameter(Mandatory, Position = 0)][uri]$Uri)
    $file = Join-Path $site 'data' $Uri.Host $Uri.AbsolutePath.TrimStart('/')
    if ($Uri.Query) {
        $path = $snapshotOf.Keys | Where-Object { $snapshotOf[$_] -eq $Uri.OriginalString } | Select-Object -First 1
        $file = if ($path) { Join-Path $site 'data' $path }
    }
    if ($Uri.Scheme -ne 'https' -or -not $file -or -not (Test-Path -LiteralPath $file -PathType Leaf)) {
        throw "No snapshot of $Uri in docs/site/data/ (see data/SOURCES.md)."
    }
    Get-Content -LiteralPath $file -Raw | ConvertFrom-Json -NoEnumerate
}
# PSU's New-UDDynamic: the page shows the content at once (the placeholder has an example of its own)
function New-UDDynamic {
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '', Justification = 'Stub of the PSU command')]
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The parameters of the PSU command')]
    param([string]$Id, [scriptblock]$Content, [scriptblock]$LoadingComponent)
    & $Content
}
# a signed-in reader with an admin role, and the app's repository folder (a template store lies next to it)
$User = 'reader'
$Roles = @('Administrator')
$Repository = Join-Path ([System.IO.Path]::GetTempPath()) 'powershell-universal-components-site' 'Repository'

$manifests = [ordered]@{}
foreach ($name in $moduleNames) {
    $dir = Join-Path $modulesDir $name
    # a demo requires its component module by name; it is imported above it already
    $module = Import-Module (Join-Path $dir "$name.psm1") -Force -PassThru -DisableNameChecking
    & $module { $Script:AssetId = 'site' }
    $manifests[$name] = Import-PowerShellDataFile -LiteralPath (Join-Path $dir "$name.psd1")
}

function Get-Slug([string]$Text) {
    ($Text.ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
}

# the id the site gives a heading (Python-Markdown's slugify): punctuation dropped, not replaced
function Get-HeadingAnchor([string]$Text) {
    (($Text -replace '[^\w\s-]', '').Trim().ToLowerInvariant() -replace '[-\s]+', '-')
}

# the code as written in examples.ps1, without the indentation of the file; a here-string's lines start
# further left than the code and stay as they are
function Format-ExampleCode([scriptblock]$Code) {
    $lines = $Code.ToString().TrimEnd().Trim("`r", "`n") -split '\r?\n'
    $indent = [regex]::Match($lines[0], '^ *').Value
    ($lines | ForEach-Object { $_ -replace "^$indent" }) -join "`n"
}

# hashtable -> plain data for JSON; endpoints become "__event__"
function ConvertTo-SiteValue([object]$Value) {
    if ($null -eq $Value) { return $null }
    if ($Value -is [Endpoint]) { return '__event__' }
    # strings and numbers first: "-is [pscustomobject]" is true for every object wrapped in a PSObject
    if ($Value -is [string] -or $Value -is [valuetype]) { return $Value }
    if ($Value -is [System.Collections.IDictionary]) {
        $out = [ordered]@{}
        foreach ($key in $Value.Keys) { $out[[string]$key] = ConvertTo-SiteValue $Value[$key] }
        return $out
    }
    # a Gantt task is an object of a class (Private/Task.cs of that module)
    if ($Value -is [System.Management.Automation.PSCustomObject] -or $Value.PSObject.TypeNames -contains 'UDGantt.Task') {
        $out = [ordered]@{}
        foreach ($p in $Value.PSObject.Properties) { $out[$p.Name] = ConvertTo-SiteValue $p.Value }
        return $out
    }
    # the comma keeps a one-element array an array (a function's output is unrolled otherwise)
    if ($Value -is [System.Collections.IEnumerable]) { return , @($Value | ForEach-Object { ConvertTo-SiteValue $_ }) }
    return [string]$Value
}

# the text above an example: parameters, commands and variables as code, like the pages write them
function Format-ExampleText([string]$Text) {
    $Text = Format-HelpText $Text
    $Text = $Text -replace '(?<![\w`$/-])((?:New|Get|Set|Show|Hide|Start|Stop|Step|Reset|Sync|Invoke|ConvertTo|ConvertFrom)-UD[A-Za-z]+|New-PSUApp)\b', '`$1`'
    $Text -replace '(?<![\w`])(\$[A-Za-z][A-Za-z0-9]*)\b', '`$1`'
}

# the example as the content of an app script (New-UDApp), for examples that name an App title
function Format-AppScript([string]$Title, [string]$Code) {
    $body = ($Code -split '\n' | ForEach-Object { if ($_) { '    ' + $_ } else { '' } }) -join "`n"
    "New-UDApp -Title '$($Title -replace "'", "''")' -Content {`n$body`n}"
}

# text for a Markdown table cell
function Format-Cell([string]$Text) {
    (($Text -replace '\r?\n+', ' ') -replace '\|', '\|').Trim()
}

function Write-Generated([string]$Path, [string]$Content) {
    New-Item -ItemType Directory -Path (Split-Path $Path) -Force | Out-Null
    Set-Content -LiteralPath $Path -Value $Content -Encoding utf8NoBOM
}

if (Test-Path $generated) { Remove-Item $generated -Recurse -Force }

# ---- examples ----------------------------------------------------------------------------------------
$examples = [ordered]@{}
# the media module has a component per command; the site draws each under its own type
$mediaTypes = 'ud-carousel', 'ud-gallery', 'ud-image-compare', 'ud-number', 'ud-number-group', 'ud-media-video'
foreach ($example in (Get-ChildItem -Path $site -Filter 'examples*.ps1' | Sort-Object Name | ForEach-Object { & $_.FullName })) {
    $id = Get-Slug $example.Title
    if ($examples.Contains($id)) { throw "Two examples are titled '$($example.Title)'." }
    $props, $answers = & {
        $component = . $example.Code
        # an example of the tour module is a small page of several components
        if ($component -is [array]) { return @{ type = 'tour-page'; parts = $component } }
        $component
        # here the variables of the example still exist, which its list scripts and searches use
        if ($component.type -eq 'ud-survey') { Get-SurveyListAnswer -Component $component }
        if ($component.type -eq 'ud-commandpalette') { Get-CommandSearchAnswer -Component $component }
    }
    $component = switch ($props.type) { 'ud-perspective' { 'perspective' } 'ud-eventcalendar' { 'eventcalendar' } 'ud-survey' { 'survey' } 'ud-gantt' { 'gantt' } 'ud-barcode' { 'barcode' } 'ud-commandpalette' { 'commandpalette' } { $_ -in $mediaTypes } { $_ } 'tour-page' { 'tour' } 'ud-pivot-report' { 'pivot' } 'ud-pivot-placeholder' { 'pivot-placeholder' } default { 'echarts' } }
    foreach ($key in 'assetId', 'isPlugin', 'type') { $props.Remove($key) }
    # a fixed id per example, so the page is the same on every build
    $props['id'] = "example-$id"
    $examples[$id] = [ordered]@{ title = $example.Title; component = $component; props = ConvertTo-SiteValue $props }
    if ($answers) { $examples[$id].answers = $answers }
    $text = if ($example.Text) { "$(Format-ExampleText $example.Text)`n`n" } else { '' }
    $code = Format-ExampleCode $example.Code
    $snippet = "$text<div class=`"psu-example`" data-example=`"$id`"></div>`n`n``````powershell`n$code`n```````n"
    if ($example.App) {
        $snippet += "`nThe same as a whole app script:`n`n``````powershell`n$(Format-AppScript $example.App $code)`n```````n"
    }
    if ($example.Source) { $snippet += "`n<small>$($example.Source)</small>`n" }
    Write-Generated (Join-Path $generated 'examples' "$id.md") $snippet
}

# every example appears on a page, and only once
$pages = Get-ChildItem -Path $docs -Recurse -Filter '*.md' | Where-Object FullName -NotLike "$site*"
$included = $pages | Select-String -Pattern '--8<-- "examples/([a-z0-9-]+)\.md"' -AllMatches | ForEach-Object { $_.Matches } | ForEach-Object { $_.Groups[1].Value }
$unused = $examples.Keys | Where-Object { $_ -notin $included }
if ($unused) { throw "Examples on no page (include them with --8<-- `"examples/<id>.md`"): $($unused -join ', ')" }
$twice = $included | Group-Object | Where-Object Count -GT 1 | ForEach-Object Name
if ($twice) { throw "Examples included more than once: $($twice -join ', ')" }

# "More to try" on try.md: every example of a module, as its heading on its page, in the order of the
# navigation and of each page (examples/more-<module>.md); examples under one heading share its entry
$navOrder = (Select-String -LiteralPath (Join-Path $repo 'zensical.toml') -Pattern '=\s*"([^"]+\.md)"').Matches | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique
$listed = @{}
$moreToTry = [ordered]@{ echarts = @(); pivot = @(); eventcalendar = @(); perspective = @(); survey = @(); media = @(); gantt = @(); tour = @(); barcode = @(); commandpalette = @() }
foreach ($page in $navOrder) {
    $heading = $null
    foreach ($line in Get-Content -LiteralPath (Join-Path $docs $page)) {
        if ($line -match '^#{2,6} (.+?)(?: \{ #([\w-]+) \})?$') { $heading = @{ text = $Matches[1]; anchor = if ($Matches[2]) { $Matches[2] } else { Get-HeadingAnchor $Matches[1] } } }
        if ($line -notmatch '^--8<-- "examples/([a-z0-9-]+)\.md"' -or -not $examples.Contains($Matches[1])) { continue }
        $example = $examples[$Matches[1]]
        $listed[$Matches[1]] = $true
        # an example under the page's title alone: its own title, and the page as the link
        $entry = if ($heading) { "[$($heading.text)]($page#$($heading.anchor))" } else { "[$($example.title)]($page)" }
        $module = if ($example.component -in $mediaTypes) { 'media' } else { $example.component -replace '-placeholder$' }
        $moreToTry[$module] += "- $entry"
    }
}
$unlisted = $examples.Keys | Where-Object { -not $listed[$_] }
if ($unlisted) { throw "More to try misses examples on pages outside the navigation in zensical.toml: $($unlisted -join ', ')" }
foreach ($module in $moreToTry.Keys) {
    Write-Generated (Join-Path $generated 'examples' "more-$module.md") ("More to try:`n`n" + (($moreToTry[$module] | Select-Object -Unique) -join "`n") + "`n")
}

# ---- reference ---------------------------------------------------------------------------------------
foreach ($name in $moduleNames) {
    foreach ($command in $manifests[$name].FunctionsToExport) {
        $help = Get-Help $command -Full
        $lines = [System.Collections.Generic.List[string]]::new()
        $lines.Add(($help.Synopsis | Out-String).Trim())
        $lines.Add('')
        $description = Format-HelpText ((($help.description | ForEach-Object { $_.Text }) -join "`n`n").Trim())
        if ($description) { $lines.Add($description); $lines.Add('') }
        $lines.Add('| Parameter | Type | Description |')
        $lines.Add('| --- | --- | --- |')
        foreach ($p in $help.parameters.parameter) {
            $required = if ($p.required -eq 'true') { ' (required)' } else { '' }
            $text = Format-HelpText (($p.description | ForEach-Object { $_.Text }) -join ' ')
            $lines.Add("| ``-$($p.name)``$required | ``$($p.type.name)`` | $(Format-Cell $text) |")
        }
        Write-Generated (Join-Path $generated 'reference' "$command.md") ($lines -join "`n")
    }
}

# ---- the script that draws the charts ----------------------------------------------------------------
Push-Location $site
try {
    if (-not $SkipNpmInstall) {
        npm ci --no-audit --no-fund --ignore-scripts
        if ($LASTEXITCODE -ne 0) { throw ('npm ci failed ({0})' -f $LASTEXITCODE) }
        # Perspective resolves from its module's node_modules (its pinned versions, see webpack.config.cjs)
        npm ci --no-audit --no-fund --ignore-scripts --prefix (Join-Path $modulesDir 'PowerShellUniversal.Component.Perspective')
        if ($LASTEXITCODE -ne 0) { throw ('npm ci (Perspective) failed ({0})' -f $LASTEXITCODE) }
        # pivotkit the same way, from the pivot module's node_modules
        npm ci --no-audit --no-fund --ignore-scripts --prefix (Join-Path $modulesDir 'PowerShellUniversal.Component.Pivot')
        if ($LASTEXITCODE -ne 0) { throw ('npm ci (Pivot) failed ({0})' -f $LASTEXITCODE) }
        # EventCalendar the same way, from the event calendar module's node_modules
        npm ci --no-audit --no-fund --ignore-scripts --prefix (Join-Path $modulesDir 'PowerShellUniversal.Component.EventCalendar')
        if ($LASTEXITCODE -ne 0) { throw ('npm ci (EventCalendar) failed ({0})' -f $LASTEXITCODE) }
        # SurveyJS the same way, from the survey module's node_modules
        npm ci --no-audit --no-fund --ignore-scripts --prefix (Join-Path $modulesDir 'PowerShellUniversal.Component.Survey')
        if ($LASTEXITCODE -ne 0) { throw ('npm ci (Survey) failed ({0})' -f $LASTEXITCODE) }
        # Swiper, Video.js and the others the same way, from the media module's node_modules
        npm ci --no-audit --no-fund --ignore-scripts --prefix (Join-Path $modulesDir 'PowerShellUniversal.Component.Media')
        if ($LASTEXITCODE -ne 0) { throw ('npm ci (Media) failed ({0})' -f $LASTEXITCODE) }
        # SVAR React Gantt the same way, from the Gantt module's node_modules
        npm ci --no-audit --no-fund --ignore-scripts --prefix (Join-Path $modulesDir 'PowerShellUniversal.Component.Gantt')
        if ($LASTEXITCODE -ne 0) { throw ('npm ci (Gantt) failed ({0})' -f $LASTEXITCODE) }
        # driver.js the same way, from the tour module's node_modules
        npm ci --no-audit --no-fund --ignore-scripts --prefix (Join-Path $modulesDir 'PowerShellUniversal.Component.Tour')
        if ($LASTEXITCODE -ne 0) { throw ('npm ci (Tour) failed ({0})' -f $LASTEXITCODE) }
        # bwip-js the same way, from the barcode module's node_modules
        npm ci --no-audit --no-fund --ignore-scripts --prefix (Join-Path $modulesDir 'PowerShellUniversal.Component.Barcode')
        if ($LASTEXITCODE -ne 0) { throw ('npm ci (Barcode) failed ({0})' -f $LASTEXITCODE) }
        # kbar the same way, from the command palette module's node_modules
        npm ci --no-audit --no-fund --ignore-scripts --prefix (Join-Path $modulesDir 'PowerShellUniversal.Component.CommandPalette')
        if ($LASTEXITCODE -ne 0) { throw ('npm ci (CommandPalette) failed ({0})' -f $LASTEXITCODE) }
    }
    $env:SITE_OUT = $charts
    npx webpack --config webpack.config.cjs
    if ($LASTEXITCODE -ne 0) { throw ('webpack failed ({0})' -f $LASTEXITCODE) }
}
finally {
    Remove-Item Env:SITE_OUT -ErrorAction Ignore
    Pop-Location
}
# the screenshots of the repository's README, its icon and the social preview the pages' Open Graph tags
# name (overrides/main.html), for the pages (one copy in assets/, not committed here)
$images = Join-Path $docs 'assets' 'images'
New-Item -ItemType Directory -Path $images -Force | Out-Null
Copy-Item -Path (Join-Path $repo 'assets' 'screenshot-*.png'), (Join-Path $repo 'assets' 'icon.svg'), (Join-Path $repo 'assets' 'social-preview.png') -Destination $images -Force
# robots.txt with the address of the sitemap, from site_url in zensical.toml (it ends with a slash)
$siteUrl = (Select-String -LiteralPath (Join-Path $repo 'zensical.toml') -Pattern '^site_url\s*=\s*"([^"]+)"').Matches[0].Groups[1].Value
if (-not $siteUrl) { throw 'zensical.toml names no site_url.' }
Write-Generated (Join-Path $docs 'robots.txt') ("User-agent: *`nAllow: /`n`nSitemap: {0}sitemap.xml" -f $siteUrl)
# after webpack, which empties its output folder
Write-Generated (Join-Path $charts 'examples.json') ($examples | ConvertTo-Json -Depth 30 -Compress)
Get-Item -LiteralPath $charts
