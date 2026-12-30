function ConvertTo-UDEChartColorMap {
    <#
    .SYNOPSIS
        Turns -ColorMap into the list the chart reads ({ name, light, dark }), checks the colours and
        warns about names that are no category of the data.
    .DESCRIPTION
        Categories are the -Y names and the values of the columns that
        -X, -GroupBy, -Path, -Source, -Target and -TargetGroup name.
    #>
    [CmdletBinding()]
    [OutputType([object[]])]
    param(
        [Parameter(Mandatory)][System.Collections.IDictionary]$ColorMap,
        [object[]]$Data,
        [hashtable]$Column = @{},
        [string[]]$SeriesName
    )
    $known = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($name in $SeriesName) { if ($name) { [void]$known.Add($name) } }
    $wanted = @($Column.Values | ForEach-Object { $_ } | Where-Object { $_ })
    foreach ($row in $Data) {
        if ($null -eq $row) { continue }
        $pairs = if ($row -is [System.Collections.IDictionary]) { $row.GetEnumerator() | ForEach-Object { [pscustomobject]@{ Name = [string]$_.Key; Value = $_.Value } } } else { $row.PSObject.Properties }
        foreach ($p in $pairs) {
            if ($p.Name -in $wanted -and $null -ne $p.Value -and "$($p.Value)" -ne '') { [void]$known.Add("$($p.Value)") }
        }
    }
    ConvertTo-PSUComponentColorMap -ColorMap $ColorMap -Known @($known) -Command 'New-UDEChart'
}
