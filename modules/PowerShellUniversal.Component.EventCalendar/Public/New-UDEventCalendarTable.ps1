function New-UDEventCalendarTable {
    <#
    .SYNOPSIS
        A small table for the detail panel of New-UDEventCalendar.
    .DESCRIPTION
        Use it as a value in the -Details of ConvertTo-UDEventCalendarData, for a few rows that belong to
        one event (the VMs of a backup job). The cells are written as text. For a large or interactive
        table use New-UDTable in -DetailContent or in a modal from -OnEventClick.
    .PARAMETER Data
        The rows: objects, hashtables or a DataTable.
    .PARAMETER Columns
        The columns to show, in this order. Default: all columns of the first row.
    .PARAMETER Titles
        Column headings in place of the column names, in the order of -Columns.
    .EXAMPLE
        New-UDEventCalendarTable -Data $vms -Columns Name, SizeGB, LastResult -Titles 'VM', 'GB', 'Last run'
    .OUTPUTS
        System.Management.Automation.PSCustomObject (type name UDEventCalendar.Table)
    #>
    # describes a table for the panel; changes no state, so no ShouldProcess
    [Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '')]
    [CmdletBinding()]
    [OutputType([pscustomobject])]
    param(
        [Parameter(Mandatory)][AllowNull()][object]$Data,
        [string[]]$Columns,
        [string[]]$Titles
    )
    # one array object comes back, so a single row stays a row
    $rows = ConvertTo-PSUComponentData -InputObject $Data
    $names = if ($Columns) { $Columns } elseif ($rows.Count) { @($rows[0].PSObject.Properties.Name) } else { @() }
    $headings = for ($i = 0; $i -lt $names.Count; $i++) { if ($Titles -and $i -lt $Titles.Count) { $Titles[$i] } else { $names[$i] } }
    # a list keeps a single row a row of cells, where the pipeline would flatten it
    $cells = [System.Collections.Generic.List[object]]::new()
    foreach ($row in $rows) {
        $cells.Add([object[]]@(foreach ($name in $names) { $p = $row.PSObject.Properties[$name]; if ($p -and $null -ne $p.Value) { [string]$p.Value } else { '' } }))
    }
    [pscustomobject]@{ PSTypeName = 'UDEventCalendar.Table'; columns = @($headings); rows = $cells.ToArray() }
}
