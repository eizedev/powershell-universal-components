#Requires -Version 7.4
# Tests for build/Get-ReleaseTag.ps1 in a throw-away git repository with two modules, Company.Chart
# and Company.Chart.Demo, both released as 1.0.0, and Company.New, which has no release yet.

BeforeAll {
    $script:tool = Resolve-Path (Join-Path $PSScriptRoot '..' '..' 'build' 'Get-ReleaseTag.ps1')

    function Invoke-TestGit {
        $answer = git -C $script:root -c user.name=test -c user.email=test@example.com -c commit.gpgsign=false -c tag.gpgsign=false @args 2>&1
        if ($LASTEXITCODE -ne 0) { throw "git $args failed: $answer" }
        $answer
    }
    # writes a module's manifest and changelog; without -Dated its version has no section yet
    function Write-TestModule([string]$Name, [string]$Version, [switch]$Dated, [string]$Prerelease) {
        $folder = New-Item -ItemType Directory -Force -Path (Join-Path $script:root 'modules' $Name)
        $data = $Prerelease ? "PrivateData = @{ PSData = @{ Prerelease = '$Prerelease' } }" : ''
        Set-Content -LiteralPath (Join-Path $folder "$Name.psd1") -Value "@{`n    ModuleVersion = '$Version'`n    $data`n}"
        $full = $Prerelease ? "$Version-$Prerelease" : $Version
        $section = $Dated ? "`n## [$full] - 2026-12-30`n`n- A change." : ''
        Set-Content -LiteralPath (Join-Path $folder 'CHANGELOG.md') -Value "# Changelog`n`n## [Unreleased]`n`n### Changed`n`n- Something.`n$section"
    }
    function Save-TestCommit([string]$Message) {
        Invoke-TestGit add --all | Out-Null
        Invoke-TestGit commit --quiet --allow-empty -m $Message | Out-Null
        Invoke-TestGit rev-parse HEAD
    }
    # brings the change to main as "Rebase and merge" does: new commits, the branch keeps its own
    function Merge-TestBranch([scriptblock]$Change) {
        Invoke-TestGit switch --quiet -c proposed | Out-Null
        & $Change
        Save-TestCommit 'release' | Out-Null
        Set-Content -LiteralPath (Join-Path $script:root 'fix.md') -Value 'a later fix is a commit of its own'
        $head = Save-TestCommit 'fix'
        Invoke-TestGit switch --quiet main | Out-Null
        Save-TestCommit 'another change on main' | Out-Null
        Invoke-TestGit cherry-pick 'main..proposed' | Out-Null
        @{ Commit = (Invoke-TestGit rev-parse HEAD); PullHead = $head }
    }
    function Get-Answer([hashtable]$Release, [string]$Branch) { & $script:tool @Release -Branch $Branch -Repository $script:root }
}

