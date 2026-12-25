function ConvertTo-UDGanttLink {
    <#
    .SYNOPSIS
        The dependencies of -Links as { id, source, target, type }. An id counts once: a repeated one is left empty.
    .PARAMETER InputObject
        Rows with the columns Source and Target (task ids), and optionally Id and Type.
    .EXAMPLE
        ConvertTo-UDGanttLink -InputObject @(@{ Source = 'copy'; Target = 'switch'; Type = 'FinishToStart' })
    .OUTPUTS
        System.Management.Automation.PSCustomObject[]
    #>
    [CmdletBinding()]
    [OutputType([pscustomobject[]])]
    param([AllowNull()][object]$InputObject)
    if ($null -eq $InputObject) { return , @() }
    $types = 'FinishToStart', 'StartToStart', 'FinishToFinish', 'StartToFinish'
    $ids = [System.Collections.Generic.HashSet[string]]::new()
    $twice = 0
    $links = foreach ($row in (ConvertTo-PSUComponentData -InputObject $InputObject)) {
        $source = [string](Get-PSUComponentField -Row $row -Map 'Source')
        $target = [string](Get-PSUComponentField -Row $row -Map 'Target')
        if (-not $source -or -not $target) { throw [System.ArgumentException]::new('-Links: every link needs a Source and a Target, the ids of two tasks.', 'Links') }
        $given = [string](Get-PSUComponentField -Row $row -Map 'Type')
        $type = if ($given) { $types | Where-Object { $_ -eq $given } } else { $types[0] }
        if (-not $type) { throw [System.ArgumentException]::new(('-Links: the type "{0}" is unknown. Give {1}.' -f $given, ($types -join ', ')), 'Links') }
        $id = [string](Get-PSUComponentField -Row $row -Map 'Id')
        # the browser gives a link without an id one of its own
        if ($id -and -not $ids.Add($id)) { $twice++; $id = '' }
        [pscustomobject]@{ id = $id; source = $source; target = $target; type = $type }
    }
    if ($twice) { Write-Warning "-Links: $twice row(s) with an Id another row has; they get an id made of Source, Target and Type." }
    , @($links)
}
