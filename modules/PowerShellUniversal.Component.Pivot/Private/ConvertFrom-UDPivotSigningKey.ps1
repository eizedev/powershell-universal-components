function ConvertFrom-UDPivotSigningKey {
    <#
    .SYNOPSIS
        The 32 bytes of an Ed25519 private key in PKCS#8, from PEM text or its base64 alone.
    .DESCRIPTION
        Takes the key as openssl genpkey -algorithm ed25519 or Node's generateKeyPairSync('ed25519')
        write it: "-----BEGIN PRIVATE KEY-----", base64 of the 48-byte PKCS#8 DER (RFC 8410), "-----END
        PRIVATE KEY-----". PKCS#8 version 2 (with the public key inside) is refused. The base64 alone, on one or more lines, is taken too, for a secret store that
        keeps one line. An encrypted key, a public key and any other kind of key are refused. No error
        holds any part of the key. The caller clears the bytes it gets.
    .PARAMETER PrivateKey
        The key as a string or SecureString. Empty, another type and a text that is no such key each
        have their own message.
    .EXAMPLE
        $seed = ConvertFrom-UDPivotSigningKey -PrivateKey $Secret:PivotkitSigningKey
    .OUTPUTS
        System.Byte[]
    #>
    [CmdletBinding()]
    [OutputType([byte[]])]
    param([Parameter(Mandatory)][AllowNull()][object]$PrivateKey)
    # the three causes an administrator looks for in different places: the secret, how it was stored, the key
    $storeAsText = 'store the text of the key file as the secret, as a string ([System.IO.File]::ReadAllText, step 2 of the Sign-in page)'
    if ($null -ne $PrivateKey -and $PrivateKey -isnot [securestring] -and $PrivateKey -isnot [string]) {
        # the type alone: the value may hold the key
        throw (New-UDPivotError -Id PivotKeyInvalid -Category InvalidArgument -Message ('-PrivateKey is a {0}, not a string or SecureString: {1}.' -f $PrivateKey.GetType().FullName, $storeAsText))
    }
    $text = if ($PrivateKey -is [securestring]) { [System.Net.NetworkCredential]::new('', $PrivateKey).Password } else { [string]$PrivateKey }
    if ([string]::IsNullOrWhiteSpace($text)) { throw (New-UDPivotError -Id PivotKeyInvalid -Category InvalidArgument -Message ('-PrivateKey is empty: the secret holds no text. Check its name in $Secret:, and {0}; a value stored with Get-Content is an object, and $Secret: is then empty.' -f $storeAsText)) }
    if ($text -match 'ENCRYPTED PRIVATE KEY') { throw (New-UDPivotError -Id PivotKeyInvalid -Category InvalidArgument -Message '-PrivateKey: the key is encrypted; give it without a passphrase (openssl pkey -in <file> -out <new file>) and keep it as a PSU secret instead.') }
    if ($text -match 'PUBLIC KEY') { throw (New-UDPivotError -Id PivotKeyInvalid -Category InvalidArgument -Message '-PrivateKey: this is a public key. The public key goes to pivotkit-server (auth.externalIssuers); PSU signs with the private key.') }
    $body = $text -replace '-----(BEGIN|END) PRIVATE KEY-----', '' -replace '\s', ''
    $der = $null
    try { $der = [Convert]::FromBase64String($body) } catch { Remove-UDPivotErrorRecord -ErrorRecord $_; $der = $null }
    $text = $null
    $body = $null
    $prefix = $Script:Ed25519Pkcs8Prefix
    $isEd25519 = $null -ne $der -and $der.Length -eq ($prefix.Length + 32) -and [System.Linq.Enumerable]::SequenceEqual([byte[]]$der[0..($prefix.Length - 1)], $prefix)
    if (-not $isEd25519) {
        if ($der) { [Array]::Clear($der) }
        throw (New-UDPivotError -Id PivotKeyInvalid -Category InvalidArgument -Message '-PrivateKey: not an unencrypted Ed25519 private key in PKCS#8 version 1 PEM (-----BEGIN PRIVATE KEY-----, as openssl genpkey -algorithm ed25519 writes it).')
    }
    $seed = [byte[]]::new(32)
    [Array]::Copy($der, $prefix.Length, $seed, 0, 32)
    [Array]::Clear($der)
    , $seed
}
