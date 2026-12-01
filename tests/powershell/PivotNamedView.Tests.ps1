#Requires -Version 7.4
# Pester tests for New-UDPivotReport -Uri -Source -View <name> (#284): after the rows, the module asks
# pivotkit-server's GET /sources/{id}/views/{name} for the view's content and starts the report with
# it. Only the HTTP exchange is stood in; the module's whole path from the request to the props runs.
# The real server: PivotUserToken.Tests.ps1. The rows route's own answers: PivotReport.Tests.ps1.

BeforeAll {
    $script:module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    & $script:module { $Script:AssetId = 'asset-under-test' }
    $script:base = 'https://reports.example.com/api/v1'
    $script:token = 'static-token-0123456789'
    $script:report = @{ Id = 'vms'; Uri = $script:base; Source = 'vms'; Token = $script:token; Query = @{}; View = 'by-region' }
    $script:viewRoute = '/sources/vms/views/by-region'
    $script:rowsOk = '{"columns":["Name","Cpu"],"types":["string","number"],"rowCount":1,"data":[["vm-1"],[2]]}'
    # pivotkit-server's answer (pivotkit#1104)
    $script:viewOk = '{"name":"by-region","title":"VMs by region","description":"CPU per VM","view":{"rows":["Name"],"values":[{"field":"Cpu","agg":"sum"}]},"requestId":"view-1"}'
    function script:New-Answer {
        param([int]$Status, [string]$Body, [hashtable]$Headers = @{})
        # Text as Invoke-UDPivotHttp reads a success of the rows route, Content as it reads the others
        [pscustomobject]@{ StatusCode = $Status; Text = $Body; Content = [System.Text.Encoding]::UTF8.GetBytes($Body); Headers = $Headers }
    }
    # each route answers with its own status and body; nothing reaches the network
    function script:Set-Answer {
        param([string]$Route = $script:viewRoute, [int]$Status = 200, [string]$Body = $script:viewOk)
        $script:answers = @{ '/sources/records' = (New-Answer -Status 200 -Body $script:rowsOk); $script:viewRoute = (New-Answer -Status 200 -Body $script:viewOk) }
        $script:answers[$Route] = New-Answer -Status $Status -Body $Body
        Mock -ModuleName $script:module.Name Invoke-UDPivotHttp { $script:answers[([uri]$Request.Uri).AbsolutePath -replace '^/api/v1'] }
    }
    $script:askedView = { ([uri]$Request.Uri).AbsolutePath -eq ('/api/v1' + $script:viewRoute) }
}

