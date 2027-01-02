function Test-UDCommandRole {
    <#
    .SYNOPSIS
        Whether a reader may see or run something: it asks for no role, or they have one of those it names.
    .PARAMETER Role
        The roles that may. Any of them is enough.
    .PARAMETER Roles
        The reader's roles ($Roles of PSU).
    .EXAMPLE
        Test-UDCommandRole -Role 'Operator' -Roles $Roles
    .OUTPUTS
        System.Boolean
    #>
    [CmdletBinding()]
    [OutputType([bool])]
    param([AllowNull()][AllowEmptyCollection()][string[]]$Role, [AllowNull()][AllowEmptyCollection()][string[]]$Roles)
    $asked = @($Role | Where-Object { $_ })
    -not $asked.Count -or [bool]@($Roles | Where-Object { $_ -and $_ -in $asked }).Count
}
