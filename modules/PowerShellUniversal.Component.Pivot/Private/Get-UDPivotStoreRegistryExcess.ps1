function Get-UDPivotStoreRegistryExcess {
    <#
    .SYNOPSIS
        The key of the entry a full registry drops: the oldest of the report with the most entries, in the
        app with the most. So an app that makes a store for each page loses entries of its own, not those
        of another app or report.
    .EXAMPLE
        $registry.TryRemove((Get-UDPivotStoreRegistryExcess), [ref]$removed)
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param()
    $entries = (Get-UDPivotStoreRegistry).ToArray()
    foreach ($level in 'App', 'Report') {
        $counts = @{}
        foreach ($entry in $entries) { $counts["$($entry.Value.Settings[$level])"]++ }
        $most = ($counts.GetEnumerator() | Sort-Object -Property Value -Descending | Select-Object -First 1).Key
        $entries = foreach ($entry in $entries) { if ("$($entry.Value.Settings[$level])" -eq $most) { $entry } }
    }
    ($entries | Sort-Object -Property { $_.Value.Updated } | Select-Object -First 1).Key
}
