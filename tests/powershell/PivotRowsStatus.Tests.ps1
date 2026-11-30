#Requires -Version 7.4
# Pester tests for the reader's message of New-UDPivotReport -Uri -Source when the rows route's answer
# has no code of pivotkit-server, as a proxy or PSU itself sends it: the status picks the message, as
# pivotkit-react reads it. The answers with pivotkit-server's codes over HTTP: PivotReport.Tests.ps1.

BeforeAll {
    $script:module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    & $script:module { $Script:AssetId = 'asset-under-test' }
    $script:report = @{ Id = 'orders'; Uri = 'https://reports.example.com/api/v1'; Source = 'orders'; Token = 'static-token'; Query = @{} }
}

Describe 'New-UDPivotReport -Uri -Source: an answer of the rows route without pivotkit-server''s code' {
    It 'a 429 tells the reader the service is busy, with the wait of Retry-After where there is one (#277): <Why>' -ForEach @(
        @{ Why = 'a problem document without code'; Body = '{"type":"about:blank","title":"Too Many Requests","status":429}'; RetryAfter = '7' }
        @{ Why = 'a proxy''s page'; Body = '<html><body>Too Many Requests</body></html>'; RetryAfter = '30' }
        @{ Why = 'an empty body without Retry-After'; Body = ''; RetryAfter = $null }
    ) {
        $headers = if ($RetryAfter) { @{ 'Retry-After' = $RetryAfter } } else { @{} }
        # the answer as the module reads it, for every rows request
        Mock -ModuleName $script:module.Name Get-UDPivotServerRecord {
            throw (& (Get-Module PowerShellUniversal.Component.Pivot) {
                    param($Body, $Headers)
                    New-UDPivotServerError -Response ([pscustomobject]@{ StatusCode = 429; Content = [System.Text.Encoding]::UTF8.GetBytes($Body); Headers = $Headers }) -Where 'https://reports.example.com/api/v1/sources/records' -RowsRoute
                } $Body $headers)
        }
        $props = New-UDPivotReport @report -ErrorVariable failed -ErrorAction SilentlyContinue -WarningVariable warned -WarningAction SilentlyContinue
        $props['problem'].kind | Should -Be 'busy'
        if ($RetryAfter) { $props['problem'].retryAfter | Should -Be ([int]$RetryAfter) }
        else { $props['problem'].PSObject.Properties.Name | Should -Not -Contain 'retryAfter' }
        $failed[0].FullyQualifiedErrorId | Should -Be 'PivotServerBusy,New-UDPivotReport'
        $failed[0].CategoryInfo.Category | Should -Be 'ResourceBusy'
        # the operator's message names the status where there is no code
        "$warned" | Should -BeLike 'PivotServerBusy: pivotkit-server *HTTP 429 (429)*'
    }

    It 'another status without a code stays a server error' {
        Mock -ModuleName $script:module.Name Get-UDPivotServerRecord {
            throw (& (Get-Module PowerShellUniversal.Component.Pivot) {
                    New-UDPivotServerError -Response ([pscustomobject]@{ StatusCode = 502; Content = [byte[]]@(); Headers = @{} }) -Where 'https://reports.example.com/api/v1/sources/records' -RowsRoute
                })
        }
        (New-UDPivotReport @report -WarningAction SilentlyContinue)['problem'].kind | Should -Be 'serverError'
    }
}
