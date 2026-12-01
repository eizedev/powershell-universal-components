#Requires -Version 7.4
# Pester tests for how the pivot module recognises its own user token (Test-UDPivotUserToken): by the
# token's header and claims alone, the same in every runspace, and the reader's message it chooses in
# New-UDPivotReport -Uri -Source. The tokens are never checked by a server here, so a key of the right
# shape is enough (the signature itself: PivotTokenSigner.Tests.ps1, PivotUserToken.Tests.ps1).

BeforeAll {
    $script:module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    # an Ed25519 private key in PKCS#8 PEM from 32 random bytes
    $script:key = & $script:module { "-----BEGIN PRIVATE KEY-----`n" + [Convert]::ToBase64String([byte[]]($Script:Ed25519Pkcs8Prefix + [System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))) + "`n-----END PRIVATE KEY-----" }
    # a token of any header and claims, signed by the module's signer: forms New-UDPivotUserToken never signs
    & $script:module {
        function script:New-UDPivotTestToken {
            param([string]$PrivateKey, [hashtable]$Header, [hashtable]$Claims)
            $part = { param($o) [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $o -Compress))).TrimEnd('=').Replace('+', '-').Replace('/', '_') }
            $signingInput = '{0}.{1}' -f (& $part $Header), (& $part $Claims)
            $signature = New-UDPivotTokenSignature -PrivateKey $PrivateKey -Message ([System.Text.Encoding]::ASCII.GetBytes($signingInput))
            '{0}.{1}' -f $signingInput, [Convert]::ToBase64String($signature).TrimEnd('=').Replace('+', '-').Replace('/', '_')
        }
    }
}

