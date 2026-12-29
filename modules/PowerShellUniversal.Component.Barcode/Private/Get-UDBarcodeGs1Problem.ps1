function Get-UDBarcodeGs1Problem {
    <#
    .SYNOPSIS
        Says what is wrong with a GS1 content, such as (01)09521234543213(10)ABC.
    .DESCRIPTION
        Checks the application identifiers and their values against gs1.json. The rules of coupon codes
        (8110) and (8112) are left to bwip-js: it refuses a wrong one in the browser and draws no code.
    .PARAMETER Value
        The content.
    .PARAMETER Complete
        Also asks for the identifiers another one needs beside it, as bwip-js does for the DataMatrix and QR codes.
    .EXAMPLE
        Get-UDBarcodeGs1Problem -Value '(01)09521234543210'
    .OUTPUTS
        System.String: the problem, or nothing.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][string]$Value, [switch]$Complete)

    $form = 'needs application identifiers in brackets, such as (01)09521234543213(10)ABC'
    # bwip-js takes every "(" as the start of an identifier
    if ($Value -match '^\([0-9]{2,4}\)' -and $Value -match '\((?![0-9]{2,4}\))') { return 'cannot hold "(" in a value' }
    if ($Value -notmatch '^(\([0-9]{2,4}\)[^(]+)+\z') { return $form }
    if (-not $Script:Gs1) {
        $Script:Gs1 = Get-Content -LiteralPath (Join-Path $PSScriptRoot '..' 'gs1.json') -Raw | ConvertFrom-Json -AsHashtable
    }
    $seen = @{}
    foreach ($match in [regex]::Matches($Value, '\(([0-9]{2,4})\)([^(]+)')) {
        $ai, $rest = $match.Groups[1].Value, $match.Groups[2].Value
        $entry = $Script:Gs1.identifiers[$ai]
        if (-not $entry) { return 'does not know the application identifier ({0})' -f $ai }
        if ($seen.ContainsKey($ai) -and $seen[$ai] -cne $rest) { return 'has ({0}) twice with different values' -f $ai }
        $seen[$ai] = $rest
        $problem = Get-UDBarcodeGs1ValueProblem -Part $entry.parts -Value $rest -List $Script:Gs1.lists
        if ($problem) { return 'has a wrong value for ({0}): {1}' -f $ai, $problem }
    }
    foreach ($ai in $seen.Keys) {
        $others = @($seen.Keys | Where-Object { $_ -ne $ai })
        # "n" stands for any digit, as in 392n
        $has = { param($Pattern) @($others -match ('^{0}\z' -f $Pattern.Replace('n', '[0-9]')))[0] }
        foreach ($pattern in $Script:Gs1.identifiers[$ai].excludes) {
            $twin = & $has $pattern
            if ($twin) { return 'cannot hold ({0}) and ({1}) together' -f $ai, $twin }
        }
        if (-not $Complete) { continue }
        # each entry is a choice of groups: all identifiers of one of them must be there
        foreach ($choice in $Script:Gs1.identifiers[$ai].needs) {
            if (-not ($choice | Where-Object { -not ($_ | Where-Object { -not (& $has $_) }) })) {
                return 'needs {0} beside ({1})' -f (($choice | ForEach-Object { ($_ | ForEach-Object { "($_)" }) -join ' with ' }) -join ' or '), $ai
            }
        }
    }
}
