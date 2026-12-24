function Get-UDPivotTypeName {
    <#
    .SYNOPSIS
        The simple names in a type name of the code: Ticket for [Ticket], [Ticket[]] and [List[Ticket]],
        for the last one List as well.
    .PARAMETER Name
        The type name.
    .EXAMPLE
        Get-UDPivotTypeName -Name $node.TypeName
    .OUTPUTS
        System.String
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)][System.Management.Automation.Language.ITypeName]$Name)
    if ($Name -is [System.Management.Automation.Language.ArrayTypeName]) { return Get-UDPivotTypeName -Name $Name.ElementType }
    if ($Name -isnot [System.Management.Automation.Language.GenericTypeName]) { return $Name.Name }
    foreach ($part in @($Name.TypeName) + @($Name.GenericArguments)) { Get-UDPivotTypeName -Name $part }
}
