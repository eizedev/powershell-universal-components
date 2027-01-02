function Select-UDCommandItem {
    <#
    .SYNOPSIS
        Copies of the entries a reader may see. What they may not see never leaves the server.
    .PARAMETER Item
        The entries. They stay as they are, so an app can use one twice.
    .PARAMETER Roles
        The reader's roles.
    .PARAMETER Within
        The roles that the entries around them ask for, one list for each, so that each of them is checked again on a click.
    .EXAMPLE
        Select-UDCommandItem -Item $items -Roles $Roles
    .OUTPUTS
        System.Collections.Hashtable[]
    #>
    [CmdletBinding()]
    [OutputType([hashtable[]])]
    param([Parameter(Mandatory)][AllowEmptyCollection()][hashtable[]]$Item, [AllowNull()][AllowEmptyCollection()][string[]]$Roles, [object[]]$Within = @())
    $shown = foreach ($original in $Item) {
        if (-not (Test-UDCommandRole -Role $original.role -Roles $Roles)) { continue }
        $copy = $original.Clone()
        $copy.Remove('role')
        $asked = @($Within)
        if ($original.role) { $asked += , @($original.role) }
        if ($copy.ContainsKey('items')) {
            $copy.items = Select-UDCommandItem -Item $original.items -Roles $Roles -Within $asked
            # a group nobody may look into
            if (-not $copy.items.Count) { continue }
        }
        elseif ($asked.Count) { $copy.within = $asked }
        $copy
    }
    , @($shown)
}
