#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.CommandPalette.Demo outside PSU: its manifest, its build, and that
# its palette leads only to pages the app has. The palette module is the real one, PSU's commands are stubs.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.CommandPalette.Demo'
    $script:manifest = Import-PowerShellDataFile -LiteralPath (Join-Path $script:demo 'PowerShellUniversal.Component.CommandPalette.Demo.psd1')
}

Describe 'Command palette demo module' {
    It 'requires a version of <_> that exists' -ForEach 'CommandPalette', 'Tour' {
        # read as data: Test-ModuleManifest would need the modules installed (RequiredModules)
        $name = "PowerShellUniversal.Component.$_"
        $module = Import-PowerShellDataFile -LiteralPath (Join-Path $script:repo 'modules' $name "$name.psd1")
        $required = $script:manifest.RequiredModules | Where-Object ModuleName -EQ $name
        [version]$required.ModuleVersion | Should -BeLessOrEqual ([version]$module.ModuleVersion)
    }
    It 'is built with its pages and links that work outside the repository' {
        $built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module 'PowerShellUniversal.Component.CommandPalette.Demo' -OutputPath (Join-Path $TestDrive 'out')
        Get-Content -LiteralPath (Join-Path $built.FullName 'README.md') -Raw | Should -Not -Match '\]\((?!https?://|#)'
        foreach ($file in Get-ChildItem -Path (Join-Path $script:demo 'Apps')) { Join-Path $built.FullName 'Apps' $file.Name | Should -Exist }
    }
    It 'leads only to pages the app has' {
        $text = (Get-ChildItem -Path (Join-Path $script:demo 'Apps') -Filter '*.ps1' | Get-Content -Raw) -join "`n"
        $pages = [regex]::Matches($text, "New-UDPage [^\n]*-Url '([^']+)'").ForEach({ $_.Groups[1].Value -replace ':\w+', '*' })
        $pages.Count | Should -BeGreaterThan 4
        # a part of an address that the script fills in counts as any text
        $links = [regex]::Matches($text, "-Href ['`"]((?:\`$\((?:[^()]|\([^()]*\))*\)|[^'`"])+)['`"]").ForEach({ $_.Groups[1].Value -replace '\$\((?:[^()]|\([^()]*\))*\)|\$\w+', 'x' -replace '\?.*$' }).Where({ $_.StartsWith('/') })
        $links.Count | Should -BeGreaterThan 4
        foreach ($link in $links) { $pages.Where({ $link -like $_ }) | Should -Not -BeNullOrEmpty -Because "the palette leads to $link" }
    }
    It 'names no real server, address or person' {
        $text = (Get-ChildItem -Path (Join-Path $script:demo 'Apps') | Get-Content -Raw) -join "`n"
        # addresses for documentation: RFC 5737, RFC 7042 and RFC 2606
        [regex]::Matches($text, '\b\d{1,3}(?:\.\d{1,3}){3}\b').Value | Where-Object { $_ -notmatch '^(192\.0\.2|198\.51\.100|203\.0\.113)\.' } | Should -BeNullOrEmpty
        [regex]::Matches($text, '\b(?:[0-9A-F]{2}:){5}[0-9A-F]{2}\b').Value | Where-Object { $_ -notlike '00:00:5E:00:53:*' } | Should -BeNullOrEmpty
        [regex]::Matches($text, '@([\w.-]+\.\w+)').ForEach({ $_.Groups[1].Value }) | Where-Object { $_ -notmatch 'example\.(com|org|net)$' } | Should -BeNullOrEmpty
    }
}
