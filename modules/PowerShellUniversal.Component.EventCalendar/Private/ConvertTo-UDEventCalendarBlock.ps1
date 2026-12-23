function ConvertTo-UDEventCalendarBlock {
    <#
    .SYNOPSIS
        Turns the dictionary of -Details into the detail panel's blocks, in its order.
    .DESCRIPTION
        Each entry is one block, its key the label. The kind follows the value: text (a string,
        number, date or boolean), list (several values), links (one or more New-UDEventCalendarLink),
        table (New-UDEventCalendarTable), history (New-UDEventCalendarHistory). Empty values are left
        out, and so is a run history without runs. Values the panel cannot show are left out too: a
        hashtable, a script block, an object without text of its own, or text beside links in one entry;
        their keys go into -Unshown. Only data goes to the browser, never markup or code.
    .PARAMETER Details
        What the -Details script block returned for one row: a dictionary ([ordered] keeps the order).
    .PARAMETER Unshown
        Collects the keys whose values were left out, for one warning over all rows.
    .PARAMETER Unlinked
        Collects the keys of links without a target the panel opens, which show as text.
    .EXAMPLE
        ConvertTo-UDEventCalendarBlock -Details ([ordered]@{ Owner = 'Team Windows'; Steps = 'Snapshot', 'Patch' })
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
    # a value shows when it is one of the module's block objects or has text of its own; a dictionary,
    # a script block or an object whose text is only its type name would show as that
    $shown = {
        param($v)
        if (@($v.PSObject.TypeNames) -match '^UDEventCalendar\.(Link|Table|History)$') { return $true }
        if ($v -is [System.Collections.IDictionary] -or $v -is [scriptblock]) { return $false }
        if ($v.PSObject.BaseObject -is [System.Management.Automation.PSCustomObject]) { return $false }
        "$v" -ne $v.GetType().FullName
    }
    if ($null -eq $Details) { return , @() }
    if ($Details -isnot [System.Collections.IDictionary]) {
        throw [System.ArgumentException]::new('-Details must return a dictionary such as [ordered]@{ Owner = ...; Steps = ... }.', 'Details')
    }
    $blocks = foreach ($key in $Details.Keys) {
        $given = @($Details[$key] | Where-Object { $null -ne $_ -and '' -ne $_ })
        $values = @($given | Where-Object { & $shown $_ })
        $links = @($values | Where-Object { $_.PSObject.TypeNames -contains 'UDEventCalendar.Link' })
        # links show as links, so text beside them would lose its place: it needs a key of its own
        if ($links.Count -and $links.Count -lt $values.Count) { $values = $links }
        if ($values.Count -lt $given.Count -and $null -ne $Unshown) { [void]$Unshown.Add([string]$key) }
        if ($null -ne $Unlinked -and @($links | Where-Object { -not $_.url -and -not $_.action }).Count) { [void]$Unlinked.Add([string]$key) }
        if (-not $values.Count) { continue }
        $label = [string]$key
        $first = $values[0]
        if ($first.PSObject.TypeNames -contains 'UDEventCalendar.Table') {
            [pscustomobject]@{ label = $label; kind = 'table'; columns = $first.columns; rows = $first.rows }
        }
        elseif ($first.PSObject.TypeNames -contains 'UDEventCalendar.History') {
            # a job that never ran: left out like an empty value
            if (-not @($first.runs).Count) { continue }
            $history = [ordered]@{ label = $label; kind = 'history'; runs = $first.runs; unit = $first.unit }
            # a history without -Planned has no plan: no line, no legend entry, no slow runs
            if ($first.PSObject.Properties['planned']) { $history.planned = $first.planned }
            [pscustomobject]$history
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
