function Resolve-UDCommandSource {
    <#
    .SYNOPSIS
        The sources of a palette that the reader may use, with their scripts registered.
    .PARAMETER Component
        The palette that gets the scripts as props.
    .PARAMETER Source
        The sources from New-UDCommandSource.
    .PARAMETER Setting
        The palette's Key, MaxConcurrentSearches, MaxSearchesPerSource, SearchTimeout and NoThreadIncrease.
    .PARAMETER Roles
        The reader's roles.
    .EXAMPLE
        Resolve-UDCommandSource -Component $component -Source $Sources -Setting $setting -Roles $roles
    .OUTPUTS
        System.Collections.Hashtable[]: what the browser gets of them.
    #>
    [CmdletBinding()]
    [OutputType([hashtable[]])]
    param(
        [Parameter(Mandatory)][hashtable]$Component,
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Source,
        [Parameter(Mandatory)][hashtable]$Setting,
        [AllowNull()][AllowEmptyCollection()][string[]]$Roles
    )
    $names = @{}
    $prefixes = @{}
    $index = 0
    $shown = foreach ($one in $Source) {
        if ($one -isnot [hashtable] -or $one['part'] -ne 'commandSource') { throw 'New-UDCommandPalette: -Sources takes what New-UDCommandSource returns.' }
        if ($names.ContainsKey($one.name)) { throw ('New-UDCommandPalette: two sources have the name "{0}".' -f $one.name) }
        $names[$one.name] = $true
        if ($one.prefix) {
            if ($prefixes.ContainsKey($one.prefix)) { throw ('New-UDCommandPalette: two sources have the prefix "{0}".' -f $one.prefix) }
            $prefixes[$one.prefix] = $true
        }
        if (-not (Test-UDCommandRole -Role $one.role -Roles $Roles)) { continue }
        $prop = "source${index}OnSearch"
        $index++
        $script = New-UDCommandSearchEndpoint -Source $one -Setting $Setting
        Register-UDCommandEndpoint -UdCommandScript $script -UdCommandId "$($Component.id)-$prop" -UdCommandVariables $one.variables -UdCommandRole $one.role
        $Component[$prop] = $script
        $copy = $one.Clone()
        foreach ($key in 'part', 'role', 'pageSize', 'variables') { $copy.Remove($key) }
        $copy.onSearch = $prop
        # the browser does not remember what needs a role
        if ($one.role) { $copy.restricted = $true }
        $copy
    }
    , @($shown)
}
