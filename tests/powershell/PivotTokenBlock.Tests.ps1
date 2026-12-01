#Requires -Version 7.4
# Pester tests for New-UDPivotReport -Uri -Source -Token { ... } (#279): the module runs the script block
# on each read where New-UDPivotReport is called, signs anew once after a 401 for its own expired token,
# and picks the reader's message by the token it sent. Only the HTTP exchange is stood in; the module's
# whole path from the block to the request and the reader's message runs.

BeforeAll {
    $script:module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
    & $script:module { $Script:AssetId = 'asset-under-test' }
    # an Ed25519 private key in PKCS#8 PEM from 32 random bytes: the server is stood in, so any key signs
    $script:key = & $script:module { "-----BEGIN PRIVATE KEY-----`n" + [Convert]::ToBase64String([byte[]]($Script:Ed25519Pkcs8Prefix + [System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))) + "`n-----END PRIVATE KEY-----" }
    $script:report = @{ Id = 'orders'; Uri = 'https://reports.example.com/api/v1'; Source = 'orders'; Query = @{}; WarningAction = 'SilentlyContinue' }
    $script:rowsOk = '{"columns":["Name"],"types":["string"],"rowCount":1,"data":[["a"]]}'
    $script:refused = '{"status":401,"code":"INVALID_TOKEN","detail":"this token expired","requestId":"r-1"}'
    # the answers of the rows route, one per request in order (the last one repeats); each request's
    # bearer token is kept, so a test reads what was sent
    function script:Set-RowsAnswer {
        param([object[]]$Answer)
        $script:queue = [System.Collections.Generic.Queue[object]]::new()
        foreach ($a in $Answer) { $script:queue.Enqueue($a) }
        $script:sent = [System.Collections.Generic.List[string]]::new()
        Mock -ModuleName $script:module.Name Invoke-UDPivotHttp {
            $script:sent.Add(([string]$Request.Headers.Authorization) -replace '^Bearer ')
            $a = if ($script:queue.Count -gt 1) { $script:queue.Dequeue() } else { $script:queue.Peek() }
            [pscustomobject]@{ StatusCode = $a.Status; Content = [System.Text.Encoding]::UTF8.GetBytes($a.Body); Text = $a.Body; Headers = @{} }
        }
    }
    # the claims of a token as sent, never its signature
    function script:Get-Claim {
        param([string]$Token)
        $p = $Token.Split('.')[1].Replace('-', '+').Replace('_', '/')
        [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($p + '=' * ((4 - $p.Length % 4) % 4))) | ConvertFrom-Json
    }
    # a token of New-UDPivotUserToken's form whose exp has passed, as a page left open would keep it
    $script:expired = & $script:module {
        param($key)
        $part = { param($o) [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $o -Compress))).TrimEnd('=').Replace('+', '-').Replace('/', '_') }
        $signingInput = '{0}.{1}' -f (& $part @{ alg = 'EdDSA'; kid = 'k1'; typ = 'psu+jwt' }), (& $part @{ iss = 'psu'; sub = 'ada'; exp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - 1 })
        '{0}.{1}' -f $signingInput, [Convert]::ToBase64String((New-UDPivotTokenSignature -PrivateKey $key -Message ([System.Text.Encoding]::ASCII.GetBytes($signingInput)))).TrimEnd('=').Replace('+', '-').Replace('/', '_')
    } $script:key
}