Describe 'Test-UDPivotUserToken' {
    It 'a 401 for its unexpired token tells the reader of New-UDPivotReport that the report is not set up for their sign-in (#262)' {
        # signing in again cannot help: the issuer's setup, a key or a clock is wrong
        . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
        & $script:module { $Script:AssetId = 'asset-under-test' }
        # the server's 401 as the module reads it, for every rows request
        Mock -ModuleName $script:module.Name Get-UDPivotServerRecord {
            throw (& (Get-Module PowerShellUniversal.Component.Pivot) {
                    $body = '{"status":401,"code":"INVALID_TOKEN","detail":"unknown token","requestId":"r-u"}'
                    New-UDPivotServerError -Response ([pscustomobject]@{ StatusCode = 401; Content = [System.Text.Encoding]::UTF8.GetBytes($body); Headers = @{} }) -Where 'https://reports.example.com/api/v1/sources/records' -RowsRoute
                })
        }
        $token = New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:key -KeyId 'k1' -Scope 'pivotkit:rest'
        $report = @{ Id = 'orders'; Uri = 'https://reports.example.com/api/v1'; Source = 'orders'; Query = @{}; WarningAction = 'SilentlyContinue' }
        $props = New-UDPivotReport @report -Token $token -WarningVariable warned
        $props['problem'].kind | Should -Be 'notSetUp'
        $props['problem'].requestId | Should -Be 'r-u'
        # the operator's message keeps the server's answer
        "$warned" | Should -BeLike 'PivotTokenRefused: pivotkit-server *INVALID_TOKEN (401): unknown token*r-u*'
        # recognised by its claims, not its object (#274): its text and a copy are the same token
        (New-UDPivotReport @report -Token ([System.Net.NetworkCredential]::new('', $token).Password))['problem'].kind | Should -Be 'notSetUp'
        (New-UDPivotReport @report -Token 'static-token')['problem'].kind | Should -Be 'signIn'
        # an expired token, kept in $Cache: or on a page left open: a new page signs a new one
        $expired = & $script:module { param($key) New-UDPivotTestToken -PrivateKey $key -Header @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' } -Claims @{ iss = 'psu'; sub = 'ada'; exp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - 1 } } $script:key
        (New-UDPivotReport @report -Token $expired)['problem'].kind | Should -Be 'signIn'
    }

    It 'recognises only an unexpired token of its own form, and leaves no record in $Error: <Why>' -ForEach @(
        @{ Why = 'its own form'; Header = @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' }; Claims = @{ iss = 'psu'; sub = 'ada' }; Expected = $true }
        @{ Why = 'another issuer and type of the entry'; Header = @{ alg = 'EdDSA'; kid = 'k.2'; typ = 'app+jwt' }; Claims = @{ iss = 'https://psu.example.com'; sub = 'ada' }; Expected = $true }
        @{ Why = 'pivotkit-server''s own type'; Header = @{ alg = 'EdDSA'; kid = 'k1'; typ = 'pivotkit+jwt' }; Claims = @{ iss = 'psu'; sub = 'ada' }; Expected = $false }
        @{ Why = 'pivotkit-server''s own issuer'; Header = @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' }; Claims = @{ iss = 'pivotkit-server'; sub = 'ada' }; Expected = $false }
        @{ Why = 'an OAuth access token (RS256)'; Header = @{ alg = 'RS256'; kid = 'k1'; typ = 'JWT' }; Claims = @{ iss = 'https://idp.example.com/'; sub = 'ada' }; Expected = $false }
        @{ Why = 'alg in other case'; Header = @{ alg = 'eddsa'; kid = 'k1'; typ = 'psu+jwt' }; Claims = @{ iss = 'psu'; sub = 'ada' }; Expected = $false }
        @{ Why = 'no kid'; Header = @{ alg = 'EdDSA'; typ = 'psu+jwt' }; Claims = @{ iss = 'psu'; sub = 'ada' }; Expected = $false }
        @{ Why = 'no sub'; Header = @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' }; Claims = @{ iss = 'psu' }; Expected = $false }
        @{ Why = 'sub as a number'; Header = @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' }; Claims = @{ iss = 'psu'; sub = 42 }; Expected = $false }
        @{ Why = 'sub as a list'; Header = @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' }; Claims = @{ iss = 'psu'; sub = @('ada', 'bob') }; Expected = $false }
        @{ Why = 'a sub the function never signs'; Header = @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' }; Claims = @{ iss = 'psu'; sub = 'ada lovelace' }; Expected = $false }
        @{ Why = 'kid as a number'; Header = @{ alg = 'EdDSA'; kid = 7; typ = 'psu+jwt' }; Claims = @{ iss = 'psu'; sub = 'ada' }; Expected = $false }
        @{ Why = 'no exp'; Header = @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' }; Claims = @{ iss = 'psu'; sub = 'ada'; exp = $null }; Expected = $false }
        @{ Why = 'exp as text'; Header = @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' }; Claims = @{ iss = 'psu'; sub = 'ada'; exp = 'soon' }; Expected = $false }
        @{ Why = 'exp with a fraction'; Header = @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' }; Claims = @{ iss = 'psu'; sub = 'ada'; exp = 4102444800.5 }; Expected = $false }
    ) {
        # an exp five minutes ahead unless the row sets its own ($null: none at all)
        $all = @{ exp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + 300 }
        foreach ($k in $Claims.Keys) { $all[$k] = $Claims[$k] }
        if ($null -eq $all['exp']) { $all.Remove('exp') }
        $token = & $script:module { param($key, $h, $c) New-UDPivotTestToken -PrivateKey $key -Header $h -Claims $c } $script:key $Header $all
        $global:Error.Clear()
        & $script:module { param($t) Test-UDPivotUserToken -Token $t } $token | Should -Be $Expected
        $global:Error.Count | Should -Be 0
    }

    It 'with -Expired, recognises only a token of its own form whose exp has passed: <Why>' -ForEach @(
        @{ Why = 'expired'; Claims = @{ iss = 'psu'; sub = 'ada'; exp = -1 }; Expected = $true }
        @{ Why = 'not expired'; Claims = @{ iss = 'psu'; sub = 'ada'; exp = 300 }; Expected = $false }
        @{ Why = 'expired, of pivotkit-server''s own issuer'; Claims = @{ iss = 'pivotkit-server'; sub = 'ada'; exp = -1 }; Expected = $false }
    ) {
        # a script block of -Token can replace such a token by signing anew (#279)
        $all = @{}
        foreach ($k in $Claims.Keys) { $all[$k] = $Claims[$k] }
        $all['exp'] = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + $Claims['exp']
        $token = & $script:module { param($key, $c) New-UDPivotTestToken -PrivateKey $key -Header @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' } -Claims $c } $script:key $all
        & $script:module { param($t) Test-UDPivotUserToken -Token $t -Expired } $token | Should -Be $Expected
    }

    It 'recognises its token in another runspace, where the module was imported again (#274)' {
        # PSU runs a New-UDDynamic now and then in another runspace of the process, with its own module
        $token = New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:key -KeyId 'k1' -Scope 'pivotkit:rest'
        $shell = [powershell]::Create()
        try {
            $null = $shell.AddScript({
                    param($Path, $Token)
                    $other = Import-Module $Path -Force -PassThru
                    & $other { param($t) Test-UDPivotUserToken -Token $t } $Token
                }).AddArgument($script:module.Path).AddArgument($token)
            $shell.Invoke() | Should -Be @($true)
            $shell.HadErrors | Should -BeFalse
        }
        finally { $shell.Dispose() }
    }

    It 'recognises no token that is not a JWT, and leaves no record in $Error: <Why>' -ForEach @(
        @{ Why = 'nothing'; Token = $null }
        @{ Why = 'an empty SecureString'; Token = [securestring]::new() }
        @{ Why = 'a static token'; Token = 'pk_0123456789abcdef' }
        @{ Why = 'two parts'; Token = 'eyJhbGciOiJFZERTQSJ9.eyJleHAiOjF9' }
        @{ Why = 'parts of length 4n+1'; Token = 'abcde.abcde.abcde' }
        @{ Why = 'base64url of no JSON'; Token = 'bm90IGpzb24.bm90IGpzb24.c2ln' }
        @{ Why = 'a JSON array'; Token = 'WzFd.WzFd.c2ln' }
        @{ Why = 'a token longer than the server takes'; Token = ('a' * 2000) + '.' + ('b' * 100) + '.c' }
    ) {
        $global:Error.Clear()
        & $script:module { param($t) Test-UDPivotUserToken -Token $t } $Token | Should -BeFalse
        $global:Error.Count | Should -Be 0
    }
}
