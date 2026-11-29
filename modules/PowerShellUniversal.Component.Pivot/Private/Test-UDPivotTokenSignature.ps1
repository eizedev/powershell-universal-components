function Test-UDPivotTokenSignature {
    <#
    .SYNOPSIS
        Whether a 64-byte Ed25519 signature is the signature of a message under a public key.
    .DESCRIPTION
        Ed25519.cs's Verify (RFC 8032 5.1.7), from the bytes alone. New-UDPivotTokenSignature calls it
        for every signature it makes, after it has compiled the signer, so a fault while signing never
        becomes a token.
    .PARAMETER PublicKey
        The 32-byte public key.
    .PARAMETER Message
        The signed bytes.
    .PARAMETER Signature
        The 64-byte signature.
    .EXAMPLE
        Test-UDPivotTokenSignature -PublicKey $publicKey -Message $message -Signature $signature
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param(
        [Parameter(Mandatory)][byte[]]$PublicKey,
        [Parameter(Mandatory)][AllowEmptyCollection()][byte[]]$Message,
        [Parameter(Mandatory)][byte[]]$Signature
    )
    ($Script:Ed25519Type -as [type])::Verify($PublicKey, $Message, $Signature)
}
