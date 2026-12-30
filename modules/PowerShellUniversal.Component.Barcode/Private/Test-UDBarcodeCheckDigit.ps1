function Test-UDBarcodeCheckDigit {
    <#
    .SYNOPSIS
        Whether the last digit is the check digit of the ones before it (GS1, modulo 10).
    .PARAMETER Digits
        The digits, such as an EAN-13 or a GTIN-14.
    .EXAMPLE
        Test-UDBarcodeCheckDigit '5901234123457'
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory, Position = 0)][ValidatePattern('^[0-9]+\z')][string]$Digits)

    # from the right: the check digit counts once, the next one three times, and so on
    $sum = 0
    for ($i = 0; $i -lt $Digits.Length; $i++) {
        $weight = if (($Digits.Length - $i) % 2) { 1 } else { 3 }
        $sum += $weight * [int][string]$Digits[$i]
    }
    $sum % 10 -eq 0
}