Describe 'Get-ReleaseTag.ps1' {
    BeforeEach {
        $script:root = (New-Item -ItemType Directory -Path (Join-Path $TestDrive ([guid]::NewGuid()))).FullName
        Invoke-TestGit init --quiet --initial-branch=main | Out-Null
        Write-TestModule 'Company.Chart' '1.0.0' -Dated
        Write-TestModule 'Company.Chart.Demo' '1.0.0' -Dated
        Write-TestModule 'Company.New' '0.1.0'
        Save-TestCommit 'start' | Out-Null
        Invoke-TestGit tag Company.Chart-v1.0.0 | Out-Null
        Invoke-TestGit tag Company.Chart.Demo-v1.0.0 | Out-Null
    }

    It 'names one tag per released module, the component module first' {
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart.Demo' '1.0.1' -Dated; Write-TestModule 'Company.Chart' '1.1.0' -Dated }
        Get-Answer $release 'release/Company.Chart-1.1.0' | Should -Be @('Company.Chart-v1.1.0', 'Company.Chart.Demo-v1.0.1')
    }

    It 'names the tags of modules that do not belong together' {
        $release = Merge-TestBranch {
            Write-TestModule 'Company.New' '0.1.0' -Dated
            Write-TestModule 'Company.Chart.Demo' '1.0.1' -Dated
            Write-TestModule 'Company.Chart' '1.1.0' -Dated
        }
        Get-Answer $release 'release/chart-1.1.0' | Should -Be @('Company.Chart-v1.1.0', 'Company.Chart.Demo-v1.0.1', 'Company.New-v0.1.0')
    }

    It 'names only <Module> when it is released alone' -ForEach @{ Module = 'Company.Chart'; Branch = 'release/chart-1.0.1' }, @{ Module = 'Company.Chart.Demo'; Branch = 'release/chart.demo-1.0.1' } {
        $release = Merge-TestBranch { Write-TestModule $Module '1.0.1' -Dated }
        Get-Answer $release $Branch | Should -Be "$Module-v1.0.1"
    }

    It 'leaves out a version without a tag that another release left behind' {
        Write-TestModule 'Company.Chart' '1.1.0' -Dated
        Save-TestCommit 'a release that was withdrawn' | Out-Null
        $release = Merge-TestBranch { Write-TestModule 'Company.New' '0.1.0' -Dated }
        Get-Answer $release 'release/new-0.1.0' | Should -Be 'Company.New-v0.1.0'
    }

    It 'takes the branch name <Branch>' -ForEach @{ Branch = 'release/chart-1.1.0' }, @{ Branch = 'release/chart-1.1.0-again' }, @{ Branch = 'release/Company.Chart-1.1.0-again2' } {
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart' '1.1.0' -Dated }
        Get-Answer $release $Branch | Should -Be 'Company.Chart-v1.1.0'
    }

    It 'knows a first release by its dated section, although the version was there before' {
        $release = Merge-TestBranch { Write-TestModule 'Company.New' '0.1.0' -Dated }
        Get-Answer $release 'release/new-0.1.0' | Should -Be 'Company.New-v0.1.0'
    }

    It 'names a prerelease' {
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart' '2.0.0' -Dated -Prerelease 'rc1' }
        Get-Answer $release 'release/chart-2.0.0-rc1' | Should -Be 'Company.Chart-v2.0.0-rc1'
    }

    It 'leaves out a new module that has no release yet' {
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart' '1.1.0' -Dated; Write-TestModule 'Company.Other' '0.1.0' }
        Get-Answer $release 'release/chart-1.1.0' | Should -Be 'Company.Chart-v1.1.0'
    }

    It 'names only what is missing when a tag is on the commit already' {
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart' '1.1.0' -Dated; Write-TestModule 'Company.Chart.Demo' '1.0.1' -Dated }
        Invoke-TestGit tag -a -m 'by hand' Company.Chart-v1.1.0 $release.Commit | Out-Null
        Get-Answer $release 'release/chart-1.1.0' | Should -Be 'Company.Chart.Demo-v1.0.1'
        Invoke-TestGit tag Company.Chart.Demo-v1.0.1 $release.Commit | Out-Null
        Get-Answer $release 'release/chart-1.1.0' | Should -BeNullOrEmpty
    }

    It 'leaves out another release that came to main since the branch was cut' {
        Invoke-TestGit branch start | Out-Null
        $release = Merge-TestBranch { Write-TestModule 'Company.New' '0.1.0' -Dated }
        Invoke-TestGit switch --quiet -c other start | Out-Null
        Write-TestModule 'Company.Chart' '1.1.0' -Dated
        $head = Save-TestCommit 'the other release'
        Invoke-TestGit switch --quiet main | Out-Null
        Invoke-TestGit cherry-pick $head | Out-Null
        $other = @{ Commit = (Invoke-TestGit rev-parse HEAD); PullHead = $head }
        Get-Answer $other 'release/chart-1.1.0' | Should -Be 'Company.Chart-v1.1.0'
        Get-Answer $release 'release/new-0.1.0' | Should -Be 'Company.New-v0.1.0'
    }

    It 'stops when the commit holds another version than the branch' {
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart' '1.1.0' -Dated }
        Write-TestModule 'Company.Chart' '1.2.0' -Dated
        $release.Commit = Save-TestCommit 'later'
        { Get-Answer $release 'release/chart-1.1.0' } | Should -Throw 'Company.Chart has another version on the commit*'
    }

    It 'stops when the version <Version> makes no tag of a release' -ForEach @{ Version = '1.1' }, @{ Version = '1.1.0 x' } {
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart' $Version -Dated }
        { Get-Answer $release "release/chart-$Version" } | Should -Throw '*is no tag of a release.'
    }

    It 'stops when a tag is on another commit' {
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart' '1.1.0' -Dated }
        Invoke-TestGit tag Company.Chart-v1.1.0 "$($release.Commit)~1" | Out-Null
        { Get-Answer $release 'release/chart-1.1.0' } | Should -Throw 'Company.Chart-v1.1.0 is already set*'
    }

    It 'stops when the branch <Branch> names no released module' -ForEach @{ Branch = 'release/chart-1.2.0' }, @{ Branch = 'release/art-1.1.0' }, @{ Branch = 'release/new-0.1.0' }, @{ Branch = 'release/1.1.0' } {
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart' '1.1.0' -Dated }
        { Get-Answer $release $Branch } | Should -Throw "The name $Branch fits no release it brought: Company.Chart 1.1.0.*"
    }

    It 'stops when a raised version has no dated section' {
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart' '1.1.0' -Dated; Write-TestModule 'Company.Chart.Demo' '1.0.1' }
        { Get-Answer $release 'release/chart-1.1.0' } | Should -Throw 'Company.Chart.Demo has the version 1.0.1, and the newest section of its CHANGELOG is missing.*'
    }

    It 'stops when a dated section came without its version' {
        $release = Merge-TestBranch {
            Write-TestModule 'Company.Chart' '1.1.0' -Dated
            Set-Content -LiteralPath (Join-Path $script:root 'modules' 'Company.Chart.Demo' 'CHANGELOG.md') -Value "## [1.0.1] - 2026-12-31`n`n## [1.0.0] - 2026-12-30"
        }
        { Get-Answer $release 'release/chart-1.1.0' } | Should -Throw 'Company.Chart.Demo has the version 1.0.0, and the newest section of its CHANGELOG is 1.0.1.*'
    }

    It 'stops at the heading <Heading> of a first release' -ForEach @{ Heading = '## [0.1.0]' }, @{ Heading = '## 0.1.0 - 2026-12-30' }, @{ Heading = '## [0.1.0] - 2026-2-1' }, @{ Heading = '### [0.1.0] - 2026-12-30' }, @{ Heading = ' ## [0.1.0] - 2026-12-30' }, @{ Heading = "0.1.0`n-----" } {
        $release = Merge-TestBranch {
            Write-TestModule 'Company.Chart' '1.1.0' -Dated
            Set-Content -LiteralPath (Join-Path $script:root 'modules' 'Company.New' 'CHANGELOG.md') -Value "## [Unreleased]`n`n$Heading"
        }
        { Get-Answer $release 'release/chart-1.1.0' } | Should -Throw 'Company.New has the version 0.1.0, and the newest section*'
    }

    It 'stops when a second attempt brings only a part of the release' {
        Write-TestModule 'Company.Chart' '1.1.0' -Dated
        Write-TestModule 'Company.New' '0.1.0' -Dated
        Save-TestCommit 'the first attempt' | Out-Null
        $release = Merge-TestBranch { Write-TestModule 'Company.Chart.Demo' '1.0.1' -Dated }
        { Get-Answer $release 'release/chart.demo-1.0.1-again' } | Should -Throw 'No tag for the newest version of Company.Chart, Company.New, *'
    }

    It 'stops when the pull request releases nothing' {
        $release = Merge-TestBranch { Set-Content -LiteralPath (Join-Path $script:root 'README.md') -Value 'text' }
        { Get-Answer $release 'release/chart-1.0.0' } | Should -Throw '*fits no release it brought: none.*'
    }
}
