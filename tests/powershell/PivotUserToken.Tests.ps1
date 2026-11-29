#Requires -Version 7.4
# Pester tests for New-UDPivotUserToken: the signer against RFC 8032's test vectors and against Node's
# own Ed25519 (node:crypto) on random keys and messages, and each token checked by Node with the
# public key of a pair Node made, so the check does not use the code that signed. The claims are held against what pivotkit-server verifies
# (external-issuers.js, signed-tokens.js, auth.js of pivotkit-server 0.7.0).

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

Describe 'The Ed25519 signer (RFC 8032 7.1)' {
    It 'gives test <Name>''s public key and signature' -ForEach @(
        @{ Name = '1'; Secret = '9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60'; Public = 'd75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a'; Message = ''; Signature = 'e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b' }
        @{ Name = '2'; Secret = '4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb'; Public = '3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c'; Message = '72'; Signature = '92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00' }
        @{ Name = '3'; Secret = 'c5aa8df43f9f837bedb7442f31dcb7b166d38535076f094b85ce3a2e0b4458f7'; Public = 'fc51cd8e6218a1a38da47ed00230f0580816ed13ba3303ac5deb911548908025'; Message = 'af82'; Signature = '6291d657deec24024827e69c3abe01a30ce548a284743a445e3680d7db5ac3ac18ff9b538d16f290ae67f760984dc6594a7c15e9716ed28dc027beceea1ec40a' }
    ) {
        $type = & $script:module {
            $null = New-UDPivotTokenSignature -PrivateKey ("-----BEGIN PRIVATE KEY-----`n" + [Convert]::ToBase64String([byte[]]($Script:Ed25519Pkcs8Prefix + [byte[]]::new(32))) + "`n-----END PRIVATE KEY-----") -Message ([byte[]]@(1))
            $Script:Ed25519Type -as [type]
        }
        $seed = [Convert]::FromHexString($Secret)
        [Convert]::ToHexString($type::PublicKey($seed)).ToLowerInvariant() | Should -Be $Public
        [Convert]::ToHexString($type::Sign($seed, [Convert]::FromHexString($Message))).ToLowerInvariant() | Should -Be $Signature
        $type::Verify([Convert]::FromHexString($Public), [Convert]::FromHexString($Message), [Convert]::FromHexString($Signature)) | Should -BeTrue
    }
}

