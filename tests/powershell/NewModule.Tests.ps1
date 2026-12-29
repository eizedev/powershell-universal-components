#Requires -Version 7.4
# Pester tests for build/New-Module.ps1, in a copy of the files it reads: the module it creates loads,
# keeps the module standard and is entered where CI looks for it. npm is a stub: the lock file needs the registry.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = (Resolve-Path (Join-Path $PSScriptRoot '..' '..')).Path
    $script:copy = Join-Path $TestDrive 'repo'
    $files = 'build/New-Module.ps1', 'build/new-module', '.github', 'shared', 'docs/development/module-standard.md', 'modules/PowerShellUniversal.Component.Tour/package.json'
    foreach ($file in $files) {
        $to = Join-Path $script:copy $file
        $null = New-Item -ItemType Directory -Path (Split-Path -Parent $to) -Force
        Copy-Item -LiteralPath (Join-Path $script:repo $file) -Destination $to -Recurse
    }
    function global:npm { $global:LASTEXITCODE = 0 }
    $script:create = { & (Join-Path $script:copy 'build' 'New-Module.ps1') -Name 'Gauge' -Description 'Gauges with a sample value.' -InformationAction Ignore 6> $null }
    $script:created = & $script:create
    $script:folder = Join-Path $script:copy 'modules' 'PowerShellUniversal.Component.Gauge'
}

AfterAll { Remove-Item -LiteralPath 'Function:\npm' }

Describe 'New-Module.ps1' {
    It 'creates the module and its demo, with no word of the template left' {
        $script:created.Name | Should -Be 'PowerShellUniversal.Component.Gauge', 'PowerShellUniversal.Component.Gauge.Demo'
        $files = Get-ChildItem -LiteralPath $script:created.FullName -Recurse -File
        $files | Select-String -Pattern 'sample(?! value)|ONE_SENTENCE|00000000-|"0\.0\.0"' | Should -BeNullOrEmpty
        $files.Name -match 'sample|template' | Should -BeNullOrEmpty
        (Get-Content -LiteralPath (Join-Path $script:folder 'package.json') -Raw | ConvertFrom-Json).devDependencies.webpack | Should -Match '^[1-9]'
    }

    It 'the template has no package.json with placeholder versions, which Dependabot would update' {
        Get-ChildItem -LiteralPath (Join-Path $script:repo 'build' 'new-module') -Recurse -Filter 'package.json' | Select-String -SimpleMatch '"0.0.0"' | Should -BeNullOrEmpty
    }

    It 'puts the description into the manifest and the help as it was given' {
        (Import-PowerShellDataFile (Join-Path $script:folder 'PowerShellUniversal.Component.Gauge.psd1')).Description | Should -BeLike '*(docs: https://*/gauge/): Gauges with a sample value.'
        $help = Get-Content -LiteralPath (Join-Path $script:folder 'Public' 'New-UDGauge.ps1')
        $help[3].Trim() | Should -Be 'Gauges with a sample value.'
        $help[4].Trim() | Should -Be '.DESCRIPTION'
    }

    It 'refuses a description that would break the files: <_>' -ForEach "a signal$([char]0x2019)s rate", 'a "b"', 'ends #> here' {
        { & (Join-Path $script:copy 'build' 'New-Module.ps1') -Name 'Other' -Description $_ } | Should -Throw '*in ASCII*'
    }

    It 'the module loads and describes its component' {
        $module = Import-Module (Join-Path $script:folder 'PowerShellUniversal.Component.Gauge.psm1') -Force -PassThru
        & $module { $Script:AssetId = 'asset-under-test' }
        $props = New-UDGauge -Data ([pscustomobject]@{ Name = 'a' }) -NoCard -ClassName 'calm'
        $props.type | Should -Be 'ud-gauge'
        @($props.data).Count | Should -Be 1
        $props.noCard | Should -BeTrue
        $props.className | Should -Be 'calm'
        { New-UDGauge -Options @{ Data = 1 } } | Should -Throw '*use -Data*'
    }

    It 'keeps what the check of the module standard finds' {
        $output = node (Join-Path $script:repo 'build' 'standard' 'check.js') --new --known-stale --dir $script:copy --list (Join-Path $script:repo 'build' 'standard' 'list.json') 2>&1
        $LASTEXITCODE | Should -Be 0 -Because ($output -join "`n")
    }

    It 'enters both modules in the build matrix and the module in every form' {
        $ci = Get-Content -LiteralPath (Join-Path $script:copy '.github' 'workflows' 'ci.yml') -Raw
        $ci | Should -Match '"PowerShellUniversal\.Component\.Gauge", "PowerShellUniversal\.Component\.Gauge\.Demo"'
        foreach ($form in Get-ChildItem -Path (Join-Path $script:copy '.github' '*_TEMPLATE' '*.yml') | Where-Object Name -NE 'config.yml') {
            Get-Content -LiteralPath $form.FullName -Raw | Should -Match '- Gauge\r?\n' -Because $form.Name
        }
    }

    It 'refuses a module that exists' {
        $script:create | Should -Throw '*exists*'
    }
}
