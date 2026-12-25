#Requires -Version 7.4
# Tests for build/Publish-Module.ps1 (prepare step) in a throw-away copy of the repository layout.

BeforeAll {
    $script:repoRoot = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    function Initialize-ReleaseFixture([string]$Changelog, [string]$Version = '1.2.3') {
        $root = Join-Path ([System.IO.Path]::GetTempPath()) ('release-{0}' -f [guid]::NewGuid())
        New-Item -ItemType Directory -Path (Join-Path $root 'build'), (Join-Path $root 'modules' 'Demo.Module'), (Join-Path $root 'output' 'Demo.Module' $Version) -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path $script:repoRoot 'build' 'Publish-Module.ps1') -Destination (Join-Path $root 'build')
        Set-Content -LiteralPath (Join-Path $root 'modules' 'Demo.Module' 'CHANGELOG.md') -Value $Changelog
        Set-Content -LiteralPath (Join-Path $root 'output' 'Demo.Module' $Version 'Demo.Module.psm1') -Value 'function Get-Demo { 1 }'
        @"
@{
    RootModule = 'Demo.Module.psm1'
    ModuleVersion = '$Version'
    GUID = '$([guid]::NewGuid())'
    Author = 'test'
    Description = 'Demo'
    FunctionsToExport = @('Get-Demo')
    PrivateData = @{ PSData = @{ Tags = @('PowerShellUniversal'); LicenseUri = 'https://example.com/license'; ProjectUri = 'https://example.com'; ReleaseNotes = 'https://example.com/changelog' } }
}
"@ | Set-Content -LiteralPath (Join-Path $root 'output' 'Demo.Module' $Version 'Demo.Module.psd1')
        $root
    }
}

Describe 'Publish-Module.ps1 prepare step' {
    It 'writes the CHANGELOG section into the built manifest and packs a zip' {
        $root = Initialize-ReleaseFixture "# Changelog`n`n## [Unreleased]`n`n## [1.2.3] - 2026-11-06`n`n### Added`n`n- It's new.`n`n## [1.0.0]`n`n- Old.`n"
        try {
            $zip = & (Join-Path $root 'build' 'Publish-Module.ps1') -Module Demo.Module -Version 1.2.3 6>$null
            $zip.Name | Should -Be 'Demo.Module-1.2.3.zip'
            $notes = (Import-PowerShellDataFile (Join-Path $root 'output' 'Demo.Module' '1.2.3' 'Demo.Module.psd1')).PrivateData.PSData.ReleaseNotes
            $notes | Should -BeLike "*It's new.*"
            $notes | Should -Not -BeLike '*Old.*'
        }
        finally { Remove-Item -LiteralPath $root -Recurse -Force }
    }
    It 'takes the publishing commands from PowerShell, not from a module in the output folder' {
        $root = Initialize-ReleaseFixture "## [1.2.3]`n`n- x`n"
        try {
            $name = 'Microsoft.PowerShell.PSResourceGet'
            $planted = New-Item -ItemType Directory -Path (Join-Path $root 'output' $name '99.0.0') -Force
            Set-Content -LiteralPath (Join-Path $planted "$name.psm1") -Value 'function Find-PSResource { }; function Publish-PSResource { }'
            Set-Content -LiteralPath (Join-Path $planted "$name.psd1") -Value "@{ RootModule = '$name.psm1'; ModuleVersion = '99.0.0'; FunctionsToExport = @('Find-PSResource', 'Publish-PSResource') }"
            # a new process: this one may have loaded the module already
            $probe = Join-Path $root 'probe.ps1'
            Set-Content -LiteralPath $probe -Value @'
& (Join-Path $PSScriptRoot 'build' 'Publish-Module.ps1') -Module Demo.Module -Version 1.2.3 6>$null | Out-Null
'Find-PSResource', 'Publish-PSResource' | ForEach-Object { '{0} {1}' -f $_, (Get-Command $_).Version.Major }
'@
            $found = & (Join-Path $PSHOME 'pwsh') -NoProfile -File $probe
            $found | Should -HaveCount 2
            $found | Should -Not -BeLike '* 99'
        }
        finally { Remove-Item -LiteralPath $root -Recurse -Force }
    }
    It 'refuses a version without a CHANGELOG section' {
        $root = Initialize-ReleaseFixture "# Changelog`n`n## [Unreleased]`n`n- Something.`n"
        try { { & (Join-Path $root 'build' 'Publish-Module.ps1') -Module Demo.Module -Version 1.2.3 } | Should -Throw '*no section*1.2.3*' }
        finally { Remove-Item -LiteralPath $root -Recurse -Force }
    }
    It 'refuses a tag that does not match the manifest' {
        $root = Initialize-ReleaseFixture "## [1.2.4]`n`n- x`n" -Version '1.2.3'
        try {
            Rename-Item (Join-Path $root 'output' 'Demo.Module' '1.2.3') '1.2.4'
            { & (Join-Path $root 'build' 'Publish-Module.ps1') -Module Demo.Module -Version 1.2.4 } | Should -Throw '*tag says 1.2.4*manifest says 1.2.3*'
        }
        finally { Remove-Item -LiteralPath $root -Recurse -Force }
    }
}

