function Write-UDEChartTrendWarning {
    <#
    .SYNOPSIS
        Warns about each trend parameter of New-UDEChart that the chosen -Trend ignores.
    .DESCRIPTION
        -Forecast and -TrendTarget continue a linear trend, -TrendWindow sets the points of a moving
        average. Given with the other -Trend, or -TrendWindow without -Trend MovingAverage, the chart
        ignores them: a warning says so instead of an error, so an app that switches -Trend keeps
        working. The warning goes to the caller's warning stream, so -WarningAction and
        -WarningVariable of New-UDEChart apply.
    .PARAMETER Bound
        New-UDEChart's $PSBoundParameters.
    .EXAMPLE
        Write-UDEChartTrendWarning -Bound $PSBoundParameters
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Bound)
    $trend = [string]$Bound['Trend']
    $onlyFor = [ordered]@{ Forecast = 'Linear'; TrendTarget = 'Linear'; TrendWindow = 'MovingAverage' }
    foreach ($name in $onlyFor.Keys) {
        # without -Trend there is no trend line: -Forecast and -TrendTarget keep their old silence
        $ignored = if ($name -eq 'TrendWindow') { $trend -ne $onlyFor[$name] } else { $trend -and $trend -ne $onlyFor[$name] }
        if ($Bound.ContainsKey($name) -and $ignored) {
            Write-Warning ('New-UDEChart: -{0} is used by -Trend {1} only; it is ignored here.' -f $name, $onlyFor[$name])
        }
    }
}
