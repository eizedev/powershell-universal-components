#Requires -Version 7.4
# Pester tests for PowerShellUniversal.Component.Media.Demo outside PSU: its manifest, its build and its
# pages, drawn with the real media commands and stubs for the PSU commands the app uses.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'The stubs record what the app sends')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The stubs take the parameters of the PSU commands')]
param()

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:demo = Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Media.Demo'
    $script:media = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Media' 'PowerShellUniversal.Component.Media.psm1') -Force -PassThru
    & $script:media { $Script:AssetId = 'asset-under-test' }
    $script:built = & (Join-Path $script:repo 'build' 'Build-Module.ps1') -Module 'PowerShellUniversal.Component.Media.Demo' -OutputPath (Join-Path $TestDrive 'out')
}

Describe 'Demo module' {
    It 'exports New-UDMediaShowcase and requires a media module that exists' {
        # read as data: Test-ModuleManifest would need the media module installed (RequiredModules)
        $manifest = Import-PowerShellDataFile -LiteralPath (Join-Path $script:demo 'PowerShellUniversal.Component.Media.Demo.psd1')
        $manifest.FunctionsToExport | Should -Contain 'New-UDMediaShowcase'
        # the minimum version the demo asks for must exist: raise it when the showcase uses a new feature
        $module = Import-PowerShellDataFile -LiteralPath (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Media' 'PowerShellUniversal.Component.Media.psd1')
        $required = $manifest.RequiredModules | Where-Object ModuleName -EQ 'PowerShellUniversal.Component.Media'
        $required | Should -Not -BeNullOrEmpty
        [version]$required.ModuleVersion | Should -BeLessOrEqual ([version]$module.ModuleVersion)
    }
    It 'is built with its pictures and film, and links that work outside the repository' {
        Join-Path $script:built.FullName 'Media' 'tour.mp4' | Should -Exist
        Join-Path $script:built.FullName 'Media' 'berlin.svg' | Should -Exist
        Get-Content -LiteralPath (Join-Path $script:built.FullName 'README.md') -Raw | Should -Match '\]\(https://github\.com/[^)]+/blob/HEAD/modules/PowerShellUniversal\.Component\.Media\.Demo/Apps/Showcase\.ps1\)'
    }

    Context 'Pages' {
        BeforeAll {
            $script:plain = 'New-UDTable', 'New-UDTableColumn', 'New-UDElement', 'New-UDChartJS', 'New-UDForm', 'New-UDStack', 'New-UDSelect', 'New-UDSelectOption', 'New-UDTextbox', 'New-UDSlider', 'New-UDSwitch'
            # the stubs draw nothing but what stands inside them; the media commands are the real ones
            function global:New-UDApp { param($Title, $Pages) @{ Title = $Title; Pages = @($Pages) } }
            function global:New-UDPage { param($Name, $Url, [switch]$DefaultHomePage, $Content) @{ Name = $Name; Url = $Url; Content = $Content } }
            function global:New-UDDynamic { param($Id, [switch]$AutoRefresh, $AutoRefreshInterval, $Content) & $Content }
            function global:New-UDCard { param($Id, $Title, $Text, $Image, $Content) if ($Content) { & $Content } }
            function global:New-UDTypography { param($Variant, $Style, $Text) }
            function global:New-UDIcon { param($Icon) @{ type = 'icon' } }
            function global:New-UDButton { param($Id, $Text, $Variant, $Style, $OnClick) @{ type = 'mu-button' } }
            foreach ($name in $script:plain) { Set-Item -Path "function:global:$name" -Value { @{ type = 'mu-part' } } }
            foreach ($name in 'New-UDGrid', 'New-UDTabs', 'New-UDTab') { Set-Item -Path "function:global:$name" -Value { param([switch]$Container, [switch]$Item, $ExtraSmallSize, $MediumSize, $Id, $Text, $Tabs, $Content) & ($Tabs ?? $Content) } }
            # dot-sourced: PSU gives a page the script's variables, so the pages find them in this scope
            $script:app = . (Join-Path $script:built.FullName 'Apps' 'Showcase.ps1')
            $script:pages = @{}
            foreach ($page in $script:app.Pages) { $script:pages[$page.Name] = @(. $page.Content | Where-Object { $_ -is [hashtable] -and $_.type -like 'ud-*' }) }
        }
        AfterAll {
            foreach ($name in $script:plain + 'New-UDGrid', 'New-UDTabs', 'New-UDTab', 'New-UDApp', 'New-UDPage', 'New-UDDynamic', 'New-UDCard', 'New-UDTypography', 'New-UDIcon', 'New-UDButton') { Remove-Item -Path "function:$name" -ErrorAction Ignore }
        }

        It 'shows every component of the module' {
            $script:app.Pages.Name | Should -Be 'Start page', 'Key figures', 'Carousel', 'With PSU components', 'Gallery', 'Before and after', 'Video'
            $script:pages['Start page'].type | Should -Be 'ud-carousel', 'ud-number-group'
            $script:pages['Key figures'].type | Should -Be 'ud-number-group', 'ud-number'
            $script:pages['Carousel'].carouselType | Should -Be 'slides', 'cards', 'coverflow', 'stack', 'thumbnails'
            $script:pages['With PSU components'].type | Should -Be 'ud-carousel', 'ud-carousel', 'ud-number', 'ud-gallery'
            $script:pages['Gallery'].layout | Should -Be 'grid', 'rows', 'columns', 'masonry'
            $script:pages['Before and after'].type | Should -Be 'ud-image-compare'
            $script:pages['Video'].type | Should -Be 'ud-media-video'
        }
        It 'brings its own pictures and film, and loads nothing from elsewhere' {
            $sources = @(
                $script:pages['Carousel'].slides | Where-Object { $_.image } | ForEach-Object image
                $script:pages['Gallery'].images.image
                $script:pages['Before and after'].before
                $script:pages['Before and after'].after
                $script:pages['Video'].source
                $script:pages['Video'].captions.source
            )
            $sources.Count | Should -BeGreaterThan 20
            $sources | Where-Object { $_ -notlike 'data:*;base64,?*' } | Should -BeNullOrEmpty
        }
        It 'is the app the module function returns' {
            $module = Import-Module (Join-Path $script:built.FullName 'PowerShellUniversal.Component.Media.Demo.psm1') -Force -PassThru
            try { (New-UDMediaShowcase).Title | Should -Be 'Media for PowerShell Universal' } finally { Remove-Module $module }
        }
    }
}
