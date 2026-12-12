function ConvertTo-UDEChartParetoStyle {
    <#
    .SYNOPSIS
        Checks -ParetoStyle and returns the values the chart can use, under the keys the browser reads.
    .DESCRIPTION
        The keys are the --psu-chart-pareto-* tokens without the prefix (LineColor ... DimOpacity), in
        any case. Each value follows the token's rule (Components/themes.js STYLE_PARSERS): a colour; a
        width in px up to 20 or a size up to 40 (rem and em are checked by the browser against the page's
        root font size); solid, dashed, dotted or dash and gap lengths; an opacity from 0 to 1. An
        unknown key or a value that breaks its rule gives a warning and is left out, so the chart falls
        back to -Options, the token or the default. tests/fixtures/style-values.json holds the cases
        both sides must agree on.
    .PARAMETER Style
        New-UDEChart's -ParetoStyle.
    .EXAMPLE
        $props['paretoStyle'] = ConvertTo-UDEChartParetoStyle -Style @{ LineColor = '#2e7d32'; DimOpacity = 0.3 }
    .OUTPUTS
        System.Collections.Hashtable: the valid values, keys in camelCase (lineColor).
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Style)
    # colour strings only, the same rule as in the browser (Components/colormap.js)
    $color = { param($v) $v -is [string] -and $v.Trim() -match '^(#[0-9a-fA-F]{3,8}|(rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)|[a-zA-Z]+)$' }
    $length = {
        param($v, [double]$Max)
        if ("$v" -notmatch '^\s*(\d+(?:\.\d+)?)\s*(px|rem|em)?\s*$') { return $false }
        $n = [double]$Matches[1]
        $n -gt 0 -and ($Matches[2] -in 'rem', 'em' -or $n -le $Max)
    }
    $dash = {
        param($v)
        $text = (@($v) -join ' ').Trim().ToLowerInvariant()
        if ($text -in 'solid', 'dashed', 'dotted') { return $true }
        $parts = @($text -split '[\s,]+' | Where-Object { $_ })
        $numbers = @($parts | Where-Object { $_ -match '^\d+(\.\d+)?$' } | ForEach-Object { [double]$_ })
        $parts.Count -gt 0 -and $numbers.Count -eq $parts.Count -and @($numbers | Where-Object { $_ -gt 0 }).Count -gt 0
    }
    $opacity = { param($v) "$v".Trim() -match '^\d+(\.\d+)?$' -and [double]"$v" -le 1 }
    $rules = [ordered]@{
        LineColor = { & $color $args[0] }; LineWidth = { & $length $args[0] 20 }; LineDash = { & $dash $args[0] }
        SymbolSize = { & $length $args[0] 40 }; ThresholdColor = { & $color $args[0] }; ThresholdWidth = { & $length $args[0] 20 }
        ThresholdDash = { & $dash $args[0] }; DimOpacity = { & $opacity $args[0] }
    }
    $out = @{}
    foreach ($key in $Style.Keys) {
        $rule = $rules.Keys | Where-Object { $_ -eq [string]$key }
        if (-not $rule) {
            Write-Warning ('New-UDEChart: -ParetoStyle has no key {0}; the keys are {1}.' -f $key, ($rules.Keys -join ', '))
            continue
        }
        $value = $Style[$key]
        if (-not (& $rules[$rule] $value)) {
            Write-Warning ("New-UDEChart: -ParetoStyle {0} = '{1}' is not valid; the chart uses its other settings for it." -f $rule, (@($value) -join ' '))
            continue
        }
        $name = $rule.Substring(0, 1).ToLowerInvariant() + $rule.Substring(1)
        $out[$name] = if ($value -is [array]) { $value -join ' ' } else { $value }
    }
    $out
}
