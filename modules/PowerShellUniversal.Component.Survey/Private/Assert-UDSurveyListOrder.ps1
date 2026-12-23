function Assert-UDSurveyListOrder {
    <#
    .SYNOPSIS
        Stops when lists wait for each other in a circle, since none of them would ever load.
    .PARAMETER List
        Resolve-UDSurveyList's objects.
    .EXAMPLE
        Assert-UDSurveyListOrder -List $lists
    .OUTPUTS
        None.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][AllowEmptyCollection()][object[]]$List)

    $waiting = @{}
    foreach ($entry in $List) {
        $prefix = $entry.Group ? "$($entry.Group)." : ''
        $waiting["$prefix$($entry.Field)"] = @($entry.DependsOn) + @($entry.ItemDependsOn | ForEach-Object { "$prefix$_" })
    }
    # take away every list that waits for no other one; what is left waits in a circle
    do {
        $free = @($waiting.Keys | Where-Object { -not @($waiting[$_] | Where-Object { $waiting.ContainsKey($_) }).Count })
        foreach ($name in $free) { $waiting.Remove($name) }
    } while ($free.Count)
    if ($waiting.Count) { Stop-UDSurvey -Id 'Dependency' -Message ('These lists wait for each other, so none of them would load: {0}.' -f (($waiting.Keys | Sort-Object) -join ', ')) }
}
