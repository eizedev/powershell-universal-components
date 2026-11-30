#Requires -Version 7.4
# Pester tests for New-UDPivotUserToken: each token checked by Node with the public key of a pair Node
# made, so the check does not use the code that signed (the signer itself: PivotTokenSigner.Tests.ps1).
# The claims are held against what pivotkit-server verifies (external-issuers.js, signed-tokens.js,
# auth.js of pivotkit-server 0.7.0).

BeforeAll {
    $script:module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru

    # a key pair made by Node, and a verifier that prints the token's header and claims, or exits 1
    $script:keyScript = Join-Path $TestDrive 'pair.js'
    Set-Content -LiteralPath $script:keyScript -Encoding utf8NoBOM -Value @'
const { generateKeyPairSync } = require("node:crypto");
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
console.log(JSON.stringify({ privatePem: privateKey.export({ format: "pem", type: "pkcs8" }), publicPem: publicKey.export({ format: "pem", type: "spki" }) }));
'@
    $script:verifyScript = Join-Path $TestDrive 'verify.js'
    Set-Content -LiteralPath $script:verifyScript -Encoding utf8NoBOM -Value @'
const { createPublicKey, verify } = require("node:crypto");
const fs = require("node:fs");
const [token, publicPem] = [fs.readFileSync(process.argv[2], "utf8"), fs.readFileSync(process.argv[3], "utf8")];
const [h, c, s] = token.split(".");
const ok = verify(null, Buffer.from(`${h}.${c}`, "ascii"), createPublicKey(publicPem), Buffer.from(s, "base64url"));
const part = (p) => JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
console.log(JSON.stringify({ ok, header: part(h), claims: part(c), length: token.length }));
'@
    function Get-TestPair { node $script:keyScript | ConvertFrom-Json }
    $script:pair = Get-TestPair
    $script:publicFile = Join-Path $TestDrive 'public.pem'
    Set-Content -LiteralPath $script:publicFile -Value $script:pair.publicPem -NoNewline -Encoding utf8NoBOM

    function Test-Token {
        param([securestring]$Token, [string]$PublicFile = $script:publicFile)
        $file = Join-Path $TestDrive 'token.txt'
        Set-Content -LiteralPath $file -Value ([System.Net.NetworkCredential]::new('', $Token).Password) -NoNewline -Encoding ascii
        try { node $script:verifyScript $file $PublicFile | ConvertFrom-Json -Depth 8 } finally { Remove-Item -LiteralPath $file }
    }
}

