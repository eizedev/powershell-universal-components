function Test-UDBarcodeIban {
    <#
    .SYNOPSIS
        Says whether an international bank account number has the right check digits (ISO 7064, MOD 97-10).
    .PARAMETER Iban
        The number, without spaces.
    .EXAMPLE
        Test-UDBarcodeIban 'GB82WEST12345698765432'
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory, Position = 0)][string]$Iban)

    if ($Iban -cnotmatch '^[0-9A-Z]{5,}\z') { return $false }
    # the first four characters go to the end, and a letter counts as two digits: A is 10
    $digits = -join ($Iban.Substring(4) + $Iban.Substring(0, 4)).ToCharArray().ForEach({ [char]::IsAsciiDigit($_) ? [string]$_ : [string]([int]$_ - 55) })
    [System.Numerics.BigInteger]::Parse($digits) % 97 -eq 1
}