Describe 'New-UDPivotReport -Uri -View ''by-region'': the server''s view as the start view (#284)' {
    BeforeEach { & $module { $Script:NamedViewCache.Clear() } }

    It 'asks for the view after the rows, with the same token, and starts with it' {
        Set-Answer
        $props = New-UDPivotReport @report
        $props['records'] | Should -Be $rowsOk
        $props['view'].rows | Should -Be @('Name')
        $props['view'].values[0].field | Should -Be 'Cpu'
        Should -Invoke -ModuleName $module.Name Invoke-UDPivotHttp -Times 2 -Exactly
        Should -Invoke -ModuleName $module.Name Invoke-UDPivotHttp -Times 1 -Exactly -ParameterFilter {
            ([uri]$Request.Uri).AbsolutePath -eq '/api/v1/sources/records' -and [System.Text.Encoding]::UTF8.GetString($Request.Body) -eq '{"source":"vms","view":"by-region"}'
        }
        Should -Invoke -ModuleName $module.Name Invoke-UDPivotHttp -Times 1 -Exactly -ParameterFilter {
            (& $askedView) -and $Request.Method -eq 'Get' -and $Request.Headers.Authorization -eq ('Bearer ' + $token)
        }
    }

    It 'keeps the view per person for a while: the same token asks once, another token asks again' {
        Set-Answer
        $null = New-UDPivotReport @report
        $null = New-UDPivotReport @report
        Should -Invoke -ModuleName $module.Name Invoke-UDPivotHttp -Times 1 -Exactly -ParameterFilter $askedView
        $other = $report.Clone(); $other['Token'] = 'other-token-0123456789'
        (New-UDPivotReport @other)['view'].rows | Should -Be @('Name')
        Should -Invoke -ModuleName $module.Name Invoke-UDPivotHttp -Times 2 -Exactly -ParameterFilter $askedView
        # another source with a view of the same name is another view
        $script:answers['/sources/sales/views/by-region'] = New-Answer -Status 200 -Body $viewOk
        $sales = $report.Clone(); $sales['Source'] = 'sales'
        $null = New-UDPivotReport @sales
        Should -Invoke -ModuleName $module.Name Invoke-UDPivotHttp -Times 1 -Exactly -ParameterFilter { ([uri]$Request.Uri).AbsolutePath -eq '/api/v1/sources/sales/views/by-region' }
        # after the time it asks again
        & $module { foreach ($k in @($Script:NamedViewCache.Keys)) { $Script:NamedViewCache[$k].Time = [datetime]::UtcNow.AddMinutes(-$Script:NamedViewCacheMinutes - 1) } }
        $null = New-UDPivotReport @report
        Should -Invoke -ModuleName $module.Name Invoke-UDPivotHttp -Times 3 -Exactly -ParameterFilter $askedView
    }

    It 'keeps no view for a token of New-UDPivotUserToken, signed anew on each render' {
        Set-Answer
        Mock -ModuleName $module.Name Test-UDPivotUserToken { $true }
        $null = New-UDPivotReport @report
        $null = New-UDPivotReport @report
        Should -Invoke -ModuleName $module.Name Invoke-UDPivotHttp -Times 2 -Exactly -ParameterFilter $askedView
        & $module { $Script:NamedViewCache.Count } | Should -Be 0
    }

    It 'drops the entries older than the cache''s time when it keeps a new one' {
        Set-Answer
        & $module { Set-UDPivotCachedValue -Cache $Script:NamedViewCache -Key 'old' -Value 'x' -Minutes $Script:NamedViewCacheMinutes; $Script:NamedViewCache['old'].Time = [datetime]::UtcNow.AddHours(-1) }
        $null = New-UDPivotReport @report
        & $module { @($Script:NamedViewCache.Keys) } | Should -Not -Contain 'old'
        & $module { $Script:NamedViewCache.Count } | Should -Be 1
    }

    It 'a view the server does not give (<Status> <Why>): the report starts as without it, and the log tells the operator' -ForEach @(
        @{ Status = 404; Why = 'with an empty body: no route'; Body = ''; Said = '*answered 404*GET /sources/{id}/views/{name}*' }
        @{ Status = 404; Why = 'NOT_FOUND: no route'; Body = '{"type":"x","title":"Not found","status":404,"code":"NOT_FOUND","detail":"no such route","requestId":"r404"}'; Said = '*answered 404*GET /sources/{id}/views/{name}*' }
        @{ Status = 404; Why = 'SOURCE_NOT_FOUND'; Body = '{"type":"x","title":"t","status":404,"code":"SOURCE_NOT_FOUND","detail":"no source","requestId":"r404"}'; Said = '*: SOURCE_NOT_FOUND (404): no source*' }
        @{ Status = 403; Why = 'NOT_ALLOWED: values of a field at summary'; Body = '{"type":"x","title":"t","status":403,"code":"NOT_ALLOWED","detail":"the view holds values","requestId":"r403"}'; Said = '*: NOT_ALLOWED (403): the view holds values*' }
        @{ Status = 403; Why = 'INSUFFICIENT_SCOPE: the scopes of describe_source'; Body = '{"type":"x","title":"t","status":403,"code":"INSUFFICIENT_SCOPE","detail":"needs a scope","requestId":"r403"}'; Said = '*: INSUFFICIENT_SCOPE (403): needs a scope*' }
        @{ Status = 400; Why = 'INVALID_INPUT'; Body = '{"type":"x","title":"t","status":400,"code":"INVALID_INPUT","detail":"no view","requestId":"r400"}'; Said = '*: INVALID_INPUT (400): no view*' }
        @{ Status = 429; Why = 'RATE_LIMITED'; Body = '{"type":"x","title":"t","status":429,"code":"RATE_LIMITED","detail":"too many","requestId":"r429"}'; Said = '*: RATE_LIMITED (429): too many*' }
        @{ Status = 503; Why = 'BUSY'; Body = '{"type":"x","title":"t","status":503,"code":"BUSY","detail":"busy","requestId":"r503"}'; Said = '*: BUSY (503): busy*' }
        @{ Status = 500; Why = 'INTERNAL'; Body = '{"type":"x","title":"t","status":500,"code":"INTERNAL","detail":"crashed","requestId":"r500"}'; Said = '*: INTERNAL (500): crashed*' }
        @{ Status = 502; Why = 'a proxy''s page'; Body = '<html>bad gateway</html>'; Said = '*: HTTP 502 (502)*' }
        @{ Status = 302; Why = 'a redirect, not followed'; Body = ''; Said = '*answered with a redirect (302)*' }
    ) {
        Set-Answer -Status $Status -Body $Body
        $before = $global:Error.Count
        $props = New-UDPivotReport @report -ErrorVariable failed -WarningVariable warned -WarningAction SilentlyContinue
        $props['records'] | Should -Be $rowsOk
        $props.ContainsKey('problem') | Should -BeFalse
        $props.ContainsKey('view') | Should -BeFalse
        $failed.Count | Should -Be 0
        $global:Error.Count | Should -Be $before
        "$warned" | Should -BeLike ('pivotkit-server {0}{1}*' -f $base, $viewRoute)
        "$warned" | Should -BeLike $Said
        "$warned" | Should -BeLike '*the report starts without the view "by-region".*'
        "$warned" | Should -Not -BeLike "*$token*"
        # nothing is kept: the next render asks again
        $null = New-UDPivotReport @report -WarningAction SilentlyContinue
        Should -Invoke -ModuleName $module.Name Invoke-UDPivotHttp -Times 2 -Exactly -ParameterFilter $askedView
    }

    It 'a server that does not answer the view: the report starts as without it' {
        $unreachable = & $module { New-UDPivotError -Id PivotServerUnreachable -Category ConnectionError -Message 'pivotkit-server: no answer' }
        Set-Answer
        Mock -ModuleName $module.Name Invoke-UDPivotHttp { throw $unreachable } -ParameterFilter $askedView
        $props = New-UDPivotReport @report -ErrorVariable failed -WarningVariable warned -WarningAction SilentlyContinue
        $props['records'] | Should -Be $rowsOk
        $props.ContainsKey('problem') | Should -BeFalse
        $failed.Count | Should -Be 0
        "$warned" | Should -BeLike '*no answer*the report starts without the view "by-region".*'
    }

    It 'a fault that is no error of the module still stops the page' {
        Set-Answer
        Mock -ModuleName $module.Name Invoke-UDPivotHttp { throw 'a fault' } -ParameterFilter $askedView
        { New-UDPivotReport @report -WarningAction SilentlyContinue } | Should -Throw '*a fault*'
    }

    It 'a refused sign-in (401) is the reader''s problem as for the rows' {
        Set-Answer -Status 401 -Body '{"type":"x","title":"t","status":401,"code":"INVALID_TOKEN","detail":"what the server says","requestId":"view-401"}'
        $props = New-UDPivotReport @report -ErrorVariable failed -ErrorAction SilentlyContinue -WarningVariable warned -WarningAction SilentlyContinue
        $props['problem'].kind | Should -Be 'signIn'
        $props['problem'].requestId | Should -Be 'view-401'
        $props.ContainsKey('records') | Should -BeFalse
        $props.ContainsKey('view') | Should -BeFalse
        $failed.Count | Should -Be 1
        $failed[0].FullyQualifiedErrorId | Should -Be 'PivotTokenRefused,New-UDPivotReport'
        "$warned" | Should -BeLike ('PivotTokenRefused: pivotkit-server {0}{1}: INVALID_TOKEN (401): what the server says*' -f $base, $viewRoute)
        "$warned" | Should -Not -BeLike "*$token*"
    }

    It 'asks for no view when the rows were refused, for a view that is no name, and without -View' {
        Set-Answer -Route '/sources/records' -Status 401 -Body '{"status":401,"code":"INVALID_TOKEN","requestId":"r401"}'
        (New-UDPivotReport @report -WarningAction SilentlyContinue)['problem'].kind | Should -Be 'signIn'
        Set-Answer
        $own = $report.Clone(); $own['View'] = @{ rows = @('Cpu') }
        (New-UDPivotReport @own)['view'].rows | Should -Be @('Cpu')
        $own.Remove('View')
        (New-UDPivotReport @own).ContainsKey('view') | Should -BeFalse
        Should -Invoke -ModuleName $module.Name Invoke-UDPivotHttp -Times 0 -Exactly -ParameterFilter $askedView
    }

    It 'an answer that holds no view the module takes (<Why>) leaves the report as without it, with a warning' -ForEach @(
        @{ Why = 'no view'; Body = '{"name":"by-region","title":"t"}' }
        @{ Why = 'no JSON'; Body = '<html>proxy</html>' }
        @{ Why = 'a view that is no object'; Body = '{"name":"by-region","title":"t","view":["Name"]}' }
    ) {
        Set-Answer -Body $Body
        $before = $global:Error.Count
        $props = New-UDPivotReport @report -ErrorVariable failed -WarningVariable warned -WarningAction SilentlyContinue
        $props['records'] | Should -Be $rowsOk
        $props.ContainsKey('view') | Should -BeFalse
        $failed.Count | Should -Be 0
        $global:Error.Count | Should -Be $before
        "$warned" | Should -BeLike ('pivotkit-server {0}{1}: *the report starts without the view "by-region".' -f $base, $viewRoute)
    }
}
