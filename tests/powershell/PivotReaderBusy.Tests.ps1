#Requires -Version 7.4
# Pester tests for the reader's message of New-UDPivotReport -Uri -Source when pivotkit-server, a proxy
# or PSU answers busy: 429 and 503 pick the message by their status, as pivotkit-react reads them, on
# both calls the reader waits for (GET /sources for a link's parameters, POST /sources/records). Only
# the HTTP exchange is stood in; the module's whole path from the request to the reader's message runs.
# The answers with pivotkit-server's other codes: PivotReport.Tests.ps1.

BeforeAll {
    $script:module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    & $script:module { $Script:AssetId = 'asset-under-test' }
    $script:base = 'https://reports.example.com/api/v1'
    # a query string on the page, so New-UDPivotReport asks GET /sources for the link's parameters first
    $script:report = @{ Id = 'orders'; Uri = $script:base; Source = 'orders'; Token = 'static-token'; Query = @{ customer = 'acme' } }
    $script:sourcesOk = '{"sources":[{"id":"orders","title":"Orders","kind":"source","records":true,"linkParams":["customer"]}]}'
    $script:rowsOk = '{"columns":["Name"],"types":["string"],"rowCount":1,"data":[["a"]]}'
    function script:New-Answer {
        param([int]$Status, [string]$Body, [hashtable]$Headers = @{})
        [pscustomobject]@{ StatusCode = $Status; Content = [System.Text.Encoding]::UTF8.GetBytes($Body); Headers = $Headers }
    }
    # each route answers with its own status, body and headers; nothing reaches the network
    function script:Set-Answer {
        param([string]$Route, [int]$Status, [string]$Body, [hashtable]$Headers = @{})
        $script:answers = @{ '/sources' = (New-Answer -Status 200 -Body $script:sourcesOk); '/sources/records' = (New-Answer -Status 200 -Body $script:rowsOk) }
        $script:answers[$Route] = New-Answer -Status $Status -Body $Body -Headers $Headers
        Mock -ModuleName $script:module.Name Invoke-UDPivotHttp { $script:answers[([uri]$Request.Uri).AbsolutePath -replace '^/api/v1'] }
    }
}