Describe 'The Ed25519 signer against Node''s' {
    BeforeAll {
        $script:signer = & $script:module {
            $null = New-UDPivotTokenSignature -PrivateKey ("-----BEGIN PRIVATE KEY-----`n" + [Convert]::ToBase64String([byte[]]($Script:Ed25519Pkcs8Prefix + [byte[]]::new(32))) + "`n-----END PRIVATE KEY-----") -Message ([byte[]]@(1))
            $Script:Ed25519Type -as [type]
        }
        # one Node process makes every case: a new key pair, a random message of 0 to 1500 bytes (the
        # first two exactly 0 and 1500), and Node's signature, all as hex
        $script:casesFile = Join-Path $TestDrive 'cases.json'
        $script:caseScript = Join-Path $TestDrive 'cases.js'
        Set-Content -LiteralPath $script:caseScript -Encoding utf8NoBOM -Value @'
const { generateKeyPairSync, randomBytes, randomInt, sign } = require("node:crypto");
const count = Number(process.argv[2]);
const cases = [];
for (let i = 0; i < count; i++) {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const message = randomBytes(i === 0 ? 0 : i === 1 ? 1500 : randomInt(0, 1501));
    cases.push({
        seed: privateKey.export({ format: "der", type: "pkcs8" }).subarray(-32).toString("hex"),
        publicKey: publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex"),
        message: message.toString("hex"),
        signature: sign(null, message, privateKey).toString("hex")
    });
}
require("node:fs").writeFileSync(process.argv[3], JSON.stringify(cases));
'@
        node $script:caseScript 1000 $script:casesFile
        $script:cases = Get-Content -LiteralPath $script:casesFile -Raw | ConvertFrom-Json
    }

    It 'gives Node''s public key and signature, byte for byte, for 1000 random keys and messages' {
        $script:cases.Count | Should -Be 1000
        $mismatches = foreach ($case in $script:cases) {
            $seed = [Convert]::FromHexString($case.seed)
            $message = [Convert]::FromHexString($case.message)
            $publicKey = [Convert]::ToHexString($script:signer::PublicKey($seed)).ToLowerInvariant()
            $signature = [Convert]::ToHexString($script:signer::Sign($seed, $message)).ToLowerInvariant()
            if ($publicKey -ne $case.publicKey -or $signature -ne $case.signature) {
                # the seed and the message reproduce a failure
                'seed {0}, message ({1} bytes) {2}: public key {3}, signature {4}' -f $case.seed, $message.Length, $case.message, ($publicKey -eq $case.publicKey), ($signature -eq $case.signature)
            }
        }
        $mismatches | Should -BeNullOrEmpty
    }

    It 'verifies Node''s signatures' {
        $refused = foreach ($case in $script:cases | Select-Object -First 100) {
            if (-not $script:signer::Verify([Convert]::FromHexString($case.publicKey), [Convert]::FromHexString($case.message), [Convert]::FromHexString($case.signature))) { $case.seed }
        }
        $refused | Should -BeNullOrEmpty
    }

    It 'refuses a signature with <Why>' -ForEach @(
        @{ Why = 'a bit of R flipped'; Change = { param($c) $c.Signature[3] = $c.Signature[3] -bxor 0x10 } }
        @{ Why = 'a bit of S flipped'; Change = { param($c) $c.Signature[40] = $c.Signature[40] -bxor 0x01 } }
        @{ Why = 'S + L in place of S (RFC 8032 5.1.7: S must be below L)'; Change = {
                param($c)
                $l = [System.Numerics.BigInteger]::Pow(2, 252) + [System.Numerics.BigInteger]::Parse('27742317777372353535851937790883648493')
                $s = [System.Numerics.BigInteger]::new([byte[]]($c.Signature[32..63] + [byte]0)) + $l
                $bytes = $s.ToByteArray()
                for ($i = 0; $i -lt 32; $i++) { $c.Signature[32 + $i] = if ($i -lt $bytes.Length) { $bytes[$i] } else { 0 } }
            }
        }
        @{ Why = 'another message'; Change = { param($c) $c.Message = [byte[]]($c.Message + [byte]0) } }
        @{ Why = 'another key'; Change = { param($c) $c.PublicKey = [Convert]::FromHexString($script:cases[1].publicKey) } }
    ) {
        $case = $script:cases[2]
        $c = @{ PublicKey = [Convert]::FromHexString($case.publicKey); Message = [Convert]::FromHexString($case.message); Signature = [Convert]::FromHexString($case.signature) }
        $script:signer::Verify($c.PublicKey, $c.Message, $c.Signature) | Should -BeTrue -Because 'the case itself verifies'
        & $Change $c
        $script:signer::Verify($c.PublicKey, $c.Message, $c.Signature) | Should -BeFalse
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
        @{ Why = 'nothing'; Key = { '' }; Message = '*-PrivateKey: the Ed25519 private key*' }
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

# PIVOTKIT_TEST_SERVER: pivotkit-server's bin/pivotkit-server.js (0.7.0 or later). The test starts it on
# loopback with an issuer entry for a key pair Node makes, and calls a report with the token alone.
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

    It 'is refused for a token of another key with the same ID' {
        $token = New-UDPivotUserToken -UserName 'ada' -PrivateKey (Get-TestPair).privatePem -KeyId 'psu-test' -Scope 'pivotkit:rest'
        { Invoke-UDPivotReport -Engine Rest -Uri $script:uri -Token $token -Data $script:rows -Layout $script:layout -Format csv } | Should -Throw -ErrorId 'PivotTokenRefused*'
    }
}
