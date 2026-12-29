function Get-UDBarcodeGs1ValueProblem {
    <#
    .SYNOPSIS
        Says what is wrong with the value of one GS1 application identifier.
    .PARAMETER Part
        The parts the value consists of, from gs1.json: set, min, max, optional and checks.
    .PARAMETER Value
        The value.
    .PARAMETER List
        The lists of codes from gs1.json, by the name of the check.
    .EXAMPLE
        Get-UDBarcodeGs1ValueProblem -Part @{ set = 'N'; min = 6; max = 6; checks = @('yymmdd') } -Value '261301'
    .OUTPUTS
        System.String: the problem, or nothing.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][object[]]$Part, [Parameter(Mandatory)][string]$Value, [System.Collections.IDictionary]$List = @{})

    # N: digits, X, Y and Z: the character sets 82, 39 and 64 of GS1
    $sets = @{ N = '0-9'; X = '!"%&''()*+,\-./0-9:;<=>?A-Z_a-z'; Y = '#\-/0-9A-Z'; Z = '\-0-9A-Z_a-z=' }
    # the checks with a fixed form; a check that is not here is left to bwip-js
    $forms = @{ yymmdd = 'yyMMdd'; yyyymmdd = 'yyyyMMdd'; hhmi = 'HHmm'; hh = 'HH'; mi = 'mm'; ss = 'ss' }
    $patterns = @{ hyphen = '^-+\z'; yesno = '^[01]\z'; zero = '^0+\z'; nonzero = '[1-9]'; nozeroprefix = '^(0\z|[1-9])'; gcppos1 = '^[0-9]{2}'; gcppos2 = '^.[0-9]{2}'; winding = '^[019]\z'; iso5218 = '^[0129]\z'; hasnondigit = '[^0-9]'; importeridx = '^[-0-9A-Z_a-z]\z'; pcenc = '^([^%]|%[0-9A-Fa-f]{2})*\z'; latitude = '^((0[0-9]|1[0-7])[0-9]{8}|1800000000)\z'; longitude = '^(([0-2][0-9]|3[0-5])[0-9]{8}|3600000000)\z' }

    $most = ($Part | ForEach-Object { $_.max } | Measure-Object -Sum).Sum
    if ($Value.Length -gt $most) { return 'it is longer than {0} characters' -f $most }
    foreach ($item in $Part) {
        $text = $Value.Substring(0, [math]::Min($item.max, $Value.Length))
        $Value = $Value.Substring($text.Length)
        if (-not $text -and $item.optional) { continue }
        if ($text.Length -lt $item.min) { return 'it is too short' }
        if ($text -cnotmatch ('^[{0}]+\z' -f $sets[$item.set])) { return $(if ($item.set -eq 'N') { 'it takes only digits' } else { 'it has a character GS1 does not allow there' }) }
        # Base64 for addresses: bwip-js takes "=" only at the end, and where it makes the length a multiple of three
        if ($item.set -eq 'Z' -and $text -cnotmatch '^([^=]+|([^=]{3})*([^=]{2}=|[^=]==))\z') { return 'it takes "=" only at the end and up to a multiple of 3 characters. Leave it out' }
        foreach ($check in @($item.checks)) {
            if ($check -eq 'csum' -and -not (Test-UDBarcodeCheckDigit $text)) { return 'the check digit is wrong' }
            # 999 stands for more than one country
            $codes = if ($check -eq 'iso3166999') { @($List.iso3166) + '999' } elseif ($check) { $List[$check] }
            if ($codes -and $text -cnotin $codes) { return '{0} is not in the list of codes' -f $text }
            # a date whose day is 00 stands for the whole month
            $date = if ($check -eq 'yymmd0') { $text -replace '00\z', '01' } else { $text }
            $format = if ($check -eq 'yymmd0') { 'yyMMdd' } elseif ($check) { $forms[$check] }
            $parsed = [datetime]::MinValue
            if ($format -and -not [datetime]::TryParseExact($date, $format, [cultureinfo]::InvariantCulture, 'None', [ref]$parsed)) { return '{0} is no date or time' -f $text }
            if ($check -eq 'iban' -and -not ((Test-UDBarcodeIban $text) -and $text.Substring(0, 2) -cin $List.iso3166alpha2)) { return 'it is no valid IBAN' }
            if ($check -eq 'csumalpha' -and -not (Test-UDBarcodeCheckPair $text)) { return 'the two check characters at the end are wrong' }
            # piece 2 of 3, written as 0203 or 2/3
            if ($check -in 'pieceoftotal', 'posinseqslash') {
                $half = [int][math]::Floor($text.Length / 2)
                $piece, $total = if ($check -eq 'posinseqslash') { $text -split '/' } else { $text.Substring(0, $half), $text.Substring($half) }
                if ("$piece$total" -notmatch '^[0-9]+\z' -or -not $total -or [int]$piece -lt 1 -or [int]$piece -gt [int]$total) { return '{0} is no number of a piece and their total' -f $text }
            }
            if ($check -and $patterns[$check] -and $text -cnotmatch $patterns[$check]) { return '{0} is not allowed there' -f $text }
        }
    }
}
