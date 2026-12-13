function ConvertTo-UDEventCalendarBlock {
    <#
    .SYNOPSIS
        Turns the dictionary of -Details into the detail panel's blocks, in its order.
    .DESCRIPTION
        Each entry is one block, its key the label. The kind follows the value: text (a string,
        number, date or boolean), list (several values), links (one or more New-UDEventCalendarLink),
        table (New-UDEventCalendarTable), history (New-UDEventCalendarHistory). Empty values are left
        out. Only data goes to the browser, never markup or code.
    .PARAMETER Details
        What the -Details script block returned for one row: a dictionary ([ordered] keeps the order).
    .EXAMPLE
        ConvertTo-UDEventCalendarBlock -Details ([ordered]@{ Owner = 'Team Windows'; Steps = 'Snapshot', 'Patch' })
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param([AllowNull()][object]$Details)
    if ($null -eq $Details) { return , @() }
    if ($Details -isnot [System.Collections.IDictionary]) {
        throw [System.ArgumentException]::new('-Details must return a dictionary such as [ordered]@{ Owner = ...; Steps = ... }.', 'Details')
    }
    $blocks = foreach ($key in $Details.Keys) {
        $values = @($Details[$key] | Where-Object { $null -ne $_ -and '' -ne $_ })
        if (-not $values.Count) { continue }
        $label = [string]$key
        $first = $values[0]
        $links = @($values | Where-Object { $_.PSObject.TypeNames -contains 'UDEventCalendar.Link' })
        if ($first.PSObject.TypeNames -contains 'UDEventCalendar.Table') {
            [pscustomobject]@{ label = $label; kind = 'table'; columns = $first.columns; rows = $first.rows }
        }
        elseif ($first.PSObject.TypeNames -contains 'UDEventCalendar.History') {
            [pscustomobject]@{ label = $label; kind = 'history'; runs = $first.runs; planned = $first.planned; unit = $first.unit }
        }
        elseif ($links.Count -eq $values.Count) {
            [pscustomobject]@{ label = $label; kind = 'links'; items = $links }
        }
        elseif ($values.Count -gt 1) {
            [pscustomobject]@{ label = $label; kind = 'list'; items = @($values | ForEach-Object { ConvertTo-UDEventCalendarText $_ }) }
        }
        else {
            [pscustomobject]@{ label = $label; kind = 'text'; value = ConvertTo-UDEventCalendarText $first }
        }
    }
    , @($blocks)
}