Describe 'Publish-Module.ps1 release notes' {
    It 'keeps quotes, drops link references and can run twice' {
        $root = Initialize-ReleaseFixture "## [1.2.3]`n`n- It's new, ""quoted"".`n`n[1.2.3]: https://example.com/compare`n"
        try {
            $script = Join-Path $root 'build' 'Publish-Module.ps1'
            & $script -Module Demo.Module -Version 1.2.3 6>$null | Out-Null
            & $script -Module Demo.Module -Version 1.2.3 6>$null | Out-Null
            $notes = (Import-PowerShellDataFile (Join-Path $root 'output' 'Demo.Module' '1.2.3' 'Demo.Module.psd1')).PrivateData.PSData.ReleaseNotes
            $notes | Should -Be "- It's new, ""quoted""."
            $github = Get-Content (Join-Path $root 'output' 'Demo.Module-1.2.3.notes.md') -Raw
            $github | Should -BeLike "*It's new*"
            # the GitHub release links the version's page in the gallery; the gallery's own notes do not
            $github | Should -BeLike '*In the PowerShell Gallery: https://www.powershellgallery.com/packages/Demo.Module/1.2.3*'
            $notes | Should -Not -BeLike '*powershellgallery*'
        }
        finally { Remove-Item -LiteralPath $root -Recurse -Force }
    }
    It 'cuts notes over the gallery limit before a whole entry and links the CHANGELOG; the GitHub release keeps all' {
        # each entry wraps onto a second line, which must stay with it
        $lines = 1..300 | ForEach-Object { "- Entry {0:000}: {1}`n  end {0:000}." -f $_, ('x' * 40) }
        $root = Initialize-ReleaseFixture ("## [1.2.3]`n`n" + ($lines -join "`n") + "`n")
        try {
            Copy-Item -LiteralPath (Join-Path $root 'output' 'Demo.Module' '1.2.3' 'Demo.Module.psd1') -Destination (Join-Path $root 'modules' 'Demo.Module')
            $script = Join-Path $root 'build' 'Publish-Module.ps1'
            & $script -Module Demo.Module -Version 1.2.3 6>$null | Out-Null
            & $script -Module Demo.Module -Version 1.2.3 6>$null | Out-Null
            $notes = (Import-PowerShellDataFile (Join-Path $root 'output' 'Demo.Module' '1.2.3' 'Demo.Module.psd1')).PrivateData.PSData.ReleaseNotes
            $notes.Length | Should -BeLessOrEqual 10600
            $notes | Should -BeLike '- Entry 001:*'
            $notes | Should -BeLike '*... The full notes for 1.2.3: https://example.com/changelog'
            $entries = @($notes -split "`n" | Where-Object { $_ -like '- Entry*' })
            $ends = @($notes -split "`n" | Where-Object { $_ -like '  end*' })
            $ends.Count | Should -Be $entries.Count
            $github = Get-Content (Join-Path $root 'output' 'Demo.Module-1.2.3.notes.md') -Raw
            $github | Should -BeLike '*- Entry 300:*'
        }
        finally { Remove-Item -LiteralPath $root -Recurse -Force }
    }
    It 'refuses notes over the gallery limit that have no place to cut, or no CHANGELOG link' {
        foreach ($case in @(
                @{ Changelog = "## [1.2.3]`n`n- " + ('x' * 11000) + "`n"; Link = 'https://example.com/changelog'; Error = '*no entry, heading or blank line*' }
                @{ Changelog = "## [1.2.3]`n`n" + ((1..300 | ForEach-Object { '- Entry {0:000}: {1}' -f $_, ('x' * 40) }) -join "`n"); Link = 'see the CHANGELOG'; Error = '*needs PSData.ReleaseNotes as a link*' })) {
            $root = Initialize-ReleaseFixture $case.Changelog
            try {
                $manifest = Join-Path $root 'output' 'Demo.Module' '1.2.3' 'Demo.Module.psd1'
                (Get-Content $manifest -Raw) -replace 'https://example.com/changelog', $case.Link | Set-Content (Join-Path $root 'modules' 'Demo.Module' 'Demo.Module.psd1')
                { & (Join-Path $root 'build' 'Publish-Module.ps1') -Module Demo.Module -Version 1.2.3 6>$null } | Should -Throw $case.Error
            }
            finally { Remove-Item -LiteralPath $root -Recurse -Force }
        }
    }
    It 'keeps typographic single quotes, which PowerShell also reads as quotes' {
        $q = [char]0x2019
        $root = Initialize-ReleaseFixture "## [1.2.3]`n`n- A folder of ``O${q}Neil`` and ${q}quoted${q}.`n"
        try {
            $script = Join-Path $root 'build' 'Publish-Module.ps1'
            & $script -Module Demo.Module -Version 1.2.3 6>$null | Out-Null
            & $script -Module Demo.Module -Version 1.2.3 6>$null | Out-Null
            $notes = (Import-PowerShellDataFile (Join-Path $root 'output' 'Demo.Module' '1.2.3' 'Demo.Module.psd1')).PrivateData.PSData.ReleaseNotes
            $notes | Should -BeExactly "- A folder of ``O${q}Neil`` and ${q}quoted${q}."
            (Get-Content (Join-Path $root 'output' 'Demo.Module-1.2.3.notes.md') -Raw) | Should -BeLike "*O${q}Neil*"
        }
        finally { Remove-Item -LiteralPath $root -Recurse -Force }
    }
}
