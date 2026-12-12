function Set-UDEChartData {
    <#
    .SYNOPSIS
        Replaces the data of a chart on the page, or adds rows to it, without redrawing the page (live updates).
    .DESCRIPTION
        Converts the data like New-UDEChart -Data and sends it with Set-UDElement. Zoom and hidden
        series stay as they are. Call it from an endpoint or a timer (New-UDDynamic -AutoRefresh,
        New-UDElement -AutoRefresh) inside the app.
        With -Append only the new rows travel: the chart adds them after the rows it shows, in the
        order they arrive, and everything that reads the rows (-GroupBy, -Facet, -Trend, the export,
        the row of a click) sees all of them. After a page reload the chart starts again from its
        New-UDEChart -Data.
    .PARAMETER Id
        Id of the chart (New-UDEChart -Id).
    .PARAMETER Data
        Rows, as for New-UDEChart. With -Append, only the new rows.
    .PARAMETER Append
        Adds the rows to the rows on the page instead of replacing them. Send them in time order.
    .PARAMETER MaxRows
        Keeps only the newest n rows on the page. Requires -Append.
    .EXAMPLE
        $sample = Get-Counter '\Processor(_Total)\% Processor Time' -MaxSamples 1
        $Cache:Cpu = @($Cache:Cpu) + [pscustomobject]@{ Time = $sample.Timestamp; Load = [math]::Round($sample.CounterSamples[0].CookedValue, 1) } | Select-Object -Last 120
        Set-UDEChartData -Id 'cpu' -Data $Cache:Cpu

        Replaces all rows with the newest 120 samples.
    .EXAMPLE
        $sample = Get-Counter '\Processor(_Total)\% Processor Time' -MaxSamples 1
        $row = [pscustomobject]@{ Time = $sample.Timestamp; Load = [math]::Round($sample.CounterSamples[0].CookedValue, 1) }
        Set-UDEChartData -Id 'cpu' -Data $row -Append -MaxRows 3600

        Sends only the new sample; the chart keeps the newest 3600.
    #>
    [CmdletBinding(SupportsShouldProcess, DefaultParameterSetName = 'Replace')]
    param(
        [Parameter(Mandatory)][string]$Id,
        [Parameter(Mandatory)][AllowNull()][object]$Data,
        [Parameter(Mandatory, ParameterSetName = 'Append')][switch]$Append,
        [Parameter(ParameterSetName = 'Append')][ValidateRange(1, [int]::MaxValue)][int]$MaxRows
    )
    if (-not $Append -and $PSBoundParameters.ContainsKey('MaxRows')) {
        # -Append:$false selects the -Append set without appending
        throw [System.ArgumentException]::new('-MaxRows requires -Append.', 'MaxRows')
    }
    $rows = ConvertTo-PSUComponentData -InputObject $Data
    # each batch gets its own id, so the chart applies it once however often it renders
    $properties = if ($Append) {
        $batch = @{ id = [guid]::NewGuid().ToString(); rows = $rows }
        if ($PSBoundParameters.ContainsKey('MaxRows')) { $batch.maxRows = $MaxRows }
        @{ append = $batch }
    }
    else {
        # append = $null clears a batch PSU still holds in the props: it came before this replace and
        # its rows are in the new data, also when both reach the chart in one render
        @{ data = $rows; append = $null }
    }
    if ($PSCmdlet.ShouldProcess($Id, 'Set chart data')) {
        Set-UDElement -Id $Id -Properties $properties
    }
}
