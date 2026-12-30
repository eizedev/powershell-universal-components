function Write-UDEChartTypeWarning {
    <#
    .SYNOPSIS
        Warns about each parameter of New-UDEChart that only another family of chart types reads, or
        that the chart type does not apply.
    .DESCRIPTION
        Says so instead of ignoring the parameter silently. The warning goes to the caller's warning
        stream, so -WarningAction and -WarningVariable of New-UDEChart apply.
    .PARAMETER Bound
        New-UDEChart's $PSBoundParameters.
    .PARAMETER Type
        New-UDEChart's -Type.
    .EXAMPLE
        Write-UDEChartTypeWarning -Bound $PSBoundParameters -Type $Type
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][System.Collections.IDictionary]$Bound, [Parameter(Mandatory)][string]$Type)
    $onlyFor = @{
        Source = 'sankey', 'graph', 'chord'; Target = 'sankey', 'graph', 'chord'; TargetGroup = 'graph'; Layout = 'graph'; EdgeLabel = 'graph'; Undirected = 'graph'
        Path = 'treemap', 'sunburst', 'tree'; Orient = 'tree'; Depth = 'tree'; RootName = 'tree'
        Open = 'candlestick'; Close = 'candlestick'; Low = 'candlestick'; High = 'candlestick'; Volume = 'candlestick'
        Start = 'gantt', 'events'; End = 'gantt'; EventStyle = 'events'; Bins = 'histogram'; GaugeStyle = 'gauge'; Rose = 'pie', 'donut'; Totals = 'waterfall'; TotalColor = 'waterfall'; CellType = 'matrix'; ParetoThreshold = 'pareto'; ParetoStyle = 'pareto'
        ColorScale = 'heatmap', 'calendar'; ColorScaleMidpoint = 'heatmap', 'calendar'
    }
    # a bound $null (a [string] parameter makes it '') and an explicit -Switch:$false count as not given
    $given = {
        param([string]$Name)
        $value = $Bound[$Name]
        $null -ne $value -and -not ($value -is [string] -and $value -eq '') -and -not ($value -is [switch] -and -not $value)
    }
    foreach ($name in $onlyFor.Keys) {
        if ((& $given $name) -and $Type -notin $onlyFor[$name]) {
            Write-Warning ('New-UDEChart: -{0} is used by -Type {1} only; -Type {2} ignores it.' -f $name, ($onlyFor[$name] -join ', '), $Type)
        }
    }
    # parameters of the bar family that a type of it does not apply
    $notFor = @{
        pareto = 'SecondaryY', 'Stacked', 'Normalize', 'Facet', 'Sparkline', 'Trend', 'Band', 'MarkArea', 'MarkPoint', 'LogScale',
        'NegativeColor', 'Brush', 'OnSelect', 'Smooth', 'Thresholds', 'YBreaks', 'Breaks', 'XFormat'
    }
    foreach ($name in @($notFor[$Type])) {
        if ($name -and (& $given $name)) {
            Write-Warning ('New-UDEChart: -Type {0} ignores -{1}.' -f $Type, $name)
        }
    }
    if ($Bound['ColorScale'] -eq 'Blue' -and (& $given 'ColorScaleMidpoint')) {
        Write-Warning 'New-UDEChart: -ColorScale Blue has no middle colour and ignores -ColorScaleMidpoint; use BlueOrange or BlueRed.'
    }
    $midpoint = $Bound['ColorScaleMidpoint']
    if ($null -ne $midpoint -and -not [double]::IsFinite($midpoint)) {
        Write-Warning ('New-UDEChart: -ColorScaleMidpoint {0} is not a finite number and is ignored.' -f $midpoint)
    }
    # pareto ranks one value per category: a second -Y column has no place in it
    if ($Type -eq 'pareto' -and @($Bound['Y']).Count -gt 1) {
        Write-Warning ('New-UDEChart: -Type pareto uses the first -Y column ({0}) only.' -f @($Bound['Y'])[0])
    }
}
