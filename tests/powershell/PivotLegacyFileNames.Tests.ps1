#Requires -Version 7.4
# Pester tests for the renaming of views stored under a file name of version 0.1.0 of
# PowerShellUniversal.Component.Pivot (a hash of the name in lower case): listing a store moves such a
# view to the file name of this version, with a warning, before the release that stops supporting the
# old names (#332). That release removes the renaming and this file (#333).

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
    $script:rows = @([pscustomobject]@{ Team = 'Ops'; Hours = 2 })
    $script:view = @{ rows = @('Team'); values = @(@{ field = 'Hours'; agg = 'sum' }) }
    $script:newFolder = { Join-Path ([System.IO.Path]::GetTempPath()) ('pivot-tests-{0}' -f [guid]::NewGuid().ToString('n')) }
}

Describe 'A view under a file name of version 0.1.0: <Kind> store' -ForEach @(@{ Kind = 'File' }, @{ Kind = 'Custom' }, @{ Kind = 'CustomJsonOnly' }) {
    BeforeEach {
        . (Join-Path $PSScriptRoot 'PivotStoreKinds.ps1')
        $script:list = { param($User = 'alex') @(& $script:invoke @{ Store = $script:store; Action = 'List'; Scope = 'user'; UserName = $User; SourceId = 'tickets' } 3>&1) }
        $script:warnings = { param($Output) @($Output | Where-Object { $_ -is [System.Management.Automation.WarningRecord] } | ForEach-Object Message) }
        $script:currentKey = { param($Name, $Folder = ('users/{0}' -f (& $script:userKey))) '{0}/{1}' -f $Folder, (& $script:module { param($n) Get-UDPivotViewFileName -Name $n -SourceId 'tickets' } $Name) }
        # what is stored, with its content
        $script:snapshot = { @(& $script:stored | Sort-Object | ForEach-Object { '{0}={1}' -f $_, (& $script:readStored $_) }) }
    }

    It 'is renamed on listing, with a warning that names both files and 0.17.0; the next listing changes nothing' {
        $legacy = & $script:placeLegacy 'Sales'
        $target = & $script:currentKey 'Sales'
        $out = & $script:list
        @(& $script:stored) | Should -Be @($target)
        @($out | Where-Object { $_ -isnot [System.Management.Automation.WarningRecord] } | ForEach-Object Name) | Should -Be @('Sales')
        $warned = @(& $script:warnings $out)
        $warned.Count | Should -Be 1
        $warned[0] | Should -BeLike ('*{0}*{1}*0.17.0*' -f ($legacy -split '/')[-1], ($target -split '/')[-1])
        # no view content in the log
        $warned[0] | Should -Not -BeLike '*Team*'
        $read = ConvertFrom-UDPivotViewFile -InputObject (& $script:readStored $target)
        $read.Name | Should -Be 'Sales'
        $read.Description | Should -Be 'Kept as it was'
        $read.View.rows | Should -Be @('Team')
        (& $script:readStored $target) | Should -Match '"createdAt": "2026-11-08T10:00:00.000Z"'

        $before = & $script:snapshot
        $script:writes.Clear()
        $again = & $script:list
        & $script:warnings $again | Should -BeNullOrEmpty
        & $script:snapshot | Should -Be $before
        $script:writes | Should -BeNullOrEmpty
    }

    It 'moves a file a later version saved in place under the old name as it is, extensions and all' {
        if ($Kind -eq 'CustomJsonOnly') {
            Set-ItResult -Skipped -Because 'without FileName from -Get only a file 0.1.0 wrote says where it is stored'
            return
        }
        $legacy = & $script:placeLegacy 'Sales'
        $json = (ConvertTo-UDPivotViewFile -View $script:other -Name 'Sales' -SourceId 'tickets') -replace '"extensions": \{\}', '"extensions": { "x-team": { "pinned": true } }'
        $json | Should -Match 'x-team'
        & $script:place $legacy $json
        $target = & $script:currentKey 'Sales'
        $null = & $script:list
        @(& $script:stored) | Should -Be @($target)
        & $script:readStored $target | Should -BeExactly $json
        if ($Kind -eq 'Custom') { $script:writes | Should -Be @("save $target Sales", "delete $legacy Sales") }
    }

    It 'keeps both and warns when a view is stored under its current file name already (a clash)' {
        $legacy = & $script:placeLegacy 'Sales'
        $target = & $script:currentKey 'Sales'
        & $script:place $target (ConvertTo-UDPivotViewFile -View $script:other -Name 'Sales' -SourceId 'tickets')
        $before = & $script:snapshot
        $warned = @(& $script:warnings (& $script:list))
        $warned.Count | Should -Be 1
        $warned[0] | Should -BeLike ('*{0}*0.17.0*{1}*' -f ($legacy -split '/')[-1], ($target -split '/')[-1])
        & $script:snapshot | Should -Be $before
        $script:writes | Should -BeNullOrEmpty
    }

    It 'a store without old file names: listing writes nothing and warns nothing' {
        & $script:save 'Overview'
        & $script:save 'sales'
        $before = & $script:snapshot
        $script:writes.Clear()
        & $script:warnings (& $script:list) | Should -BeNullOrEmpty
        & $script:snapshot | Should -Be $before
        $script:writes | Should -BeNullOrEmpty
    }

    It 'one load of a report renames the old views of its scopes, also those of another report' {
        & $script:placeLegacy 'Mine'
        & $script:placeLegacy 'Team view' -Folder 'shared'
        # a view of other data in the same folder: listed by another report, renamed all the same
        $otherData = 'users/{0}/{1}' -f (& $script:userKey), (& $script:module { Get-UDPivotViewFileName -Name 'Elsewhere' -SourceId 'other' -Legacy })
        & $script:place $otherData ((ConvertTo-UDPivotViewFile -View $script:view -Name 'Elsewhere' -SourceId 'other') -replace '("generator": \{\s*"name": "PowerShellUniversal\.Component\.Pivot",\s*"version": )"[^"]*"', '$1"0.1.0"')
        $report = New-UDPivotReport -Id 'tickets' -Data $script:rows -TemplateStore $script:store -UserName 'alex' -WarningAction SilentlyContinue
        @($report.templates | ForEach-Object { '{0}|{1}' -f $_.name, $_.scope } | Sort-Object) | Should -Be @('Mine|user', 'Team view|shared')
        $elsewhere = 'users/{0}/{1}' -f (& $script:userKey), (& $script:module { Get-UDPivotViewFileName -Name 'Elsewhere' -SourceId 'other' })
        @(& $script:stored | Sort-Object) | Should -Be @(@((& $script:currentKey 'Team view' 'shared'), (& $script:currentKey 'Mine'), $elsewhere) | Sort-Object)
    }
    AfterEach { if (Test-Path $script:folder) { Remove-Item -LiteralPath $script:folder -Recurse -Force } }
}

