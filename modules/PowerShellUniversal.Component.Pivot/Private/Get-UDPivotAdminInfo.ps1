function Get-UDPivotAdminInfo {
    <#
    .SYNOPSIS
        The admin panel under a report: its size, how long the server took for it, and its templates.
    .PARAMETER Rows
        The rows of -Data, for a report without a server.
    .PARAMETER Records
        The server's records (Resolve-UDPivotReportRecord), for a report on a server source; none when
        the server gave no rows.
    .PARAMETER FromServer
        The report reads a server source (-Uri).
    .PARAMETER ColumnCount
        The columns of the report.
    .PARAMETER ConvertMs
        How long reading and converting the data took.
    .PARAMETER Timer
        Started when New-UDPivotReport began.
    .PARAMETER Template
        The result of Resolve-UDPivotReportTemplate.
    .EXAMPLE
        $props['admin'] = Get-UDPivotAdminInfo -Rows $rows -ColumnCount 3 -ConvertMs 1.2 -Timer $timer -Template $templateInfo
    .OUTPUTS
        PSCustomObject with rows, columns, convertMs, serverMs, templates and store.
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param(
        [AllowNull()][object]$Rows,
        [AllowNull()][object]$Records,
        [switch]$FromServer,
        [Parameter(Mandatory)][object]$ColumnCount,
        [Parameter(Mandatory)][double]$ConvertMs,
        [Parameter(Mandatory)][System.Diagnostics.Stopwatch]$Timer,
        [Parameter(Mandatory)][pscustomobject]$Template
    )
    $rowCount = if ($FromServer) { if ($Records) { $Records.RowCount } else { 0 } } else { @($Rows).Count }
    [pscustomobject]@{
        rows      = $rowCount
        columns   = $ColumnCount
        convertMs = [math]::Round($ConvertMs, 1)
        serverMs  = [math]::Round($Timer.Elapsed.TotalMilliseconds, 1)
        templates = $Template.Count
        store     = $Template.StoreKind
    }
}
