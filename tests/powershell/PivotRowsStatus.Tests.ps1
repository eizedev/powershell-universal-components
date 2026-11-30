#Requires -Version 7.4
# Pester tests for the reader's message of New-UDPivotReport -Uri -Source when the rows route's answer
# has no code of pivotkit-server, as a proxy or PSU itself sends it: the status picks the message, as
# pivotkit-react reads it. Only the HTTP exchange is stood in; the module's whole path from the request
# to the reader's message runs. The answers with pivotkit-server's codes: PivotReport.Tests.ps1.

BeforeAll {
    $script:module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    & $script:module { $Script:AssetId = 'asset-under-test' }
    $script:report = @{ Id = 'orders'; Uri = 'https://reports.example.com/api/v1'; Source = 'orders'; Token = 'static-token'; Query = @{} }
    # the rows route answers with this status, body and headers
    function script:Set-RowsAnswer {
        param([int]$Status, [string]$Body, [hashtable]$Headers = @{})
        $script:rowsAnswer = [pscustomobject]@{ StatusCode = $Status; Content = [System.Text.Encoding]::UTF8.GetBytes($Body); Headers = $Headers }
        Mock -ModuleName $script:module.Name Invoke-UDPivotHttp -ParameterFilter { "$($Request.Uri)" -like '*/sources/records' } { $script:rowsAnswer }
    }
}

Describe 'New-UDPivotReport -Uri -Source: an answer of the rows route without pivotkit-server''s code' {
    It 'a 429 tells the reader the service is busy, with the wait of Retry-After where there is one (#277): <Why>' -ForEach @(
        @{ Why = 'a problem document without code'; Body = '{"type":"about:blank","title":"Too Many Requests","status":429}'; RetryAfter = '7' }
        @{ Why = 'a proxy''s page'; Body = '<html><body>Too Many Requests</body></html>'; RetryAfter = '30' }
        @{ Why = 'an empty body without Retry-After'; Body = ''; RetryAfter = $null }
    ) {
        Set-RowsAnswer -Status 429 -Body $Body -Headers $(if ($RetryAfter) { @{ 'Retry-After' = $RetryAfter } } else { @{} })
        $props = New-UDPivotReport @report -ErrorVariable failed -ErrorAction SilentlyContinue -WarningVariable warned -WarningAction SilentlyContinue
        Should -Invoke -ModuleName $script:module.Name Invoke-UDPivotHttp -Times 1 -Exactly
        $props['problem'].kind | Should -Be 'busy'
        if ($RetryAfter) { $props['problem'].retryAfter | Should -Be ([int]$RetryAfter) }
        else { $props['problem'].PSObject.Properties.Name | Should -Not -Contain 'retryAfter' }
        $failed[0].FullyQualifiedErrorId | Should -Be 'PivotServerBusy,New-UDPivotReport'
        $failed[0].CategoryInfo.Category | Should -Be 'ResourceBusy'
        # the operator's message names the status where there is no code
        "$warned" | Should -BeLike 'PivotServerBusy: pivotkit-server https://reports.example.com/api/v1/sources/records: HTTP 429 (429)*'
    }

    It 'another status without a code stays a server error' {
        Set-RowsAnswer -Status 502 -Body ''
        (New-UDPivotReport @report -WarningAction SilentlyContinue)['problem'].kind | Should -Be 'serverError'
    }
}
