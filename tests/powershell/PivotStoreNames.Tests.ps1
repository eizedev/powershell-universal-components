#Requires -Version 7.4
# Pester tests for the names in a script block of New-UDPivotTemplateStore: which one of the app each means.
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidGlobalVars', '', Justification = 'Whether a block finds a $global: variable of the app is what is tested')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'The script blocks under test find the parameters by name')]
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '', Justification = 'They make a store object, nothing else')]
param()

BeforeAll { . (Join-Path $PSScriptRoot 'PivotStoreSetup.ps1') }

Describe 'The names in a script block of a custom store' {
    BeforeAll { $script:none = @{ Save = { }; Delete = { } } }

    It 'names that a table has itself, such as $keys and a function Keys' {
        function Keys { "function $keys" }
        $keys = 'k1'; $values = 'v1'; $count = 7; $comparer = 'c1'; $folder = 'views'
        $table = [System.Collections.Generic.Dictionary[string, object]]::new(); $table.Add('Comparer', 'in it'); $table.Add('Keys', { "block $folder" })
        $get = { "$keys|$values|$count|$comparer|$folder"; Keys; & $table['Keys']; $table['Comparer'] }
        & $script:call (New-UDPivotTemplateStore @script:none -Get $get) | Should -Be @('k1|v1|7|c1|views', 'function k1', 'block views', 'in it')
        & $script:call (New-UDPivotTemplateStore @script:none -Get { $keys = 1, 2; "$keys $folder" }) | Should -Be '1 2 views'
        Set-Alias -Name values -Value Keys
        & $script:call (New-UDPivotTemplateStore @script:none -Get { values; $folder }) | Should -Be @('function k1', 'views')
        # a function of a module makes the store: the variables of the app's function that calls it
        $app = New-Module -ScriptBlock { function New-AppStore { param($Get) New-UDPivotTemplateStore -Get $Get -Save { } -Delete { } } }
        function New-LocalStore { $folder = 'mine'; $values = 'v2'; $keys = 'k2'; New-AppStore -Get { "$folder|$values|$keys" } }
        & $script:call (New-LocalStore) | Should -Be 'mine|v2|k2'
        $app | Remove-Module
    }

    It 'a global variable, function and alias named keys and values, without a warning' {
        $global:keys = 'global k'
        function global:keys { 'global function' }
        Set-Alias -Name values -Value keys -Scope Global
        try {
            $store = New-UDPivotTemplateStore @script:none -Get { "$global:keys"; keys; values } -WarningVariable warned -WarningAction SilentlyContinue
            $warned | Should -BeNullOrEmpty
            & $script:call $store | Should -Be @('global k', 'global function', 'global function')
        }
        finally { Remove-Item Variable:global:keys, Function:keys, Alias:values }
    }

    It 'names PSU sets for each reader while the app starts: empty, with a warning; those of the code are its own' {
        $run = { param($Text) "$Text $query" }
        $store = New-UDPivotTemplateStore @script:none -Get {
            param($Request)
            if ($Request.Missing) { $cookies = 'set' }
            "[$cookies]"
            $query = 'SELECT'; $null = $query; & $run 'my'; "[$Headers]"
        } -WarningVariable warned -WarningAction SilentlyContinue
        "$warned" | Should -Match '\$Headers.*\$Request\.User'
        "$warned" | Should -Not -Match 'cookies|query'
        # the runspace of an event, as PSU sets it up
        $shell = [powershell]::Create()
        try {
            $null = $shell.AddScript({
                    param($Path, $Store)
                    foreach ($name in 'User', 'Headers', 'Cookies', 'Query') { Set-Variable -Name $name -Value 'of the reader' -Scope Global }
                    & (Import-Module $Path -PassThru) { param($s) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{ User = 'alex' }) } $Store
                    "$User $Headers"
                }).AddArgument($script:path).AddArgument($store)
            $shell.Invoke() | Should -Be @('[]', 'my SELECT', '[]', 'of the reader of the reader')
        }
        finally { $shell.Dispose() }
    }

    It 'functions called as global: and script:, an alias with an option, and one defined too late' {
        function global:Get-PivotStoreGlobal { "global $PivotStoreSide" }
        function script:Get-PivotStoreScript { 'script' }
        Set-Alias -Name PivotStoreFixed -Value Get-PivotStoreScript -Option ReadOnly
        $global:PivotStoreSide = 'side'
        try {
            $store = New-UDPivotTemplateStore @script:none -Get { global:Get-PivotStoreGlobal; script:Get-PivotStoreScript; PivotStoreFixed } -WarningVariable warned
            $warned | Should -BeNullOrEmpty
            & $script:call $store | Should -Be @('global side', 'script', 'script')
            # the runspace has its own function again
            function global:Get-PivotStoreGlobal { 'of the runspace' }
            $null = & $script:module { param($s) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{}) } $store
            Get-PivotStoreGlobal | Should -Be 'of the runspace'
            Remove-Item -LiteralPath 'function:Get-PivotStoreGlobal'
            $null = & $script:module { param($s) Invoke-UDPivotStoreBlock -Store $s -Name Get -Request ([pscustomobject]@{}) } $store
            Get-Command -Name Get-PivotStoreGlobal -ErrorAction Ignore | Should -BeNullOrEmpty
        }
        finally { Remove-Item -LiteralPath 'function:Get-PivotStoreGlobal' -ErrorAction Ignore; Remove-Variable -Name PivotStoreSide -Scope Global }
        $null = New-UDPivotTemplateStore @script:none -Get { Get-PivotStoreTooLate; Get-Date; Invoke-Pester } -WarningVariable warned -WarningAction SilentlyContinue
        "$warned" | Should -Match 'call Get-PivotStoreTooLate, which is not found'
        # programs, and what the code itself brings
        $program = (Get-Command -CommandType Application -Name hostname | Select-Object -First 1).Name
        foreach ($text in $program, 'Set-Alias -Name PivotStoreMade -Value Get-Date; PivotStoreMade', 'New-Item -Path function:Get-PivotStoreMade -Value { 1 }; Get-PivotStoreMade', '. ./functions.ps1; Get-PivotStoreMade', 'Set-Item function:/Get-PivotStoreMade { 1 }; Get-PivotStoreMade', 'Get-ChildItem function:', 'Test-Path function:global:', '& ''a[b''') {
            $null = New-UDPivotTemplateStore @script:none -Get ([scriptblock]::Create($text)) -WarningVariable warned
            $warned | Should -BeNullOrEmpty -Because $text
        }
    }

    It 'aliases of aliases, and an alias that names itself' {
        function Get-End { 'end' }
        Set-Alias -Name PivotStoreTwo -Value Get-End; Set-Alias -Name PivotStoreOne -Value PivotStoreTwo
        & $script:call (New-UDPivotTemplateStore @script:none -Get { PivotStoreOne }) | Should -Be 'end'
        Set-Alias -Name PivotStoreLoop -Value PivotStoreLoop
        { New-UDPivotTemplateStore @script:none -Get { PivotStoreLoop } } | Should -Not -Throw
    }

    It 'an app''s variable the block only has the name of does not matter' {
        $reader = [pscustomobject]@{ A = 1 } | Add-Member -MemberType ScriptMethod -Name Read -Value { 'm' } -PassThru
        $row = $reader; $part = $reader
        $store = New-UDPivotTemplateStore @script:none -Get { param($part) $reader = 'own'; $reader; foreach ($row in 1, 2) { $row } }
        & $script:call $store | Should -Be @('own', 1, 2)
        # read before it is set, or after a condition: the app's
        foreach ($get in { $reader; $reader = 1 }, { if ($args) { $reader = 1 }; $reader }, { $reader = $reader }, { param($a = $reader) $a }) {
            { New-UDPivotTemplateStore @script:none -Get $get } | Should -Throw '*$reader*' -Because "$get"
        }
    }
}