Describe 'New-UDPivotReport -Uri -Source: a busy answer on a call the reader waits for' {
    It 'tells the reader the service is busy, with the wait of Retry-After where there is one: <Status> on <Route>, <Why>' -ForEach @(
        @{ Route = '/sources/records'; Status = 429; Why = 'a problem document without code (#277)'; Body = '{"type":"about:blank","title":"Too Many Requests","status":429}'; RetryAfter = '7'; Named = 'HTTP 429' }
        @{ Route = '/sources/records'; Status = 429; Why = 'a proxy''s page (#277)'; Body = '<html><body>Too Many Requests</body></html>'; RetryAfter = '30'; Named = 'HTTP 429' }
        @{ Route = '/sources/records'; Status = 429; Why = 'an empty body without Retry-After (#277)'; Body = ''; RetryAfter = $null; Named = 'HTTP 429' }
        @{ Route = '/sources/records'; Status = 503; Why = 'a proxy''s page (#286)'; Body = '<html><body>Service Unavailable</body></html>'; RetryAfter = '20'; Named = 'HTTP 503' }
        @{ Route = '/sources/records'; Status = 503; Why = 'the server starting (#286)'; Body = '{"type":"x","title":"t","status":503,"code":"NOT_READY","detail":"the server is starting"}'; RetryAfter = '5'; Named = 'NOT_READY (503)' }
        @{ Route = '/sources'; Status = 429; Why = 'pivotkit-server''s rate limit (#286)'; Body = '{"type":"x","title":"t","status":429,"code":"RATE_LIMITED","detail":"too many requests"}'; RetryAfter = '9'; Named = 'RATE_LIMITED (429)' }
        @{ Route = '/sources'; Status = 429; Why = 'an empty body (#286)'; Body = ''; RetryAfter = $null; Named = 'HTTP 429' }
        @{ Route = '/sources'; Status = 503; Why = 'pivotkit-server busy (#286)'; Body = '{"type":"x","title":"t","status":503,"code":"BUSY","detail":"busy"}'; RetryAfter = '5'; Named = 'BUSY (503)' }
        @{ Route = '/sources'; Status = 503; Why = 'a problem document without code (#286)'; Body = '{"type":"about:blank","title":"Service Unavailable","status":503}'; RetryAfter = '10'; Named = 'HTTP 503' }
    ) {
        Set-Answer -Route $Route -Status $Status -Body $Body -Headers $(if ($RetryAfter) { @{ 'Retry-After' = $RetryAfter } } else { @{} })
        $props = New-UDPivotReport @report -ErrorVariable failed -ErrorAction SilentlyContinue -WarningVariable warned -WarningAction SilentlyContinue
        $props['problem'].kind | Should -Be 'busy'
        if ($RetryAfter) { $props['problem'].retryAfter | Should -Be ([int]$RetryAfter) }
        else { $props['problem'].PSObject.Properties.Name | Should -Not -Contain 'retryAfter' }
        $props.ContainsKey('records') | Should -BeFalse
        $failed[0].FullyQualifiedErrorId | Should -Be 'PivotServerBusy,New-UDPivotReport'
        $failed[0].CategoryInfo.Category | Should -Be 'ResourceBusy'
        # the operator's message names the route and the code, or the status where there is no code
        "$warned" | Should -BeLike ('PivotServerBusy: pivotkit-server {0}{1}: *{2}*' -f $base, $Route, $Named)
        # a busy list of sources asks for no rows
        $calls = if ($Route -eq '/sources') { 1 } else { 2 }
        Should -Invoke -ModuleName $script:module.Name Invoke-UDPivotHttp -Times $calls -Exactly
    }

    It 'another answer stays what it says: <Status> <What> on <Route> is <Problem>' -ForEach @(
        @{ Route = '/sources/records'; Status = 502; Code = $null; What = 'without code'; Problem = 'serverError' }
        @{ Route = '/sources'; Status = 502; Code = $null; What = 'without code'; Problem = 'serverError' }
        # a 503 whose code names another cause keeps it (pivotkit-server sends SOURCE_UNAVAILABLE as 502)
        @{ Route = '/sources'; Status = 503; Code = 'SOURCE_UNAVAILABLE'; What = 'SOURCE_UNAVAILABLE'; Problem = 'serverError' }
        @{ Route = '/sources'; Status = 401; Code = 'INVALID_TOKEN'; What = 'INVALID_TOKEN'; Problem = 'signIn' }
    ) {
        $body = if ($Code) { '{{"type":"x","title":"t","status":{0},"code":"{1}","detail":"d"}}' -f $Status, $Code } else { '' }
        Set-Answer -Route $Route -Status $Status -Body $body
        (New-UDPivotReport @report -WarningAction SilentlyContinue)['problem'].kind | Should -Be $Problem
    }
}

Describe 'New-UDPivotReport -Uri -Source: the lookup of a link''s parameters speaks to the reader''s operator' {
    It 'a 403 INSUFFICIENT_SCOPE names PSU''s sign-in, not -Scope, as on the rows route' {
        Set-Answer -Route '/sources' -Status 403 -Body '{"type":"x","title":"t","status":403,"code":"INSUFFICIENT_SCOPE","detail":"missing scope"}'
        $props = New-UDPivotReport @report -WarningVariable warned -WarningAction SilentlyContinue
        $props['problem'].kind | Should -Be 'notSetUp'
        "$warned" | Should -BeLike 'PivotTokenRefused: pivotkit-server *sources: INSUFFICIENT_SCOPE (403)*PSU''s OpenID Connect sign-in*'
        "$warned" | Should -Not -BeLike '*-Scope*'
    }
}

Describe 'Get-UDPivotSource: a busy answer goes to the script, not a reader' {
    It 'stays PivotServerError with Retry-After in Exception.Data: <Status>' -ForEach @(
        @{ Status = 429; Body = '{"type":"x","title":"t","status":429,"code":"RATE_LIMITED","detail":"too many requests"}' }
        @{ Status = 503; Body = '' }
    ) {
        Set-Answer -Route '/sources' -Status $Status -Body $Body -Headers @{ 'Retry-After' = '4' }
        $caught = $null
        try { Get-UDPivotSource -Uri $base -Token 'static-token' } catch { $caught = $_ }
        $caught.FullyQualifiedErrorId | Should -Be 'PivotServerError'
        $caught.Exception.Data['Status'] | Should -Be $Status
        $caught.Exception.Data['RetryAfter'] | Should -Be '4'
    }
}
