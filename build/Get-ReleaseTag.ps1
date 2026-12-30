#Requires -Version 7.4

<#
.SYNOPSIS
    Names the tags a release commit still needs, one per module it releases.
.DESCRIPTION
    Used by the tag workflow (.github/workflows/tag.yml) for the newest commit a release pull request
    brought to main. A module is released when the pull request added a dated section for its version to
    its CHANGELOG. The version alone does not tell: a new module can stand on main with it long before
    its first release. What it added is read from its own branch, since the commit on main can hold another
    release that came in meanwhile. So the branch's commits must be there: fetch refs/pull/<number>/head first.
    It stops when anything does not fit, since a tag starts a publication: the branch must name one of
    the released modules with its version, only its showcase app or component module may come with it and
    neither may be left without its tag, a module's version and its newest dated section must agree, and a
    tag that is there already must be on this commit.
.PARAMETER Commit
    The newest commit the pull request brought to main.
.PARAMETER PullHead
    The newest commit of the pull request's branch.
.PARAMETER Branch
    The name of that branch: release/<module>-x.y.z, also with -again at its end. The module can be
    named by the end of its name, such as pivot.
.PARAMETER Repository
    The git repository. Default: the one this script is in.
.EXAMPLE
    ./build/Get-ReleaseTag.ps1 -Commit 173e0204 -PullHead FETCH_HEAD -Branch release/pivot-0.21.0
.OUTPUTS
    System.String: the names of the missing tags, a component module before its showcase app.
#>
[CmdletBinding()]
[OutputType([string])]
param(
    [Parameter(Mandatory)][string]$Commit,
    [Parameter(Mandatory)][string]$PullHead,
    [Parameter(Mandatory)][string]$Branch,
    [string]$Repository = (Join-Path $PSScriptRoot '..')
)

$ErrorActionPreference = 'Stop'
$inRepository = '-C', $Repository

function Invoke-Git([string[]]$Arguments) {
    $answer = git @inRepository @Arguments
    if ($LASTEXITCODE -ne 0) { throw ('git {0} failed.' -f ($Arguments -join ' ')) }
    $answer
}

# all modules at a commit by name: the version in the manifest, and the newest one the CHANGELOG dates
# (the whole line in quotes when it is a heading or a version in another form than "## [x.y.z] - YYYY-MM-DD",
# which then fits no version)
function Get-ModuleTable([string]$At) {
    $modules = @{}
    $manifest = Join-Path ([System.IO.Path]::GetTempPath()) ('{0}.psd1' -f [guid]::NewGuid())
    try {
        foreach ($path in Invoke-Git 'ls-tree', '-r', '--name-only', $At, 'modules/') {
            if ($path -notmatch '^modules/(?<module>[^/]+)/\k<module>\.psd1$') { continue }
            $module = $Matches.module
            Set-Content -LiteralPath $manifest -Value (Invoke-Git 'show', "${At}:$path")
            $data = Import-PowerShellDataFile -LiteralPath $manifest
            $version = (@($data.ModuleVersion, $data.PrivateData.PSData.Prerelease) | Where-Object { $_ }) -join '-'
            $changelog = (Invoke-Git 'show', "${At}:modules/$module/CHANGELOG.md") -join "`n"
            $heading = [regex]::Match($changelog, '(?m)^(?!## \[Unreleased\])([ \t]*##(?!#)|[ \t#\[]*\d+\.\d+\.\d+).*$').Value.TrimEnd()
            $dated = if ($heading -match '^## \[(?<version>[^\]]+)\] - \d{4}-\d\d-\d\d$') { $Matches.version } elseif ($heading) { "'$heading'" }
            $modules[$module] = @{ Version = $version; Dated = $dated }
        }
    }
    finally {
        Remove-Item -LiteralPath $manifest -ErrorAction Ignore
    }
    $modules
}

$before = Get-ModuleTable (Invoke-Git 'merge-base', $Commit, $PullHead)
$now = Get-ModuleTable $PullHead
$onMain = Get-ModuleTable $Commit
$changed = @($now.Keys | Sort-Object | Where-Object {
        $now[$_].Version -ne $before[$_].Version -or $now[$_].Dated -ne $before[$_].Dated
    })
# a module that is new and has no dated section waits for its first release
$released = @($changed | Where-Object { $before[$_] -or $now[$_].Dated })
foreach ($module in $released | Where-Object { $now[$_].Version -ne $now[$_].Dated }) {
    throw ('{0} has the version {1}, and the newest section of its CHANGELOG is {2}. Correct it with another release pull request.' -f
        $module, $now[$module].Version, ($now[$module].Dated ? $now[$module].Dated : 'missing'))
}
foreach ($module in $released | Where-Object { $now[$_].Version -ne $onMain[$_].Version -or $now[$_].Dated -ne $onMain[$_].Dated }) {
    throw ('{0} has another version on the commit than on the branch of its release.' -f $module)
}

$named = $released | Where-Object {
    $version = [regex]::Escape($now[$_].Version)
    $Branch -match "^release/(?<part>[\w.]+)-$version(-again\d*)?$" -and ".$_".EndsWith(".$($Matches.part)", 'OrdinalIgnoreCase')
}
if (-not $named) {
    $found = ($released | ForEach-Object { '{0} {1}' -f $_, $now[$_].Version }) -join ', '
    throw ('The name {0} fits no release it brought: {1}. If it is one, push its tags by hand.' -f $Branch, ($found ? $found : 'none'))
}

$sha = Invoke-Git 'rev-parse', "$Commit^{commit}"
$known = @(Invoke-Git 'tag', '--list')
$component = @($named)[0] -replace '\.Demo$'
$pair = $component, "$component.Demo" | Where-Object { $now[$_].Dated }
$foreign = $released | Where-Object { $_ -notin $pair }
if ($foreign) { throw ('{0} also brought a release of {1}. Push the tags by hand if it is meant to.' -f $Branch, ($foreign -join ', ')) }
$forgotten = $pair | Where-Object {
    $_ -notin $released -and ($now[$_].Version -ne $now[$_].Dated -or ('{0}-v{1}' -f $_, $now[$_].Dated) -cnotin $known)
}
if ($forgotten) { throw ('{0} has no tag for its newest version, and {1} did not bring it. Finish both, then push the tags by hand.' -f ($forgotten -join ', '), $Branch) }
$missing = foreach ($module in $released) {
    $tag = '{0}-v{1}' -f $module, $now[$module].Version
    # what release.yml takes as a tag
    if ($tag -notmatch '^[A-Za-z0-9.]+-v\d+\.\d+\.\d+(-[0-9A-Za-z]+)?$') { throw ("'{0}' is no tag of a release." -f $tag) }
    if ($tag -cnotin $known) { $tag; continue }
    $tagged = Invoke-Git 'rev-parse', "refs/tags/$tag^{commit}"
    if ($tagged -ne $sha) { throw ('{0} is already set, on {1} and not on {2}. Compare the two before you approve the release.' -f $tag, $tagged, $sha) }
}
# only now, so that no tag is named when another one does not fit
$missing
