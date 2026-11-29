function New-UDPivotTokenSignature {
    <#
    .SYNOPSIS
        The Ed25519 signature (RFC 8032) of a token's signing input, with a private key.
    .DESCRIPTION
        Compiles Ed25519.cs ($Script:Ed25519Source) on first use in the process; .NET has no Ed25519
        of its own. Without Add-Type (constrained language mode) there is no signature, and the error
        says so. Reads the key with ConvertFrom-UDPivotSigningKey and clears its bytes afterwards, also
        on an error. Verifies the signature with the public key derived from the private key
        (Test-UDPivotTokenSignature) and throws instead of returning one that does not verify: a fault
        while signing can leak the private key through the signature.
    .PARAMETER PrivateKey
        The Ed25519 private key in PKCS#8 PEM, as a string or SecureString.
    .PARAMETER Message
        The bytes to sign: a JWT's ASCII "<header>.<claims>".
    .EXAMPLE
        $signature = New-UDPivotTokenSignature -PrivateKey $Secret:PivotkitSigningKey -Message ([System.Text.Encoding]::ASCII.GetBytes($signingInput))
    .OUTPUTS
        System.Byte[]: the 64-byte signature.
    #>
    # Computes a value in memory; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([byte[]])]
    param(
        [Parameter(Mandatory)][AllowNull()][object]$PrivateKey,
        [Parameter(Mandatory)][byte[]]$Message
    )
    $type = $Script:Ed25519Type -as [type]
    if (-not $type) {
        try { Add-Type -TypeDefinition $Script:Ed25519Source -ErrorAction Stop }
        catch {
            # another runspace of the process may have compiled the same type a moment before: use it
            $type = $Script:Ed25519Type -as [type]
            if (-not $type) { throw (New-UDPivotError -Id PivotSignerFailed -Category NotEnabled -Message ('New-UDPivotUserToken: the Ed25519 signer could not be compiled ({0}); it needs Add-Type, which constrained language mode blocks.' -f $_.Exception.Message)) }
        }
        $type = $Script:Ed25519Type -as [type]
    }
    $seed = ConvertFrom-UDPivotSigningKey -PrivateKey $PrivateKey
    try {
        $signature = $type::Sign($seed, $Message)
        if (-not (Test-UDPivotTokenSignature -PublicKey ($type::PublicKey($seed)) -Message $Message -Signature $signature)) {
            throw (New-UDPivotError -Id PivotSignerFailed -Message 'New-UDPivotUserToken: the signature did not verify with the key''s own public key, so no token is returned. Try again; if it happens again, the machine computes wrongly (memory or CPU fault).')
        }
        , $signature
    }
    finally { [Array]::Clear($seed) }
}
