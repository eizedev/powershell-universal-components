function Test-UDBarcodeCheckPair {
    <#
    .SYNOPSIS
        Says whether the last two characters of a GS1 model number are the right check characters.
    .DESCRIPTION
        GS1 General Specifications, "Check character pair calculation": from the right, each character's place in the
        GS1 set 82 counts as often as the next prime number says. The sum modulo 1021 gives two of 32 characters.
    .PARAMETER Text
        The number with its check characters.
    .EXAMPLE
        Test-UDBarcodeCheckPair '1987654Ad4X4bL5ttr2310c2K'
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([Parameter(Mandatory, Position = 0)][string]$Text)

    $set82 = '!"%&''()*+,-./0123456789:;<=>?ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'
    $set32 = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
    $primes = 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83
    $length = $Text.Length - 2
    if ($length -lt 1 -or $length -gt $primes.Count) { return $false }
    $sum = 0
    for ($i = 0; $i -lt $length; $i++) { $sum += $set82.IndexOf($Text[$i]) * $primes[$length - 1 - $i] }
    $sum %= 1021
    $Text.EndsWith([string]$set32[$sum -shr 5] + $set32[$sum -band 31], [System.StringComparison]::Ordinal)
}