Describe 'A custom store that fails while renaming' {
    BeforeEach {
        $script:data = [System.Collections.Generic.Dictionary[string, string]]::new()
        # the script block that throws: Save or Delete
        $script:refuse = 'Save'
        $script:store = New-UDPivotTemplateStore -Get {
            param($Request)
            $prefix = 'users/{0}/' -f $Request.UserKey
            foreach ($k in @($script:data.Keys | Where-Object { $_.StartsWith($prefix) })) { $script:data[$k] }
        } -Save {
            param($Request)
            if ($script:refuse -eq 'Save') { throw 'storage is down' }
            $script:data[$Request.Key] = $Request.Json
        } -Delete {
            param($Request)
            if ($script:refuse -eq 'Delete') { throw 'storage is down' }
            $null = $script:data.Remove($Request.Key)
        }
        $script:run = { param([hashtable]$a) & $script:module { param($x) Invoke-UDPivotTemplateStore @x } (@{ Store = $script:store; Scope = 'user'; UserName = 'alex'; SourceId = 'tickets' } + $a) }
        # a view file as version 0.1.0 wrote it, at the key 0.1.0 gave it
        $script:legacy = {
            param($Name)
            $key = 'users/{0}/{1}' -f (& $script:module { Get-UDPivotSha256 -Text 'alex' -Length 24 }), (& $script:module { param($n) Get-UDPivotViewFileName -Name $n -SourceId 'tickets' -Legacy } $Name)
            $script:data[$key] = (ConvertTo-UDPivotViewFile -View $script:view -Name $Name -SourceId 'tickets') -replace '("generator": \{\s*"name": "PowerShellUniversal\.Component\.Pivot",\s*"version": )"[^"]*"', '$1"0.1.0"'
        }
    }

    It 'a store that fails while renaming a view of 0.1.0 keeps it listed where it is, with a warning' {
        & $script:legacy 'Sales'
        $before = @($script:data.Keys)
        $out = @(& $script:run @{ Action = 'List' } 3>&1)
        "$(@($out | Where-Object { $_ -is [System.Management.Automation.WarningRecord] }))" | Should -BeLike '*storage is down*'
        @($out | Where-Object { $_ -isnot [System.Management.Automation.WarningRecord] } | ForEach-Object Name) | Should -Be @('Sales')
        @($script:data.Keys) | Should -Be $before
    }

    It 'a view saved under its new name whose old one could not be deleted: a warning that says so, not "renamed"' {
        & $script:legacy 'Sales'
        $old = @($script:data.Keys)[0]
        $script:refuse = 'Delete'
        $out = @(& $script:run @{ Action = 'List' } 3>&1)
        $warned = @($out | Where-Object { $_ -is [System.Management.Automation.WarningRecord] } | ForEach-Object Message)
        $warned.Count | Should -Be 1
        $warned[0] | Should -BeLike ('*{0}*storage is down*' -f ($old -split '/')[-1])
        $warned[0] | Should -Not -BeLike '*renamed*'
        @($script:data.Keys).Count | Should -Be 2
    }
}