Describe 'New-UDPivotReport -Uri -Source -Token with a script block' {
    It 'runs the block on each read and sends its token' {
        Set-RowsAnswer -Answer @{ Status = 200; Body = $rowsOk }
        $runs = [System.Collections.Generic.List[int]]::new()
        $block = { $runs.Add(1); 'token-{0}' -f $runs.Count }
        (New-UDPivotReport @report -Token $block).ContainsKey('records') | Should -BeTrue
        $null = New-UDPivotReport @report -Token $block
        $runs.Count | Should -Be 2
        @($sent) | Should -Be @('token-1', 'token-2')
    }

    It 'runs the block where New-UDPivotReport is called, with that place''s $User, not the runspace that wrote it' {
        # PSU hands a block written on a page to a New-UDDynamic that may run in another runspace; run
        # there as it is, the block saw the other runspace's variables and signed for another user (#279)
        Set-RowsAnswer -Answer @{ Status = 200; Body = $rowsOk }
        $shell = [powershell]::Create()
        try {
            $null = $shell.AddScript({
                    param($Path)
                    Import-Module $Path
                    Set-Variable -Name User -Value 'mallory' -Scope Global
                    { New-UDPivotUserToken -PrivateKey $Key -KeyId 'k1' -Scope 'pivotkit:rest' }
                }).AddArgument($script:module.Path)
            $block = $shell.Invoke()[0]
            $block | Should -BeOfType [scriptblock]
            & {
                Set-Variable -Name User -Value 'ada'
                $Key = $script:key
                (New-UDPivotReport @report -Token $block).ContainsKey('records') | Should -BeTrue
            }
            (Get-Claim -Token $sent[0]).sub | Should -Be 'ada'
        }
        finally { $shell.Dispose() }
    }

    It 'runs the block once more after a 401 for its own expired token, and shows the rows' {
        Set-RowsAnswer -Answer @(@{ Status = 401; Body = $refused }, @{ Status = 200; Body = $rowsOk })
        $runs = [System.Collections.Generic.List[int]]::new()
        $expired = $script:expired
        $key = $script:key
        $block = { $runs.Add(1); if ($runs.Count -eq 1) { $expired } else { New-UDPivotUserToken -UserName 'ada' -PrivateKey $key -KeyId 'k1' -Scope 'pivotkit:rest' } }
        $props = New-UDPivotReport @report -Token $block
        $props.ContainsKey('records') | Should -BeTrue
        $runs.Count | Should -Be 2
        $sent.Count | Should -Be 2
        $sent[0] | Should -Be $expired
        (Get-Claim -Token $sent[1]).exp | Should -BeGreaterThan ([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
    }

    It 'tells the reader by the token it signed anew: a 401 for it before its exp is the setup, not the sign-in' {
        # the classification reads the token last sent, which Invoke-UDPivotRestCall replaced in the sign-in
        Set-RowsAnswer -Answer @{ Status = 401; Body = $refused }
        $runs = [System.Collections.Generic.List[int]]::new()
        $expired = $script:expired
        $key = $script:key
        $props = New-UDPivotReport @report -Token { $runs.Add(1); if ($runs.Count -eq 1) { $expired } else { New-UDPivotUserToken -UserName 'ada' -PrivateKey $key -KeyId 'k1' -Scope 'pivotkit:rest' } }
        $props['problem'].kind | Should -Be 'notSetUp'
        $runs.Count | Should -Be 2
    }

    It 'sends a SecureString the block returns, as New-UDPivotUserToken gives it' {
        Set-RowsAnswer -Answer @{ Status = 200; Body = $rowsOk }
        (New-UDPivotReport @report -Token { [System.Net.NetworkCredential]::new('', 'secure-token').SecurePassword }).ContainsKey('records') | Should -BeTrue
        @($sent) | Should -Be @('secure-token')
    }

    It 'sees the variables where New-UDPivotReport is called, not those a closure captured' {
        Set-RowsAnswer -Answer @{ Status = 200; Body = $rowsOk }
        $block = & { $name = 'captured'; { "token-$name" }.GetNewClosure() }
        & {
            Set-Variable -Name name -Value 'caller'
            $null = New-UDPivotReport @report -Token $block
        }
        @($sent) | Should -Be @('token-caller')
    }

    It 'tries once more only: a second 401 asks the reader to sign in again' {
        Set-RowsAnswer -Answer @{ Status = 401; Body = $refused }
        $runs = [System.Collections.Generic.List[int]]::new()
        $expired = $script:expired
        $props = New-UDPivotReport @report -Token { $runs.Add(1); $expired }
        $props['problem'].kind | Should -Be 'signIn'
        $runs.Count | Should -Be 2
        $sent.Count | Should -Be 2
    }

    It 'does not run the block again for a 401 of <Why>, and tells the reader <Kind>' -ForEach @(
        @{ Why = 'its own unexpired token (setup, key or clock)'; Own = $true; Kind = 'notSetUp' }
        @{ Why = 'another token'; Own = $false; Kind = 'signIn' }
    ) {
        Set-RowsAnswer -Answer @{ Status = 401; Body = $refused }
        $runs = [System.Collections.Generic.List[int]]::new()
        $key = $script:key
        $own = $Own
        $props = New-UDPivotReport @report -Token { $runs.Add(1); if ($own) { New-UDPivotUserToken -UserName 'ada' -PrivateKey $key -KeyId 'k1' -Scope 'pivotkit:rest' } else { 'static-token' } }
        $props['problem'].kind | Should -Be $Kind
        $props['problem'].requestId | Should -Be 'r-1'
        $runs.Count | Should -Be 1
        $sent.Count | Should -Be 1
    }

    It 'does not try again for an expired token given as it is: nothing can sign a new one' {
        Set-RowsAnswer -Answer @{ Status = 401; Body = $refused }
        (New-UDPivotReport @report -Token $script:expired)['problem'].kind | Should -Be 'signIn'
        $sent.Count | Should -Be 1
    }

    It 'asks the reader to sign in, and sends nothing, when the block returns <Why>' -ForEach @(
        @{ Why = 'nothing'; Block = { } }
        @{ Why = '$null'; Block = { $null } }
        @{ Why = 'an empty string, as $AccessToken without SaveTokens'; Block = { '' } }
    ) {
        Set-RowsAnswer -Answer @{ Status = 200; Body = $rowsOk }
        $props = New-UDPivotReport @report -Token $Block -WarningVariable warned
        $props['problem'].kind | Should -Be 'signIn'
        "$warned" | Should -BeLike 'PivotTokenRefused: -Token: the script block returned no token*'
        Should -Invoke -ModuleName $script:module.Name Invoke-UDPivotHttp -Times 0 -Exactly
    }

    It 'stops with a plain error, and sends nothing, when the block <Why>' -ForEach @(
        @{ Why = 'returns two values'; Block = { 'a'; 'b' }; Message = '-Token: the script block returned 2 values*' }
        @{ Why = 'throws'; Block = { throw 'the app''s own mistake' }; Message = 'the app''s own mistake' }
    ) {
        Set-RowsAnswer -Answer @{ Status = 200; Body = $rowsOk }
        { New-UDPivotReport @report -Token $Block } | Should -Throw $Message
        Should -Invoke -ModuleName $script:module.Name Invoke-UDPivotHttp -Times 0 -Exactly
    }

    It 'tells the reader the report is not set up, and sends nothing, when New-UDPivotUserToken fails in the block: <Why>' -ForEach @(
        @{ Why = 'no key in the secret'; Block = { New-UDPivotUserToken -UserName 'ada' -PrivateKey '' -KeyId 'k1' -Scope 'pivotkit:rest' }; Id = 'PivotKeyInvalid' }
        @{ Why = 'no signed-in user'; Block = { New-UDPivotUserToken -PrivateKey $script:key -KeyId 'k1' -Scope 'pivotkit:rest' }; Id = 'PivotUserNameRefused' }
    ) {
        # signing in again cannot help: the secret, the app's sign-in or the issuer's entry is the operator's
        Set-RowsAnswer -Answer @{ Status = 200; Body = $rowsOk }
        Set-Variable -Name User -Value $null
        $props = New-UDPivotReport @report -Token $Block -WarningVariable warned
        $props['problem'].kind | Should -Be 'notSetUp'
        "$warned" | Should -BeLike "${Id}: *"
        Should -Invoke -ModuleName $script:module.Name Invoke-UDPivotHttp -Times 0 -Exactly
    }

    It 'runs the block once for both calls of a read: the lookup of a link''s parameters and the rows' {
        $sources = '{"sources":[{"id":"orders","title":"Orders","kind":"source","records":true,"linkParams":["customer"]}]}'
        Set-RowsAnswer -Answer @(@{ Status = 200; Body = $sources }, @{ Status = 200; Body = $rowsOk })
        $runs = [System.Collections.Generic.List[int]]::new()
        $props = New-UDPivotReport @report -Query @{ customer = 'acme' } -Token { $runs.Add(1); 'token-{0}' -f $runs.Count }
        $props.ContainsKey('records') | Should -BeTrue
        $runs.Count | Should -Be 1
        @($sent) | Should -Be @('token-1', 'token-1')
    }
}
