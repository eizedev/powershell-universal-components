#Requires -Version 7.4
# Pester tests for the values a store of New-UDPivotTemplateStore took from the app: who sees them and how
# long they are kept.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The script blocks under test find the parameters by name')]
param()

BeforeAll { . (Join-Path $PSScriptRoot 'PivotStoreSetup.ps1') }

Describe 'A custom store and the values it took' {
    It 'keeps them out of the store object, however it is written' {
        $connectionString = 'Password=s3cret' + '-value'
        $store = New-UDPivotTemplateStore -Get { $connectionString } -Save { } -Delete { }
        & $script:call $store | Should -Be $connectionString
        $texts = @(
            $store | ConvertTo-Json -Depth 6
            $store | Format-List -Property * -Force | Out-String
            $store | Format-Custom -Depth 6 | Out-String
            [System.Management.Automation.PSSerializer]::Serialize($store, 6)
            $store | Out-String
        )
        foreach ($text in $texts) { $text | Should -Not -Match 's3cret-value' }
        $report = New-UDPivotReport -Id 'r' -Data @([pscustomobject]@{ Team = 'Ops' }) -TemplateStore $store -UserName 'alex'
        $report | ConvertTo-Json -Depth 6 -WarningAction SilentlyContinue | Should -Not -Match 's3cret-value'
    }

    It 'shows none in a log of parameters' {
        $log = Join-Path $TestDrive 'parameters.txt'
        $secret = 'Password=s3cret' + '-value'; $settings = @{ run = { 1 }; password = $secret }; $object = [pscustomobject]@{ run = { 1 }; password = $secret }
        Trace-Command -Name ParameterBinding -FilePath $log -Expression {
            $store = New-UDPivotTemplateStore -Get { $secret; $settings.password; $object.password } -Save { } -Delete { }
            $script:shown = & $script:module { param($s) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{}) } $store
        }
        $script:shown | Should -Be (@($secret) * 3)
        Get-Content -LiteralPath $log -Raw | Should -Match 'New-UDPivotTemplateStore|Get-UDPivotStoreCode'
        Select-String -LiteralPath $log -Pattern 's3cret-value' | Should -BeNullOrEmpty
    }

    It 'a page keeps to its own store: also with a second store of the same code' {
        $db = [System.Collections.Concurrent.ConcurrentDictionary[string, string]]::new()
        $keys = foreach ($reader in 'alex', 'kim') {
            $folder = "of-$reader"
            $store = New-UDPivotTemplateStore -Get { } -Save { param($Request) $db["$folder/$($Request.Name)"] = $Request.User } -Delete { }
            $report = New-UDPivotReport -Id 'same' -Data @([pscustomobject]@{ Team = 'Ops' }) -TemplateStore $store -UserName $reader
            [regex]::Match($report.onSaveTemplate.ScriptBlock.ToString(), "'([0-9a-f]{32})'").Groups[1].Value
        }
        Invoke-UDPivotTemplateRequest -Key $keys[0] -Action Save -EventData @{ name = 'V'; view = $script:view } -UserName 'alex' | Should -BeNullOrEmpty
        @($db.Keys) | Should -Be 'of-alex/V'
    }

    It 'an app that makes a store for each page drops its own old pages, not those of others' {
        & $script:module { (Get-UDPivotStoreRegistry).Clear(); $Script:MaxStoreRegistryEntries = 20 }
        try {
            $register = {
                param($App, $Report, $Store)
                & $script:module { param($a, $r, $s) Register-UDPivotTemplateStore -Settings @{ App = $a; Report = $r; Store = $s; AdminRole = @(); SourceId = 'x'; SourceName = 'x'; SchemaUrl = $null } } $App $Report $Store
            }
            $own = { New-UDPivotTemplateStore -Get { } -Save { } -Delete { } }
            $kept = @(
                & $register 'other app' 'r' (& $own)
                & $register 'other app' 'files' ([pscustomobject]@{ Kind = 'File'; Path = '/views'; Id = $null; MaxUserViews = 1; MaxSharedViews = 1 })
                & $register 'busy app' 'quiet' (& $own)
            )
            $pages = foreach ($i in 1..40) { & $register 'busy app' 'busy' (& $own) }
            $left = & $script:module { @((Get-UDPivotStoreRegistry).Keys) }
            $left.Count | Should -Be 20
            foreach ($key in $kept) { $left | Should -Contain $key }
            $left | Should -Contain $pages[-1]
            $left | Should -Not -Contain $pages[0]
        }
        finally { & $script:module { (Get-UDPivotStoreRegistry).Clear(); $Script:MaxStoreRegistryEntries = 1000 } }
    }

    It 'forgets them with the store' {
        $table = & $script:module { Get-UDPivotStoreCodeTable }
        $weak = & { $big = [object]::new(); $null = New-UDPivotTemplateStore -Get { $big } -Save { } -Delete { }; [System.WeakReference]::new($big) }
        foreach ($i in 1..20) { [GC]::Collect(); [GC]::WaitForPendingFinalizers(); if (-not $weak.IsAlive) { break } }
        $weak.IsAlive | Should -BeFalse
        # compared as an object: the pipeline would unroll the table, which may be empty now
        [object]::ReferenceEquals($table, (& $script:module { Get-UDPivotStoreCodeTable })) | Should -BeTrue -Because 'the table itself stays'
    }
}
