function ConvertTo-UDCommandAnswer {
    <#
    .SYNOPSIS
        What a search script returned, as the browser gets it: the hits the reader may see, the total and the page for all.
    .PARAMETER InputObject
        Entries, or what Out-UDCommandData returns.
    .PARAMETER PageSize
        How many hits to keep.
    .PARAMETER Roles
        The reader's roles.
    .EXAMPLE
        ConvertTo-UDCommandAnswer -InputObject $found -PageSize 10 -Roles $Roles
    .OUTPUTS
        System.Collections.Hashtable with state, items, totalCount and href.
    #>
    [CmdletBinding()]
    [OutputType([hashtable])]
    param([Parameter(Mandatory)][AllowNull()][AllowEmptyCollection()][object[]]$InputObject, [Parameter(Mandatory)][int]$PageSize, [AllowNull()][AllowEmptyCollection()][string[]]$Roles)
    $answer = @{ state = 'done' }
    $items = foreach ($one in $InputObject) {
        if ($one -is [hashtable] -and $one['part'] -eq 'commandData') {
            foreach ($name in 'totalCount', 'href') { if ($one.ContainsKey($name)) { $answer[$name] = $one[$name] } }
            $one.items
        }
        else { $one }
    }
    $shown = Select-UDCommandItem -Item (Get-UDCommandItem -InputObject @($items)) -Roles $Roles
    # the number and the link to all would tell that there are hits this reader may not see. Without a hit they always go:
    # otherwise their absence would tell it
    if (-not $shown.Count -or $shown.Count -lt @($items | Where-Object { $null -ne $_ }).Count) { foreach ($name in 'totalCount', 'href') { $answer.Remove($name) } }
    $answer.items = @($shown | Select-Object -First $PageSize)
    $answer
}
