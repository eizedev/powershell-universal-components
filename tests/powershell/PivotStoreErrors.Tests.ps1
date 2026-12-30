#Requires -Version 7.4
# Pester tests for the templates of PowerShellUniversal.Component.Pivot outside PSU: view files,
# -TemplatePath, the template stores, the role checks of their event handlers. PSU's [Endpoint] type is
# a stub, the asset id is set by hand.

BeforeAll {
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    $script:repo = Resolve-Path (Join-Path $PSScriptRoot '..' '..')
    $script:module = Import-Module (Join-Path $script:repo 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    & $script:module { $Script:AssetId = 'asset-under-test' }
    $script:rows = @([pscustomobject]@{ Team = 'Ops'; Hours = 2 })
    $script:view = @{ rows = @('Team'); values = @(@{ field = 'Hours'; agg = 'sum' }) }
    # the key the generated handler carries
    $script:keyOf = { param($Endpoint) [regex]::Match($Endpoint.ScriptBlock.ToString(), "'([0-9a-f]{32})'").Groups[1].Value }
    $script:failedText = & $script:module { $Script:StoreFailedText }
}

Describe 'What a reader reads when the store fails' {
    It 'a folder the server cannot make: the general text, the path in the log only' {
        # a file where the store's folder should be: making the folder fails with the path in its message
        $blocker = Join-Path ([System.IO.Path]::GetTempPath()) ('pivot-tests-{0}' -f [guid]::NewGuid().ToString('n'))
        Set-Content -LiteralPath $blocker -Value 'not a folder'
        try {
            $store = New-UDPivotFileTemplateStore -Path (Join-Path $blocker 'views')
            $report = New-UDPivotReport -Id 'tickets' -Data $script:rows -TemplateStore $store -UserName 'alex' -Roles 'Reader'
            $key = & $script:keyOf $report.onSaveTemplate
            $answer = Invoke-UDPivotTemplateRequest -Key $key -Action Save -EventData @{ name = 'Overview'; view = $script:view } -UserName 'alex' -Roles 'Reader' -WarningVariable logged -WarningAction SilentlyContinue
            $answer.error | Should -Be $script:failedText
            $answer.error | Should -Not -Match ([regex]::Escape($blocker))
            ($logged -join "`n") | Should -Match 'Pivot template store'
        }
        finally { Remove-Item -LiteralPath $blocker -Force }
    }

    It 'a folder of views the server cannot read: the list says that views are missing, the log why' -Skip:($IsWindows -or [System.Environment]::UserName -eq 'root') {
        $folder = Join-Path ([System.IO.Path]::GetTempPath()) ('pivot-tests-{0}' -f [guid]::NewGuid().ToString('n'))
        $shared = New-Item -ItemType Directory -Path (Join-Path $folder 'shared') -Force
        try {
            $report = New-UDPivotReport -Id 'tickets3' -Data $script:rows -TemplateStore (New-UDPivotFileTemplateStore -Path $folder) -UserName 'alex'
            & chmod 000 $shared.FullName
            $answer = Invoke-UDPivotTemplateRequest -Key (& $script:keyOf $report.onListTemplates) -Action List -UserName 'alex' -WarningVariable logged -WarningAction SilentlyContinue
            $answer.failed | Should -BeTrue
            ($logged -join "`n") | Should -Match 'denied'
        }
        finally {
            & chmod 700 $shared.FullName
            Remove-Item -LiteralPath $folder -Recurse -Force
        }
    }

    It 'a report that stopped waiting for its views: a warning in the log, the store is not asked' {
        $asked = [System.Collections.Generic.List[string]]::new()
        $store = New-UDPivotTemplateStore -Get { $asked.Add('get') } -Save { } -Delete { } -LoadTimeoutSec 3
        $report = New-UDPivotReport -Id 'tickets4' -Data $script:rows -TemplateStore $store -UserName 'alex'
        $report.loadTimeoutSec | Should -Be 3
        $answer = Invoke-UDPivotTemplateRequest -Key (& $script:keyOf $report.onListTemplates) -Action List -EventData @{ late = $true } -UserName 'alex' -WarningVariable logged -WarningAction SilentlyContinue
        $answer | Should -BeNullOrEmpty
        "$logged" | Should -Match 'tickets4.*within 3 seconds'
        $asked | Should -BeNullOrEmpty
        (New-UDPivotFileTemplateStore -Path 'TestDrive:/views').LoadTimeoutSec | Should -Be 10
    }

    It 'a store of the app: its own refusal reaches the reader, an error of a .NET method does not' {
        $refusing = New-UDPivotTemplateStore -Get { } -Save { throw 'Not on weekends.' } -Delete { }
        $report = New-UDPivotReport -Id 'tickets' -Data $script:rows -TemplateStore $refusing -UserName 'alex' -Roles 'Reader'
        $key = & $script:keyOf $report.onSaveTemplate
        (Invoke-UDPivotTemplateRequest -Key $key -Action Save -EventData @{ name = 'Overview'; view = $script:view } -UserName 'alex' -Roles 'Reader').error | Should -Be 'Not on weekends.'
        $failing = New-UDPivotTemplateStore -Get { } -Save { [System.IO.File]::ReadAllText('/no/such/folder/views.json') } -Delete { }
        $report = New-UDPivotReport -Id 'tickets2' -Data $script:rows -TemplateStore $failing -UserName 'alex' -Roles 'Reader'
        $key = & $script:keyOf $report.onSaveTemplate
        $answer = Invoke-UDPivotTemplateRequest -Key $key -Action Save -EventData @{ name = 'Overview'; view = $script:view } -UserName 'alex' -Roles 'Reader' -WarningAction SilentlyContinue
        $answer.error | Should -Be $script:failedText
        $answer.error | Should -Not -Match 'no/such/folder'
    }

    It 'a store of the app: an error of <Name> stays in the log' -ForEach @(
        @{ Name = 'a cmdlet that ends with a RuntimeException'; Save = { Stop-WithRuntimeError } }
        @{ Name = 'a cmdlet that ends with an InvalidOperationException'; Save = { Stop-WithInvalidOperation } }
        @{ Name = 'PowerShell itself'; Save = { $missing = $null; $missing.Save('store-host') } }
        @{ Name = 'a cmdlet, thrown on'; Save = { try { Stop-WithRuntimeError } catch { throw $_ } } }
        @{ Name = 'a cmdlet, its exception thrown on'; Save = { try { Stop-WithRuntimeError } catch { throw $_.Exception } } }
        @{ Name = 'PowerShell itself, thrown on'; Save = { try { $missing = $null; $missing.Save('store-host') } catch { throw } } }
        @{ Name = 'a throw without a text'; Save = { throw } }
        @{ Name = 'an empty text'; Save = { throw '' } }
        @{ Name = 'a blank text'; Save = { throw ' ' } }
        @{ Name = 'a number'; Save = { throw 5 } }
        @{ Name = 'an exception object'; Save = { throw [System.InvalidOperationException]::new('store-host refused') } }
        @{ Name = 'a variable that is not set'; Save = { Set-StrictMode -Version 3; $storehost } }
        @{ Name = 'a program, thrown on'; Save = { throw [System.Management.Automation.ErrorRecord]::new([System.Management.Automation.RemoteException]::new('store-host'), 'NativeCommandError', 'NotSpecified', 'store-host') } }
    ) {
        function global:Stop-WithRuntimeError {
            [CmdletBinding()] param()
            $PSCmdlet.ThrowTerminatingError([System.Management.Automation.ErrorRecord]::new([System.Management.Automation.RuntimeException]::new('store-host refused'), 'Test', 'NotSpecified', $null))
        }
        function global:Stop-WithInvalidOperation {
            [CmdletBinding()] param()
            $PSCmdlet.ThrowTerminatingError([System.Management.Automation.ErrorRecord]::new([System.InvalidOperationException]::new('store-host refused'), 'Test', 'NotSpecified', $null))
        }
        try {
            $store = New-UDPivotTemplateStore -Get { } -Save $Save -Delete { }
            $report = New-UDPivotReport -Id 'tickets5' -Data $script:rows -TemplateStore $store -UserName 'alex' -Roles 'Reader'
            $answer = Invoke-UDPivotTemplateRequest -Key (& $script:keyOf $report.onSaveTemplate) -Action Save -EventData @{ name = 'Overview'; view = $script:view } -UserName 'alex' -Roles 'Reader' -WarningVariable logged -WarningAction SilentlyContinue
            $answer.error | Should -Be $script:failedText
            "$logged" | Should -Match 'Save failed'
        }
        finally { Remove-Item -Path Function:\Stop-WithRuntimeError, Function:\Stop-WithInvalidOperation }
    }

    It 'a store of the app: a refusal that is thrown on still reaches the reader' {
        $store = New-UDPivotTemplateStore -Get { } -Save { try { throw 'Not on weekends.' } catch { throw } } -Delete { }
        $report = New-UDPivotReport -Id 'tickets6' -Data $script:rows -TemplateStore $store -UserName 'alex' -Roles 'Reader'
        (Invoke-UDPivotTemplateRequest -Key (& $script:keyOf $report.onSaveTemplate) -Action Save -EventData @{ name = 'Overview'; view = $script:view } -UserName 'alex' -Roles 'Reader').error | Should -Be 'Not on weekends.'
    }
}

Describe 'Error texts with values from data' {
    It 'hold no angle brackets: <Name>' -ForEach @(
        @{ Name = 'a view name'; Run = { New-UDPivotReport -Id 't' -Data $script:rows -Templates @(@{ Name = '<b>Weekly</b>'; View = 'no view' }) }; Text = '*?b?Weekly?/b?*' }
        @{ Name = 'a view name with a wrong scope'; Run = { New-UDPivotReport -Id 't' -Data $script:rows -Templates @(@{ Name = '<b>Weekly</b>'; View = $script:view; Scope = 'team' }) }; Text = '*?b?Weekly?/b?*Scope must be*' }
        @{ Name = 'a column name'; Run = { New-UDPivotReport -Id 't' -Data @([pscustomobject]@{ '<b>Team</b>' = 1 }) -ExportData -ExportDataColumn 'Hours' }; Text = '*?b?Team?/b?*' }
        @{ Name = 'a property of a broken view'; Run = { ConvertFrom-UDPivotView -InputObject '{"<b>x</b>": tru }' }; Text = 'Pivot view: not valid JSON*' }
        @{ Name = 'a key of a view file, twice'; Run = { ConvertFrom-UDPivotViewFile -InputObject '{"<b>x</b>":1,"<B>x</b>":2}' }; Text = 'View file: could not be read*?b?x?/b?*' }
        @{ Name = 'a key of a view file in -Templates'; Run = { New-UDPivotReport -Id 't' -Data $script:rows -Templates @(@{ File = '{"<b>x</b>":1,"<B>x</b>":2}' }) }; Text = '-Templates, "entry 1": *?b?x?/b?*' }
        @{ Name = 'a field of -FieldDefaults'; Run = { New-UDPivotReport -Id 't' -Data $script:rows -FieldDefaults @{ '<b>Team</b>' = @{ Label = 1 } } }; Text = '*?b?Team?/b?*' }
        @{ Name = 'a name of -ExportDataColumn'; Run = { New-UDPivotReport -Id 't' -Data $script:rows -ExportData -ExportDataColumn '<b>Team</b>' }; Text = '*?b?Team?/b?*' }
        @{ Name = 'a view file that is no JSON'; Run = { ConvertFrom-UDPivotViewFile -InputObject '<html>' }; Text = 'View file: not valid JSON*' }
        @{ Name = 'a key of -FieldDefaults'; Run = { New-UDPivotReport -Id 't' -Data $script:rows -FieldDefaults @{ Team = @{ '<b>x</b>' = 1 } } }; Text = '*unknown key "?b?x?/b?"*' }
        @{ Name = 'a field of -FieldDescriptions'; Run = { New-UDPivotReport -Id 't' -Data $script:rows -FieldDescriptions @{ '<b>Team</b>' = 1 } }; Text = '*?b?Team?/b?*' }
        @{ Name = 'an answer of the server'; Run = { throw (& $script:module { New-UDPivotError -Id PivotServerError -Message 'No source <b>orders</b>' }) }; Text = 'No source ?b?orders?/b?' }
    ) {
        $problem = $null
        try { $null = & $Run } catch { $problem = $_.Exception.Message }
        $problem | Should -BeLike $Text
        $problem | Should -Not -Match '[<>]'
    }
}

Describe 'Counts of a server' {
    BeforeAll {
        $script:signIn = @{ Uri = 'https://reports.example.com/api/v1'; Token = 'static-token-0123456789' }
        $script:answer = {
            param([string]$Json)
            $content = [System.Text.Encoding]::UTF8.GetBytes($Json)
            Mock -ModuleName PowerShellUniversal.Component.Pivot Invoke-UDPivotRestCall { [pscustomobject]@{ StatusCode = 200; Headers = @{}; Content = $content } }.GetNewClosure()
        }
    }

    It 'stay empty in Get-UDPivotSource when they are no number' {
        & $script:answer '{"sources":[{"id":"sales","title":"Sales","rows":"<b>many</b>"}],"data":{"maxBytes":"<b>much</b>"}}'
        $source = Get-UDPivotSource @script:signIn
        $source.Id | Should -Be 'sales'
        $source.Rows | Should -BeNullOrEmpty
        $source.DataMaxBytes | Should -BeNullOrEmpty
    }

    It 'stay empty in Invoke-UDPivotReport -AsLink when they are no number' {
        & $script:answer '{"ok":true,"output":{"url":"https://reports.example.com/downloads/a"},"summary":{"rows":"<b>many</b>"}}'
        $link = Invoke-UDPivotReport @script:signIn -Engine Rest -Source 'sales' -View $script:view -AsLink
        $link.Url | Should -Be 'https://reports.example.com/downloads/a'
        $link.Rows | Should -BeNullOrEmpty
    }
}
