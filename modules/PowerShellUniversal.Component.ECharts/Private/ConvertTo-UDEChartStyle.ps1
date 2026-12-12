function ConvertTo-UDEChartStyle {
    <#
    .SYNOPSIS
        Checks a chart's style hashtable (-TrendStyle, -ParetoStyle) and returns the values the chart can use, under
        the keys the browser reads.
    .DESCRIPTION
        One key table per group. A group's keys are its --psu-chart-<group>-* tokens without the prefix
        (trend: Color, Width, Dash; pareto: LineColor, LineWidth, LineDash, SymbolSize, ThresholdColor,
        ThresholdWidth, ThresholdDash, DimOpacity), in any case. Each value follows the token's rule in the browser
        (Components/themes.js STYLE_PARSERS):
        - a colour: #rgb to #rrggbbaa, rgb()/rgba()/hsl()/hsla(), or a word (a colour name; the
          browser does not check the name either)
        - a width: px or a bare number, more than 0 and up to 20; rem and em more than 0 (PowerShell
          cannot know the root font size: the browser converts them and leaves out a width above 20 px)
        - a size: as a width, up to 40
        - a dash: solid, dashed, dotted, or dash and gap lengths in px ('6 3', '6,3', @(6, 3)), not all 0
        - an opacity: a number from 0 to 1
        An unknown key or a value that breaks its rule gives a warning and is left out, so the chart
        falls back to -Options, the token or the default. tests/fixtures/style-values.json holds the
        cases both sides must agree on.
    .PARAMETER Group
        The style group: trend (New-UDEChart -TrendStyle) or pareto (-ParetoStyle).
    .PARAMETER Style
        The hashtable the app gave.
    .EXAMPLE
        $props['trendStyle'] = ConvertTo-UDEChartStyle -Group trend -Style @{ Color = '#2e7d32'; Width = '0.1rem' }
    .OUTPUTS
        System.Collections.Hashtable: the valid values, keys in camelCase (color, lineColor ...).
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param(
        [Parameter(Mandatory)][ValidateSet('trend', 'pareto')][string]$Group,
        [Parameter(Mandatory)][AllowEmptyCollection()][System.Collections.IDictionary]$Style
    )
    # colour strings only, the same rule as in the browser (Components/colormap.js isColor)
    $color = { param($v) $v -is [string] -and $v.Trim() -match '^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)|[a-z]+)$' }
    # "$v" formats a number in the invariant culture (2.5, not 2,5)
    $length = {
        param($v, [double]$Max)
        if ("$v" -notmatch '^\s*([0-9]+(?:\.[0-9]+)?)\s*(px|rem|em)?\s*$') { return $false }
        $n = [double]$Matches[1]
        $n -gt 0 -and ($Matches[2] -in 'rem', 'em' -or $n -le $Max)
    }
    $dash = {
        param($v)
        $text = (@($v) -join ' ').Trim().ToLowerInvariant()
        if ($text -in 'solid', 'dashed', 'dotted') { return $true }
        # each length a plain number, at least one of them more than 0; an empty part ('6,,') is none
        $parts = @(if ($text) { $text -split '[\s,]+' })
        $numbers = @($parts | Where-Object { $_ -match '^[0-9]+(\.[0-9]+)?$' } | ForEach-Object { [double]$_ })
        $parts.Count -gt 0 -and $numbers.Count -eq $parts.Count -and @($numbers | Where-Object { $_ -gt 0 }).Count -gt 0
    }
    # a plain decimal from 0 to 1 ('0.3', '.5', '1'); no sign, exponent or hex (themes.js the same)
    $opacity = { param($v) "$v".Trim() -match '^([0-9]+\.?[0-9]*|\.[0-9]+)$' -and [double]"$v".Trim() -le 1 }
    # per key: its test and the rule the warning names
    $colorRule = @{ Test = $color; Rule = "a CSS colour such as '#e53935', 'rgb(229, 57, 53)' or a name" }
    $widthRule = @{ Test = { & $length $args[0] 20 }; Rule = 'more than 0 and up to 20 px, or rem/em' }
    $dashRule = @{ Test = $dash; Rule = "solid, dashed, dotted, or dash and gap lengths such as '6 3', not all 0" }
    $groups = @{
        trend  = [ordered]@{ Color = $colorRule; Width = $widthRule; Dash = $dashRule }
        pareto = [ordered]@{
            LineColor = $colorRule; LineWidth = $widthRule; LineDash = $dashRule
            SymbolSize = @{ Test = { & $length $args[0] 40 }; Rule = 'more than 0 and up to 40 px, or rem/em' }
            ThresholdColor = $colorRule; ThresholdWidth = $widthRule; ThresholdDash = $dashRule
            DimOpacity = @{ Test = $opacity; Rule = 'a number from 0 to 1' }
        }
    }
    $rules = $groups[$Group]
    $parameter = '-{0}{1}Style' -f $Group.Substring(0, 1).ToUpperInvariant(), $Group.Substring(1)
    $out = @{}
    foreach ($key in $Style.Keys) {
        $rule = $rules.Keys | Where-Object { $_ -eq [string]$key }
        if (-not $rule) {
            Write-Warning ('New-UDEChart: {0} has no key {1}; the keys are {2}.' -f $parameter, $key, ($rules.Keys -join ', '))
            continue
        }
        $value = $Style[$key]
        if ($null -eq $value -or -not (& $rules[$rule].Test $value)) {
            Write-Warning ("New-UDEChart: {0} {1} = '{2}' is not valid: {3}; the chart uses its other settings for it." -f $parameter, $rule, (@($value) -join ' '), $rules[$rule].Rule)
            continue
        }
        $name = $rule.Substring(0, 1).ToLowerInvariant() + $rule.Substring(1)
        $out[$name] = if ($value -is [array]) { $value -join ' ' } else { $value }
    }
    $out
}
