function Write-UDEChartTrendWarning {
    <#
    .SYNOPSIS
        Warns about each trend parameter of New-UDEChart that the chosen -Trend ignores.
    .DESCRIPTION
        -Forecast and -TrendTarget continue a linear trend, -TrendWindow sets the points of a moving
        average. Given with the other -Trend, or -TrendWindow without -Trend MovingAverage, the chart
        ignores them. -TrendColor, -TrendWidth and -TrendDash style trend lines: without -Trend, or
        for a chart type without trend lines, the chart ignores them too. A warning says so instead
        of an error, so an app that switches -Trend or -Type keeps working. The warning goes to the
        caller's warning stream, so -WarningAction and -WarningVariable of New-UDEChart apply.
    .PARAMETER Bound
        New-UDEChart's $PSBoundParameters.
    .PARAMETER Type
        New-UDEChart's -Type.
    .EXAMPLE
        Write-UDEChartTrendWarning -Bound $PSBoundParameters -Type $Type
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Bound, [Parameter(Mandatory)][string]$Type)
    $trend = [string]$Bound['Trend']
    $onlyFor = [ordered]@{ Forecast = 'Linear'; TrendTarget = 'Linear'; TrendWindow = 'MovingAverage' }
    foreach ($name in $onlyFor.Keys) {
        # without -Trend there is no trend line: -Forecast and -TrendTarget keep their old silence
        $ignored = if ($name -eq 'TrendWindow') { $trend -ne $onlyFor[$name] } else { $trend -and $trend -ne $onlyFor[$name] }
        if ($Bound.ContainsKey($name) -and $ignored) {
            Write-Warning ('New-UDEChart: -{0} is used by -Trend {1} only; it is ignored here.' -f $name, $onlyFor[$name])
        }
    }
    # the chart types that draw trend lines (Components/optionParts.js CARTESIAN)
    $withTrends = 'line', 'area', 'bar', 'scatter', 'step'
    foreach ($name in 'TrendColor', 'TrendWidth', 'TrendDash') {
        if ($Bound.ContainsKey($name) -and (-not $trend -or $Type -notin $withTrends)) {
            Write-Warning ('New-UDEChart: -{0} styles the lines of -Trend on -Type {1}; it is ignored here.' -f $name, ($withTrends -join ', '))
        }
    }
}
