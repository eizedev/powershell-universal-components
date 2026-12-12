function Test-UDEChartTrendStyle {
    <#
    .SYNOPSIS
        Validates -TrendColor, -TrendWidth and -TrendDash of New-UDEChart.
    .DESCRIPTION
        The one place of the syntax the trend style parameters accept, the same as the browser side
        (Components/themes.js parseWidth and parseDash, Components/colormap.js isColor) and the
        --psu-chart-trend-* properties:
        - TrendColor: #rgb to #rrggbbaa, rgb()/rgba()/hsl()/hsla(), or a word (a colour name; the
          name itself is not checked, a browser draws an unknown one in its default colour)
        - TrendWidth: more than 0 and up to 20 (px)
        - TrendDash: solid, dashed, dotted, or dash and gap lengths in px ('6 3', '6,3'), not all 0
        Returns $true, or throws a message that names the parameter and the accepted values.
    .PARAMETER Name
        The parameter: TrendColor, TrendWidth or TrendDash.
    .PARAMETER Value
        The value given.
    .EXAMPLE
        [ValidateScript({ Test-UDEChartTrendStyle -Name TrendDash -Value $_ })][string]$TrendDash
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param(
        [Parameter(Mandatory)][ValidateSet('TrendColor', 'TrendWidth', 'TrendDash')][string]$Name,
        [Parameter(Mandatory)][AllowNull()][object]$Value
    )
    switch ($Name) {
        'TrendColor' {
            if ([string]$Value -match '^\s*(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)|[a-z]+)\s*$') { return $true }
            throw ("-TrendColor {0}: use a CSS colour such as '#e53935', 'rgb(229, 57, 53)' or 'gray'." -f $Value)
        }
        'TrendWidth' {
            $width = $Value -as [double]
            if ($null -ne $width -and $width -gt 0 -and $width -le 20) { return $true }
            throw ('-TrendWidth must be more than 0 and up to 20 (px); {0} is not.' -f $Value)
        }
        'TrendDash' {
            $dash = ([string]$Value).Trim().ToLowerInvariant()
            if ($dash -in 'solid', 'dashed', 'dotted') { return $true }
            # each length a plain number, at least one of them more than 0
            $parts = @(if ($dash) { $dash -split '[\s,]+' })
            $numbers = @($parts | Where-Object { $_ -match '^\d+(\.\d+)?$' })
            if ($parts.Count -gt 0 -and $numbers.Count -eq $parts.Count -and @($numbers | Where-Object { [double]$_ -gt 0 }).Count -gt 0) { return $true }
            throw ("-TrendDash {0}: use solid, dashed, dotted, or dash and gap lengths in px such as '6 3' (not all 0)." -f $Value)
        }
    }
}