Describe 'New-UDPivotUserToken' {
    It 'signs a token Node verifies with the pair''s public key, with the claims pivotkit-server checks' {
        $before = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
        $token = New-UDPivotUserToken -UserName 'ada@example.com' -PrivateKey $script:pair.privatePem -KeyId 'psu-2026-11' -Scope 'pivotkit:rest'
        $token | Should -BeOfType [securestring]
        $result = Test-Token -Token $token
        $result.ok | Should -BeTrue
        $result.header.alg | Should -BeExactly 'EdDSA'
        $result.header.kid | Should -BeExactly 'psu-2026-11'
        $result.header.typ | Should -BeExactly 'psu+jwt'
        $result.claims.iss | Should -BeExactly 'psu'
        $result.claims.sub | Should -BeExactly 'ada@example.com'
        $result.claims.jti | Should -Match '^[0-9a-f]{32}$'
        $result.claims.iat | Should -BeGreaterOrEqual $before
        $result.claims.iat | Should -BeLessOrEqual ([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
        ($result.claims.exp - $result.claims.iat) | Should -Be 300 -Because 'the default lifetime is 5 minutes'
        $result.claims.scope | Should -BeExactly 'pivotkit:rest'
        $result.claims.PSObject.Properties.Name | Should -Not -Contain 'profile'
    }

    It 'is refused by Node for another key pair' {
        $other = Get-TestPair
        $otherFile = Join-Path $TestDrive 'other.pem'
        Set-Content -LiteralPath $otherFile -Value $other.publicPem -NoNewline -Encoding utf8NoBOM
        (Test-Token -Token (New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest') -PublicFile $otherFile).ok | Should -BeFalse
    }

    It 'takes the issuer, type, profile, scopes and lifetime, and the key as a SecureString' {
        $secure = [System.Net.NetworkCredential]::new('', $script:pair.privatePem).SecurePassword
        $result = Test-Token -Token (New-UDPivotUserToken -UserName 'ada' -PrivateKey $secure -KeyId 'k1' -Issuer 'psu-prod' -Type 'psuprod+jwt' -ProfileName 'staff' -Scope 'pivotkit:read', 'pivotkit:rest' -Minutes 15)
        $result.ok | Should -BeTrue
        $result.header.typ | Should -BeExactly 'psuprod+jwt'
        $result.claims.iss | Should -BeExactly 'psu-prod'
        $result.claims.profile | Should -BeExactly 'staff'
        $result.claims.scope | Should -BeExactly 'pivotkit:read pivotkit:rest'
        ($result.claims.exp - $result.claims.iat) | Should -Be 900
    }

    It 'takes the key''s base64 alone, as a one-line secret' {
        $oneLine = $script:pair.privatePem -replace '-----(BEGIN|END) PRIVATE KEY-----', '' -replace '\s', ''
        (Test-Token -Token (New-UDPivotUserToken -UserName 'ada' -PrivateKey $oneLine -KeyId 'k1' -Scope 'pivotkit:rest')).ok | Should -BeTrue
    }

    It 'requires -Scope, so a token never gets every scope of the entry by default' {
        (Get-Command New-UDPivotUserToken).Parameters['Scope'].Attributes.Where({ $_ -is [System.Management.Automation.ParameterAttribute] }).Mandatory | Should -BeTrue
    }

    It 'gives each token its own ID' {
        $a = Test-Token -Token (New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest')
        $b = Test-Token -Token (New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest')
        $a.claims.jti | Should -Not -Be $b.claims.jti
    }

    It 'takes $User of the caller, in Unicode NFC' {
        # the function reads $User of its caller, as PSU sets it
        Set-Variable -Name User -Value ('Jos' + [char]0x0065 + [char]0x0301)
        $result = Test-Token -Token (New-UDPivotUserToken -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest')
        $result.claims.sub | Should -BeExactly ('Jos' + [char]0x00e9)
    }

    It 'refuses a call without a signed-in user' {
        Set-Variable -Name User -Value $null
        { New-UDPivotUserToken -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest' } | Should -Throw '*no signed-in user*' -ErrorId 'PivotUserNameRefused*'
        { New-UDPivotUserToken -UserName '' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest' } | Should -Throw '*no signed-in user*' -ErrorId 'PivotUserNameRefused*'
    }

    It 'refuses a user name the server would refuse: <Why>' -ForEach @(
        @{ Why = 'a space'; Name = 'Ada Lovelace' }
        @{ Why = 'a control character'; Name = "ada`t" }
        @{ Why = 'a format character'; Name = 'ada' + [char]0x200b }
        @{ Why = 'more than 256 characters'; Name = 'a' * 257 }
        @{ Why = 'a lone surrogate'; Name = 'ada' + [char]0xD800 }
        @{ Why = 'a lone low surrogate'; Name = 'a' + [char]0xDC00 + 'b' }
    ) {
        { New-UDPivotUserToken -UserName $Name -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest' } | Should -Throw '-UserName: pivotkit-server takes*' -ErrorId 'PivotUserNameRefused*'
    }

    It 'takes and refuses the same user names as pivotkit-server''s rule (auth.js EXTERNAL_SUBJECT, in Node)' {
        # the rule as the server writes it; JavaScript's /u flag reads code points. A lone surrogate
        # cannot travel to Node in UTF-8: the test of the refused names has it
        $names = @('ada', 'ada@example.com', ('x' + [char]::ConvertFromUtf32(0x1F600)), ('x' + [char]::ConvertFromUtf32(0x20000)), 'Ada L', "a`t", ('a' + [char]0x200b), ('a' + [char]0x00a0), ('x' + [char]::ConvertFromUtf32(0xF0000)), ('x' + [char]0xE000), ('x' + [char]0x0378))
        $file = Join-Path $TestDrive 'names.json'
        Set-Content -LiteralPath $file -Value (ConvertTo-Json -InputObject $names -Compress) -Encoding utf8NoBOM
        $expected = node -e 'const r=/^[^\s\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}]+$/u; const n=JSON.parse(require("node:fs").readFileSync(process.argv[1],"utf8")); console.log(JSON.stringify(n.map((s)=>r.test(s)&&s.length<=256)))' $file | ConvertFrom-Json
        $actual = & $script:module { param($List) foreach ($name in $List) { Test-UDPivotTokenSubject -Subject $name } } $names
        $actual | Should -Be $expected
    }

    It 'signs for a user name with a character outside the Basic Multilingual Plane' {
        $name = 'ada' + [char]::ConvertFromUtf32(0x1F600)
        $result = Test-Token -Token (New-UDPivotUserToken -UserName $name -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest')
        $result.claims.sub | Should -BeExactly $name
    }

    It 'refuses the server''s own issuer and type, and values the server''s configuration cannot hold' {
        { New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest' -Issuer 'pivotkit-server' } | Should -Throw '*-Issuer "pivotkit-server"*'
        { New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest' -Type 'pivotkit+jwt' } | Should -Throw '*-Type "pivotkit+jwt"*'
        { New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k/1' -Scope 'pivotkit:rest' } | Should -Throw '*-KeyId*'
        { New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest' -ProfileName '-staff' } | Should -Throw '*-ProfileName*'
        { New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'a b' } | Should -Throw '*-Scope*'
        { New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope @() } | Should -Throw '-Scope: at least one scope*' -ErrorId 'ParameterArgumentValidationError*' -Because 'an empty list would mean every scope of the entry'
        foreach ($name in 'KeyId', 'Issuer', 'Type', 'ProfileName', 'Scope') {
            $arguments = @{ UserName = 'ada'; PrivateKey = $script:pair.privatePem; KeyId = 'k1'; Scope = 'pivotkit:rest' }
            $arguments[$name] = "value`n"
            { New-UDPivotUserToken @arguments } | Should -Throw "*-$name*" -Because 'the server''s patterns refuse a final line break'
        }
        { New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest' -Minutes 0 } | Should -Throw '*-Minutes*'
        { New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest' -Minutes 1441 } | Should -Throw '*-Minutes*'
    }

    It 'refuses a token longer than the server takes' {
        { New-UDPivotUserToken -UserName ('a' * 256) -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope @(1..12 | ForEach-Object { 'scope{0}-{1}' -f $_, ('x' * 90) }) } | Should -Throw '*more than the 2048*' -ErrorId 'PivotTokenTooLong*'
    }

    It 'refuses <Why>, and the error holds no part of the key' -ForEach @(
        @{ Why = 'a public key'; Key = { $script:pair.publicPem }; Message = '*public key*' }
        @{ Why = 'an encrypted key'; Key = { "-----BEGIN ENCRYPTED PRIVATE KEY-----`nMIGbMFcGCSqGSIb3DQEFDTBK`n-----END ENCRYPTED PRIVATE KEY-----" }; Message = '*encrypted*' }
        @{ Why = 'another kind of key'; Key = { "-----BEGIN PRIVATE KEY-----`nMIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQg`n-----END PRIVATE KEY-----" }; Message = '*not an unencrypted Ed25519 private key*' }
        @{ Why = 'text that is no base64'; Key = { 'not a key at all!' }; Message = '*not an unencrypted Ed25519 private key*' }
        @{ Why = 'an empty string'; Key = { '' }; Message = '-PrivateKey is empty:*' }
        @{ Why = 'white space'; Key = { " `n " }; Message = '-PrivateKey is empty:*' }
        @{ Why = 'null, as $Secret: of a secret PSU could not read'; Key = { $null }; Message = '-PrivateKey is empty:*' }
        @{ Why = 'an empty SecureString'; Key = { [securestring]::new() }; Message = '-PrivateKey is empty:*' }
        @{ Why = 'an object'; Key = { [pscustomobject]@{ Value = 'x' } }; Message = '-PrivateKey is a System.Management.Automation.PSCustomObject, not a string or SecureString:*' }
        @{ Why = 'bytes'; Key = { , [byte[]](1, 2, 3) }; Message = '-PrivateKey is a System.Byte`[`], not a string or SecureString:*' }
    ) {
        $text = & $Key
        $caught = $null
        try { New-UDPivotUserToken -UserName 'ada' -PrivateKey $text -KeyId 'k1' -Scope 'pivotkit:rest' } catch { $caught = $_ }
        $caught | Should -Not -BeNullOrEmpty
        $caught.Exception.Message | Should -BeLike $Message
        $caught.FullyQualifiedErrorId | Should -BeLike 'PivotKeyInvalid*'
        $body = ($text -split "`n" | Where-Object { $_ -and $_ -notmatch '-----' }) -join ''
        if ($body) { $caught.Exception.Message | Should -Not -Match ([regex]::Escape($body.Substring(0, [Math]::Min(12, $body.Length)))) }
    }

    It 'a 401 for its token tells the reader of New-UDPivotReport that the report is not set up for their sign-in (#262)' {
        # PSU signed the token a moment ago: signing in again cannot help, the issuer's setup is wrong
        . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
        & $script:module { $Script:AssetId = 'asset-under-test' }
        # the server's 401 as the module reads it, for every rows request
        Mock -ModuleName $script:module.Name Get-UDPivotServerRecord {
            throw (& (Get-Module PowerShellUniversal.Component.Pivot) {
                    $body = '{"status":401,"code":"INVALID_TOKEN","detail":"unknown token","requestId":"r-u"}'
                    New-UDPivotServerError -Response ([pscustomobject]@{ StatusCode = 401; Content = [System.Text.Encoding]::UTF8.GetBytes($body); Headers = @{} }) -Where 'https://reports.example.com/api/v1/sources/records' -RowsRoute
                })
        }
        $token = New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest'
        $report = @{ Id = 'orders'; Uri = 'https://reports.example.com/api/v1'; Source = 'orders'; Query = @{}; WarningAction = 'SilentlyContinue' }
        $props = New-UDPivotReport @report -Token $token -WarningVariable warned
        $props['problem'].kind | Should -Be 'notSetUp'
        $props['problem'].requestId | Should -Be 'r-u'
        # the operator's message keeps the server's answer
        "$warned" | Should -BeLike 'PivotTokenRefused: pivotkit-server *INVALID_TOKEN (401): unknown token*r-u*'
        # its text is no longer the module's token: it may be a person's, who can sign in again
        (New-UDPivotReport @report -Token ([System.Net.NetworkCredential]::new('', $token).Password))['problem'].kind | Should -Be 'signIn'
        (New-UDPivotReport @report -Token 'static-token')['problem'].kind | Should -Be 'signIn'
        # an expired token, kept in $Cache: or on a page left open: a new page signs a new one
        & $script:module { param($t) $Script:UserTokens.AddOrUpdate($t, [long]([DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - 1)) } $token
        (New-UDPivotReport @report -Token $token)['problem'].kind | Should -Be 'signIn'
    }

    It 'returns no token when the signature does not verify with the key''s own public key' {
        Mock -ModuleName $script:module.Name Test-UDPivotTokenSignature { $false }
        { New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest' } | Should -Throw '*did not verify*' -ErrorId 'PivotSignerFailed*'
        Should -Invoke -ModuleName $script:module.Name Test-UDPivotTokenSignature -Times 1 -Exactly
    }

    It 'leaves no record that holds the key in $Error' {
        $global:Error.Clear()
        $null = New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'k1' -Scope 'pivotkit:rest'
        try { New-UDPivotUserToken -UserName 'ada' -PrivateKey 'not a key at all!' -KeyId 'k1' -Scope 'pivotkit:rest' } catch { $null = $_ }
        $body = ($script:pair.privatePem -split "`n" | Where-Object { $_ -and $_ -notmatch '-----' }) -join ''
        ($global:Error | Out-String) | Should -Not -Match ([regex]::Escape($body.Substring(0, 24)))
        ($global:Error | Out-String) | Should -Not -Match 'not a key at all'
    }
}

# PIVOTKIT_TEST_SERVER: pivotkit-server's bin/pivotkit-server.js (0.7.0 or later; CI sets it to the one
# tests/pivotkit-server pins). The test starts it on loopback with an issuer entry for a key pair Node
# makes, and calls a report with the token alone.
Describe 'New-UDPivotUserToken against the real pivotkit-server (PIVOTKIT_TEST_SERVER)' -Skip:(-not $env:PIVOTKIT_TEST_SERVER) {
    BeforeAll {
        . (Join-Path $PSScriptRoot '..' '..' 'build' 'Add-EndpointType.ps1')
        $dir = Join-Path $TestDrive 'server'
        $null = New-Item -ItemType Directory -Path $dir
        Set-Content -LiteralPath (Join-Path $dir 'psu.pub') -Value $script:pair.publicPem -NoNewline -Encoding utf8NoBOM
        Set-Content -LiteralPath (Join-Path $dir 'orders.csv') -Value "Team,Hours`nT0,2`nT1,3" -Encoding utf8NoBOM
        node $env:PIVOTKIT_TEST_SERVER token new --file (Join-Path $dir 'ops.token') | Out-Null
        if (-not $IsWindows) { chmod 600 (Join-Path $dir 'ops.token') (Join-Path $dir 'psu.pub') }
        $config = @{
            sources = @{ orders = @{ file = 'orders.csv' } }
            policy  = @{ profiles = @{ staff = @{ default = 'show'; data = $true; records = @('orders') }; other = @{ default = 'summary' } } }
            auth   = @{
                mode            = 'token'
                tokens          = @(@{ name = 'ops'; file = 'ops.token' })
                externalIssuers = @(@{ issuer = 'psu'; typ = 'psu+jwt'; maxMinutes = 15; scopes = @('pivotkit:rest'); profiles = @('staff'); profile = 'staff'; keys = @(@{ kid = 'psu-test'; publicKey = @{ file = 'psu.pub' } }) })
            }
        }
        Set-Content -LiteralPath (Join-Path $dir 'pivotkit.json') -Value ($config | ConvertTo-Json -Depth 8) -Encoding utf8NoBOM
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
        $listener.Start(); $port = $listener.LocalEndpoint.Port; $listener.Stop()
        $script:server = Start-Process -FilePath (Get-Command node).Source -ArgumentList @($env:PIVOTKIT_TEST_SERVER, 'serve', '--config', (Join-Path $dir 'pivotkit.json'), '--port', $port, '--log', 'off') -PassThru -RedirectStandardOutput (Join-Path $dir 'out.log') -RedirectStandardError (Join-Path $dir 'err.log')
        $script:uri = 'http://127.0.0.1:{0}/api/v1' -f $port
        foreach ($i in 1..50) {
            try { if ((Invoke-WebRequest -Uri ('http://127.0.0.1:{0}/healthz' -f $port) -SkipHttpErrorCheck -TimeoutSec 2).StatusCode -eq 200) { break } } catch { Start-Sleep -Milliseconds 200 }
        }
        $script:rows = 1..6 | ForEach-Object { [pscustomobject]@{ Team = 'T{0}' -f ($_ % 2); Hours = $_ * 1.5 } }
        $script:layout = @{ rows = 'Team'; values = @{ field = 'Hours'; agg = 'sum' } }
    }
    AfterAll { if ($script:server -and -not $script:server.HasExited) { Stop-Process -Id $script:server.Id } }

    It 'renders a report with the token alone' {
        $token = New-UDPivotUserToken -UserName 'ada@example.com' -PrivateKey $script:pair.privatePem -KeyId 'psu-test' -Scope 'pivotkit:rest' -ProfileName 'staff'
        $csv = [System.Text.Encoding]::UTF8.GetString((Invoke-UDPivotReport -Engine Rest -Uri $script:uri -Token $token -Data $script:rows -Layout $script:layout -Format csv))
        $csv | Should -Match 'T0,18'
        $csv | Should -Match 'Grand Total,31.5'
    }

    It 'renders a report without -ProfileName: the entry''s profile' {
        $token = New-UDPivotUserToken -UserName ('ada' + [char]::ConvertFromUtf32(0x1F600)) -PrivateKey $script:pair.privatePem -KeyId 'psu-test' -Scope 'pivotkit:rest'
        { Invoke-UDPivotReport -Engine Rest -Uri $script:uri -Token $token -Data $script:rows -Layout $script:layout -Format csv } | Should -Not -Throw
    }

    It 'shows the rows of a source for the person in New-UDPivotReport -Uri -Source' {
        & $script:module { $Script:AssetId = 'asset-under-test' }
        $token = New-UDPivotUserToken -UserName 'ada@example.com' -PrivateKey $script:pair.privatePem -KeyId 'psu-test' -Scope 'pivotkit:rest'
        $props = New-UDPivotReport -Id 'orders' -Uri $script:uri -Source 'orders' -Token $token -Query @{}
        $props['records'] | Should -Match '"columns":\["Team","Hours"\]'
        $props['records'] | Should -Match '"rowCount":2'
    }

    It 'is refused (PivotTokenRefused) for <Why>' -ForEach @(
        @{ Why = 'a lifetime over the issuer''s maxMinutes'; Extra = @{ Minutes = 16 } }
        @{ Why = 'another type'; Extra = @{ Type = 'other+jwt' } }
        @{ Why = 'a key the issuer does not have'; Extra = @{ KeyId = 'psu-other' } }
        @{ Why = 'a profile the issuer does not allow'; Extra = @{ ProfileName = 'other' } }
        @{ Why = 'another issuer'; Extra = @{ Issuer = 'nope' } }
    ) {
        $arguments = @{ UserName = 'ada'; PrivateKey = $script:pair.privatePem; KeyId = 'psu-test'; Scope = 'pivotkit:rest' }
        foreach ($name in $Extra.Keys) { $arguments[$name] = $Extra[$name] }
        $token = New-UDPivotUserToken @arguments
        { Invoke-UDPivotReport -Engine Rest -Uri $script:uri -Token $token -Data $script:rows -Layout $script:layout -Format csv } | Should -Throw -ErrorId 'PivotTokenRefused*'
    }

    It 'tells the reader of New-UDPivotReport that the report is not set up for their sign-in when the server refuses the token (#262)' {
        & $script:module { $Script:AssetId = 'asset-under-test' }
        $token = New-UDPivotUserToken -UserName 'ada' -PrivateKey $script:pair.privatePem -KeyId 'psu-other' -Scope 'pivotkit:rest'
        $props = New-UDPivotReport -Id 'orders' -Uri $script:uri -Source 'orders' -Token $token -Query @{} -WarningVariable warned -WarningAction SilentlyContinue
        $props['problem'].kind | Should -Be 'notSetUp'
        "$warned" | Should -BeLike 'PivotTokenRefused: *INVALID_TOKEN (401)*'
    }

    It 'is refused for a token of another key with the same ID' {
        $token = New-UDPivotUserToken -UserName 'ada' -PrivateKey (Get-TestPair).privatePem -KeyId 'psu-test' -Scope 'pivotkit:rest'
        { Invoke-UDPivotReport -Engine Rest -Uri $script:uri -Token $token -Data $script:rows -Layout $script:layout -Format csv } | Should -Throw -ErrorId 'PivotTokenRefused*'
    }
}
