#Requires -Version 7.4
# Pester tests for the Ed25519 signer of New-UDPivotUserToken (Private/Ed25519.cs): RFC 8032's test
# vectors, and Node's own Ed25519 (node:crypto) on random keys and messages.

BeforeAll {
    $module = Import-Module (Join-Path $PSScriptRoot '..' '..' 'modules' 'PowerShellUniversal.Component.Pivot' 'PowerShellUniversal.Component.Pivot.psm1') -Force -PassThru
    # the signer compiles on its first signature; any key of the right shape makes it
    $script:signer = & $module {
        $null = New-UDPivotTokenSignature -PrivateKey ("-----BEGIN PRIVATE KEY-----`n" + [Convert]::ToBase64String([byte[]]($Script:Ed25519Pkcs8Prefix + [byte[]]::new(32))) + "`n-----END PRIVATE KEY-----") -Message ([byte[]]@(1))
        $Script:Ed25519Type -as [type]
    }
}

Describe 'The Ed25519 signer (RFC 8032 7.1)' {
    It 'gives test <Name>''s public key and signature' -ForEach @(
        @{ Name = '1'; Secret = '9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60'; Public = 'd75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a'; Message = ''; Signature = 'e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b' }
        @{ Name = '2'; Secret = '4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb'; Public = '3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c'; Message = '72'; Signature = '92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00' }
        @{ Name = '3'; Secret = 'c5aa8df43f9f837bedb7442f31dcb7b166d38535076f094b85ce3a2e0b4458f7'; Public = 'fc51cd8e6218a1a38da47ed00230f0580816ed13ba3303ac5deb911548908025'; Message = 'af82'; Signature = '6291d657deec24024827e69c3abe01a30ce548a284743a445e3680d7db5ac3ac18ff9b538d16f290ae67f760984dc6594a7c15e9716ed28dc027beceea1ec40a' }
    ) {
        $seed = [Convert]::FromHexString($Secret)
        [Convert]::ToHexString($script:signer::PublicKey($seed)).ToLowerInvariant() | Should -Be $Public
        [Convert]::ToHexString($script:signer::Sign($seed, [Convert]::FromHexString($Message))).ToLowerInvariant() | Should -Be $Signature
        $script:signer::Verify([Convert]::FromHexString($Public), [Convert]::FromHexString($Message), [Convert]::FromHexString($Signature)) | Should -BeTrue
    }
}

Describe 'The Ed25519 signer against Node''s' {
    BeforeAll {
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
