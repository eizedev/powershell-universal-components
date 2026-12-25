function ConvertTo-UDGanttBlock {
    <#
    .SYNOPSIS
        Turns the dictionary of -Details into the detail panel's blocks, in its order.
    .DESCRIPTION
        Each entry is one block, its key the label. The kind follows the value: a dictionary with url or
        action is a link, several of them a row of links (with texts between them), objects or a DataTable a
        table, several values a list, anything else text. Empty values are left out, and so are a
        dictionary without a url or an action and a script block, also as a cell; their keys go into -Unshown. Only data
        goes to the browser, never markup or code.
    .PARAMETER Details
        What the -Details script block returned for one row: a dictionary ([ordered] keeps the order).
    .PARAMETER Unshown
        Collects the keys whose values were left out, for one warning over all rows.
    .PARAMETER Unlinked
        Collects the keys of links whose address the panel does not open; they show as text.
    .EXAMPLE
        ConvertTo-UDGanttBlock -Details ([ordered]@{ Owner = 'Team Windows'; Ticket = @{ text = 'CHG41'; url = '/changes/41' } })
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param(
        [AllowNull()][object]$Details,
        [System.Collections.Generic.ISet[string]]$Unshown,
        [System.Collections.Generic.ISet[string]]$Unlinked
    )
    if ($null -eq $Details) { return , @() }
    if ($Details -isnot [System.Collections.IDictionary]) {
        throw (New-UDGanttError '-Details must return a dictionary such as [ordered]@{ Owner = ...; Steps = ... }.' 'Details')
    }
    $isRow = { $args[0] -is [System.Data.DataRow] -or $args[0] -is [System.Data.DataRowView] -or $args[0].PSObject.BaseObject -is [System.Management.Automation.PSCustomObject] }
    # alone or in a list
    $hasCode = { @($args[0]).Where({ $_ -is [scriptblock] }).Count -gt 0 }
    $isLink = { $link = $args[0]; ($link['url'] -or $link['action']) -and -not @('url', 'action', 'text').Where({ & $hasCode $link[$_] }) }
    $blocks = foreach ($key in $Details.Keys) {
        $label = [string]$key
        $given = @(foreach ($value in $Details[$key]) { if ($null -ne $value -and '' -ne $value -and $value -isnot [System.DBNull]) { $value } })
        $values = @($given | Where-Object { $_ -isnot [scriptblock] -and ($_ -isnot [System.Collections.IDictionary] -or (& $isLink $_)) })
        if ($values.Count -lt $given.Count -and $null -ne $Unshown) { [void]$Unshown.Add($label) }
        if (-not $values.Count) { continue }
        if (@($values | Where-Object { $_ -is [System.Collections.IDictionary] }).Count) {
            $items = foreach ($value in $values) { ConvertTo-UDGanttDetailLink -Value $value }
            if ($null -ne $Unlinked -and @($items | Where-Object { $_.PSObject.Properties['refused'] }).Count) { [void]$Unlinked.Add($label) }
            [pscustomobject]@{ label = $label; kind = 'links'; items = @($items | Select-Object -Property * -ExcludeProperty refused) }
        }
        elseif (@($values | Where-Object { -not (& $isRow $_) }).Count -eq 0) {
            $rows = ConvertTo-PSUComponentData -InputObject $values
            $columns = @($rows[0].PSObject.Properties.Name)
            # a list, since PowerShell would unroll the cells of a single row
            $cells = [System.Collections.Generic.List[object]]::new()
            foreach ($row in $rows) { $cells.Add(@(foreach ($column in $columns) { $cell = $row.$column; if (& $hasCode $cell) { $null } else { ConvertTo-PSUComponentText $cell } })) }
            [pscustomobject]@{ label = $label; kind = 'table'; columns = $columns; rows = $cells.ToArray() }
        }
        elseif ($values.Count -gt 1) { [pscustomobject]@{ label = $label; kind = 'list'; items = @($values | ForEach-Object { ConvertTo-PSUComponentText $_ }) } }
        else { [pscustomobject]@{ label = $label; kind = 'text'; value = ConvertTo-PSUComponentText $values[0] } }
    }
    , @($blocks)
}
